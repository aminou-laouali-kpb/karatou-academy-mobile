/** Leçons pilotes de Karatou Kids : ce qui sera publié doit marcher dans le lecteur, en trois langues. */
import pilots from '../../../../docs/contenu/karatou-kids/lecons-pilotes.json';
import { lessonToSteps, type LessonContent } from '@/lesson-engine';

const LANGS = ['fr', 'en', 'ha'] as const;
const lessons = Object.entries(pilots.lessons as unknown as Record<string, Record<string, LessonContent>>);
const words = (text: string) => text.split(/\s+/).filter(Boolean).length;

it('une leçon écrite par module', () => {
  expect(lessons.map(([key]) => key).sort()).toEqual(
    pilots.modules.map((m) => `${m.slug}/${m.courses[0]!.key}`).sort(),
  );
});

describe.each(lessons)('%s', (_key, lesson) => {
  const steps = LANGS.map((lang) => lessonToSteps(lesson[lang]!, { lang, duration: '8 min' }));

  it('mêmes étapes et mêmes réponses dans les trois langues (correction serveur par position)', () => {
    const shape = steps.map((list) => list.map((s) => (s.type === 'mcq' ? `${s.id}:${s.answer}` : s.type)));
    expect(shape[0]!.filter((s) => s.startsWith('q'))).toHaveLength(3);
    const withoutCards = shape.map((list) => list.filter((s) => s !== 'explain'));
    expect(withoutCards[1]).toEqual(withoutCards[0]);
    expect(withoutCards[2]).toEqual(withoutCards[0]);
  });

  it('cartes courtes : 60 mots au plus', () => {
    const bodies = steps.flat().flatMap((s) => (s.type === 'explain' ? [s.body] : []));
    expect(Math.max(...bodies.map(words))).toBeLessThanOrEqual(60);
  });
});
