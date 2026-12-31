/**
 * File d'envoi hors ligne (règle n° 5 du projet).
 *
 * Toute écriture de progression passe par ici : l'élément est d'abord
 * enregistré dans MMKV (il survit à un kill de l'app), puis envoyé dès que le
 * réseau le permet. Chaque élément porte une clé d'idempotence (`id`) : le
 * renvoyer ne crée jamais de doublon côté serveur.
 */

export type LessonCompletedPayload = {
  moduleSlug: string;
  courseId: string;
  /** Langue de la version de la leçon affichée (celle dont le serveur corrige le quiz). */
  lang: string;
  /** Résultats des étapes notées, par identifiant d'étape. */
  results: Record<string, 'firstTry' | 'afterRetry' | 'failed'>;
  /** Réponse à chaque question du quiz, dans l'ordre de `lesson_content.quiz`. */
  quizAnswers?: string[];
  /** Estimation locale : le quiz atteint 70 %. Le serveur fait foi. */
  quizPassed?: boolean;
  /** La vidéo de la leçon a été regardée à 80 % au moins. */
  videoWatched?: boolean;
  /**
   * Cartes à ajouter au paquet de révision (glossaire, questions ratées),
   * inscrites après l'envoi de la tentative (E16).
   */
  reviewItems?: ReviewItemRef[];
  startedAt: string;
  completedAt: string;
};

/** Carte du paquet de révision (`karatou_review_items`). */
export type ReviewItemRef = {
  itemKey: string;
  moduleSlug: string;
  courseId: string;
  kind: 'glossary' | 'quiz';
};

/** Session de révision terminée (`karatou_record_review`). */
export type ReviewSessionPayload = {
  results: (ReviewItemRef & { correct: boolean })[];
  finishedAt: string;
};

type QueueBase = {
  /** Clé d'idempotence (tentative ou session de révision). */
  id: string;
  userId: string;
  createdAt: string;
  attempts: number;
  /**
   * Après une erreur passagère : pas de nouvel essai automatique avant cette
   * date (ms). Absent pour un élément jamais tenté (ou enregistré avant S8).
   */
  retryAt?: number;
};

export type QueueItem =
  | (QueueBase & { kind: 'lesson_completed'; payload: LessonCompletedPayload })
  | (QueueBase & { kind: 'review_session'; payload: ReviewSessionPayload });

/** Élément à mettre en file (sans les champs gérés par la file). */
export type NewQueueItem = QueueItem extends infer T
  ? T extends QueueItem
    ? Omit<T, 'attempts' | 'createdAt' | 'retryAt'>
    : never
  : never;

/** Erreur définitive (données refusées par le serveur) : l'élément est retiré. */
export class PermanentError extends Error {}

export type QueueDeps = {
  load: () => QueueItem[];
  save: (items: QueueItem[]) => void;
  isOnline: () => boolean;
  currentUserId: () => string | null;
  send: (item: QueueItem) => Promise<void>;
  report: (error: unknown, item: QueueItem) => void;
  /** Écriture sur le téléphone impossible (stockage plein) : la file continue en mémoire. */
  onSaveError?: (error: unknown) => void;
  /** Horloge (ms), remplaçable en test. */
  now?: () => number;
  /** Au-delà, un envoi sans réponse (réseau qui ne répond plus) compte comme une erreur passagère. */
  sendTimeoutMs?: number;
};

/** Premier délai avant un nouvel essai, puis doublé à chaque échec. */
export const RETRY_BASE_MS = 15_000;
/** Délai maximal entre deux essais automatiques. */
export const RETRY_MAX_MS = 15 * 60_000;
/** Un élément qui échoue autant de fois de suite est signalé (il reste dans la file). */
export const REPORT_AFTER_ATTEMPTS = 5;
const SEND_TIMEOUT_MS = 30_000;

/** Délai avant le prochain essai automatique après `attempts` échecs passagers. */
export function retryDelay(attempts: number): number {
  return Math.min(RETRY_MAX_MS, RETRY_BASE_MS * 2 ** Math.max(0, attempts - 1));
}

/** Erreur passagère : l'envoi n'a pas répondu à temps. */
export class SendTimeoutError extends Error {}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new SendTimeoutError(`no answer after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createOfflineQueue(deps: QueueDeps) {
  const now = deps.now ?? Date.now;
  const sendTimeoutMs = deps.sendTimeoutMs ?? SEND_TIMEOUT_MS;
  let items = deps.load();
  let flushing: Promise<void> | null = null;
  const listeners = new Set<() => void>();
  const notify = () => listeners.forEach((listener) => listener());

  const commit = (next: QueueItem[]) => {
    items = next;
    try {
      deps.save(items);
    } catch (error) {
      deps.onSaveError?.(error);
    }
    notify();
  };

  /** Un signalement qui échoue ne doit pas interrompre l'envoi des éléments suivants. */
  const report = (error: unknown, item: QueueItem) => {
    try {
      deps.report(error, item);
    } catch {
      // Rien de plus à faire.
    }
  };

  /**
   * Un élément en échec passager ne bloque pas les suivants : il attend son
   * prochain essai (délai croissant) et la file passe à l'élément suivant.
   * Sa clé d'idempotence ne change jamais : un renvoi ne crée pas de doublon.
   *
   * La file est relue à chaque tour : un élément ajouté pendant un envoi lent (2G)
   * part dans la même passe. Chaque élément n'est essayé qu'une fois par passe.
   */
  async function runFlush(force: boolean) {
    const tried = new Set<string>();
    while (deps.isOnline()) {
      // Seuls les éléments du compte connecté partent ; les autres attendent leur compte.
      const userId = deps.currentUserId();
      const item = items.find(
        (i) =>
          i.userId === userId && !tried.has(i.id) && (force || i.retryAt === undefined || i.retryAt <= now()),
      );
      if (!item) return;
      const { id } = item;
      tried.add(id);
      try {
        await withTimeout(deps.send(item), sendTimeoutMs);
        commit(items.filter((i) => i.id !== id));
      } catch (error) {
        if (error instanceof PermanentError) {
          report(error, item);
          commit(items.filter((i) => i.id !== id));
        } else {
          // Erreur passagère (réseau, serveur, délai dépassé) : nouvel essai plus tard.
          const attempts = item.attempts + 1;
          if (attempts === REPORT_AFTER_ATTEMPTS) report(error, item);
          commit(
            items.map((i) => (i.id === id ? { ...i, attempts, retryAt: now() + retryDelay(attempts) } : i)),
          );
        }
      }
    }
  }

  return {
    enqueue(item: NewQueueItem, date = new Date()) {
      if (items.some((i) => i.id === item.id)) return;
      commit([...items, { ...item, attempts: 0, createdAt: date.toISOString() } as QueueItem]);
    },
    /**
     * Envoie ce qui peut l'être ; un seul envoi à la fois. `force` (bouton
     * « Réessayer ») ignore le délai d'attente entre deux essais.
     */
    flush(options: { force?: boolean } = {}): Promise<void> {
      if (!flushing) {
        flushing = runFlush(options.force === true).finally(() => {
          flushing = null;
          notify();
        });
        notify();
      }
      return flushing;
    },
    /** Compte supprimé : ses éléments ne pourront plus jamais partir. */
    purgeUser(userId: string) {
      if (items.some((i) => i.userId === userId)) commit(items.filter((i) => i.userId !== userId));
    },
    items: () => items,
    /** Vrai pendant un envoi. */
    isSyncing: () => flushing !== null,
    /** Date (ms) du prochain essai automatique prévu pour le compte connecté, sinon `null`. */
    nextRetryAt(): number | null {
      const userId = deps.currentUserId();
      const dates = items.flatMap((i) => (i.userId === userId && i.retryAt !== undefined ? [i.retryAt] : []));
      return dates.length > 0 ? Math.min(...dates) : null;
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type OfflineQueue = ReturnType<typeof createOfflineQueue>;

/**
 * Statut HTTP d'une réponse Supabase → erreur passagère ou définitive.
 * 401 est passagère : un jeton expiré au retour du réseau sera rafraîchi,
 * la tentative ne doit pas être perdue pour autant.
 *
 * `P0002` (leçon ou carte introuvable, dépubliée depuis) arrive en HTTP 500, comme une panne
 * du serveur, mais ne passera jamais : l'élément serait renvoyé sans fin.
 */
export function classifyStatus(
  status: number | undefined,
  error: { message?: string; code?: string },
): Error {
  const message = error.message ?? 'offline queue error';
  if (error.code === 'P0002') return new PermanentError(message);
  if (!status || status >= 500 || status === 401 || status === 408 || status === 429) {
    return new Error(message);
  }
  return new PermanentError(message);
}
