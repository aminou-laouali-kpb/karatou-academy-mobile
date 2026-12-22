/**
 * Téléphone partagé : ce qui appartient à un compte s'efface quand il part, et
 * seulement à ce moment-là (ni au redémarrage, ni hors ligne, ni au jeton rafraîchi).
 */
import { AuthError, AuthRetryableFetchError, type Session } from '@supabase/supabase-js';

const mockGetSession = jest.fn();
const mockGetItem = jest.fn();
let mockEmit: (event: string, session: Session | null) => void = () => undefined;

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: (...args: unknown[]) => mockGetItem(...args) },
}));

jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'sb-test-auth-token',
  supabase: {
    auth: {
      getSession: (...args: unknown[]) => mockGetSession(...args),
      onAuthStateChange: (listener: typeof mockEmit) => {
        mockEmit = listener;
      },
    },
  },
}));

const mockDisk = new Map<string, string>();
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => ({
    getString: (k: string) => mockDisk.get(k),
    set: (k: string, v: string) => mockDisk.set(k, v),
    remove: (k: string) => mockDisk.delete(k),
  }),
}));

const session = (id: string) =>
  ({
    access_token: 'a',
    refresh_token: 'r',
    expires_at: 1,
    user: { id, app_metadata: {} },
  }) as unknown as Session;

const flush = async () => {
  for (let i = 0; i < 8; i += 1) await Promise.resolve();
};

const clients: { clear: () => void }[] = [];
// Les minuteurs du cache empêcheraient Jest de s'arrêter.
afterEach(() => clients.splice(0).forEach((client) => client.clear()));

/** Lancement de l'app : modules neufs, même stockage que le lancement précédent. */
async function launch() {
  let app!: ReturnType<typeof load>;
  jest.isolateModules(() => {
    app = load();
  });
  clients.push(app.queryClient);
  app.auth.startAuthListener();
  await flush();
  return app;
}

function load() {
  return {
    auth: jest.requireActual<typeof import('../store')>('../store'),
    lesson:
      jest.requireActual<typeof import('@/features/lesson/store')>('@/features/lesson/store').useLessonStore,
    onboarding: jest.requireActual<typeof import('@/features/onboarding/store')>(
      '@/features/onboarding/store',
    ).useOnboarding,
    reminders:
      jest.requireActual<typeof import('@/features/reminders/store')>('@/features/reminders/store')
        .useReminderSettings,
    queryClient: jest.requireActual<typeof import('@/lib/queryClient')>('@/lib/queryClient').queryClient,
  };
}

type App = Awaited<ReturnType<typeof launch>>;

/** L'apprenant a une leçon en cours, une réflexion et des réponses d'onboarding. */
function leaveTraces({ lesson, onboarding }: App) {
  lesson.getState().setActive({ key: 'ia/l1/fr', session: { index: 3 } as never });
  lesson.getState().setReflection('ia/l1', 'Une pensée privée');
  onboarding.getState().setAnswer('goal', 'career');
  onboarding.getState().complete();
}

const traces = ({ lesson, onboarding }: App) => ({
  active: lesson.getState().active !== null,
  reflection: lesson.getState().reflections['ia/l1'] !== undefined,
  goal: onboarding.getState().answers.goal,
});
const KEPT = { active: true, reflection: true, goal: 'career' };
const GONE = { active: false, reflection: false, goal: undefined };

const respond = (value: Session | null, error: AuthError | null = null) =>
  mockGetSession.mockResolvedValue({ data: { session: value }, error });

beforeEach(() => {
  mockDisk.clear();
  mockGetSession.mockReset();
  mockGetItem.mockReset().mockResolvedValue(null);
});

describe('données locales et changement de compte', () => {
  it('déconnexion : tout ce qui est au compte s’efface, le contenu public reste', async () => {
    respond(session('u1'));
    const app = await launch();
    leaveTraces(app);
    app.queryClient.setQueryData(['learner-home', 'u1'], { totalXp: 10 });
    app.queryClient.setQueryData(['lesson', 'l1', 'fr'], { body: {} });

    mockEmit('SIGNED_OUT', null);
    expect(traces(app)).toEqual(GONE);
    expect(app.queryClient.getQueryData(['learner-home', 'u1'])).toBeUndefined();
    expect(app.queryClient.getQueryData(['lesson', 'l1', 'fr'])).toBeDefined();
  });

  it('déconnexion : l’heure des rappels part avec le compte, la permission reste au téléphone', async () => {
    respond(session('u1'));
    const { reminders } = await launch();
    reminders.getState().setTime('07:30');
    reminders.getState().setPermission('granted', true);
    mockEmit('SIGNED_OUT', null);
    expect(reminders.getState()).toMatchObject({ permission: 'granted', permissionAsked: true });
    expect(reminders.getState().time).toBeUndefined();
    expect(reminders.getState().enabled).toBeUndefined();
  });

  it('passage direct d’un compte à un autre', async () => {
    respond(session('u1'));
    const app = await launch();
    leaveTraces(app);
    mockEmit('SIGNED_IN', session('u2'));
    expect(traces(app)).toEqual(GONE);
  });

  it('jeton rafraîchi : rien ne change', async () => {
    respond(session('u1'));
    const app = await launch();
    leaveTraces(app);
    mockEmit('TOKEN_REFRESHED', session('u1'));
    expect(traces(app)).toEqual(KEPT);
  });

  it('redémarrage avec le même compte, en ligne puis hors ligne : rien ne change', async () => {
    respond(session('u1'));
    leaveTraces(await launch());
    expect(traces(await launch())).toEqual(KEPT);

    respond(null, new AuthRetryableFetchError('Network request failed', 0));
    mockGetItem.mockResolvedValue(JSON.stringify(session('u1')));
    expect(traces(await launch())).toEqual(KEPT);
    // Session enregistrée illisible : on ne sait pas, donc on n'efface rien.
    mockGetItem.mockResolvedValue(null);
    expect(traces(await launch())).toEqual(KEPT);
  });

  it('session expirée pour de bon au démarrage : la leçon en cours s’efface', async () => {
    respond(session('u1'));
    leaveTraces(await launch());
    respond(null, new AuthError('Invalid Refresh Token', 400, 'refresh_token_not_found'));
    expect(traces(await launch())).toEqual(GONE);
  });

  it('un visiteur garde ses réponses de l’onboarding en se connectant', async () => {
    respond(null);
    const app = await launch();
    app.onboarding.getState().setAnswer('goal', 'career');
    app.onboarding.getState().complete();
    mockEmit('SIGNED_IN', session('u1'));
    expect(app.onboarding.getState().answers.goal).toBe('career');
    expect(app.onboarding.getState().completedAt).not.toBeNull();
  });

  it('première ouverture après la mise à jour (aucun dernier compte noté) : rien ne s’efface', async () => {
    respond(session('u1'));
    leaveTraces(await launch());
    mockDisk.delete('auth.last-user');
    expect(traces(await launch())).toEqual(KEPT);
  });
});
