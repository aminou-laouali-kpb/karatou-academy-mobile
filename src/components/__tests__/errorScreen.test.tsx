/** Écrans d'erreur : une page en panne, puis l'app entière en panne. */
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { AppError, PageError } from '@/components/ErrorScreen';
import { useDownloads } from '@/features/downloads/store';
import { useLessonStore } from '@/features/lesson/store';
import i18n from '@/i18n';
import { queryClient } from '@/lib/queryClient';
import { Sentry } from '@/lib/sentry';

let mockCanGoBack = true;
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => mockCanGoBack },
}));
jest.mock('expo-splash-screen', () => ({ hideAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View };
});

const error = new Error('contenu illisible');
const retry = jest.fn(() => Promise.resolve());

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  jest.clearAllMocks();
  mockCanGoBack = true;
});

describe('page en erreur', () => {
  it('le dit, le signale, permet de réessayer ou de sortir', async () => {
    const onLeave = jest.fn();
    await render(<PageError error={error} retry={retry} onLeave={onLeave} />);
    expect(screen.getByText('Cette page a rencontré un problème')).toBeOnTheScreen();
    expect(Sentry.captureException).toHaveBeenCalledWith(error, { extra: { kind: 'render' } });
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(retry).toHaveBeenCalledTimes(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }));
    expect(onLeave).toHaveBeenCalledTimes(1);
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('ouverte par un lien : sort par l’accueil', async () => {
    mockCanGoBack = false;
    await render(<PageError error={error} retry={retry} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Retour' }));
    expect(router.replace).toHaveBeenCalledWith('/');
  });
});

describe('app entière en erreur', () => {
  it('à la deuxième erreur, propose de réparer : contenu effacé, progression gardée', async () => {
    const first = await render(<AppError error={error} retry={retry} />);
    expect(screen.queryByTestId('error-repair')).toBeNull();
    await first.unmount();

    queryClient.setQueryData(['lesson', 'l1', 'fr'], { body: {} });
    useDownloads.getState().save({
      slug: 'ia',
      title: 'IA',
      emoji: '🤖',
      lessonIds: ['l1'],
      bytes: 1,
      downloadedAt: 0,
    });
    const rejected = [{ id: 'a1', moduleSlug: 'ia', courseId: 'l1' }];
    useLessonStore.setState({ rejected, active: { key: 'k', session: {} as never } });

    await render(<AppError error={error} retry={retry} />);
    await fireEvent.press(screen.getByRole('button', { name: "Réparer l'app" }));
    expect(queryClient.getQueryData(['lesson', 'l1', 'fr'])).toBeUndefined();
    expect(useDownloads.getState().modules).toEqual({});
    expect(useLessonStore.getState().active).toBeNull();
    expect(useLessonStore.getState().rejected).toEqual(rejected);
    expect(retry).toHaveBeenCalledTimes(1);
  });
});
