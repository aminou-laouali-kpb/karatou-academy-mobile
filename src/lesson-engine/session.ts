import { isCorrect } from './scoring';
import { closingStart, isGraded, type Answer, type Step, type StepResult } from './types';

/**
 * Machine d'état d'une leçon (fiche §6.4), en fonctions pures pour être
 * persistée telle quelle (Zustand + MMKV) et reprise après un kill de l'app.
 *
 * - `answering` : l'apprenant répond (ou lit une étape non notée) ;
 * - `correct`   : feuille verte, on attend « Continuer » ;
 * - `incorrect` : feuille rouge, une seconde chance avec « Réessayer » ;
 * - `revealed`  : second échec, la bonne réponse est montrée et la question
 *                 sera reposée en fin de leçon.
 */
export type Phase = 'answering' | 'correct' | 'incorrect' | 'revealed';

export type Session = {
  steps: Step[];
  index: number;
  phase: Phase;
  /** Mauvaises réponses données sur l'étape courante. */
  misses: number;
  /** Résultat par étape notée (identifiant d'origine). */
  results: Record<string, StepResult>;
  /**
   * Dernière réponse de l'apprenant à chaque étape notée, avant que la bonne
   * réponse lui soit montrée (identifiant d'origine). La question reposée en
   * fin de leçon ne la remplace pas : c'est elle que le serveur corrige.
   */
  answers?: Record<string, Answer>;
  /** Début de la leçon, repoussé du temps d'inactivité : `finishedAt - startedAt` = temps passé. */
  startedAt: number;
  /** Arrivée sur l'étape courante (absente d'une session gardée par une version plus ancienne). */
  stepStartedAt?: number;
  finishedAt: number | null;
  /** La vidéo de la leçon a été regardée à 80 % au moins (bonus de 5 XP). */
  videoWatched?: boolean;
};

/** Note que la vidéo de la leçon a été regardée (idempotent). */
export function markVideoWatched(session: Session): Session {
  return session.videoWatched ? session : { ...session, videoWatched: true };
}

/** Suffixe d'une question reposée en fin de leçon. */
export const REQUEUE_SUFFIX = '~again';

export const baseId = (id: string) =>
  id.endsWith(REQUEUE_SUFFIX) ? id.slice(0, -REQUEUE_SUFFIX.length) : id;
export const isRequeued = (step: Step) => step.id.endsWith(REQUEUE_SUFFIX);

/** Temps compté au plus par étape : au-delà, le téléphone était posé ou l'app fermée. */
export const MAX_STEP_MS = 5 * 60 * 1000;

export function startSession(steps: Step[], now: number): Session {
  return {
    steps,
    index: 0,
    phase: 'answering',
    misses: 0,
    results: {},
    startedAt: now,
    stepStartedAt: now,
    finishedAt: steps.length === 0 ? now : null,
  };
}

export function currentStep(session: Session): Step | undefined {
  return session.steps[session.index];
}

/** Vérifie la réponse de l'étape courante (étape notée, phase `answering`). */
export function check(session: Session, answer: Answer): Session {
  const step = currentStep(session);
  if (!step || !isGraded(step) || session.phase !== 'answering') return session;
  const id = baseId(step.id);
  const answers = isRequeued(step) ? session.answers : { ...session.answers, [id]: answer };

  if (isCorrect(step, answer)) {
    // Une question reposée garde son résultat « failed » : elle est seulement passée.
    const results = isRequeued(step)
      ? session.results
      : { ...session.results, [id]: session.misses === 0 ? ('firstTry' as const) : ('afterRetry' as const) };
    return { ...session, phase: 'correct', results, answers };
  }

  // La question reposée n'a qu'un essai : la réponse est montrée, puis on continue.
  if (session.misses === 0 && !isRequeued(step))
    return { ...session, phase: 'incorrect', misses: 1, answers };

  // Reposée avant la réflexion et le récap : ils restent la fin de la leçon.
  const cut = closingStart(session.steps);
  const steps = isRequeued(step)
    ? session.steps
    : [
        ...session.steps.slice(0, cut),
        { ...step, id: `${step.id}${REQUEUE_SUFFIX}` },
        ...session.steps.slice(cut),
      ];
  return {
    ...session,
    steps,
    phase: 'revealed',
    misses: session.misses + 1,
    answers,
    results: isRequeued(step) ? session.results : { ...session.results, [id]: 'failed' },
  };
}

/** « Réessayer » après une première erreur. */
export function retry(session: Session): Session {
  return session.phase === 'incorrect' ? { ...session, phase: 'answering' } : session;
}

/** Vrai quand « Continuer » est permis sur l'étape courante. */
export function canAdvance(session: Session): boolean {
  const step = currentStep(session);
  if (!step) return false;
  if (!isGraded(step)) return true;
  return session.phase === 'correct' || session.phase === 'revealed';
}

/** Passe à l'étape suivante ; la leçon se termine après la dernière. */
export function advance(session: Session, now: number): Session {
  if (!canAdvance(session)) return session;
  const index = session.index + 1;
  const idle = Math.max(0, now - (session.stepStartedAt ?? session.startedAt) - MAX_STEP_MS);
  return {
    ...session,
    startedAt: session.startedAt + idle,
    stepStartedAt: now,
    index,
    phase: 'answering',
    misses: 0,
    finishedAt: index >= session.steps.length ? now : null,
  };
}

export const isFinished = (session: Session) => session.finishedAt !== null;

/**
 * Étapes terminées sur le total d'origine, pour la barre. Une question à revoir n'est
 * terminée qu'une fois reposée : la barre ne change ni de longueur ni de sens.
 */
export function progressSteps(session: Session): { done: number; total: number } {
  const count = (steps: Step[]) => new Set(steps.map((step) => baseId(step.id))).size;
  const total = count(session.steps);
  return { done: total - count(session.steps.slice(session.index)), total };
}

/** Avancement de 0 à 1. */
export function progressOf(session: Session): number {
  const { done, total } = progressSteps(session);
  return total === 0 ? 1 : done / total;
}

/** Résultats des étapes notées, dans l'ordre de la leçon. */
export function resultsOf(session: Session) {
  return Object.values(session.results);
}
