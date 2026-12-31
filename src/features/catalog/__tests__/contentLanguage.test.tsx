import { fireEvent, render, screen } from '@testing-library/react-native';

import HomeScreen from '../../../../app/(tabs)/home';
import ModuleScreen from '../../../../app/module/[slug]';
import i18n from '@/i18n';

import { toCatalog, type CourseRow, type ModuleRow } from '../localize';

/** Un module écrit seulement en français (ou en partie), ouvert par un apprenant haoussa. */

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ slug: 'm' }),
}));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(),
  impactAsync: jest.fn(),
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/components/SyncStatus', () => ({ SyncStatus: () => null }));
jest.mock('@/features/catalog/components/IntroVideo', () => ({ IntroVideo: () => null }));
jest.mock('@/features/downloads/components/DownloadButton', () => ({ DownloadButton: () => null }));
jest.mock('@/features/tracks/components/HomeTrackCard', () => ({ HomeTrackCard: () => null }));
jest.mock('@/features/gamification/api', () => ({ useLearnerHome: () => ({ data: undefined }) }));
jest.mock('@/features/review/api', () => ({
  useReviewsDue: (home?: { reviewsDue: number }) => home?.reviewsDue ?? 0,
}));
jest.mock('@/features/profile/api', () => ({ useProfile: () => ({ data: undefined }) }));
jest.mock('@/features/certificates/api', () => ({ useCertificates: () => ({ data: [] }) }));

const course = (id: string, order: number, lang: 'fr' | 'ha'): CourseRow => ({
  id,
  title: `Leçon ${id}`,
  description: '',
  duration: '5 min',
  display_order: order,
  status: 'published',
  translations: {},
  body_fr: lang === 'fr' ? 'x' : null,
  body_en: null,
  body_ha: lang === 'ha' ? 'x' : null,
  video_fr: null,
  video_en: null,
  video_ha: null,
});
const catalogOf = (langs: ('fr' | 'ha')[]) => {
  const row: ModuleRow = {
    id: 'id-m',
    slug: 'm',
    rubrique_id: null,
    title: 'Module m',
    subtitle: '',
    description: '',
    emoji: '📱',
    color: 'from-blue-800 to-blue-600',
    duration: '30 min',
    level: 'Débutant',
    is_free: true,
    display_order: 1,
    intro_video: {},
    translations: {},
    karatou_courses: langs.map((lang, i) => course(`c${i + 1}`, i + 1, lang)),
  };
  return toCatalog([row], [], 'ha');
};
let mockCatalog = catalogOf(['fr']);
jest.mock('@/features/catalog/api', () => ({
  useCatalog: () => ({ data: mockCatalog, isPending: false, isError: false, refetch: jest.fn() }),
  useProgress: () => ({ data: [] }),
}));

beforeAll(() => i18n.changeLanguage('ha'));
afterAll(() => i18n.changeLanguage('fr'));

describe.each([
  ['Accueil', HomeScreen],
  ['Écran du module', ModuleScreen],
])('%s : langue du cours', (_name, Screen) => {
  it('prévient quand le module n’est pas dans la langue choisie', async () => {
    mockCatalog = catalogOf(['fr']);
    await render(<Screen />);
    expect(screen.getByTestId('module-content-lang')).toHaveTextContent(/Da Faransanci$/);
  });

  it('dit « en partie » quand la plupart des leçons sont dans sa langue', async () => {
    mockCatalog = catalogOf(['ha', 'ha', 'fr']);
    await render(<Screen />);
    expect(screen.getByTestId('module-content-lang')).toHaveTextContent(/Wani ɓangare da Faransanci$/);
  });

  it('ne dit rien quand tout est dans sa langue', async () => {
    mockCatalog = catalogOf(['ha', 'ha']);
    await render(<Screen />);
    expect(screen.queryByTestId('module-content-lang')).toBeNull();
  });
});

it('l’accueil le dit aussi au lecteur d’écran', async () => {
  mockCatalog = catalogOf(['fr']);
  await render(<HomeScreen />);
  expect(screen.getByRole('button', { name: 'Module m, Leçon c1, Da Faransanci' })).toBeOnTheScreen();
});

it('la feuille d’une leçon annonce sa langue, seulement si ce n’est pas la sienne', async () => {
  mockCatalog = catalogOf(['ha', 'ha', 'fr']);
  await render(<ModuleScreen />);
  await fireEvent.press(screen.getByTestId('path-node-1'));
  expect(screen.queryByText(/^🗣️ Da/)).toBeNull();
  await fireEvent.press(screen.getByTestId('path-node-3'));
  expect(screen.getByText('🗣️ Da Faransanci')).toBeOnTheScreen();
});
