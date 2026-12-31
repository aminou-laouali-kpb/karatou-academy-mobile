import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Print from 'expo-print';

import CertificateScreen from '../../../../app/certificates/[uid]';
import CertificatesScreen from '../../../../app/certificates/index';
import { useKidsMode } from '@/features/kids/store';
import i18n from '@/i18n';

import { parseCertificates } from '../model';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ uid: 'KA-1' }),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-print', () => ({
  printToFileAsync: jest.fn(() => Promise.resolve({ uri: 'file://c.pdf' })),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));

const mockRefetch = jest.fn();
const mockQuery = (over: object) => ({
  data: undefined,
  isPending: false,
  isPaused: false,
  isError: false,
  refetch: mockRefetch,
  ...over,
});
let mockCertificates = mockQuery({});
jest.mock('@/features/certificates/api', () => ({ useCertificates: () => mockCertificates }));
let mockModules: object[] = [];
let mockTracks: object[] = [];
jest.mock('@/features/catalog/api', () => ({ useCatalog: () => ({ data: { modules: mockModules } }) }));
jest.mock('@/features/tracks/api', () => ({ useTracks: () => ({ data: mockTracks }) }));

// 23 h 30 UTC : le lendemain à Niamey (UTC+1). L'écran et le PDF doivent dire le même jour.
const [certificate] = parseCertificates([
  {
    id: '1',
    uid: 'KA-1',
    user_name: 'Awa Diallo',
    module_slug: 'ia',
    module_name: 'Bases de l’IA',
    issued_at: '2026-01-10T23:30:00Z',
    expires_at: null,
    status: 'active',
  },
]);

beforeEach(async () => {
  await i18n.changeLanguage('fr');
  jest.clearAllMocks();
  mockModules = [];
  mockTracks = [];
});
afterAll(() => i18n.changeLanguage('fr'));

describe.each([
  ['Mes certificats', CertificatesScreen],
  ['Détail du certificat', CertificateScreen],
])('%s : sans données', (_name, Screen) => {
  it('chargement, hors ligne sans cache, puis erreur avec « Réessayer »', async () => {
    mockCertificates = mockQuery({ isPending: true });
    const { rerender } = await render(<Screen />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    expect(screen.queryByText('Une erreur est survenue.')).toBeNull();
    mockCertificates = mockQuery({ isPending: true, isPaused: true });
    await rerender(<Screen />);
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    mockCertificates = mockQuery({ isError: true });
    await rerender(<Screen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });
});

describe('Titre du certificat', () => {
  it('dans la langue de l’app, à l’écran et dans le PDF ; à défaut, celui de la base', async () => {
    mockCertificates = mockQuery({ data: [certificate] });
    mockModules = [{ slug: 'ia', title: 'Tushen AI' }];
    const { rerender } = await render(<CertificateScreen />);
    expect(screen.getByText('Tushen AI')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('certificate-pdf'));
    await waitFor(() => expect(Print.printToFileAsync).toHaveBeenCalled());
    expect(jest.mocked(Print.printToFileAsync).mock.calls[0]?.[0]?.html).toContain('Tushen AI');

    mockModules = [];
    await rerender(<CertificateScreen />);
    expect(screen.getByText('Bases de l’IA')).toBeOnTheScreen();
  });

  it('un certificat de parcours prend le titre du parcours', async () => {
    mockCertificates = mockQuery({ data: [{ ...certificate, moduleSlug: 'track:marketer' }] });
    mockTracks = [{ slug: 'marketer', title: 'Digital marketer' }];
    await render(<CertificatesScreen />);
    expect(screen.getByText('Digital marketer')).toBeOnTheScreen();
  });
});

describe('Certificats', () => {
  it('liste vide', async () => {
    mockCertificates = mockQuery({ data: [] });
    await render(<CertificatesScreen />);
    expect(screen.getByTestId('certificates-empty')).toBeOnTheScreen();
  });

  it('certificat inconnu : le dit, avec « Réessayer »', async () => {
    mockCertificates = mockQuery({ data: [] });
    await render(<CertificateScreen />);
    expect(screen.getByText('Ce certificat est introuvable.')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeOnTheScreen();
  });

  it.each([
    ['fr', 'Délivré le 10 janvier 2026', 'fr'],
    ['ha', 'An bayar a 10 Janairu 2026', 'ha'],
    // Zarma (bêta) : textes et dates en français, et le PDF le déclare.
    ['dje', '10 janvier 2026', 'fr'],
  ])('en %s, même date à l’écran et dans le PDF', async (lang, text, htmlLang) => {
    await i18n.changeLanguage(lang);
    mockCertificates = mockQuery({ data: [certificate] });
    await render(<CertificateScreen />);
    expect(screen.getByText(new RegExp(text))).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('certificate-pdf'));
    await waitFor(() => expect(Print.printToFileAsync).toHaveBeenCalled());
    const { html } = jest.mocked(Print.printToFileAsync).mock.calls[0]![0] as { html: string };
    expect(html).toContain(text);
    expect(html).toContain(`<html lang="${htmlLang}">`);
  });

  it('mode Kids : le PDF demande un parent', async () => {
    useKidsMode.getState().setEnabled(true);
    mockCertificates = mockQuery({ data: [certificate] });
    await render(<CertificateScreen />);
    await fireEvent.press(screen.getByTestId('certificate-pdf'));
    expect(screen.getByTestId('kids-parent-gate')).toBeOnTheScreen();
    expect(Print.printToFileAsync).not.toHaveBeenCalled();
    useKidsMode.getState().setEnabled(false);
  });

  it('la liste donne le même jour que le certificat', async () => {
    mockCertificates = mockQuery({ data: [certificate] });
    await render(<CertificatesScreen />);
    expect(screen.getByText(/^Délivré le 10 janv\. 2026$/)).toBeOnTheScreen();
  });
});
