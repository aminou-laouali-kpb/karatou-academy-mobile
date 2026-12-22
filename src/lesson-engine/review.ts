/**
 * Révision espacée (E16, Leitner). Pur TS, sans React.
 *
 * Deux sortes de cartes, identifiées comme côté base (`karatou_review_items`) :
 * - `gloss:<course_id>:<terme>` : un terme du glossaire de la leçon ;
 * - `q:<course_id>:<n>` : la question n (à partir de 1) du quiz de la leçon.
 * Le serveur range les cartes dans les boîtes 1 à 5 et fixe leur échéance ;
 * le client se contente de les inscrire, de les poser et d'envoyer les résultats.
 */

import { quizPosition, type LessonContent } from './lessonContent';
import type { Step, StepResult } from './types';

export type ReviewKind = 'glossary' | 'quiz';

export type ReviewItem = {
  itemKey: string;
  moduleSlug: string;
  courseId: string;
  kind: ReviewKind;
};

/** Contraintes de la table : identifiant de cours et clé de taille bornée. */
const COURSE_ID = /^[A-Za-z0-9_-]{1,120}$/;
const MAX_TERM = 200;
/** La RPC accepte au plus 50 cartes par appel. */
export const MAX_ITEMS_PER_CALL = 50;
/** Taille d'une session (§E16). */
export const SESSION_SIZE = 10;

export const glossaryKey = (courseId: string, term: string) => `gloss:${courseId}:${term.trim().slice(0, MAX_TERM)}`;
export const quizKey = (courseId: string, n: number) => `q:${courseId}:${n}`;

export function parseItemKey(key: string): { kind: ReviewKind; courseId: string; ref: string } | null {
  const match = /^(gloss|q):([A-Za-z0-9_-]{1,120}):(.{1,200})$/s.exec(key);
  if (!match) return null;
  return { kind: match[1] === 'gloss' ? 'glossary' : 'quiz', courseId: match[2]!, ref: match[3]! };
}

/**
 * Cartes à inscrire à la fin d'une leçon : tous les termes du glossaire, et les
 * questions du quiz qui n'ont pas été réussies du premier coup.
 */
export function enrollmentItems(
  moduleSlug: string,
  courseId: string,
  lesson: LessonContent,
  results: Record<string, StepResult>,
): ReviewItem[] {
  if (!COURSE_ID.test(courseId) || !moduleSlug) return [];
  const items: ReviewItem[] = [];
  const seen = new Set<string>();
  for (const { term, definition } of lesson.glossary) {
    const key = glossaryKey(courseId, term);
    if (!term.trim() || !definition.trim() || seen.has(key)) continue;
    seen.add(key);
    items.push({ itemKey: key, moduleSlug, courseId, kind: 'glossary' });
  }
  lesson.quiz.forEach((question, index) => {
    const n = quizPosition(question, index);
    const result = results[`q${n}`];
    if (result && result !== 'firstTry') {
      items.push({ itemKey: quizKey(courseId, n), moduleSlug, courseId, kind: 'quiz' });
    }
  });
  return items.slice(0, MAX_ITEMS_PER_CALL);
}

/** Petit hachage stable : l'ordre des options ne change pas d'un affichage à l'autre. */
function hash(text: string) {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function stableShuffle<T>(values: T[], seed: string): T[] {
  return values
    .map((value, i) => ({ value, rank: hash(`${seed}:${i}`) }))
    .sort((a, b) => a.rank - b.rank)
    .map((x) => x.value);
}

const KEYS = ['a', 'b', 'c', 'd'] as const;

export type CardText = {
  /** Consigne d'une carte de glossaire, par exemple « Que signifie « IA » ? ». */
  glossaryPrompt: (term: string) => string;
};

/**
 * Carte à poser pour un élément du paquet, sous forme d'étape QCM du lecteur.
 * `pool` : définitions disponibles comme leurres (glossaires des leçons de la
 * session). `null` si la leçon ne contient plus l'élément, ou s'il n'y a pas de
 * leurre possible pour un terme.
 */
export function reviewCard(item: ReviewItem, lesson: LessonContent, pool: string[], text: CardText): Step | null {
  const parsed = parseItemKey(item.itemKey);
  if (!parsed) return null;

  if (parsed.kind === 'quiz') {
    const question = lesson.quiz.find((q, index) => quizPosition(q, index) === Number(parsed.ref));
    if (!question) return null;
    return {
      type: 'mcq',
      id: item.itemKey,
      prompt: question.question,
      options: question.options,
      answer: question.answer,
      explanation: question.explanation,
    };
  }

  const entry = lesson.glossary.find((g) => g.term.trim().slice(0, MAX_TERM) === parsed.ref);
  if (!entry?.definition.trim()) return null;
  const correct = entry.definition.trim();
  const decoys = stableShuffle(
    [...new Set(pool.map((d) => d.trim()))].filter((d) => d && d !== correct),
    item.itemKey,
  ).slice(0, KEYS.length - 1);
  if (decoys.length === 0) return null;
  const texts = stableShuffle([correct, ...decoys], `${item.itemKey}:order`);
  const options = texts.map((t, i) => ({ key: KEYS[i]!, text: t }));
  return {
    type: 'mcq',
    id: item.itemKey,
    prompt: text.glossaryPrompt(entry.term.trim()),
    options,
    answer: options.find((o) => o.text === correct)!.key,
    explanation: `${entry.term.trim()} : ${correct}`,
  };
}

/** Résultats envoyés au serveur : juste seulement si réussie du premier coup. */
export function reviewResults(items: ReviewItem[], results: Record<string, StepResult>) {
  return items
    .filter((item) => results[item.itemKey] !== undefined)
    .map((item) => ({ ...item, correct: results[item.itemKey] === 'firstTry' }));
}
