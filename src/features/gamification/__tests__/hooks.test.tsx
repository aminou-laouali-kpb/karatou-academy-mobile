import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useAuth } from '@/features/auth/store';
import { offlineQueue, purgeUserQueue } from '@/features/lesson/queue';
import { SYNCED_BEFORE_UPDATE, useOnboarding } from '@/features/onboarding/store';

import { learnerHomeKey, useLearnerHome, useSyncLearningPrefs } from '../api';
import { parseLearnerHome } from '../model';

const mockRpc = jest.fn();
jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'sb-test-auth-token',
  supabase: {
    auth: { getSession: jest.fn(), onAuthStateChange: jest.fn() },
    rpc: (...args: unknown[]) => mockRpc(...args),
  },
}));
jest.mock('expo-localization', () => ({
  getCalendars: () => [{ timeZone: 'Africa/Niamey' }],
  getLocales: () => [{ languageCode: 'fr' }],
}));

const signIn = (id: string | null) =>
  useAuth.setState({
    status: id ? 'signedIn' : 'signedOut',
    session: id ? ({ user: { id } } as never) : null,
  });

let client: QueryClient;
const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);

beforeEach(() => {
  client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  mockRpc.mockReset();
  useOnboarding.getState().reset();
  purgeUserQueue('u1');
});
afterEach(() => client.clear());

describe('useLearnerHome', () => {
  const HOUR = 3600 * 1000;
  const home = parseLearnerHome({
    stats: { total_xp: 180, daily_goal_xp: 60, timezone: 'Africa/Niamey' },
    streak: {
      status: 'active',
      current: 4,
      longest: 9,
      freezes: 0,
      today: '2026-11-30',
      last_active_date: '2026-11-30',
    },
    daily_goal: { target: 60, earned: 60, reached: true },
  })!;

  it('ne montre jamais l’objectif d’hier comme atteint aujourd’hui, même hors ligne', async () => {
    // Hors ligne : la requête échoue, le cache d'avant-hier reste affiché.
    mockRpc.mockResolvedValue({ data: null, error: new Error('Network request failed') });
    signIn('u1');
    const receivedAt = Date.now() - 48 * HOUR;
    client.setQueryData(learnerHomeKey('u1'), home, { updatedAt: receivedAt });
    const { result } = await renderHook(() => useLearnerHome(), { wrapper });
    expect(result.current.data?.dailyGoal).toEqual({ earned: 0, target: 60, reached: false });
    expect(result.current.data?.streak).toMatchObject({ status: 'broken', current: 0, today: '2026-12-02' });
    expect(result.current.data?.totalXp).toBe(180);

    // Une leçon finie hors ligne, pas encore envoyée, compte pour la série.
    await act(async () =>
      offlineQueue.enqueue({
        id: 'a',
        kind: 'lesson_completed',
        userId: 'u1',
        payload: {
          moduleSlug: 'm',
          courseId: 'c',
          lang: 'fr',
          results: {},
          startedAt: new Date().toISOString(),
          completedAt: new Date().toISOString(),
        },
      }),
    );
    expect(result.current.data?.streak).toMatchObject({ status: 'active', current: 1 });
  });
});

describe('useSyncLearningPrefs', () => {
  const prefsOf = (call: number) =>
    (mockRpc.mock.calls[call] as [string, { prefs: Record<string, unknown> }])[1].prefs;

  beforeEach(() => mockRpc.mockResolvedValue({ data: null, error: null }));

  it('chaque compte du téléphone reçoit ses réponses et le fuseau, une seule fois', async () => {
    useOnboarding.getState().setAnswer('dailyGoalXp', 60);
    useOnboarding.getState().complete();
    signIn('u1');
    const { rerender } = await renderHook(() => useSyncLearningPrefs(), { wrapper });
    await waitFor(() => expect(useOnboarding.getState().syncedFor).toBe('u1'));
    expect(prefsOf(0)).toMatchObject({ timezone: 'Africa/Niamey', daily_goal_xp: 60 });
    await rerender({});
    expect(mockRpc).toHaveBeenCalledTimes(1);

    // Second compte, après un nouvel onboarding.
    await act(async () => {
      signIn(null);
      useOnboarding.getState().setAnswer('dailyGoalXp', 30);
      useOnboarding.getState().complete();
    });
    await act(async () => signIn('u2'));
    await waitFor(() => expect(useOnboarding.getState().syncedFor).toBe('u2'));
    expect(mockRpc).toHaveBeenCalledTimes(2);
    expect(prefsOf(1)).toMatchObject({ timezone: 'Africa/Niamey', daily_goal_xp: 30 });
  });

  it('réponses déjà envoyées avant la mise à jour : seul le fuseau repart', async () => {
    useOnboarding.setState({
      answers: { dailyGoalXp: 60 },
      completedAt: '2026-11-01T00:00:00Z',
      syncedFor: SYNCED_BEFORE_UPDATE,
    });
    signIn('u1');
    await renderHook(() => useSyncLearningPrefs(), { wrapper });
    await waitFor(() => expect(useOnboarding.getState().syncedFor).toBe('u1'));
    expect(prefsOf(0)).toEqual({ timezone: 'Africa/Niamey' });
  });
});
