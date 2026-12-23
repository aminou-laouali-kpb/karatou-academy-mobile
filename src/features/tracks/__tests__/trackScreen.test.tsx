import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import TrackScreen from '../../../../app/track/[slug]';
import i18n from '@/i18n';

import { TrackList } from '../components/TrackList';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ slug: 'first' }),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/certificates/api', () => ({
  useCertificates: () => ({ data: [] }),
  issueTrackCertificate: jest.fn(),
}));

const mockFollow = jest.fn();
const mockNotify = jest.fn();
let mockFollowed = new Set<string>();
let mockNotified = new Set<string>();
let mockPaid = false;
let mockDetails: object = {};
let mockStages: string[] = [];
const mockRefetch = jest.fn();
/** Remplace le résultat de useTracks (chargement, hors ligne, erreur). */
let mockTracksState: object | null = null;
let mockFollowState: object = {};
let mockNotifyState: object = {};

jest.mock('@/features/tracks/api', () => {
  // Le module b n'est écrit qu'en haoussa.
  const module = (slug: string) => ({
    slug,
    emoji: '📱',
    title: `Module ${slug}`,
    lessons: [{ id: slug, languages: slug === 'b' ? ['ha'] : ['fr'], videos: null }],
  });
  const base = {
    id: 't1',
    slug: 'first',
    emoji: '📣',
    color: 'from-orange-700 to-orange-500',
    title: 'Digital marketer',
    subtitle: 'Vendre en ligne',
    description: '',
    goals: ['career'],
    available: 2,
    done: 1,
    progress: 0.6,
    family: null,
    level: null,
    minutes: 0,
    outcomes: [],
    skills: [],
    tools: [],
    project: null,
  };
  const steps = (paid: boolean) => [
    {
      id: 's1',
      position: 1,
      title: 'Module a',
      module: module('a'),
      state: 'done',
      progress: 1,
      access: paid ? 'free' : 'open',
    },
    {
      id: 's2',
      position: 2,
      title: 'Module b',
      module: module('b'),
      state: 'inProgress',
      progress: 0.2,
      access: paid ? 'premium' : 'open',
    },
    {
      id: 's3',
      position: 3,
      title: 'Publicité Facebook',
      module: null,
      state: 'comingSoon',
      progress: 0,
      access: 'open',
    },
  ];
  const track = () => ({
    ...base,
    steps: steps(mockPaid).map((step, i) => ({ ...step, stage: mockStages[i] ?? null })),
    isPaid: mockPaid,
    price: mockPaid ? { amount: 5000, currency: 'XOF' } : null,
    ...mockDetails,
  });
  return {
    useTracks: () => ({
      data: [track()],
      isPending: false,
      isError: false,
      isRefetching: false,
      refetch: mockRefetch,
      ...mockTracksState,
    }),
    useFollowedTracks: () => ({ data: mockFollowed }),
    useFollowTrack: () => ({ mutate: mockFollow, ...mockFollowState }),
    useNotifyRequests: () => ({ data: mockNotified }),
    useToggleNotify: () => ({ mutate: mockNotify, ...mockNotifyState }),
  };
});

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  mockFollowed = new Set();
  mockNotified = new Set();
  mockPaid = false;
  mockDetails = {};
  mockStages = [];
  mockTracksState = null;
  mockFollowState = {};
  mockNotifyState = {};
  jest.clearAllMocks();
});

describe('Écran Parcours', () => {
  it('montre les étapes, ouvre un cours disponible et propose de suivre le parcours', async () => {
    await render(<TrackScreen />);
    expect(screen.getByText('Digital marketer')).toBeOnTheScreen();
    expect(screen.getByText('Bientôt')).toBeOnTheScreen();
    // L'étape en cours est la prochaine : « Continuer ».
    expect(
      screen.getByRole('button', { name: 'Étape 2, Module b, En cours · 20 %, En haoussa' }),
    ).toBeOnTheScreen();
    expect(screen.getByText('Continuer')).toBeOnTheScreen();

    await fireEvent.press(screen.getByTestId('track-step-2'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/module/[slug]', params: { slug: 'b' } });

    await fireEvent.press(screen.getByTestId('track-follow'));
    expect(mockFollow).toHaveBeenCalledWith({ trackId: 't1', follow: true });
    expect(
      screen.getByText('Termine toutes les étapes pour obtenir le certificat du parcours.'),
    ).toBeOnTheScreen();
  });

  it('fiche complète : compétences, outils, étapes, projet ; rien de vide sans la migration', async () => {
    const { rerender } = await render(<TrackScreen />);
    for (const id of ['track-facts', 'track-outcomes', 'track-project'])
      expect(screen.queryByTestId(id)).toBeNull();
    expect(screen.queryByText('Fondations')).toBeNull();

    mockStages = ['foundations', 'foundations', 'practice'];
    mockDetails = {
      level: 'intermediate',
      minutes: 200,
      outcomes: ['Lancer une publicité'],
      skills: ['Mesure'],
      tools: ['Canva'],
      project: 'Une campagne menée et mesurée',
    };
    await rerender(<TrackScreen />);
    expect(screen.getByText('Débutant à intermédiaire · Environ 3 h')).toBeOnTheScreen();
    for (const text of [
      'Lancer une publicité',
      'Mesure',
      'Canva',
      'Une campagne menée et mesurée',
      'Pratique',
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
    expect(screen.getAllByText('Fondations')).toHaveLength(1);
  });

  it('« Me prévenir » sur un cours à venir, et l’annule', async () => {
    await render(<TrackScreen />);
    const button = screen.getByTestId('track-notify-3');
    expect(button).toHaveAccessibleName('Me prévenir, Publicité Facebook');
    await fireEvent.press(button);
    expect(mockNotify).toHaveBeenCalledWith({ itemId: 's3', on: true });
  });

  it('parcours suivi et notification déjà demandée', async () => {
    mockFollowed = new Set(['t1']);
    mockNotified = new Set(['s3']);
    await render(<TrackScreen />);
    expect(screen.getByRole('button', { name: 'Ne plus suivre' })).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('track-notify-3'));
    expect(mockNotify).toHaveBeenCalledWith({ itemId: 's3', on: false });
    expect(screen.getByText('On te préviendra')).toBeOnTheScreen();
  });

  it('parcours Premium : 1er cours gratuit, la suite annonce l’offre sans rien verrouiller', async () => {
    mockPaid = true;
    await render(<TrackScreen />);
    expect(screen.getByText('Premium · 1er cours offert')).toBeOnTheScreen();
    expect(screen.getByTestId('access-free')).toBeOnTheScreen();
    expect(
      screen.getByRole('button', { name: /Étape 2, Module b, En cours · 20 %, En haoussa, Premium/ }),
    ).toBeOnTheScreen();

    // L'étape gratuite s'ouvre directement.
    await fireEvent.press(screen.getByTestId('track-step-1'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/module/[slug]', params: { slug: 'a' } });

    // L'étape Premium passe par la feuille, puis s'ouvre (bêta) ou mène au code partenaire.
    jest.clearAllMocks();
    await fireEvent.press(screen.getByTestId('track-step-2'));
    expect(router.push).not.toHaveBeenCalled();
    expect(screen.getByText(/^Prix prévu : 5.000 FCFA$/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('premium-continue'));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/module/[slug]', params: { slug: 'b' } });
    await fireEvent.press(screen.getByTestId('premium-redeem'));
    expect(router.push).toHaveBeenCalledWith('/settings/scholarship');
  });
});

describe('Parcours : sans données, ou refus du serveur', () => {
  it.each([
    ['écran Parcours', TrackScreen],
    ['liste des parcours', TrackList],
  ])('%s : chargement, hors ligne sans cache, puis erreur', async (_name, Screen) => {
    mockTracksState = { data: undefined, isPending: true };
    const { rerender } = await render(<Screen />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    mockTracksState = { data: undefined, isPending: true, isPaused: true };
    await rerender(<Screen />);
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    mockTracksState = { data: undefined, isError: true };
    await rerender(<Screen />);
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
  });

  it('parcours inconnu, et liste vide', async () => {
    mockTracksState = { data: [] };
    const { unmount } = await render(<TrackScreen />);
    expect(screen.getByText('Ce parcours est introuvable.')).toBeOnTheScreen();
    await unmount();
    await render(<TrackList />);
    expect(screen.getByText("Aucun parcours pour l'instant.")).toBeOnTheScreen();
  });

  it('dit quand « Suivre » n’a pas été enregistré', async () => {
    mockFollowState = { isError: true };
    await render(<TrackScreen />);
    expect(screen.getByTestId('track-follow-error')).toHaveTextContent(/pas été enregistré/);
  });

  it('dit quand « Me prévenir » n’a pas été enregistré, sur l’étape concernée', async () => {
    mockNotifyState = { isError: true, variables: { itemId: 's3', on: true } };
    await render(<TrackScreen />);
    expect(screen.getByTestId('track-notify-error-3')).toHaveTextContent(/pas été enregistré/);
    expect(screen.queryByTestId('track-follow-error')).toBeNull();
  });
});
