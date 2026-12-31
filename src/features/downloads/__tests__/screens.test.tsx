import { useNetInfo } from '@react-native-community/netinfo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert } from 'react-native';

import DownloadsScreen from '../../../../app/downloads';
import i18n from '@/i18n';
import { IntroVideo } from '@/features/catalog/components/IntroVideo';

import { DownloadButton } from '../components/DownloadButton';
import { useDownloads } from '../store';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: {},
}));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true } }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('react-native-youtube-iframe', () => () => null);
let mockModules: object[] = [];
jest.mock('@/features/catalog/api', () => ({ useCatalog: () => ({ data: { modules: mockModules } }) }));
jest.mock('@/features/lesson/api', () => ({
  lessonQueryKey: (id: string, lang: string) => ['lesson', id, lang],
  lessonQueryOptions: (id: string, lang: string) => ({
    queryKey: ['lesson', id, lang],
    queryFn: async () => ({ bodyLang: lang, body: { title: `${id} ${lang}` } }),
  }),
}));

const module = {
  slug: 'ia',
  title: 'Les bases de l’IA',
  emoji: '🤖',
  lessons: [{ id: 'l1', title: 'L1', description: '', duration: '5 min', languages: null, videos: null }],
};

function wrap(ui: ReactNode, qc = new QueryClient()) {
  return <QueryClientProvider client={qc}>{ui}</QueryClientProvider>;
}

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  mockModules = [];
  useDownloads.setState({ modules: {}, videosWifiOnly: false });
});

describe('DownloadButton', () => {
  it('télécharge le module à la demande puis propose de gérer', async () => {
    await render(wrap(<DownloadButton module={module} />));
    expect(screen.getByText(/1 leçon en français, à faire sans connexion/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Télécharger le module' }));
    await waitFor(() =>
      expect(screen.getByText('Module téléchargé : disponible hors ligne')).toBeOnTheScreen(),
    );
    expect(useDownloads.getState().modules.ia?.lessonIds).toEqual(['l1']);
    expect(useDownloads.getState().modules.ia?.langs).toEqual(['fr']);
    expect(screen.getByRole('button', { name: 'Gérer les téléchargements' })).toBeOnTheScreen();
  });

  it('téléchargé en français, app passée en haoussa : propose le haoussa', async () => {
    useDownloads.getState().save({ ...module, lessonIds: ['l1'], langs: ['fr'], bytes: 1, downloadedAt: 0 });
    await i18n.changeLanguage('ha');
    await render(wrap(<DownloadButton module={module} />));
    expect(screen.getByTestId('download-module')).toBeOnTheScreen();
    expect(screen.queryByTestId('download-done')).toBeNull();
    await i18n.changeLanguage('fr');
  });
});

describe('leçon ajoutée à un module déjà téléchargé', () => {
  const longer = { ...module, lessons: [...module.lessons, { ...module.lessons[0]!, id: 'l2' }] };
  const saved = { ...module, lessonIds: ['l1'], langs: ['fr' as const], bytes: 1, downloadedAt: 0 };

  it('la feuille du cours propose de compléter, puis le module est de nouveau prêt', async () => {
    useDownloads.getState().save(saved);
    await render(wrap(<DownloadButton module={longer} />));
    expect(screen.queryByTestId('download-done')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Télécharger les nouvelles leçons' }));
    await waitFor(() => expect(screen.getByTestId('download-done')).toBeOnTheScreen());
    expect(useDownloads.getState().modules.ia?.lessonIds).toEqual(['l1', 'l2']);
  });

  it('l’écran Téléchargements aussi', async () => {
    mockModules = [longer];
    const qc = new QueryClient();
    qc.setQueryData(['lesson', 'l1', 'fr'], {});
    useDownloads.getState().save(saved);
    await render(wrap(<DownloadsScreen />, qc));
    expect(screen.getByText('De nouvelles leçons ne sont pas encore sur le téléphone.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Télécharger les nouvelles leçons' })).toBeEnabled();
  });
});

describe('Écran Téléchargements', () => {
  it('état vide', async () => {
    await render(wrap(<DownloadsScreen />));
    expect(screen.getByText('Aucun module téléchargé')).toBeOnTheScreen();
  });

  it('liste un module, sa taille, et le supprime après confirmation', async () => {
    const qc = new QueryClient();
    qc.setQueryData(['lesson', 'l1', 'fr'], {});
    qc.setQueryData(['lesson', 'l1', 'en'], {});
    qc.setQueryData(['lesson', 'l1', 'ha'], {});
    useDownloads
      .getState()
      .save({ ...module, lessonIds: ['l1'], bytes: 1_500_000, downloadedAt: Date.UTC(2026, 10, 23) });
    const alert = jest
      .spyOn(Alert, 'alert')
      .mockImplementation((_t, _m, buttons) => buttons?.[1]?.onPress?.());
    await render(wrap(<DownloadsScreen />, qc));
    expect(screen.getByText(/≈ 1,5 Mo/)).toBeOnTheScreen();
    expect(screen.getByText('Espace utilisé : 1,5 Mo')).toBeOnTheScreen();
    expect(screen.queryByText('Certaines leçons ne sont plus sur le téléphone.')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer le module « Les bases de l’IA »' }));
    expect(alert).toHaveBeenCalled();
    expect(useDownloads.getState().modules.ia).toBeUndefined();
    expect(qc.getQueryData(['lesson', 'l1', 'fr'])).toBeUndefined();
  });

  it('signale un module dont le cache a disparu', async () => {
    useDownloads.getState().save({ ...module, lessonIds: ['l1'], bytes: 10, downloadedAt: 0 });
    await render(wrap(<DownloadsScreen />));
    expect(screen.getByText('Certaines leçons ne sont plus sur le téléphone.')).toBeOnTheScreen();
  });

  it('bascule « Vidéos en Wi-Fi uniquement »', async () => {
    await render(wrap(<DownloadsScreen />));
    await fireEvent(screen.getByTestId('wifi-only'), 'valueChange', true);
    expect(useDownloads.getState().videosWifiOnly).toBe(true);
  });
});

describe('IntroVideo et le réglage Wi-Fi', () => {
  const url = 'https://www.youtube.com/embed/OlHLuouQCP8';

  it('se lance sur données mobiles sans le réglage', async () => {
    await render(<IntroVideo url={url} videoLang="fr" userLang="fr" />);
    expect(screen.getByRole('button', { name: "Lire la vidéo d'introduction" })).toBeEnabled();
    expect(screen.getByText(/Environ 2 à 5 Mo par minute de vidéo/)).toBeOnTheScreen();
  });

  it('sur données mobiles avec le réglage : avertit et ne charge le lecteur qu’après « Lire quand même »', async () => {
    useDownloads.setState({ videosWifiOnly: true });
    await render(<IntroVideo url={url} videoLang="fr" userLang="fr" />);
    expect(screen.getByText(/Vidéos en Wi-Fi uniquement : tu es sur les données mobiles/)).toBeOnTheScreen();
    const playAnyway = screen.getByRole('button', { name: 'Lire quand même' });
    expect(playAnyway).toBeEnabled();
    await fireEvent.press(playAnyway);
    expect(screen.queryByRole('button', { name: 'Lire quand même' })).toBeNull();
  });

  it('avec le réglage, se lance normalement en Wi-Fi', async () => {
    useDownloads.setState({ videosWifiOnly: true });
    const { rerender } = await render(<IntroVideo url={url} videoLang="fr" userLang="fr" />);
    expect(screen.queryByRole('button', { name: "Lire la vidéo d'introduction" })).toBeNull();
    jest.mocked(useNetInfo).mockReturnValue({ type: 'wifi' } as ReturnType<typeof useNetInfo>);
    await rerender(<IntroVideo url={url} videoLang="fr" userLang="fr" />);
    expect(screen.getByRole('button', { name: "Lire la vidéo d'introduction" })).toBeEnabled();
  });
});
