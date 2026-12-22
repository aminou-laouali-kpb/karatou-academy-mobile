/** Accueil, module et profil sans données : attente, hors ligne, erreur, rien à montrer. */
import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '../../../../app/(tabs)/home';
import ProfileScreen from '../../../../app/(tabs)/profile';
import ModuleScreen from '../../../../app/module/[slug]';
import { useKidsMode } from '@/features/kids/store';
import i18n from '@/i18n';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ slug: 'inconnu' }),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-haptics', () => ({ impactAsync: jest.fn(), ImpactFeedbackStyle: { Light: 'light' } }));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn() }));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
let mockOffline = false;
jest.mock('@/lib/network', () => ({ useIsOffline: () => mockOffline }));
jest.mock('@/components/SyncStatus', () => ({ SyncStatus: () => null }));
jest.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
jest.mock('@/features/auth/service', () => ({ signOut: jest.fn(() => Promise.resolve()) }));
jest.mock('@/features/tracks/components/HomeTrackCard', () => ({ HomeTrackCard: () => null }));
jest.mock('@/features/catalog/components/IntroVideo', () => ({ IntroVideo: () => null }));
jest.mock('@/features/downloads/components/DownloadButton', () => ({ DownloadButton: () => null }));

const mockRefetch = jest.fn();
const mockQuery = (over: object) => ({
  data: undefined,
  isPending: false,
  isLoading: false,
  isError: false,
  fetchStatus: 'idle',
  refetch: mockRefetch,
  ...over,
});
let mockCatalog = mockQuery({});
let mockProfile = mockQuery({});
let mockHome: object | undefined;
jest.mock('@/features/catalog/api', () => ({
  useCatalog: () => mockCatalog,
  useProgress: () => ({ data: [] }),
}));
jest.mock('@/features/profile/api', () => ({ useProfile: () => mockProfile }));
jest.mock('@/features/gamification/api', () => ({ useLearnerHome: () => ({ data: mockHome }) }));

jest.mock('@/features/review/api', () => ({
  useReviewsDue: (home?: { reviewsDue: number }) => home?.reviewsDue ?? 0,
}));

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  mockOffline = false;
  mockHome = undefined;
  mockCatalog = mockQuery({});
  mockProfile = mockQuery({});
  mockRefetch.mockClear();
});
afterEach(() => useKidsMode.getState().setEnabled(false));

describe.each([
  ['Accueil', HomeScreen],
  ['Module', ModuleScreen],
])('%s', (_name, Screen) => {
  it('attend, puis dit qu’il est hors ligne quand rien n’est sur le téléphone', async () => {
    mockCatalog = mockQuery({ isPending: true, fetchStatus: 'fetching' });
    const { rerender } = await render(<Screen />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    mockOffline = true;
    mockCatalog = mockQuery({ isPending: true, fetchStatus: 'paused' });
    await rerender(<Screen />);
    expect(screen.getByText(i18n.t('common.offlineEmpty'))).toBeOnTheScreen();
    expect(screen.queryByLabelText('Chargement…')).toBeNull();
  });

  it('erreur : la dit et permet de réessayer', async () => {
    mockCatalog = mockQuery({ isError: true });
    await render(<Screen />);
    expect(screen.getByText('Une erreur est survenue.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });
});

it('Accueil : tous les modules terminés', async () => {
  mockCatalog = mockQuery({ data: { modules: [], rubriques: [] } });
  await render(<HomeScreen />);
  expect(screen.getByText(i18n.t('home.allDone'))).toBeOnTheScreen();
});

it('Module introuvable dans le catalogue', async () => {
  mockCatalog = mockQuery({ data: { modules: [], rubriques: [] } });
  await render(<ModuleScreen />);
  expect(screen.getByText('Ce module est introuvable.')).toBeOnTheScreen();
});

it('mode Kids sans cours pour enfants : « bientôt », pas « tout terminé » ni « réessayer »', async () => {
  useKidsMode.getState().setEnabled(true);
  mockCatalog = mockQuery({ data: { modules: [], rubriques: [] } });
  const { unmount } = await render(<HomeScreen />);
  expect(screen.getByText(i18n.t('kids.empty'))).toBeOnTheScreen();
  expect(screen.queryByText(i18n.t('home.allDone'))).toBeNull();
  await unmount();
  await render(<ModuleScreen />);
  expect(screen.getByText(i18n.t('kids.notForKids'))).toBeOnTheScreen();
  expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
});

it('Accueil : « série en danger » pour un adulte, jamais en mode Kids', async () => {
  mockCatalog = mockQuery({ data: { modules: [], rubriques: [] } });
  mockHome = {
    totalXp: 10,
    level: 1,
    levelXp: 0,
    nextLevelXp: 50,
    reviewsDue: 0,
    streak: { status: 'at_risk', current: 4, longest: 4, freezes: 0 },
    badges: { earned: 0, total: 17 },
    dailyGoal: { earned: 0, target: 30, reached: false },
    quests: [],
  };
  const { rerender } = await render(<HomeScreen />);
  expect(screen.getByText(/Ta série de 4 jours est en danger/)).toBeOnTheScreen();
  useKidsMode.getState().setEnabled(true);
  await rerender(<HomeScreen />);
  expect(screen.queryByText(/est en danger/)).toBeNull();
});

describe('Profil', () => {
  it('attend, puis affiche l’erreur avec « Réessayer », sans bloquer la déconnexion', async () => {
    mockProfile = mockQuery({ isLoading: true });
    const { rerender } = await render(<ProfileScreen />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    mockProfile = mockQuery({ isError: true });
    await rerender(<ProfileScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('profile-sign-out')).toBeEnabled();
  });

  it('profil sans nom : un nom neutre', async () => {
    mockProfile = mockQuery({ data: { full_name: null } });
    await render(<ProfileScreen />);
    expect(screen.getByText('Membre')).toBeOnTheScreen();
  });
});
