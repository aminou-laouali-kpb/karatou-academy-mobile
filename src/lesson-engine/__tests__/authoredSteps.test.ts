import pilots from '../../../content/interactive-steps/pilots.fr.json';
import c1 from '../samples/ia-c1.json';
import { SAMPLE_ORDER, SAMPLE_STEPS } from '../samples/steps';
import {
  GRADED,
  templateBlanks,
  lessonToSteps,
  mergeAuthoredSteps,
  parseAuthoredSteps,
  parseLessonContent,
  parseStep,
  type LessonContent,
  type Step,
} from '..';

const body = parseLessonContent(c1.fr) as LessonContent;
const derived = (offline = false) => lessonToSteps(body, { lang: 'fr', duration: '25 min', offline });
const ids = (steps: Step[]) => steps.map((step) => step.id);

describe('parseStep', () => {
  it('garde chaque étape factice de la galerie telle quelle', () => {
    for (const type of SAMPLE_ORDER) expect(parseStep(SAMPLE_STEPS[type])).toEqual(SAMPLE_STEPS[type]);
  });

  it('refuse un identifiant manquant ou réservé au quiz et aux questions reposées', () => {
    const tf = { type: 'true_false', statement: 'S', answer: true, explanation: '' };
    expect(parseStep({ ...tf })).toBeNull();
    expect(parseStep({ ...tf, id: 'q1' })).toBeNull();
    expect(parseStep({ ...tf, id: 'x~again' })).toBeNull();
    expect(parseStep({ ...tf, id: 'q1-bis' })).not.toBeNull();
  });

  it('refuse les étapes qui bloqueraient la leçon', () => {
    const opts = [
      { key: 'A', text: 'a' },
      { key: 'B', text: 'b' },
    ];
    expect(parseStep({ type: 'mcq', id: 'm', prompt: 'P', options: opts, answer: 'C' })).toBeNull();
    expect(
      parseStep({ type: 'mcq', id: 'm', prompt: 'P', options: [opts[0], opts[0]], answer: 'A' }),
    ).toBeNull();
    expect(parseStep({ type: 'multi', id: 'm', prompt: 'P', options: opts, answers: [] })).toBeNull();
    expect(parseStep({ type: 'multi', id: 'm', prompt: 'P', options: opts, answers: ['A', 'Z'] })).toBeNull();
    expect(parseStep({ type: 'true_false', id: 't', statement: 'S', answer: 'oui' })).toBeNull();
    expect(
      parseStep({ type: 'fill_blank', id: 'f', template: '{{0}} {{1}}', bank: ['a', 'b'], answer: ['a'] }),
    ).toBeNull();
    expect(
      parseStep({ type: 'fill_blank', id: 'f', template: '{{0}}', bank: ['b'], answer: ['a'] }),
    ).toBeNull();
    expect(
      parseStep({
        type: 'fill_blank',
        id: 'f',
        template: '{{0}} {{0}}',
        bank: ['a', 'a'],
        answer: ['a', 'a'],
      }),
    ).toBeNull();
    expect(parseStep({ type: 'order', id: 'o', itemsInOrder: ['a'] })).toBeNull();
    expect(parseStep({ type: 'order', id: 'o', itemsInOrder: ['a', 'a'] })).toBeNull();
    expect(parseStep({ type: 'match', id: 'p', pairs: [{ left: 'a', right: 'x' }] })).toBeNull();
    expect(
      parseStep({
        type: 'match',
        id: 'p',
        pairs: [
          { left: 'a', right: 'x' },
          { left: 'b', right: 'x' },
        ],
      }),
    ).toBeNull();
    expect(parseStep({ type: 'video', id: 'v', youtubeId: 'court', videoLang: 'fr' })).toBeNull();
    expect(parseStep({ type: 'video', id: 'v', youtubeId: 'OlHLuouQCP8', videoLang: 'de' })).toBeNull();
    expect(parseStep({ type: 'explain', id: 'e', body: '' })).toBeNull();
    expect(parseStep({ type: 'predict_reveal', id: 'r', challenge: 'C' })).toBeNull();
    expect(parseStep({ type: 'checklist', id: 'c', items: [] })).toBeNull();
    expect(parseStep({ type: 'reflection', id: 'r', prompt: ' ' })).toBeNull();
    expect(parseStep({ type: 'recap', id: 'r', points: [] })).toBeNull();
    expect(parseStep({ type: 'intro', id: 'i' })).toBeNull();
    expect(parseStep({ type: 'inconnu', id: 'x' })).toBeNull();
    expect(parseStep('texte')).toBeNull();
  });

  it('accepte une banque avec des mots répétés et des intrus', () => {
    const step = parseStep({
      type: 'fill_blank',
      id: 'f',
      template: '{{0}} {{1}}',
      bank: ['a', 'a', 'z'],
      answer: ['a', 'a'],
    });
    expect(step).toMatchObject({ answer: ['a', 'a'], explanation: '' });
  });

  it("n'accepte qu'une image en https et une durée positive", () => {
    expect(parseStep({ type: 'explain', id: 'e', body: 'B', imageUrl: 'http://x' })).toEqual({
      type: 'explain',
      id: 'e',
      body: 'B',
    });
    expect(parseStep({ type: 'intro', id: 'i', title: 'T', estMinutes: -1 })).toMatchObject({
      estMinutes: 5,
      objective: '',
    });
  });

  it('compte les trous du modèle', () => {
    expect(templateBlanks('Un {{0}} suit des {{1}}')).toBe(2);
    expect(templateBlanks('sans trou')).toBe(0);
    expect(templateBlanks('{{1}} seul')).toBe(-1);
  });
});

describe('parseAuthoredSteps', () => {
  it('retire les étapes abîmées et les doublons', () => {
    const steps = parseAuthoredSteps([
      SAMPLE_STEPS.true_false,
      { ...SAMPLE_STEPS.mcq, answer: 'Z' },
      SAMPLE_STEPS.true_false,
      null,
    ]);
    expect(steps).toEqual([SAMPLE_STEPS.true_false]);
  });

  it('renvoie null sans étape de contenu (le lecteur dérive alors tout du corps)', () => {
    expect(parseAuthoredSteps(undefined)).toBeNull();
    expect(parseAuthoredSteps({ fr: [] })).toBeNull();
    expect(parseAuthoredSteps([])).toBeNull();
    expect(parseAuthoredSteps([SAMPLE_STEPS.intro, SAMPLE_STEPS.video])).toBeNull();
  });
});

describe('mergeAuthoredSteps', () => {
  const own: Step[] = [SAMPLE_STEPS.explain, SAMPLE_STEPS.order, SAMPLE_STEPS.reflection, SAMPLE_STEPS.recap];

  it("ajoute l'intro, la vidéo et le quiz du corps, avant la réflexion et le récap", () => {
    const merged = mergeAuthoredSteps(derived(), own);
    const quiz = ids(derived()).filter((id) => /^q\d+$/.test(id));
    expect(quiz.length).toBeGreaterThan(0);
    expect(ids(merged)).toEqual([
      'intro',
      'video',
      'dev-explain',
      'dev-order',
      ...quiz,
      'dev-reflection',
      'dev-recap',
    ]);
  });

  it("garde l'intro et la vidéo rédigées, en tête", () => {
    const merged = mergeAuthoredSteps(derived(), [
      SAMPLE_STEPS.explain,
      SAMPLE_STEPS.intro,
      SAMPLE_STEPS.video,
    ]);
    expect(ids(merged).slice(0, 3)).toEqual(['dev-intro', 'dev-explain', 'dev-video']);
    expect(ids(merged)).not.toContain('video');
    expect(ids(merged)).not.toContain('intro');
  });

  it('saute toute vidéo hors ligne', () => {
    expect(ids(mergeAuthoredSteps(derived(true), own, { offline: true }))).not.toContain('video');
    const merged = mergeAuthoredSteps(derived(true), [...own, SAMPLE_STEPS.video], { offline: true });
    expect(merged.some((step) => step.type === 'video')).toBe(false);
  });

  it('met le quiz à la fin sans étape de clôture', () => {
    const merged = mergeAuthoredSteps([], [SAMPLE_STEPS.explain]);
    expect(ids(merged)).toEqual(['dev-explain']);
  });
});

describe('leçons pilotes (content/interactive-steps)', () => {
  it.each(pilots.lessons.map((lesson) => [lesson.courseId, lesson.steps] as const))(
    '%s : aucune étape retirée, au moins 4 types notés, identifiants préfixés',
    (courseId, raw) => {
      const steps = parseAuthoredSteps(raw);
      expect(steps).not.toBeNull();
      expect(steps).toHaveLength(raw.length);
      const graded = new Set(
        steps!.map((s) => s.type).filter((t) => (GRADED as readonly string[]).includes(t)),
      );
      expect(graded.size).toBeGreaterThanOrEqual(4);
      for (const step of steps!) expect(step.id.startsWith(`${courseId}-`)).toBe(true);
    },
  );

  it('couvre 8 leçons de 8 modules différents', () => {
    expect(new Set(pilots.lessons.map((lesson) => lesson.moduleSlug)).size).toBe(8);
  });
});
