/**
 * Démarrage : la session est lue sans jamais bloquer l'écran de démarrage,
 * même quand le rafraîchissement du jeton ne répond pas (réseau mort).
 */

const mockGetSession = jest.fn();
const mockGetItem = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: (...args: unknown[]) => mockGetItem(...args) },
}));

jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'sb-test-auth-token',
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
      onAuthStateChange: jest.fn(),
    },
  },
}));

type StoreModule = typeof import('../store');

const stored = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u1', app_metadata: {} } };

/** Module neuf à chaque test : `startAuthListener` ne démarre qu'une fois par module. */
function freshStore(): StoreModule {
  let store!: StoreModule;
  jest.isolateModules(() => {
    store = jest.requireActual<StoreModule>('../store');
  });
  return store;
}

const flush = async () => {
  for (let i = 0; i < 5; i += 1) await Promise.resolve();
};

describe('session au démarrage', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    mockGetSession.mockReset();
    mockGetItem.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('ouvre l’app avec la session enregistrée si supabase-js ne répond pas', async () => {
    mockGetSession.mockReturnValue(new Promise(() => undefined));
    mockGetItem.mockResolvedValue(JSON.stringify(stored));
    const { startAuthListener, useAuth, STARTUP_SESSION_TIMEOUT_MS } = freshStore();

    startAuthListener();
    await flush();
    expect(useAuth.getState().status).toBe('loading');

    jest.advanceTimersByTime(STARTUP_SESSION_TIMEOUT_MS);
    await flush();
    expect(useAuth.getState().status).toBe('signedIn');
    expect(useAuth.getState().session?.user.id).toBe('u1');
  });

  it('va à l’accueil visiteur si rien n’est enregistré', async () => {
    mockGetSession.mockReturnValue(new Promise(() => undefined));
    mockGetItem.mockResolvedValue(null);
    const { startAuthListener, useAuth, STARTUP_SESSION_TIMEOUT_MS } = freshStore();

    startAuthListener();
    jest.advanceTimersByTime(STARTUP_SESSION_TIMEOUT_MS);
    await flush();
    expect(useAuth.getState().status).toBe('signedOut');
  });

  it('garde la réponse de supabase-js quand elle arrive à temps', async () => {
    mockGetSession.mockResolvedValue({ data: { session: null }, error: null });
    mockGetItem.mockResolvedValue(JSON.stringify(stored));
    const { startAuthListener, useAuth, STARTUP_SESSION_TIMEOUT_MS } = freshStore();

    startAuthListener();
    await flush();
    expect(useAuth.getState().status).toBe('signedOut');

    // Le repli ne repasse pas derrière : la session enregistrée n'est pas relue.
    jest.advanceTimersByTime(STARTUP_SESSION_TIMEOUT_MS);
    await flush();
    expect(useAuth.getState().status).toBe('signedOut');
    expect(mockGetItem).not.toHaveBeenCalled();
  });
});
