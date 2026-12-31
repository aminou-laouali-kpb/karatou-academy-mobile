import { act, fireEvent, render, screen } from '@testing-library/react-native';

import LearnScreen from '../../../../app/(tabs)/learn';
import { useKidsMode } from '@/features/kids/store';
import i18n from '@/i18n';
import { track } from '@/lib/analytics';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/features/tracks/components/TrackList', () => ({ TrackList: () => null }));

// Trois modules : vidéos en français et en haoussa, vidéos en français seulement, texte sans vidéo.
// `mockState` remplace le résultat de la requête (chargement, hors ligne, erreur).
let mockState: object | null = null;
jest.mock('@/features/catalog/api', () => {
  const { toCatalog } = jest.requireActual<typeof import('../localize')>('../localize');
  const i18next = jest.requireActual<typeof import('@/i18n')>('@/i18n').default;
  const url = (id: string) => `https://www.youtube.com/embed/${id}`;
  const course = (id: string, video: Record<string, string> | null) => ({
    id,
    title: `Leçon ${id}`,
    description: '',
    duration: '5 min',
    display_order: 1,
    status: 'published',
    translations: {},
    body_fr: 'Titre',
    body_en: 'Title',
    body_ha: 'Take',
    video_fr: video,
    video_en: video,
    video_ha: video,
  });
  const moduleRow = (
    slug: string,
    order: number,
    video: Record<string, string> | null,
    level = 'Débutant',
    lessons = 1,
  ) => ({
    id: `id-${slug}`,
    slug,
    rubrique_id: null,
    title: `Module ${slug}`,
    subtitle: '',
    description: '',
    emoji: '📱',
    color: 'from-blue-800 to-blue-600',
    duration: '30 min',
    level,
    is_free: true,
    display_order: order,
    intro_video: {},
    translations: {},
    karatou_courses: Array.from({ length: lessons }, (_, i) => course(`${slug}-${i + 1}`, video)),
  });
  const rows = [
    moduleRow('fr-seul', 1, { fr: url('frfrfrfrfr1') }),
    moduleRow('fr-ha', 2, { fr: url('frfrfrfrfr1'), ha: url('hahahahaha1') }, 'Débutant', 3),
    moduleRow('texte', 3, null, 'Intermédiaire'),
  ];
  const cache = new Map<string, unknown>();
  return {
    useCatalog: () => {
      const lang = i18next.language === 'dje' ? 'fr' : (i18next.language as 'fr' | 'en' | 'ha');
      if (!cache.has(lang)) cache.set(lang, toCatalog(rows, [], lang));
      return {
        data: cache.get(lang),
        isPending: false,
        isError: false,
        isRefetching: false,
        refetch: jest.fn(),
        ...mockState,
      };
    },
    useProgress: () => ({ data: undefined }),
  };
});

const shown = (slug: string) => screen.queryByText(`Module ${slug}`) !== null;

async function open(lang: 'fr' | 'en' | 'ha' | 'dje') {
  await i18n.changeLanguage(lang);
  await render(<LearnScreen />);
  // L'écran s'ouvre sur les parcours : ces tests portent sur le catalogue.
  const courses = screen.queryByRole('tab', { name: i18n.t('tracks.tabCourses') });
  if (courses) await fireEvent.press(courses);
}

beforeEach(() => {
  mockState = null;
  jest.mocked(track).mockClear();
});
afterEach(() => useKidsMode.getState().setEnabled(false));
afterAll(() => i18n.changeLanguage('fr'));

it('s’ouvre sur les parcours, et sur les cours en zarma (leçon pilote)', async () => {
  await i18n.changeLanguage('fr');
  await render(<LearnScreen />);
  expect(screen.getByRole('tab', { name: 'Parcours', selected: true })).toBeOnTheScreen();
  await act(() => i18n.changeLanguage('dje'));
  expect(screen.getByTestId('zarma-pilot-card')).toBeOnTheScreen();
});

describe('Écran Apprendre en mode Kids', () => {
  it('liste simple : ni filtres, ni parcours, tous les cours dépliés même sans vidéo', async () => {
    useKidsMode.getState().setEnabled(true);
    await open('ha');
    expect([shown('fr-ha'), shown('fr-seul'), shown('texte')]).toEqual([true, true, true]);
    expect(screen.queryByTestId('catalog-filters')).toBeNull();
    expect(screen.queryByText(i18n.t('tracks.tabTracks'))).toBeNull();
  });

  it('un choix fait avant (onglet Parcours) ne laisse pas un écran vide', async () => {
    await open('fr');
    await fireEvent.press(screen.getByRole('tab', { name: 'Parcours' }));
    expect(shown('fr-ha')).toBe(false);
    await act(() => useKidsMode.getState().setEnabled(true));
    expect(shown('fr-ha')).toBe(true);
  });

  it('en zarma, pas de leçon pilote pour adultes', async () => {
    await open('dje');
    expect(screen.queryByTestId('zarma-pilot-card')).not.toBeNull();
    await act(() => useKidsMode.getState().setEnabled(true));
    expect(screen.queryByTestId('zarma-pilot-card')).toBeNull();
  });
});

describe('Écran Apprendre : cours dans ma langue d’abord', () => {
  it('en haoussa, ne montre que les cours avec vidéos en haoussa, les autres à un geste', async () => {
    await open('ha');
    expect(screen.getByText('Darussa masu bidiyo da Hausa')).toBeOnTheScreen();
    expect([shown('fr-ha'), shown('fr-seul'), shown('texte')]).toEqual([true, false, false]);

    const others = screen.getByTestId('catalog-section-otherLanguages');
    expect(others).toBeCollapsed();
    await fireEvent.press(others);
    expect(shown('fr-seul')).toBe(true);
    // Sa vidéo n'existe qu'en français : elle ne sera pas jouée, la carte dit « sans vidéo ».
    expect(screen.queryByText(/Bidiyo da Faransanci/)).toBeNull();
    expect(screen.getAllByText(/Babu bidiyo/)).toHaveLength(1);
    expect(track).toHaveBeenCalledWith('catalog_section_opened', {
      section: 'otherLanguages',
      language: 'ha',
    });

    await fireEvent.press(screen.getByTestId('catalog-section-noVideo'));
    expect(shown('texte')).toBe(true);
    expect(screen.getAllByText(/Babu bidiyo/).length).toBeGreaterThan(1);
  });

  it('en français, garde les cours en français et replie le reste', async () => {
    await open('fr');
    expect(screen.getByText('Cours avec vidéos en français')).toBeOnTheScreen();
    expect([shown('fr-seul'), shown('fr-ha'), shown('texte')]).toEqual([true, true, false]);
    expect(screen.queryByTestId('catalog-section-otherLanguages')).toBeNull();
    expect(screen.getByRole('button', { name: 'Cours sans vidéo, 1' })).toBeOnTheScreen();
  });

  it('n’annonce un certificat qu’à partir de 3 leçons', async () => {
    await open('fr');
    expect([shown('fr-seul'), shown('fr-ha')]).toEqual([true, true]);
    expect(screen.getAllByTestId('module-certifying')).toHaveLength(1);
  });

  it('en anglais, sans aucune vidéo en anglais, montre d’emblée les autres cours', async () => {
    await open('en');
    expect(screen.getByText(/No courses with videos in English yet/)).toBeOnTheScreen();
    expect([shown('fr-seul'), shown('fr-ha'), shown('texte')]).toEqual([true, true, true]);
    expect(screen.getByTestId('catalog-section-otherLanguages')).toBeExpanded();
  });
});

describe('Écran Apprendre : filtres', () => {
  it('« Toutes les langues » montre tout, et le bouton compte les filtres actifs', async () => {
    await open('ha');
    await fireEvent.press(screen.getByRole('button', { name: 'Duk harsuna' }));
    expect([shown('fr-seul'), shown('fr-ha'), shown('texte')]).toEqual([true, true, true]);
    expect(screen.queryByTestId('catalog-section-otherLanguages')).toBeNull();
    expect(track).toHaveBeenCalledWith('catalog_filtered', { filter: 'video', value: 'all' });
    expect(screen.getByTestId('catalog-filters')).toHaveAccessibleName('Tace darussa, Tacewa 1 na aiki');

    await fireEvent.press(screen.getByTestId('filters-reset'));
    expect([shown('fr-ha'), shown('fr-seul')]).toEqual([true, false]);
  });

  it('choisit une autre langue de vidéo que celle de l’app', async () => {
    await open('ha');
    await fireEvent.press(screen.getByRole('button', { name: 'Français' }));
    expect(screen.getByText('Darussa masu bidiyo da Faransanci')).toBeOnTheScreen();
    expect([shown('fr-seul'), shown('fr-ha'), shown('texte')]).toEqual([true, true, false]);
  });

  it('filtre par niveau et explique une liste vide dans la langue', async () => {
    await open('fr');
    await fireEvent.press(screen.getByRole('button', { name: 'Intermédiaire' }));
    expect(screen.getByText(/Aucun cours avec vidéos en français pour ces filtres/)).toBeOnTheScreen();
    expect([shown('fr-seul'), shown('fr-ha'), shown('texte')]).toEqual([false, false, true]);
    expect(screen.getByRole('button', { name: 'Voir 1 cours' })).toBeOnTheScreen();
  });

  it('propose de réinitialiser quand aucun cours ne correspond', async () => {
    await open('fr');
    await fireEvent.press(screen.getByRole('button', { name: 'Terminés' }));
    expect(screen.getByText('Aucun cours ne correspond à ces filtres.')).toBeOnTheScreen();
    expect([shown('fr-seul'), shown('fr-ha'), shown('texte')]).toEqual([false, false, false]);
  });
});

describe('Écran Apprendre : sans catalogue', () => {
  const PENDING = { data: undefined, isPending: true };
  const STATES = [
    ['chargement', PENDING],
    ['hors ligne sans cache', { ...PENDING, isPaused: true }],
    ['erreur', { data: undefined, isError: true }],
    ['catalogue chargé', null],
  ] as const;

  it.each(STATES)('en zarma, la leçon pilote reste visible : %s', async (_name, state) => {
    mockState = state;
    await open('dje');
    expect(screen.getByTestId('zarma-pilot-card')).toBeOnTheScreen();
  });

  it('dans les autres langues, pas de carte pilote ; hors ligne et erreur sont dits', async () => {
    mockState = { ...PENDING, isPaused: true };
    await open('fr');
    expect(screen.queryByTestId('zarma-pilot-card')).toBeNull();
    expect(screen.getByTestId('pending-offline')).toBeOnTheScreen();
    mockState = { data: undefined, isError: true };
    await screen.rerender(<LearnScreen />);
    expect(screen.getByRole('button', { name: 'Réessayer' })).toBeOnTheScreen();
  });
});
