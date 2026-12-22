import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import LeagueScreen from '../../../../app/(tabs)/league';
import i18n from '@/i18n';

import { parseLeague, parseMembers } from '../model';

jest.mock('expo-router', () => ({ router: { push: jest.fn() }, Redirect: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/kids/store', () => ({ useIsKidsMode: () => false }));
jest.mock('@/features/gamification/api', () => ({
  useLearnerHome: () => ({ data: { lessonsCompleted: 1 } }),
}));

const mockRefetch = jest.fn();
const mockQuery = (over: object) => ({
  data: undefined,
  isPending: false,
  isPaused: false,
  isError: false,
  isRefetching: false,
  refetch: mockRefetch,
  ...over,
});
let mockLeague = mockQuery({});
let mockOrg = mockQuery({});
jest.mock('@/features/league/api', () => ({
  useLeague: () => mockLeague,
  useMyOrganizations: () => ({ data: [{ id: 'o1', name: 'Mon école' }] }),
  useOrgLeaderboard: () => mockOrg,
}));

const member = (rank: number, extra: object = {}) => ({
  rank,
  display_name: `Élève ${rank}`,
  country: 'NE',
  weekly_xp: 100 - rank,
  ...extra,
});
const league = (over: object = {}) =>
  parseLeague({ unlocked: true, joined: true, tier: 1, zones_active: true, members: [], ...over });

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  mockLeague = mockQuery({});
  mockOrg = mockQuery({});
  jest.clearAllMocks();
});

describe('Écran Ligue', () => {
  it('chargement, puis hors ligne sans cache', async () => {
    mockLeague = mockQuery({ isPending: true });
    const { rerender } = await render(<LeagueScreen />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    mockLeague = mockQuery({ isPending: true, isPaused: true });
    await rerender(<LeagueScreen />);
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    expect(screen.queryByLabelText('Chargement…')).toBeNull();
  });

  it('erreur : réessayer', async () => {
    mockLeague = mockQuery({ isError: true });
    await render(<LeagueScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalled();
  });

  it('garde le classement enregistré quand sa mise à jour échoue', async () => {
    mockLeague = mockQuery({ isError: true, data: league({ members: [member(1)] }) });
    await render(<LeagueScreen />);
    expect(screen.getByText('Élève 1')).toBeOnTheScreen();
    expect(screen.queryByText('Une erreur est survenue.')).toBeNull();
  });

  it('verrouillée, puis pas encore dans un groupe', async () => {
    mockLeague = mockQuery({ data: league({ unlocked: false }) });
    const { rerender } = await render(<LeagueScreen />);
    expect(screen.getByText('1 / 3 leçons')).toBeOnTheScreen();
    mockLeague = mockQuery({ data: league({ joined: false }) });
    await rerender(<LeagueScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Faire une leçon' }));
    expect(router.push).toHaveBeenCalledWith('/learn');
  });

  it('montre le nom du pays, jamais son code, et un rang lisible par le lecteur d’écran', async () => {
    mockLeague = mockQuery({
      data: league({
        members: [
          member(1, { zone: 'promotion' }),
          member(2, { country: 'XX' }),
          member(3, { hidden: true, zone: 'demotion' }),
        ],
      }),
    });
    await render(<LeagueScreen />);
    expect(screen.getByText('Niger')).toBeOnTheScreen();
    expect(screen.getByText('Autre pays')).toBeOnTheScreen();
    expect(screen.queryByText('NE')).toBeNull();
    expect(screen.getByLabelText('Rang 1, Élève 1, 99 XP. Zone de promotion')).toBeOnTheScreen();
    expect(screen.getByLabelText('Rang 3, Membre, 97 XP. Zone de relégation')).toBeOnTheScreen();
    // Libellés de zone en teinte 700 (la 500 des traits est illisible en petit sur blanc).
    const zone = { includeHiddenElements: true };
    expect(screen.getByText('Zone de promotion', zone).props.className).toContain('text-emerald-700');
    expect(screen.getByText('Zone de relégation', zone).props.className).toContain('text-red-700');
  });

  it('onglet d’une organisation : hors ligne, puis son classement', async () => {
    mockLeague = mockQuery({ data: league() });
    mockOrg = mockQuery({ isPending: true, isPaused: true });
    const { rerender } = await render(<LeagueScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Mon école' }));
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    mockOrg = mockQuery({ data: parseMembers([member(1)]) });
    await rerender(<LeagueScreen />);
    expect(screen.getByText('Élève 1')).toBeOnTheScreen();
  });
});
