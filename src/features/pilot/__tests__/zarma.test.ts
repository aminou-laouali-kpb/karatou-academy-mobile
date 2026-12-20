import dje from '@/i18n/locales/dje.json';
import { lessonSpeechBlocks, lessonToSteps, speechLabelsFrom } from '@/lesson-engine';

import { ZARMA_PILOT, showsZarmaPilot, zarmaPilotBody } from '../zarma';

describe('leçon pilote en zarma', () => {
  const body = zarmaPilotBody();
  const steps = body ? lessonToSteps(body, { lang: 'fr' }) : [];

  it('n’apparaît que quand l’app est en zarma', () => {
    expect(showsZarmaPilot('dje')).toBe(true);
    expect(['fr', 'en', 'ha'].map(showsZarmaPilot)).toEqual([false, false, false]);
  });

  it('a un texte complet : objectif, trois parties, exemple, pratique, quiz, lexique', () => {
    expect(body).not.toBeNull();
    expect(body!.id).toBe(ZARMA_PILOT.courseId);
    expect(body!.objective).not.toBe('');
    expect(body!.content).toHaveLength(3);
    expect(body!.quiz).toHaveLength(4);
    expect(body!.glossary).toHaveLength(4);
    expect(body!.practice.instructions).toHaveLength(3);
    expect(Object.values(body!.example).every((text) => text.length > 0)).toBe(true);
  });

  it('se joue dans le lecteur, sans vidéo (jamais de vidéo française sous un texte zarma)', () => {
    const types = steps.map((step) => step.type);
    expect(types).not.toContain('video');
    expect(types.filter((type) => type === 'mcq')).toHaveLength(4);
    expect(types).toEqual(expect.arrayContaining(['intro', 'explain', 'predict_reveal', 'checklist', 'match', 'recap']));
  });

  it('a en zarma tous les mots lus autour du contenu', () => {
    const lesson = dje.lesson as Record<string, unknown>;
    const spoken = ['objective', 'challenge', 'solution', 'impact', 'recap', 'correctTitle', 'incorrectTitle', 'revealedShownTitle'];
    expect(spoken.filter((key) => typeof lesson[key] !== 'string' || lesson[key] === '')).toEqual([]);
  });

  it('donne des blocs que l’API Namu accepte (2 000 caractères au plus)', () => {
    const blocks = lessonSpeechBlocks(steps, speechLabelsFrom(dje.lesson));
    expect(blocks.length).toBeGreaterThan(20);
    expect(blocks.filter((block) => block.length > 2000)).toEqual([]);
  });
});
