import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';

import { useFollowTrack, useToggleNotify } from '../api';

const mockRefuse = () => Promise.resolve({ error: { message: 'network' } });
jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      upsert: () => mockRefuse(),
      insert: () => mockRefuse(),
      delete: () => ({ eq: mockRefuse }),
    }),
  },
}));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/features/auth/store', () => ({
  useAuth: (pick: (s: unknown) => unknown) => pick({ session: { user: { id: 'u1' } } }),
}));

const setup = () => {
  const qc = new QueryClient({
    defaultOptions: { queries: { gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={qc}>{children}</QueryClientProvider>
  );
  return { qc, wrapper };
};

describe('Suivre un parcours : annulation quand le serveur refuse', () => {
  it('revient à la liste d’avant', async () => {
    const { qc, wrapper } = setup();
    qc.setQueryData(['track-enrollments', 'u1'], ['t1']);
    const { result } = await renderHook(() => useFollowTrack(), { wrapper });
    await act(async () => result.current.mutate({ trackId: 't2', follow: true }));
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(qc.getQueryData(['track-enrollments', 'u1'])).toEqual(['t1']);
  });

  it('sans rien en cache, ne laisse pas croire que c’est fait', async () => {
    const { qc, wrapper } = setup();
    const { result } = await renderHook(() => ({ follow: useFollowTrack(), notify: useToggleNotify() }), {
      wrapper,
    });
    await act(async () => {
      result.current.follow.mutate({ trackId: 't2', follow: true });
      result.current.notify.mutate({ itemId: 's3', on: true });
    });
    await waitFor(() => expect(result.current.follow.isError && result.current.notify.isError).toBe(true));
    expect(qc.getQueryData(['track-enrollments', 'u1'])).toBeUndefined();
    expect(qc.getQueryData(['notify-me', 'u1'])).toBeUndefined();
  });
});
