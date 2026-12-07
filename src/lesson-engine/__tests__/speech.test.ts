import { SAMPLE_STEPS } from '../samples/steps';
import { cleanForSpeech, speechChunks, stepSpeech, type SpeechLabels } from '../speech';
import type { Step } from '../types';

const labels: SpeechLabels = {
  objective: 'Objectif',
  challenge: 'Le défi',
  solution: 'La solution',
  impact: 'Le résultat',
  recap: 'À retenir',
  true: 'Vrai',
  false: 'Faux',
  feedback: (phase) => ({ correct: 'Bien joué !', incorrect: 'Pas tout à fait', revealed: 'Voici la bonne réponse' })[phase],
};

const all = Object.values(SAMPLE_STEPS) as Step[];

describe('Écouter la leçon : texte lu', () => {
  it('nettoie emojis, Markdown et trous', () => {
    expect(cleanForSpeech('🎯 **Objectif** : un {{0}} suit des ___   règles ✅')).toBe(
      'Objectif : un … suit des … règles',
    );
    expect(cleanForSpeech('  ')).toBe('');
  });

  it('a quelque chose à lire pour chaque étape sauf la vidéo', () => {
    for (const step of all) {
      const text = stepSpeech(step, labels, { phase: 'answering', draft: { order: ['b', 'a'] } });
      if (step.type === 'video') expect(text).toBeNull();
      else expect(text).toEqual(expect.any(String));
    }
  });

  it('lit la question et les choix, jamais la réponse avant de répondre', () => {
    const mcq: Step = {
      type: 'mcq',
      id: 'q',
      prompt: 'Quelle couleur ?',
      options: [
        { key: 'a', text: 'Rouge' },
        { key: 'b', text: 'Bleu' },
      ],
      answer: 'b',
      explanation: 'Le ciel est bleu.',
    };
    expect(stepSpeech(mcq, labels)).toBe('Quelle couleur ? A, Rouge. B, Bleu.');
    expect(stepSpeech(mcq, labels, { phase: 'correct' })).toBe('Bien joué ! Le ciel est bleu.');
    expect(stepSpeech(mcq, labels, { phase: 'incorrect' })).toBe('Pas tout à fait. Le ciel est bleu.');
    expect(stepSpeech(mcq, labels, { phase: 'revealed' })).toBe('Voici la bonne réponse. Le ciel est bleu.');
  });

  it('vrai/faux, texte à trous, association', () => {
    const tf: Step = { type: 'true_false', id: 't', statement: 'La Terre est plate', answer: false, explanation: '' };
    expect(stepSpeech(tf, labels)).toBe('La Terre est plate. Vrai ? Faux ?');
    const fill: Step = {
      type: 'fill_blank',
      id: 'f',
      template: 'Un {{0}} suit des {{1}}',
      bank: ['algorithme', 'étapes'],
      answer: ['algorithme', 'étapes'],
      explanation: '',
    };
    expect(stepSpeech(fill, labels)).toBe('Un … suit des … algorithme, étapes.');
    const match: Step = { type: 'match', id: 'm', prompt: 'Relie', pairs: [{ left: 'x', right: 'y' }] };
    expect(stepSpeech(match, labels)).toBe('Relie. x.');
  });

  it('ordre : lit les éléments dans l’ordre affiché, pas dans le bon ordre', () => {
    const order: Step = { type: 'order', id: 'o', prompt: 'Range', itemsInOrder: ['un', 'deux'], explanation: '' };
    expect(stepSpeech(order, labels, { phase: 'answering', draft: { order: ['deux', 'un'] } })).toBe(
      'Range. deux. un.',
    );
    expect(stepSpeech(order, labels)).toBe('Range.');
  });

  it('défi : la solution seulement une fois révélée', () => {
    const step: Step = {
      type: 'predict_reveal',
      id: 'p',
      challenge: 'Que faire ?',
      solution: 'Ceci',
      impact: 'Gagné',
    };
    expect(stepSpeech(step, labels)).toBe('Le défi : Que faire ?');
    expect(stepSpeech(step, labels, { phase: 'answering', draft: { revealed: true } })).toBe(
      'Le défi : Que faire ? La solution : Ceci. Le résultat : Gagné.',
    );
  });

  it('intro, explication, liste, réflexion, récap', () => {
    expect(
      stepSpeech({ type: 'intro', id: 'i', title: 'Les données', objective: 'Comprendre', estMinutes: 5 }, labels),
    ).toBe('Les données. Objectif : Comprendre.');
    expect(stepSpeech({ type: 'intro', id: 'i', title: 'Les données', objective: '', estMinutes: 5 }, labels)).toBe(
      'Les données.',
    );
    expect(stepSpeech({ type: 'explain', id: 'e', body: 'Texte' }, labels)).toBe('Texte.');
    expect(
      stepSpeech({ type: 'checklist', id: 'c', title: 'Liste', items: ['a', 'b'], observation: 'Bien' }, labels),
    ).toBe('Liste. a. b. Bien.');
    expect(stepSpeech({ type: 'reflection', id: 'r', prompt: 'Et toi ?' }, labels)).toBe('Et toi ?');
    expect(stepSpeech({ type: 'recap', id: 'r', points: ['Un', 'Deux'] }, labels)).toBe('À retenir. Un. Deux.');
    expect(stepSpeech({ type: 'explain', id: 'e', body: '✅' }, labels)).toBeNull();
  });

  it('découpe les longs textes aux fins de phrase', () => {
    expect(speechChunks('Court.')).toEqual(['Court.']);
    expect(speechChunks('')).toEqual([]);
    const text = 'Phrase un. Phrase deux. Phrase trois.';
    expect(speechChunks(text, 24)).toEqual(['Phrase un. Phrase deux.', 'Phrase trois.']);
    // Sans fin de phrase : coupe à un espace.
    expect(speechChunks('aaaa bbbb cccc', 10)).toEqual(['aaaa bbbb', 'cccc']);
    // Sans espace : coupe net.
    expect(speechChunks('abcdefghij', 4)).toEqual(['abcd', 'efgh', 'ij']);
  });
});
