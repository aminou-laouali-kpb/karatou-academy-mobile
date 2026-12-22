/** Mode Kids : le catalogue, les parcours et les révisions ne montrent que les cours pour enfants. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';

import { useCatalog } from '@/features/catalog/api';
import type { Catalog } from '@/features/catalog/types';
import { useReviewsDue } from '@/features/review/api';
import { useTracks } from '@/features/tracks/api';

import { hasLesson, kidsCatalog, kidsLast } from '../catalog';
import { useKidsMode } from '../store';

const mockIn = jest.fn();
jest.mock('@/lib/supabase', () => {
  const module = (id: string, rubrique: string | null) => ({
    id,
    slug: id,
    rubrique_id: rubrique,
    title: id,
    level: 'Débutant',
    display_order: 1,
    status: 'published',
    translations: {},
    intro_video: {},
    karatou_courses: [{ id: `${id}-1`, title: 'L', status: 'published', display_order: 1, translations: {} }],
  });
  const tables: Record<string, unknown[]> = {
    karatou_modules: [module('adulte', 'r1'), module('enfant', 'r2'), module('orphelin', null)],
    karatou_rubriques: [
      { id: 'r1', slug: 'ai-data', name: 'IA', icon: '', color: '' },
      { id: 'r2', slug: 'karatou-kids', name: 'Karatou Kids', icon: '', color: '' },
    ],
    karatou_tracks: [
      { id: 't1', slug: 'metier', title: 'Métier', goals: [], translations: {}, karatou_track_items: [] },
    ],
  };
  const from = (table: string) => {
    const query: Record<string, unknown> = {
      then: (ok: (v: unknown) => unknown) =>
        Promise.resolve({ data: tables[table] ?? [], count: 2, error: null }).then(ok),
    };
    for (const name of ['select', 'eq', 'order', 'lte', 'limit']) query[name] = () => query;
    query.in = (...args: unknown[]) => {
      mockIn(table, ...args);
      return query;
    };
    return query;
  };
  return { supabase: { from } };
});
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/features/auth/store', () => ({
  useAuth: (pick: (s: unknown) => unknown) => pick({ session: { user: { id: 'u1' } } }),
}));

const run = <T,>(hook: () => T) => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  return renderHook(hook, {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
};
const kidsMode = (on: boolean) => useKidsMode.getState().setEnabled(on);

beforeEach(() => mockIn.mockClear());
afterEach(() => kidsMode(false));

it('kidsCatalog : sans rubrique Kids publiée, rien (un cours sans rubrique n’est pas montré)', () => {
  const catalog = {
    rubriques: [{ id: 'r1', slug: 'ai-data' }],
    modules: [
      { slug: 'a', rubriqueId: 'r1', lessons: [{ id: 'a1' }] },
      { slug: 'b', rubriqueId: null, lessons: [] },
    ],
  } as unknown as Catalog;
  expect(kidsCatalog(catalog)).toEqual({ rubriques: [], modules: [] });
  expect(hasLesson(catalog, 'a', 'a1')).toBe(true);
  // Le bon numéro de leçon dans un autre module ne suffit pas.
  expect(hasLesson(catalog, 'b', 'a1')).toBe(false);
});

it('kidsLast : pour un adulte, les cours pour enfants après les autres', () => {
  const modules = [
    { slug: 'enfant', rubriqueId: 'r2' },
    { slug: 'adulte', rubriqueId: 'r1' },
  ] as Catalog['modules'];
  const rubriques = [{ id: 'r2', slug: 'karatou-kids' }] as Catalog['rubriques'];
  expect(kidsLast(modules, rubriques).map((m) => m.slug)).toEqual(['adulte', 'enfant']);
  expect(kidsLast(modules, [])).toBe(modules);
});

it('useCatalog : tout pour un adulte, seulement Karatou Kids en mode Kids', async () => {
  const adult = await run(() => useCatalog());
  await waitFor(() => expect(adult.result.current.data?.modules).toHaveLength(3));
  kidsMode(true);
  const kids = await run(() => useCatalog());
  await waitFor(() => expect(kids.result.current.data?.modules.map((m) => m.slug)).toEqual(['enfant']));
});

it('useTracks : aucun parcours de métier en mode Kids', async () => {
  const adult = await run(() => useTracks());
  await waitFor(() => expect(adult.result.current.data).toHaveLength(1));
  kidsMode(true);
  const kids = await run(() => useTracks());
  await waitFor(() => expect(kids.result.current.data).toEqual([]));
});

it('useReviewsDue : en mode Kids, ne compte que les cartes des cours pour enfants', async () => {
  const home = { reviewsDue: 7, streak: { today: '2026-12-22' } } as Parameters<typeof useReviewsDue>[0];
  const adult = await run(() => useReviewsDue(home));
  expect(adult.result.current).toBe(7);
  kidsMode(true);
  const kids = await run(() => useReviewsDue(home));
  await waitFor(() => expect(kids.result.current).toBe(2));
  expect(mockIn).toHaveBeenCalledWith('karatou_review_items', 'module_slug', ['enfant']);
});
