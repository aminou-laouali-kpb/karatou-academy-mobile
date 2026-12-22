/** Leçon ouverte hors ligne alors qu'elle n'est sur le téléphone que dans une autre langue. */
import { onlineManager, QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';

import LessonPlayerScreen from '../../../../app/lesson/[moduleSlug]/[courseId]';
import { useKidsMode } from '@/features/kids/store';
import i18n from '@/i18n';

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useLocalSearchParams: () => ({ moduleSlug: 'ia', courseId: 'l1' }),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/network', () => ({ useIsOffline: () => true }));
const mockPlayer = jest.fn();
jest.mock('@/components/lesson/LessonPlayer', () => ({
  Shell: ({ children }: { children: React.ReactNode }) => children,
  Player: (props: object) => {
    mockPlayer(props);
    return null;
  },
}));

const cached = (entries: Record<string, string>) => {
  const client = new QueryClient({
    defaultOptions: { queries: { networkMode: 'offlineFirst', retry: false } },
  });
  for (const [key, bodyLang] of Object.entries(entries))
    client.setQueryData(['lesson', 'l1', key], { body: { title: bodyLang }, bodyLang });
  return client;
};
const open = (client: QueryClient) =>
  render(
    <QueryClientProvider client={client}>
      <LessonPlayerScreen />
    </QueryClientProvider>,
  );

beforeAll(async () => {
  await i18n.changeLanguage('ha');
  onlineManager.setOnline(false);
});
beforeEach(() => mockPlayer.mockClear());
afterAll(async () => {
  onlineManager.setOnline(true);
  await i18n.changeLanguage('fr');
});

it('propose la langue déjà téléchargée, une seule fois, puis l’ouvre', async () => {
  // La clé « en » contient le repli français : même texte, un seul bouton.
  await open(cached({ fr: 'fr', en: 'fr' }));
  expect(await screen.findByRole('button', { name: 'Buɗe da Faransanci' })).toBeOnTheScreen();
  expect(screen.queryByTestId('lesson-open-en')).toBeNull();
  await fireEvent.press(screen.getByTestId('lesson-open-fr'));
  expect(mockPlayer).toHaveBeenLastCalledWith(expect.objectContaining({ lang: 'fr', bodyLang: 'fr' }));
});

it('rien sur le téléphone : le dit, sans bouton', async () => {
  await open(cached({}));
  expect(await screen.findByText(i18n.t('lesson.offlineTitle'))).toBeOnTheScreen();
  expect(screen.queryByTestId(/lesson-open-/)).toBeNull();
});

describe('mode Kids', () => {
  const rows = (rubriqueSlug: string) => ({
    rubriques: [{ id: 'r1', slug: rubriqueSlug, name: 'R', icon: '', color: '' }],
    modules: [
      {
        id: 'm1',
        slug: 'ia',
        rubrique_id: 'r1',
        title: 'M',
        level: 'Débutant',
        translations: {},
        intro_video: {},
        karatou_courses: [{ id: 'l1', title: 'L', status: 'published', display_order: 1, translations: {} }],
      },
    ],
  });
  const withCatalog = (slug?: string) => {
    const client = cached({ ha: 'ha' });
    if (slug) client.setQueryData(['catalog', 2], rows(slug));
    return client;
  };
  beforeEach(() => useKidsMode.getState().setEnabled(true));
  afterEach(() => useKidsMode.getState().setEnabled(false));

  it('n’ouvre pas une leçon pour adultes, même déjà téléchargée', async () => {
    await open(withCatalog('ai-data'));
    expect(screen.getByTestId('lesson-not-for-kids')).toBeOnTheScreen();
    expect(mockPlayer).not.toHaveBeenCalled();
  });

  it('ouvre une leçon pour enfants', async () => {
    await open(withCatalog('karatou-kids'));
    expect(mockPlayer).toHaveBeenCalled();
  });

  it('sans catalogue hors ligne : dans le doute, n’ouvre pas', async () => {
    await open(withCatalog());
    expect(await screen.findByTestId('lesson-not-for-kids')).toBeOnTheScreen();
    expect(mockPlayer).not.toHaveBeenCalled();
  });
});
