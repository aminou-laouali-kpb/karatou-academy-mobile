import {
  classifyStatus,
  createOfflineQueue,
  PermanentError,
  REPORT_AFTER_ATTEMPTS,
  RETRY_BASE_MS,
  RETRY_MAX_MS,
  retryDelay,
  type QueueItem,
} from '../offlineQueue';

const payload = {
  moduleSlug: 'm',
  courseId: 'c1',
  lang: 'fr',
  results: {},
  startedAt: '2026-11-23T10:00:00Z',
  completedAt: '2026-11-23T10:10:00Z',
};

function setup(overrides: Partial<Parameters<typeof createOfflineQueue>[0]> = {}) {
  let saved: QueueItem[] = [];
  let online = true;
  const sent: string[] = [];
  const reported: string[] = [];
  const queue = createOfflineQueue({
    load: () => saved,
    save: (items) => {
      saved = items;
    },
    isOnline: () => online,
    currentUserId: () => 'u1',
    send: async (item) => {
      sent.push(item.id);
    },
    report: (_e, item) => reported.push(item.id),
    ...overrides,
  });
  return {
    queue,
    sent,
    reported,
    saved: () => saved,
    setOnline: (v: boolean) => {
      online = v;
    },
  };
}

const item = (id: string, userId = 'u1') => ({ id, kind: 'lesson_completed' as const, userId, payload });

describe('offlineQueue', () => {
  it('garde les éléments hors ligne puis les envoie au retour du réseau', async () => {
    const t = setup();
    t.setOnline(false);
    t.queue.enqueue(item('a'));
    t.queue.enqueue(item('a')); // même clé d'idempotence : ignoré
    await t.queue.flush();
    expect(t.sent).toEqual([]);
    expect(t.saved()).toHaveLength(1);
    t.setOnline(true);
    await t.queue.flush();
    expect(t.sent).toEqual(['a']);
    expect(t.queue.items()).toEqual([]);
  });

  it('erreur passagère : garde l’élément et compte la tentative', async () => {
    const t = setup({
      send: async () => {
        throw new Error('Network request failed');
      },
    });
    t.queue.enqueue(item('a'));
    t.queue.enqueue(item('b'));
    await t.queue.flush();
    expect(t.queue.items().map((i) => [i.id, i.attempts])).toEqual([
      ['a', 1],
      ['b', 1],
    ]);
  });

  it('un élément en échec passager ne bloque pas les suivants', async () => {
    const sent: string[] = [];
    const t = setup({
      send: async (i) => {
        if (i.id === 'a') throw new Error('503');
        sent.push(i.id);
      },
    });
    t.queue.enqueue(item('a'));
    t.queue.enqueue(item('b'));
    t.queue.enqueue(item('c'));
    await t.queue.flush();
    expect(sent).toEqual(['b', 'c']);
    expect(t.queue.items().map((i) => i.id)).toEqual(['a']);
  });

  it('attend le délai croissant avant un nouvel essai, garde la même clé d’idempotence', async () => {
    let now = 1_000_000;
    const tried: string[] = [];
    let fail = true;
    const t = setup({
      now: () => now,
      send: async (i) => {
        tried.push(i.id);
        if (fail) throw new Error('Network request failed');
      },
    });
    t.queue.enqueue(item('a'));
    await t.queue.flush();
    expect(t.queue.items()[0]).toMatchObject({ id: 'a', attempts: 1, retryAt: now + RETRY_BASE_MS });
    expect(t.queue.nextRetryAt()).toBe(now + RETRY_BASE_MS);

    // Trop tôt : rien n'est renvoyé.
    now += RETRY_BASE_MS - 1;
    await t.queue.flush();
    expect(tried).toEqual(['a']);

    // À l'échéance : nouvel essai, nouvel échec, délai doublé.
    now += 1;
    await t.queue.flush();
    expect(tried).toEqual(['a', 'a']);
    expect(t.queue.items()[0]).toMatchObject({ attempts: 2, retryAt: now + 2 * RETRY_BASE_MS });

    fail = false;
    now += 2 * RETRY_BASE_MS;
    await t.queue.flush();
    expect(tried).toEqual(['a', 'a', 'a']);
    expect(t.queue.items()).toEqual([]);
    expect(t.queue.nextRetryAt()).toBeNull();
  });

  it('« Réessayer maintenant » ignore le délai d’attente', async () => {
    let fail = true;
    const t = setup({
      now: () => 0,
      send: async () => {
        if (fail) throw new Error('500');
      },
    });
    t.queue.enqueue(item('a'));
    await t.queue.flush();
    fail = false;
    await t.queue.flush();
    expect(t.queue.items()).toHaveLength(1);
    await t.queue.flush({ force: true });
    expect(t.queue.items()).toEqual([]);
  });

  it('retryDelay double puis plafonne', () => {
    expect(retryDelay(1)).toBe(RETRY_BASE_MS);
    expect(retryDelay(2)).toBe(2 * RETRY_BASE_MS);
    expect(retryDelay(3)).toBe(4 * RETRY_BASE_MS);
    expect(retryDelay(50)).toBe(RETRY_MAX_MS);
  });

  it('un envoi sans réponse compte comme une erreur passagère et libère la file', async () => {
    const t = setup({
      sendTimeoutMs: 10,
      send: (i) => (i.id === 'a' ? new Promise<void>(() => undefined) : Promise.resolve()),
    });
    t.queue.enqueue(item('a'));
    t.queue.enqueue(item('b'));
    await t.queue.flush();
    expect(t.queue.items().map((i) => [i.id, i.attempts])).toEqual([['a', 1]]);
    expect(t.queue.isSyncing()).toBe(false);
  });

  it('signale un élément qui échoue encore après plusieurs essais, sans le retirer', async () => {
    const t = setup({
      send: async () => {
        throw new Error('500');
      },
    });
    t.queue.enqueue(item('a'));
    for (let n = 0; n < REPORT_AFTER_ATTEMPTS + 1; n += 1) await t.queue.flush({ force: true });
    expect(t.reported).toEqual(['a']);
    expect(t.queue.items()[0]?.attempts).toBe(REPORT_AFTER_ATTEMPTS + 1);
  });

  it('un élément enregistré avant S8 (sans retryAt) part tout de suite', async () => {
    const legacy = { ...item('old'), attempts: 3, createdAt: '2026-11-01T00:00:00Z' } as QueueItem;
    const t = setup({ load: () => [legacy] });
    await t.queue.flush();
    expect(t.sent).toEqual(['old']);
  });

  it('isSyncing pendant l’envoi', async () => {
    let release = () => undefined as void;
    const t = setup({
      send: () =>
        new Promise<void>((resolve) => {
          release = resolve;
        }),
    });
    t.queue.enqueue(item('a'));
    const flushing = t.queue.flush();
    expect(t.queue.isSyncing()).toBe(true);
    release();
    await flushing;
    expect(t.queue.isSyncing()).toBe(false);
  });

  it('nextRetryAt ignore les éléments d’un autre compte', async () => {
    const t = setup({
      now: () => 0,
      send: async () => {
        throw new Error('500');
      },
    });
    t.queue.enqueue(item('a', 'u2'));
    await t.queue.flush();
    expect(t.queue.nextRetryAt()).toBeNull();
  });

  it('erreur définitive : retire l’élément et le signale', async () => {
    const t = setup({
      send: async () => {
        throw new PermanentError('forbidden');
      },
    });
    t.queue.enqueue(item('a'));
    await t.queue.flush();
    expect(t.queue.items()).toEqual([]);
    expect(t.reported).toEqual(['a']);
  });

  it('n’envoie que les éléments du compte connecté', async () => {
    const t = setup();
    t.queue.enqueue(item('a', 'u2'));
    t.queue.enqueue(item('b'));
    await t.queue.flush();
    expect(t.sent).toEqual(['b']);
    expect(t.queue.items().map((i) => i.id)).toEqual(['a']);
  });

  it('un seul envoi à la fois et notification des abonnés', async () => {
    const t = setup();
    const listener = jest.fn();
    const off = t.queue.subscribe(listener);
    t.queue.enqueue(item('a'));
    const first = t.queue.flush();
    expect(t.queue.flush()).toBe(first);
    await first;
    expect(t.sent).toEqual(['a']);
    // Mise en file, début d'envoi, retrait de l'élément, fin d'envoi.
    expect(listener).toHaveBeenCalledTimes(4);
    off();
  });

  it('un élément ajouté pendant un envoi lent part dans la même passe', async () => {
    let release = () => undefined as void;
    const sent: string[] = [];
    const t = setup({
      send: (i) => {
        sent.push(i.id);
        return i.id === 'a' ? new Promise<void>((resolve) => (release = resolve)) : Promise.resolve();
      },
    });
    t.queue.enqueue(item('a'));
    const flushing = t.queue.flush();
    t.queue.enqueue(item('b'));
    // La 2e leçon rejoint l'envoi en cours : sans relecture de la file, elle resterait sur le téléphone.
    expect(t.queue.flush()).toBe(flushing);
    release();
    await flushing;
    expect(sent).toEqual(['a', 'b']);
    expect(t.queue.items()).toEqual([]);
  });

  it('un élément en échec n’est essayé qu’une fois par passe, même en forçant', async () => {
    const tried: string[] = [];
    const t = setup({
      now: () => 0,
      send: async (i) => {
        tried.push(i.id);
        throw new Error('500');
      },
    });
    t.queue.enqueue(item('a'));
    t.queue.enqueue(item('b'));
    await t.queue.flush({ force: true });
    expect(tried).toEqual(['a', 'b']);
  });

  it('un changement de compte pendant un envoi : la suite part pour le nouveau compte', async () => {
    let user = 'u1';
    const sent: string[] = [];
    const t = setup({
      currentUserId: () => user,
      send: async (i) => {
        sent.push(i.id);
        user = 'u2';
      },
    });
    t.queue.enqueue(item('a', 'u1'));
    t.queue.enqueue(item('b', 'u1'));
    t.queue.enqueue(item('c', 'u2'));
    await t.queue.flush();
    expect(sent).toEqual(['a', 'c']);
    expect(t.queue.items().map((i) => i.id)).toEqual(['b']);
  });

  it('un stockage plein ou un signalement en panne n’arrête pas la file', async () => {
    const onSaveError = jest.fn();
    const sent: string[] = [];
    const t = setup({
      save: () => {
        throw new Error('disk full');
      },
      onSaveError,
      report: () => {
        throw new Error('sentry');
      },
      send: async (i) => {
        if (i.id === 'a') throw new PermanentError('mismatch');
        sent.push(i.id);
      },
    });
    t.queue.enqueue(item('a'));
    t.queue.enqueue(item('b'));
    await expect(t.queue.flush()).resolves.toBeUndefined();
    expect(sent).toEqual(['b']);
    expect(t.queue.items()).toEqual([]);
    expect(onSaveError).toHaveBeenCalled();
  });

  it('purgeUser retire les éléments d’un compte supprimé, pas ceux des autres', () => {
    const t = setup();
    t.queue.enqueue(item('a', 'u1'));
    t.queue.enqueue(item('b', 'u2'));
    t.queue.purgeUser('u1');
    expect(t.saved().map((i) => i.id)).toEqual(['b']);
  });

  it('classifyStatus', () => {
    expect(classifyStatus(0, { message: 'x' })).not.toBeInstanceOf(PermanentError);
    expect(classifyStatus(undefined, {})).not.toBeInstanceOf(PermanentError);
    expect(classifyStatus(503, { message: 'x' })).not.toBeInstanceOf(PermanentError);
    expect(classifyStatus(429, { message: 'x' })).not.toBeInstanceOf(PermanentError);
    // Jeton expiré au retour du réseau : la tentative attend son rafraîchissement.
    expect(classifyStatus(401, { message: 'x' })).not.toBeInstanceOf(PermanentError);
    expect(classifyStatus(403, { message: 'x' })).toBeInstanceOf(PermanentError);
    // Leçon dépubliée : la base répond 500, mais la réponse ne changera jamais.
    expect(classifyStatus(500, { message: 'lesson not found', code: 'P0002' })).toBeInstanceOf(
      PermanentError,
    );
  });
});
