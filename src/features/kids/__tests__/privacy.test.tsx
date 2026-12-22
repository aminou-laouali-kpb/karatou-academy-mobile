import { act, renderHook } from '@testing-library/react-native';

import { HIDE_DELAYS_MS, useKidsPrivacy } from '../privacy';
import { useKidsMode } from '../store';

/** Serveur simulé : `mockVisible` par compte, et un envoi qui réussit ou non. */
let mockUserId = 'enfant-1';
let mockVisible: Record<string, boolean>;
let mockOffline = false;
let mockFails = false;
const mockSend = jest.fn();

jest.mock('@/lib/network', () => ({ useIsOffline: () => mockOffline }));
jest.mock('@/features/auth/store', () => ({
  useAuth: (pick: (s: unknown) => unknown) => pick({ session: { user: { id: mockUserId } } }),
}));
jest.mock('@/features/gamification/api', () => {
  const { useReducer } = jest.requireActual<typeof import('react')>('react');
  let update: () => void = () => undefined;
  // Comme la vraie mutation : valeur optimiste, puis retour en arrière si l'envoi échoue.
  const mutate = (visible: boolean, options?: { onError?: () => void }) => {
    const userId = mockUserId;
    mockSend(userId, visible);
    mockVisible[userId] = visible;
    update();
    void Promise.resolve().then(() => {
      if (mockFails) {
        mockVisible[userId] = true;
        options?.onError?.();
      }
      update();
    });
  };
  return {
    useLeaderboardVisibility: () => ({ data: mockVisible[mockUserId] }),
    useSetLeaderboardVisibility: () => {
      update = useReducer((n: number) => n + 1, 0)[1];
      return { mutate, isPending: false };
    },
  };
});

const wait = (ms: number) => act(async () => jest.advanceTimersByTimeAsync(ms));

beforeEach(() => {
  jest.useFakeTimers();
  mockSend.mockClear();
  mockUserId = 'enfant-1';
  mockVisible = { 'enfant-1': true, 'enfant-2': true };
  mockOffline = false;
  mockFails = false;
  useKidsMode.getState().setEnabled(true);
});
afterEach(() => {
  jest.useRealTimers();
  useKidsMode.getState().setEnabled(false);
});

describe('useKidsPrivacy', () => {
  it('retire l’enfant des classements, une seule fois si l’envoi réussit', async () => {
    await renderHook(() => useKidsPrivacy());
    await wait(600_000);
    expect(mockSend.mock.calls).toEqual([['enfant-1', false]]);
  });

  it('réessaie après un échec, de plus en plus tard, puis s’arrête', async () => {
    mockFails = true;
    await renderHook(() => useKidsPrivacy());
    await wait(1);
    expect(mockSend).toHaveBeenCalledTimes(1);
    await wait(4_000);
    expect(mockSend).toHaveBeenCalledTimes(1);
    await wait(1_000);
    expect(mockSend).toHaveBeenCalledTimes(2);
    for (let i = 0; i < 20; i += 1) await wait(120_000);
    expect(mockSend).toHaveBeenCalledTimes(HIDE_DELAYS_MS.length);
  });

  it('reprend au retour du réseau', async () => {
    mockFails = true;
    const { rerender } = await renderHook(() => useKidsPrivacy());
    for (let i = 0; i < 20; i += 1) await wait(120_000);
    mockSend.mockClear();
    mockOffline = true;
    await rerender(undefined);
    await wait(60_000);
    expect(mockSend).not.toHaveBeenCalled();
    mockOffline = false;
    mockFails = false;
    await rerender(undefined);
    await wait(1);
    expect(mockSend).toHaveBeenCalledTimes(1);
    expect(mockVisible['enfant-1']).toBe(false);
  });

  it('recommence pour un autre compte sur le même téléphone', async () => {
    const { rerender } = await renderHook(() => useKidsPrivacy());
    await wait(1);
    mockUserId = 'enfant-2';
    await rerender(undefined);
    await wait(1);
    expect(mockSend.mock.calls).toEqual([
      ['enfant-1', false],
      ['enfant-2', false],
    ]);
  });

  it('ne touche à rien hors mode Kids', async () => {
    useKidsMode.getState().setEnabled(false);
    await renderHook(() => useKidsPrivacy());
    await wait(600_000);
    expect(mockSend).not.toHaveBeenCalled();
  });
});
