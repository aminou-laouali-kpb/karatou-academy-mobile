/**
 * File hors ligne branchée sur Supabase : ce qu'il advient d'une leçon acceptée,
 * refusée pour de bon, ou dont seules les suites échouent.
 */
import { onlineManager } from '@tanstack/react-query';
import { waitFor } from '@testing-library/react-native';

import { useAuth } from '@/features/auth/store';
import { queryClient } from '@/lib/queryClient';
import { Sentry } from '@/lib/sentry';

import { offlineQueue, purgeUserQueue, syncQueue } from '../queue';
import { MAX_REJECTED, useLessonStore } from '../store';

const mockRpc = jest.fn();
const mockFetchLesson = jest.fn();

jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'sb-test-auth-token',
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: 'u1' } } }, error: null }),
      onAuthStateChange: jest.fn(),
    },
    rpc: (...args: unknown[]) => mockRpc(...args),
    from: () => ({ select: () => ({ eq: () => ({ maybeSingle: () => mockFetchLesson() }) }) }),
  },
}));

const enqueue = (id: string, courseId = 'c1', userId = 'u1', reviewItems = false) =>
  offlineQueue.enqueue({
    id,
    kind: 'lesson_completed',
    userId,
    payload: {
      moduleSlug: 'm',
      courseId,
      lang: 'fr',
      results: {},
      startedAt: '2026-11-23T10:00:00Z',
      completedAt: '2026-11-23T10:10:00Z',
      ...(reviewItems
        ? { reviewItems: [{ itemKey: 'g:1', moduleSlug: 'm', courseId, kind: 'glossary' as const }] }
        : {}),
    },
  });

const rejected = () => useLessonStore.getState().rejected.map((r) => r.id);
const accepted = {
  data: { lesson_status: 'completed', total_xp: 40, xp_gained: 20 },
  error: null,
  status: 200,
};
const mismatch = { data: { lesson_status: 'mismatch', recorded: false }, error: null, status: 200 };

beforeEach(() => {
  mockRpc.mockReset().mockResolvedValue(accepted);
  mockFetchLesson.mockReset().mockResolvedValue({ data: null, error: null });
  jest.mocked(Sentry.captureException).mockReset();
  useLessonStore.getState().reset();
  useAuth.setState({ status: 'signedIn', session: { user: { id: 'u1' } } as never });
  purgeUserQueue('u1');
  purgeUserQueue('u2');
  queryClient.clear();
});
afterAll(() => queryClient.clear());

describe('leçon refusée par le serveur', () => {
  it('est retenue comme refusée et son contenu en cache est rechargé', async () => {
    mockRpc.mockResolvedValue(mismatch);
    mockFetchLesson.mockResolvedValue({ data: { body: { title: 'Nouvelle version' } }, error: null });
    queryClient.setQueryData(['lesson', 'c1', 'fr'], { body: { title: 'Ancienne' }, bodyLang: 'fr' });
    enqueue('a');
    await syncQueue();
    expect(offlineQueue.items()).toEqual([]);
    expect(useLessonStore.getState().rejected).toEqual([{ id: 'a', moduleSlug: 'm', courseId: 'c1' }]);
    expect(useLessonStore.getState().lastResult).toBeNull();
    // Refaire la leçon avec l'ancien contenu donnerait le même refus.
    await waitFor(() => expect(mockFetchLesson).toHaveBeenCalled());
  });

  it('dépubliée avant l’envoi : signalée, au lieu d’être renvoyée sans fin', async () => {
    mockRpc.mockResolvedValue({
      data: null,
      error: { message: 'lesson not found', code: 'P0002' },
      status: 500,
    });
    enqueue('a');
    await syncQueue();
    expect(offlineQueue.items()).toEqual([]);
    expect(rejected()).toEqual(['a']);
  });

  it('quiz réussi sur le téléphone mais pas pour le serveur : le contenu est rechargé', async () => {
    mockRpc.mockResolvedValue({
      data: { lesson_status: 'failed', total_xp: 40, xp_gained: 0 },
      error: null,
      status: 200,
    });
    queryClient.setQueryData(['lesson', 'c1', 'fr'], { body: { title: 'Ancien corrigé' }, bodyLang: 'fr' });
    enqueue('a');
    await syncQueue();
    // La tentative est bien enregistrée : elle n'est pas « refusée ».
    expect(rejected()).toEqual([]);
    expect(useLessonStore.getState().lastResult?.result.status).toBe('failed');
    await waitFor(() => expect(mockFetchLesson).toHaveBeenCalled());
  });

  it('n’est plus à refaire une fois la leçon enregistrée', async () => {
    mockRpc.mockResolvedValueOnce(mismatch);
    enqueue('a');
    await syncQueue();
    enqueue('b');
    await syncQueue();
    expect(rejected()).toEqual([]);
    expect(useLessonStore.getState().lastResult?.attemptId).toBe('b');
  });

  it('une erreur passagère n’est pas un refus', async () => {
    mockRpc.mockResolvedValue({ data: null, error: { message: '503' }, status: 503 });
    enqueue('a');
    await syncQueue();
    expect(rejected()).toEqual([]);
    expect(offlineQueue.items()).toHaveLength(1);
  });

  it('un refus des cartes de révision ne fait pas passer la leçon pour refusée', async () => {
    mockRpc.mockImplementation(async (name: string) =>
      name === 'karatou_record_review'
        ? { data: null, error: { message: 'invalid' }, status: 400 }
        : accepted,
    );
    enqueue('a', 'c1', 'u1', true);
    await syncQueue();
    expect(rejected()).toEqual([]);
    expect(offlineQueue.items()).toEqual([]);
    expect(useLessonStore.getState().lastResult?.attemptId).toBe('a');
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
  });

  it('la liste reste bornée, sans doublon pour une même leçon', () => {
    const { addRejected } = useLessonStore.getState();
    for (let n = 0; n < MAX_REJECTED + 5; n += 1)
      addRejected({ id: `a${n}`, moduleSlug: 'm', courseId: `c${n}` });
    addRejected({ id: 'again', moduleSlug: 'm', courseId: 'c10' });
    expect(rejected()).toHaveLength(MAX_REJECTED);
    expect(rejected().at(-1)).toBe('again');
    expect(rejected()).not.toContain('a10');
  });
});

describe('file et comptes', () => {
  it('purgeUserQueue ne touche que le compte supprimé', () => {
    useAuth.setState({ session: null, status: 'signedOut' });
    enqueue('a', 'c1', 'u1');
    enqueue('b', 'c1', 'u2');
    purgeUserQueue('u1');
    expect(offlineQueue.items().map((i) => i.id)).toEqual(['b']);
  });

  it('syncQueue ne rejette jamais, même si l’envoi casse', async () => {
    const flush = jest.spyOn(offlineQueue, 'flush').mockRejectedValue(new Error('disk full'));
    await expect(syncQueue()).resolves.toBeUndefined();
    expect(Sentry.captureException).toHaveBeenCalledTimes(1);
    flush.mockRestore();
  });
});

it('hors ligne, un nouvel essai déjà dû n’arme pas de minuteur en boucle', async () => {
  mockRpc.mockResolvedValue({ data: null, error: { message: '503' }, status: 503 });
  enqueue('a');
  await syncQueue();
  jest.useFakeTimers({ now: Date.now() + 3_600_000 });
  onlineManager.setOnline(false);
  await syncQueue();
  expect(jest.getTimerCount()).toBe(0);
  jest.useRealTimers();
  onlineManager.setOnline(true);
});
