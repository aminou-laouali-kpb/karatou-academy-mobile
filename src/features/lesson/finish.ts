import * as Crypto from 'expo-crypto';

import {
  accuracy,
  enrollmentItems,
  estimateXp,
  quizAnswers,
  quizPassed,
  resultsOf,
  type LessonContent,
  type Session,
} from '@/lesson-engine';

import { offlineQueue, syncQueue } from './queue';
import type { LessonSummary } from './store';

type FinishInput = {
  userId: string;
  moduleSlug: string;
  courseId: string;
  title: string;
  lang: string;
  session: Session;
  /** Corps de la leçon jouée : son quiz, et ses termes et questions ratées pour la révision. */
  body?: LessonContent;
  /** La leçon n'était pas encore cochée (web ou mobile). */
  firstCompletion: boolean;
  /** `false` si on ne sait pas si la leçon était déjà faite : aucun XP n'est annoncé. */
  xpKnown?: boolean;
  /** `false` pour un aperçu : rien n'est mis dans la file. */
  send?: boolean;
  now?: Date;
};

/**
 * Fin de leçon : la tentative part dans la file hors ligne (envoyée tout de
 * suite si le réseau le permet) et l'écran E09 reçoit un bilan local.
 * L'XP affiché est une estimation : la base fait foi. Une 1re complétion dont
 * le quiz n'atteint pas 70 % n'est pas validée : aucun XP.
 */
export function finishLesson(input: FinishInput): LessonSummary {
  const now = input.now ?? new Date();
  const results = resultsOf(input.session);
  const attemptId = Crypto.randomUUID();
  const passed = !input.firstCompletion || quizPassed(input.session, input.body?.quizKey);
  if (input.send !== false) enqueueAttempt(attemptId, input, now, passed);
  const xp = estimateXp(results, input.firstCompletion, input.session.videoWatched === true);
  return {
    quizPassed: passed,
    moduleSlug: input.moduleSlug,
    courseId: input.courseId,
    title: input.title,
    xp: passed ? xp : { completion: 0, steps: 0, perfect: 0, video: 0, total: 0 },
    accuracy: accuracy(results),
    gradedCount: results.length,
    durationMs: now.getTime() - input.session.startedAt,
    firstCompletion: input.firstCompletion,
    xpKnown: input.xpKnown ?? true,
    attemptId,
    sent: input.send !== false,
  };
}

function enqueueAttempt(attemptId: string, input: FinishInput, now: Date, passed: boolean) {
  offlineQueue.enqueue({
    id: attemptId,
    kind: 'lesson_completed',
    userId: input.userId,
    payload: {
      moduleSlug: input.moduleSlug,
      courseId: input.courseId,
      lang: input.lang,
      results: input.session.results,
      quizAnswers: quizAnswers(input.session, input.body?.quizKey?.length),
      quizPassed: passed,
      videoWatched: input.session.videoWatched === true,
      reviewItems: input.body
        ? enrollmentItems(input.moduleSlug, input.courseId, input.body, input.session.results)
        : undefined,
      startedAt: new Date(input.session.startedAt).toISOString(),
      completedAt: now.toISOString(),
    },
  });
  void syncQueue();
}
