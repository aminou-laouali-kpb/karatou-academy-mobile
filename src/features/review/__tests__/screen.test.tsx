import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import { Alert, BackHandler } from 'react-native';

import { offlineQueue } from '@/features/lesson/queue';
import i18n from '@/i18n';
import type { ReviewItem, Step } from '@/lesson-engine';

import ReviewScreen from '../../../../app/review';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  notificationAsync: jest.fn(),
  impactAsync: jest.fn(),
  NotificationFeedbackType: { Success: 'success', Error: 'error' },
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-router', () => ({ router: { back: jest.fn(), replace: jest.fn(), canGoBack: () => true } }));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'review-1' }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/features/catalog/components/IntroVideo', () => ({ IntroVideo: () => null }));
jest.mock('@/features/gamification/api', () => ({ useLearnerHome: () => ({ data: undefined }) }));
jest.mock('@/features/lesson/queue', () => ({ offlineQueue: { enqueue: jest.fn() }, syncQueue: jest.fn() }));
jest.mock('@/features/auth/store', () => ({
  useAuth: (select: (s: unknown) => unknown) => select({ session: { user: { id: 'u' } } }),
}));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));

const card = (n: number): Step => ({
  type: 'mcq',
  id: `q:c1:${n}`,
  prompt: `Tambaya ƙ${n}`,
  options: [
    { key: 'a', text: 'Oui' },
    { key: 'b', text: 'Non' },
  ],
  answer: 'a',
  explanation: '',
});
const item = (n: number): ReviewItem => ({
  itemKey: `q:c1:${n}`,
  moduleSlug: 'm',
  courseId: 'c1',
  kind: 'quiz',
});
const mockDeck = {
  data: { items: [item(1), item(2)], steps: [card(1), card(2)], langs: { 'q:c1:1': 'ha', 'q:c1:2': 'fr' } },
};
jest.mock('@/features/review/api', () => ({ useReviewDeck: () => mockDeck }));

const enqueue = offlineQueue.enqueue as jest.Mock;
const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
let hardwareBack: () => unknown;
jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_, handler) => {
  hardwareBack = handler as () => unknown;
  return { remove: jest.fn() };
});

const answer = async (key: string) => {
  await fireEvent.press(screen.getByTestId(`mcq-${key}`));
  await fireEvent.press(screen.getByTestId('lesson-cta'));
};

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  enqueue.mockClear();
  alert.mockClear();
  (router.back as jest.Mock).mockClear();
});

describe('Révision : quitter en cours de route', () => {
  it('rien de répondu : quitte sans question', async () => {
    await render(<ReviewScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Quitter la leçon' }));
    expect(alert).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(enqueue).not.toHaveBeenCalled();
  });

  it('retour Android après une carte : demande, puis garde la carte répondue', async () => {
    await render(<ReviewScreen />);
    await answer('a');
    await fireEvent.press(screen.getByTestId('feedback-cta'));
    expect(hardwareBack()).toBe(true);
    expect(router.back).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith('Quitter la révision ?', expect.any(String), expect.any(Array));
    const leave = alert.mock.calls[0]![2]!.find((button) => button.style === 'destructive')!;
    await act(async () => leave.onPress!());
    expect(router.back).toHaveBeenCalledTimes(1);
    expect(enqueue).toHaveBeenCalledTimes(1);
    expect(enqueue.mock.calls[0][0]).toMatchObject({
      kind: 'review_session',
      payload: { results: [{ itemKey: 'q:c1:1', correct: true }] },
    });
  });
});

describe('Révision : jusqu’au bout', () => {
  it('double appui sur le dernier bouton : une seule session envoyée', async () => {
    await render(<ReviewScreen />);
    await answer('a');
    await fireEvent.press(screen.getByTestId('feedback-cta'));
    await answer('a');
    const cta = screen.getByTestId('feedback-cta');
    await act(async () => {
      void fireEvent.press(cta);
      void fireEvent.press(cta);
    });
    expect(screen.getByTestId('review-score')).toHaveTextContent(/2 sur 2/);
    expect(enqueue).toHaveBeenCalledTimes(1);
    // Terminée : quitter ne demande plus rien.
    hardwareBack();
    expect(alert).not.toHaveBeenCalled();
    expect(router.back).toHaveBeenCalledTimes(1);
  });

  it('carte d’une leçon haoussa dans une app en français : police qui a les lettres haoussa', async () => {
    await render(<ReviewScreen />);
    expect(screen.getByText('Tambaya ƙ1').props.className).toContain('font-body-bold');
    await answer('a');
    await fireEvent.press(screen.getByTestId('feedback-cta'));
    expect(screen.getByText('Tambaya ƙ2').props.className).toContain('font-heading');
  });
});
