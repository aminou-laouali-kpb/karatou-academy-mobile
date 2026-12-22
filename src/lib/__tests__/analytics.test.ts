/**
 * Vrai client PostHog (réseau simulé) : on compte ce qui part réellement, événements de
 * cycle de vie compris, plutôt que les appels à `optOut`.
 */
jest.mock('../env', () => ({ env: { posthogKey: 'phc_test', posthogHost: 'https://ph.test' } }));

const KIDS_KEY = 'kids-mode.v1';
const fetchMock = jest.fn(async (_url: string, _init?: { body?: unknown }) => ({
  status: 200,
  ok: true,
  text: async () => '{}',
  json: async () => ({ hasFeatureFlags: true, supportedCompression: [] }),
  headers: { get: () => null },
}));

type Analytics = typeof import('../analytics');

/** Démarre l'app (modules neufs) avec le mode Kids déjà enregistré ou non. */
async function start(kids: boolean) {
  jest.resetModules();
  const { storage } = jest.requireActual<typeof import('../storage')>('../storage');
  storage.set(KIDS_KEY, JSON.stringify({ state: { enabled: kids }, version: 1 }));
  const analytics = jest.requireActual<Analytics>('../analytics');
  const { useKidsMode: store } =
    jest.requireActual<typeof import('@/features/kids/store')>('@/features/kids/store');
  // Après le chargement des modules : Expo installe son propre `fetch`.
  Object.assign(globalThis, { fetch: fetchMock });
  await analytics.posthog!.ready();
  await new Promise((resolve) => setTimeout(resolve, 20));
  return { ...analytics, store, events: () => sentEvents(analytics) };
}

/** Noms des événements envoyés à PostHog. */
async function sentEvents({ posthog }: Analytics) {
  await posthog!.flush();
  return fetchMock.mock.calls
    .filter(([url]) => url.includes('/batch'))
    .flatMap(([, init]) => (JSON.parse(String(init!.body)) as { batch: { event: string }[] }).batch)
    .map((e) => e.event);
}

/** Requêtes de « feature flags » : elles contiennent l'identifiant de l'appareil. */
const flagRequests = () => fetchMock.mock.calls.filter(([url]) => url.includes('/flags'));

const dev = __DEV__;
const realFetch = globalThis.fetch;
beforeAll(() => {
  Object.assign(globalThis, { __DEV__: false });
});
afterAll(() => {
  Object.assign(globalThis, { __DEV__: dev, fetch: realFetch });
});
beforeEach(() => fetchMock.mockClear());

describe('mesure d’audience', () => {
  it('hors mode Kids, envoie les événements', async () => {
    const { track, events } = await start(false);
    track('lesson_started');
    expect(await events()).toEqual(expect.arrayContaining(['Application Opened', 'lesson_started']));
    expect(flagRequests()).toHaveLength(1);
  });

  it('en mode Kids, n’envoie rien dès le démarrage, pas même l’identifiant de l’appareil', async () => {
    const { track, events } = await start(true);
    track('lesson_started');
    expect(await events()).toEqual([]);
    expect(flagRequests()).toEqual([]);
  });

  it('s’arrête et reprend quand le mode change', async () => {
    const { track, events, store, posthog } = await start(false);
    track('kids_mode_enabled');
    store.getState().setEnabled(true);
    track('lesson_started');
    expect(posthog!.optedOut).toBe(true);
    store.getState().setEnabled(false);
    track('kids_mode_disabled');
    const sent = await events();
    expect(sent).toEqual(expect.arrayContaining(['kids_mode_enabled', 'kids_mode_disabled']));
    expect(sent).not.toContain('lesson_started');
  });
});
