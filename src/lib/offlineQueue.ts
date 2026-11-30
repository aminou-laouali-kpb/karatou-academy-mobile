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
};

export type QueueItem =
  | (QueueBase & { kind: 'lesson_completed'; payload: LessonCompletedPayload })
  | (QueueBase & { kind: 'review_session'; payload: ReviewSessionPayload });

/** Élément à mettre en file (sans les champs gérés par la file). */
export type NewQueueItem = QueueItem extends infer T
  ? T extends QueueItem
    ? Omit<T, 'attempts' | 'createdAt'>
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
};

export function createOfflineQueue(deps: QueueDeps) {
  let items = deps.load();
  let flushing: Promise<void> | null = null;
  const listeners = new Set<() => void>();

  const commit = (next: QueueItem[]) => {
    items = next;
    deps.save(items);
    listeners.forEach((listener) => listener());
  };

  async function runFlush() {
    const userId = deps.currentUserId();
    // Seuls les éléments du compte connecté partent ; les autres attendent leur compte.
    for (const item of items.filter((i) => i.userId === userId)) {
      if (!deps.isOnline()) return;
      try {
        await deps.send(item);
        commit(items.filter((i) => i.id !== item.id));
      } catch (error) {
        if (error instanceof PermanentError) {
          deps.report(error, item);
          commit(items.filter((i) => i.id !== item.id));
        } else {
          // Erreur passagère (réseau, serveur) : on réessaiera au prochain retour en ligne.
          commit(items.map((i) => (i.id === item.id ? { ...i, attempts: i.attempts + 1 } : i)));
          return;
        }
      }
    }
  }

  return {
    enqueue(item: NewQueueItem, now = new Date()) {
      if (items.some((i) => i.id === item.id)) return;
      commit([...items, { ...item, attempts: 0, createdAt: now.toISOString() } as QueueItem]);
    },
    /** Envoie ce qui peut l'être ; un seul envoi à la fois. */
    flush(): Promise<void> {
      if (!flushing) {
        flushing = runFlush().finally(() => {
          flushing = null;
        });
      }
      return flushing;
    },
    items: () => items,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export type OfflineQueue = ReturnType<typeof createOfflineQueue>;

/** Statut HTTP d'une réponse Supabase → erreur passagère ou définitive. */
export function classifyStatus(status: number | undefined, error: { message?: string }): Error {
  const message = error.message ?? 'offline queue error';
  if (!status || status >= 500 || status === 408 || status === 429) return new Error(message);
  return new PermanentError(message);
}
