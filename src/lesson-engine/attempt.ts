import type { Session } from './session';
import type { Step } from './types';

/** Identifiant des questions du quiz de la leçon (`q1`, `q2`…, cf. lessonToSteps). */
const QUIZ_ID = /^q(\d+)$/;

type Mcq = Extract<Step, { type: 'mcq' }>;

/** Questions du quiz posées dans la leçon. */
const quizSteps = (session: Session) =>
  session.steps.filter((step): step is Mcq => step.type === 'mcq' && QUIZ_ID.test(step.id));

/** Place de la question dans `lesson_content.quiz`, à partir de 1. */
const positionOf = (step: Mcq) => Number(QUIZ_ID.exec(step.id)![1]);

/**
 * Réponses envoyées au serveur pour la correction du quiz : pour chaque
 * question, la dernière réponse donnée AVANT que la bonne soit montrée. Une
 * question ratée deux fois compte donc fausse, même si l'apprenant la réussit
 * quand elle est reposée en fin de leçon (comme sur le web : un seul essai noté).
 *
 * `karatou_submit_quiz` compare les réponses au corrigé position par position et refuse
 * une liste d'une autre longueur : une question illisible, jamais posée, garde donc sa
 * place avec une réponse vide. `quizLength` : nombre de questions dans la base.
 */
export function quizAnswers(session: Session, quizLength = 0): string[] {
  const steps = quizSteps(session);
  const answers = Array.from({ length: Math.max(quizLength, ...steps.map(positionOf)) }, () => '');
  for (const step of steps) {
    const answer = session.answers?.[step.id];
    if (answer?.type === 'mcq') answers[positionOf(step) - 1] = answer.key.toUpperCase();
  }
  return answers;
}

/**
 * Au moins 70 % de questions `good`, comme `karatou_submit_quiz`. Vrai sans quiz.
 * Une question illisible compte fausse, sauf sans corrigé : pour le serveur, notre
 * réponse vide y est alors juste.
 */
function reachesPassMark(session: Session, quizKey: string[], good: (step: Mcq) => boolean): boolean {
  const steps = quizSteps(session);
  const total = Math.max(quizKey.length, steps.length);
  const correct = steps.filter(good).length + quizKey.filter((key) => key === '').length;
  return correct * 10 >= total * 7;
}

/**
 * Le quiz sera-t-il validé par le serveur ? Estimation locale pour l'écran de
 * fin et l'affichage hors ligne ; le serveur fait foi. `quizKey` : `LessonContent.quizKey`.
 */
export function quizPassed(session: Session, quizKey: string[] = []): boolean {
  return reachesPassMark(session, quizKey, (step) => {
    const answer = session.answers?.[step.id];
    return answer?.type === 'mcq' && answer.key === step.answer;
  });
}

/** Faux dès que trop de questions sont perdues pour valider le quiz : la leçon ne donnera aucun XP. */
export function quizStillPassable(session: Session, quizKey: string[] = []): boolean {
  return reachesPassMark(session, quizKey, (step) => session.results[step.id] !== 'failed');
}

/** Compteurs de la tentative pour `karatou_record_lesson_attempt`. */
export function attemptCounts(session: Session) {
  const results = Object.values(session.results);
  return {
    gradedSteps: results.length,
    correctFirstTry: results.filter((r) => r === 'firstTry').length,
    correctAfterRetry: results.filter((r) => r === 'afterRetry').length,
  };
}
