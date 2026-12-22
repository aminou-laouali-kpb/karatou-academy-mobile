import {
  advance,
  check,
  lessonToSteps,
  MAX_STEP_MS,
  parseLessonContent,
  startSession,
  type LessonContent,
} from '@/lesson-engine';

import { finishLesson } from '../finish';
import { offlineQueue } from '../queue';

jest.mock('expo-crypto', () => ({ randomUUID: () => 'attempt-1' }));
jest.mock('../queue', () => ({ offlineQueue: { enqueue: jest.fn() }, syncQueue: jest.fn() }));
const enqueue = offlineQueue.enqueue as jest.Mock;

const options = [
  { key: 'a', text: 'Oui' },
  { key: 'b', text: 'Non' },
];
const question = (answer: string) => ({ question: `Réponse ${answer}`, options, answer, explanation: '' });

/** Joue la leçon sans erreur ; chaque étape dure `stepMs`. */
function play(body: LessonContent, stepMs: number) {
  let session = startSession(lessonToSteps(body, { lang: 'fr' }), 0);
  for (let now = stepMs; session.finishedAt === null; now += stepMs) {
    const step = session.steps[session.index]!;
    if (step.type === 'mcq') session = check(session, { type: 'mcq', key: step.answer });
    session = advance(session, now);
  }
  return session;
}

const input = { userId: 'u', moduleSlug: 'm', courseId: 'c', title: 'T', lang: 'fr', firstCompletion: true };

beforeEach(() => enqueue.mockClear());

describe('finishLesson', () => {
  it('question illisible dans la base : les réponses partent à leur place d’origine', () => {
    const quiz = [question('a'), question('z'), question('b'), question('a'), question('b')];
    const body = parseLessonContent({ title: 'T', objective: 'O', quiz })!;
    const summary = finishLesson({ ...input, body, session: play(body, 1000), now: new Date(5000) });
    expect(summary.quizPassed).toBe(true);
    expect(enqueue.mock.calls[0][0].payload).toMatchObject({
      quizAnswers: ['A', '', 'B', 'A', 'B'],
      quizPassed: true,
    });
  });

  it('leçon reprise le lendemain : ni la durée affichée ni le début envoyé ne comptent la nuit', () => {
    const body = parseLessonContent({ title: 'T', objective: 'O', quiz: [question('a')] })!;
    const night = 12 * 60 * 60 * 1000;
    const session = play(body, night);
    const now = new Date(session.finishedAt!);
    const summary = finishLesson({ ...input, body, session, now });
    expect(summary.durationMs).toBe(session.steps.length * MAX_STEP_MS);
    expect(enqueue.mock.calls[0][0].payload.startedAt).toBe(
      new Date(now.getTime() - summary.durationMs).toISOString(),
    );
  });
});
