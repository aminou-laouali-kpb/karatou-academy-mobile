import { fireEvent, render, screen } from '@testing-library/react-native';

import BadgesScreen from '../../../../app/badges';
import StreakScreen from '../../../../app/streak';
import { mergeBadges } from '@/features/gamification/model';
import i18n from '@/i18n';

jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true } }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});

const mockRefetch = jest.fn();
const mockQuery = (over: object) => ({
  data: undefined,
  isPending: false,
  isPaused: false,
  isError: false,
  refetch: mockRefetch,
  ...over,
});
const PENDING = mockQuery({ isPending: true });
const OFFLINE = mockQuery({ isPending: true, isPaused: true });
const ERROR = mockQuery({ isError: true });
let mockBadges = PENDING;
let mockHome = PENDING;
let mockCalendar = PENDING;
jest.mock('@/features/gamification/api', () => ({
  useBadges: () => mockBadges,
  useLearnerHome: () => mockHome,
  useStreakCalendar: () => mockCalendar,
}));

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => mockRefetch.mockClear());

describe('Écran Badges', () => {
  const row = { key: 'first', name: { fr: 'Premier pas' }, description: { fr: 'Une leçon.' }, icon: 'award' };

  it('chargement, hors ligne sans cache, puis erreur', async () => {
    mockBadges = PENDING;
    const { rerender } = await render(<BadgesScreen />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    mockBadges = OFFLINE;
    await rerender(<BadgesScreen />);
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    mockBadges = ERROR;
    await rerender(<BadgesScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('aucun badge gagné, puis un badge gagné', async () => {
    mockBadges = mockQuery({ data: mergeBadges([row], []) });
    const { rerender } = await render(<BadgesScreen />);
    expect(screen.getByText(/^Pas encore de badge/)).toBeOnTheScreen();
    expect(screen.getByLabelText('Premier pas. Une leçon. Pas encore débloqué.')).toBeOnTheScreen();
    mockBadges = mockQuery({
      data: mergeBadges([row], [{ badge_key: 'first', earned_at: '2026-12-01T10:00:00Z' }]),
    });
    await rerender(<BadgesScreen />);
    expect(screen.getByLabelText('Premier pas. Une leçon. Débloqué.')).toBeOnTheScreen();
  });
});

describe('Écran Série', () => {
  const home = mockQuery({
    data: { streak: { status: 'active', current: 3, longest: 5, freezes: 1, today: '2026-12-22' } },
  });

  it('chargement, hors ligne sans cache, puis erreur', async () => {
    mockHome = PENDING;
    const { rerender } = await render(<StreakScreen />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    mockHome = OFFLINE;
    await rerender(<StreakScreen />);
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    mockHome = ERROR;
    await rerender(<StreakScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('mois absent hors ligne : le dit, au lieu d’une grille « aucune activité »', async () => {
    mockHome = home;
    mockCalendar = OFFLINE;
    await render(<StreakScreen />);
    expect(screen.getByTestId('streak-current')).toHaveTextContent('3');
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    expect(screen.queryByLabelText("22, pas d'activité")).toBeNull();
  });

  it('calendrier : jours actifs et gelés, chiffres blancs sur des teintes foncées', async () => {
    mockHome = home;
    mockCalendar = mockQuery({
      data: [
        { day: '2026-12-21', active: false, frozen: true, xp: 0 },
        { day: '2026-12-22', active: true, frozen: false, xp: 20 },
      ],
    });
    await render(<StreakScreen />);
    expect(screen.getByText('Décembre 2026')).toBeOnTheScreen();
    expect(screen.getByLabelText('22, jour actif')).toBeOnTheScreen();
    expect(screen.getByLabelText('21, jour couvert par un gel')).toBeOnTheScreen();
    expect(screen.getByText('22').parent?.props.className).toContain('bg-orange-700');
    expect(screen.getByText('21').parent?.props.className).toContain('bg-cyan-700');
  });
});
