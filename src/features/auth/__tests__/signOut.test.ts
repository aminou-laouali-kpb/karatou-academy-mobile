/**
 * Déconnexion : elle finit en 3 s au plus et ferme toujours la session du téléphone,
 * même quand le serveur ne répond pas. Un jeton push non retiré est repris plus tard.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import { onlineManager } from '@tanstack/react-query';
import * as Notifications from 'expo-notifications';

import { forgetPushToken, rememberPushToken, startPushTokenCleanup } from '@/features/notifications/push';
import { storage } from '@/lib/storage';

import { signOut } from '../service';
import { useAuth } from '../store';

const mockRpc = jest.fn();
const mockAbortSignal = jest.fn();
const mockGetSession = jest.fn();
const mockRevoke = jest.fn();
const mockLocalSignOut = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), removeItem: jest.fn(() => Promise.resolve()) },
}));
jest.mock('expo-notifications', () => ({
  AndroidImportance: { DEFAULT: 3 },
  setAutoServerRegistrationEnabledAsync: jest.fn(() => Promise.resolve()),
  unregisterForNotificationsAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-apple-authentication', () => ({}));
jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'sb-test-auth-token',
  supabase: {
    rpc: (...args: unknown[]) => {
      mockRpc(...args);
      return { abortSignal: mockAbortSignal };
    },
    auth: {
      getSession: () => mockGetSession(),
      signOut: (options: unknown) => mockLocalSignOut(options),
      admin: { signOut: (jwt: string) => mockRevoke(jwt) },
    },
  },
}));

const never = () => new Promise<never>(() => undefined);
const session = { access_token: 'jwt', user: { id: 'u1' } } as unknown as NonNullable<
  ReturnType<typeof useAuth.getState>['session']
>;
const TOKEN = 'ExponentPushToken[x]';
const pending = () => storage.getString('push.removal-pending');
const closeLocally = () => {
  useAuth.setState({ session: null, status: 'signedOut' });
  return Promise.resolve({ error: null });
};
const flush = async () => {
  for (let i = 0; i < 20; i += 1) await Promise.resolve();
};

startPushTokenCleanup();

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  useAuth.setState({ session, status: 'signedIn' });
  rememberPushToken(TOKEN);
  mockAbortSignal.mockResolvedValue({ error: null });
  mockGetSession.mockResolvedValue({ data: { session } });
  mockRevoke.mockResolvedValue({ error: null });
  mockLocalSignOut.mockImplementation(closeLocally);
});
afterEach(() => jest.useRealTimers());

describe('déconnexion', () => {
  it('retire le jeton push, révoque les sessions, puis ferme celle du téléphone', async () => {
    await signOut();
    expect(mockRpc).toHaveBeenCalledWith('karatou_unregister_push_token', { p_token: TOKEN });
    expect(mockRevoke).toHaveBeenCalledWith('jwt');
    expect(mockLocalSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(useAuth.getState().status).toBe('signedOut');
    expect(storage.getString('push.token')).toBeUndefined();
    expect(pending()).toBeUndefined();
    expect(Notifications.unregisterForNotificationsAsync).not.toHaveBeenCalled();
  });

  it('finit en 3 s quand plus rien ne répond, supabase-js compris', async () => {
    mockAbortSignal.mockImplementation(never);
    mockGetSession.mockImplementation(never);
    mockLocalSignOut.mockImplementation(never);
    let done = false;
    const running = signOut().then(() => (done = true));

    await jest.advanceTimersByTimeAsync(2000);
    expect(done).toBe(false);
    await jest.advanceTimersByTimeAsync(1000);
    await running;

    expect(AsyncStorage.removeItem).toHaveBeenCalledWith('sb-test-auth-token');
    expect(useAuth.getState()).toMatchObject({ session: null, status: 'signedOut' });
    // L'appel abandonné ne peut plus toucher au jeton du compte suivant.
    expect((mockAbortSignal.mock.calls[0]![0] as AbortSignal).aborted).toBe(true);
  });

  it('ferme la session du téléphone quand le serveur refuse ou que le réseau est coupé', async () => {
    mockGetSession.mockRejectedValue(new Error('offline'));
    mockAbortSignal.mockResolvedValue({ error: { message: 'Network request failed' } });
    await signOut();
    expect(useAuth.getState().status).toBe('signedOut');
  });
});

describe('jeton push non retiré', () => {
  beforeEach(() => mockAbortSignal.mockResolvedValue({ error: { message: 'Network request failed' } }));

  it('le téléphone cesse d’écouter dès la déconnexion', async () => {
    await signOut();
    await flush();
    expect(Notifications.setAutoServerRegistrationEnabledAsync).toHaveBeenCalledWith(false);
    expect(Notifications.unregisterForNotificationsAsync).toHaveBeenCalledTimes(1);
    expect(pending()).toBeUndefined();
  });

  it('recommence au retour du réseau si le téléphone n’a pas pu', async () => {
    jest.mocked(Notifications.unregisterForNotificationsAsync).mockRejectedValueOnce(new Error('offline'));
    await signOut();
    await flush();
    expect(pending()).toBe('1');

    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await flush();
    expect(pending()).toBeUndefined();
  });

  it('un compte connecté pendant le retrait garde son jeton', async () => {
    let finish = () => undefined as void;
    jest
      .mocked(Notifications.unregisterForNotificationsAsync)
      .mockImplementationOnce(() => new Promise<void>((resolve) => (finish = resolve)));
    await signOut();
    await flush();
    rememberPushToken('ExponentPushToken[b]');
    finish();
    await flush();
    expect(storage.getString('push.token')).toBe('ExponentPushToken[b]');
  });

  it('ne touche pas au téléphone si un compte s’est connecté entre-temps', async () => {
    await forgetPushToken(new AbortController().signal);
    expect(pending()).toBe('1');
    onlineManager.setOnline(false);
    onlineManager.setOnline(true);
    await flush();
    expect(Notifications.unregisterForNotificationsAsync).not.toHaveBeenCalled();

    // Le nouveau compte reprend le jeton : plus rien à retirer.
    rememberPushToken(TOKEN);
    expect(pending()).toBeUndefined();
  });
});
