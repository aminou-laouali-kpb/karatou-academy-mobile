import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import { Player } from '@/components/lesson/LessonPlayer';
import { useLessonStore } from '@/features/lesson/store';
import i18n from '@/i18n';
import type { LessonContent } from '@/lesson-engine';
import { SAMPLE_STEPS } from '@/lesson-engine/samples/steps';

import ZarmaPilotScreen from '../../../../app/pilot/zarma';
import { ZarmaPilotCard } from '../components/ZarmaPilotCard';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  impactAsync: jest.fn(),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), push: jest.fn() } }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/features/catalog/api', () => ({
  useCatalog: () => ({ data: undefined }),
  useProgress: () => ({ data: [] }),
}));
jest.mock('@/features/catalog/components/IntroVideo', () => ({ IntroVideo: () => null }));

const wrap = (ui: React.ReactElement) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;

beforeEach(() => {
  useLessonStore.getState().setActive(null);
  (router.replace as jest.Mock).mockClear();
  (router.push as jest.Mock).mockClear();
});
afterAll(() => i18n.changeLanguage('fr'));

describe('leçon pilote en zarma : écrans', () => {
  it('la carte ouvre la leçon pilote', async () => {
    await i18n.changeLanguage('dje');
    await render(<ZarmaPilotCard />);
    expect(screen.getByText('Zarma cawyaŋ sintina')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('zarma-pilot-open'));
    expect(router.push).toHaveBeenCalledWith('/pilot/zarma');
  });

  it('s’ouvre en zarma, avec les boutons du lecteur en zarma et le bouton Écouter', async () => {
    await i18n.changeLanguage('dje');
    await render(wrap(<ZarmaPilotScreen />));
    expect(screen.getByText('Zamba ceyaŋ alaamey')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Sintin' })).toBeOnTheScreen();
    expect(screen.getByRole('switch', { name: 'Hangan' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Sintin' }));
    expect(screen.getByText('Zambantey ga ba ni nooro')).toBeOnTheScreen();
  });

  it('fin de leçon pilote : pas d’écran d’XP, rien n’est compté', async () => {
    await i18n.changeLanguage('fr');
    const onFinished = jest.fn();
    await render(
      wrap(
        <Player
          moduleSlug="pilot-dje"
          courseId="fin"
          lang="fr"
          body={{ title: 'Démo' } as LessonContent}
          bodyLang="fr"
          steps={[SAMPLE_STEPS.recap]}
          stepsAsIs
          preview
          onFinished={onFinished}
        />,
      ),
    );
    await fireEvent.press(screen.getByTestId('lesson-cta'));
    expect(onFinished).toHaveBeenCalledTimes(1);
    expect(router.replace).not.toHaveBeenCalled();
    expect(useLessonStore.getState().active).toBeNull();
  });
});
