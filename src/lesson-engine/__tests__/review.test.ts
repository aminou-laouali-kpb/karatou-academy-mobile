import type { LessonContent } from '../lessonContent';
import {
  enrollmentItems,
  glossaryKey,
  MAX_ITEMS_PER_CALL,
  parseItemKey,
  quizKey,
  reviewCard,
  reviewResults,
  type ReviewItem,
} from '../review';

const lesson: LessonContent = {
  title: 'Leçon',
  objective: 'o',
  content: [],
  quiz: [
    { question: 'Q1 ?', options: [{ key: 'a', text: 'A' }, { key: 'b', text: 'B' }], answer: 'a', explanation: 'E1' },
    { question: 'Q2 ?', options: [{ key: 'a', text: 'A' }, { key: 'b', text: 'B' }], answer: 'b', explanation: 'E2' },
    { question: 'Q3 ?', options: [{ key: 'a', text: 'A' }, { key: 'b', text: 'B' }], answer: 'a', explanation: 'E3' },
  ],
  glossary: [
    { term: 'IA', definition: 'Intelligence artificielle' },
    { term: ' Donnée ', definition: 'Information brute' },
    { term: 'IA', definition: 'doublon' },
    { term: 'Vide', definition: '  ' },
  ],
} as unknown as LessonContent;

const text = { glossaryPrompt: (term: string) => `Que signifie « ${term} » ?` };

describe('clés', () => {
  it('suit le format de la base', () => {
    expect(glossaryKey('c1', ' IA ')).toBe('gloss:c1:IA');
    expect(quizKey('c1', 3)).toBe('q:c1:3');
    expect(parseItemKey('gloss:c1:Taux: de change')).toEqual({ kind: 'glossary', courseId: 'c1', ref: 'Taux: de change' });
    expect(parseItemKey('q:c-2:4')).toEqual({ kind: 'quiz', courseId: 'c-2', ref: '4' });
    expect(parseItemKey('x:c1:1')).toBeNull();
    expect(parseItemKey('q:c 1:1')).toBeNull();
  });
});

describe('enrollmentItems', () => {
  it('inscrit le glossaire et les questions non réussies du premier coup', () => {
    const items = enrollmentItems('m', 'c1', lesson, { q1: 'firstTry', q2: 'afterRetry', q3: 'failed' });
    expect(items.map((i) => i.itemKey)).toEqual(['gloss:c1:IA', 'gloss:c1:Donnée', 'q:c1:2', 'q:c1:3']);
    expect(items[0]).toEqual({ itemKey: 'gloss:c1:IA', moduleSlug: 'm', courseId: 'c1', kind: 'glossary' });
    expect(items[2]?.kind).toBe('quiz');
  });

  it('suit la place de la question dans la base quand une question illisible a été retirée', () => {
    const gap = { ...lesson, quiz: lesson.quiz.slice(1).map((quiz, i) => ({ ...quiz, position: i + 3 })) };
    const items = enrollmentItems('m', 'c1', gap, { q3: 'failed' }).filter((item) => item.kind === 'quiz');
    expect(items.map((item) => item.itemKey)).toEqual(['q:c1:3']);
    expect(reviewCard(items[0]!, gap, [], text)).toMatchObject({ prompt: 'Q2 ?' });
    expect(reviewCard({ ...items[0]!, itemKey: 'q:c1:2' }, gap, [], text)).toBeNull();
  });

  it('refuse un identifiant de cours que la base rejetterait', () => {
    expect(enrollmentItems('m', 'c 1', lesson, {})).toEqual([]);
    expect(enrollmentItems('', 'c1', lesson, {})).toEqual([]);
  });

  it('plafonne à 50 cartes par appel', () => {
    const big = {
      ...lesson,
      glossary: Array.from({ length: 60 }, (_, i) => ({ term: `T${i}`, definition: `D${i}` })),
    } as unknown as LessonContent;
    expect(enrollmentItems('m', 'c1', big, {})).toHaveLength(MAX_ITEMS_PER_CALL);
  });
});

describe('reviewCard', () => {
  const quizItem: ReviewItem = { itemKey: 'q:c1:2', moduleSlug: 'm', courseId: 'c1', kind: 'quiz' };
  const glossItem: ReviewItem = { itemKey: 'gloss:c1:IA', moduleSlug: 'm', courseId: 'c1', kind: 'glossary' };

  it('repose la question du quiz', () => {
    expect(reviewCard(quizItem, lesson, [], text)).toEqual({
      type: 'mcq',
      id: 'q:c1:2',
      prompt: 'Q2 ?',
      options: lesson.quiz[1]!.options,
      answer: 'b',
      explanation: 'E2',
    });
    expect(reviewCard({ ...quizItem, itemKey: 'q:c1:9' }, lesson, [], text)).toBeNull();
  });

  it('pose un terme avec des leurres, dans un ordre stable', () => {
    const pool = ['Intelligence artificielle', 'Information brute', 'Tableur', 'Moyenne', 'Médiane'];
    const card = reviewCard(glossItem, lesson, pool, text);
    expect(card?.type).toBe('mcq');
    if (card?.type !== 'mcq') return;
    expect(card.prompt).toBe('Que signifie « IA » ?');
    expect(card.options).toHaveLength(4);
    expect(new Set(card.options.map((o) => o.text)).size).toBe(4);
    expect(card.options.find((o) => o.key === card.answer)?.text).toBe('Intelligence artificielle');
    expect(reviewCard(glossItem, lesson, pool, text)).toEqual(card);
  });

  it('renonce sans leurre, sans terme ou avec une clé invalide', () => {
    expect(reviewCard(glossItem, lesson, ['Intelligence artificielle'], text)).toBeNull();
    expect(reviewCard({ ...glossItem, itemKey: 'gloss:c1:Absent' }, lesson, ['x'], text)).toBeNull();
    expect(reviewCard({ ...glossItem, itemKey: 'gloss:c1:Vide' }, lesson, ['x'], text)).toBeNull();
    expect(reviewCard({ ...glossItem, itemKey: 'bad' }, lesson, ['x'], text)).toBeNull();
  });
});

describe('reviewResults', () => {
  it('ne compte juste qu’une carte réussie du premier coup', () => {
    const items: ReviewItem[] = [
      { itemKey: 'q:c1:1', moduleSlug: 'm', courseId: 'c1', kind: 'quiz' },
      { itemKey: 'q:c1:2', moduleSlug: 'm', courseId: 'c1', kind: 'quiz' },
      { itemKey: 'q:c1:3', moduleSlug: 'm', courseId: 'c1', kind: 'quiz' },
    ];
    expect(reviewResults(items, { 'q:c1:1': 'firstTry', 'q:c1:2': 'afterRetry' })).toEqual([
      { ...items[0], correct: true },
      { ...items[1], correct: false },
    ]);
  });
});
