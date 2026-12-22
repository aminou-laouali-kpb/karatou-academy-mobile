import { SAMPLE_STEPS } from '../samples/steps';
import { bankOrder, initialDraft } from '../draft';
import {
  audioKey,
  cleanForSpeech,
  lessonSpeechBlocks,
  speechChunks,
  speechLabelsFrom,
  stepSpeech,
  type SpeechLabels,
} from '../speech';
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

/** Les blocs mis bout à bout, comme la voix du téléphone les lit. */
const say = (...a: Parameters<typeof stepSpeech>) => {
  const blocks = stepSpeech(...a);
  return blocks.length > 0 ? blocks.join(' ') : null;
};

describe('Écouter la leçon : texte lu', () => {
  it('nettoie emojis, Markdown et trous', () => {
    expect(cleanForSpeech('🎯 **Objectif** : un {{0}} suit des ___   règles ✅')).toBe(
      'Objectif : un … suit des … règles',
    );
    expect(cleanForSpeech('  ')).toBe('');
  });

  it('a quelque chose à lire pour chaque étape sauf la vidéo', () => {
    for (const step of all) {
      const text = say(step, labels);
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
    expect(say(mcq, labels)).toBe('Quelle couleur ? A, Rouge. B, Bleu.');
    expect(say(mcq, labels, { phase: 'correct' })).toBe('Bien joué ! Le ciel est bleu.');
    expect(say(mcq, labels, { phase: 'incorrect' })).toBe('Pas tout à fait. Le ciel est bleu.');
    expect(say(mcq, labels, { phase: 'revealed' })).toBe('Voici la bonne réponse. Le ciel est bleu.');
  });

  it('vrai/faux, texte à trous, association', () => {
    const tf: Step = { type: 'true_false', id: 't', statement: 'La Terre est plate', answer: false, explanation: '' };
    expect(say(tf, labels)).toBe('La Terre est plate. Vrai ? Faux ?');
    const fill: Step = {
      type: 'fill_blank',
      id: 'f',
      template: 'Un {{0}} suit des {{1}}',
      bank: ['algorithme', 'étapes'],
      answer: ['algorithme', 'étapes'],
      explanation: '',
    };
    // La banque dans l'ordre affiché à l'écran.
    const shown = bankOrder(fill as Extract<Step, { type: 'fill_blank' }>).map((i) => (fill as { bank: string[] }).bank[i]);
    expect(say(fill, labels)).toBe(`Un … suit des … ${shown.join(', ')}.`);
    const match: Step = { type: 'match', id: 'm', prompt: 'Relie', pairs: [{ left: 'x', right: 'y' }] };
    expect(say(match, labels)).toBe('Relie. x.');
  });

  it('ordre : lit les éléments dans l’ordre affiché, pas dans le bon ordre', () => {
    const order: Step = {
      type: 'order',
      id: 'o',
      prompt: 'Range',
      itemsInOrder: ['un', 'deux', 'trois', 'quatre'],
      explanation: '',
    };
    const shown = initialDraft(order).order!;
    expect(shown).not.toEqual(['un', 'deux', 'trois', 'quatre']);
    expect(say(order, labels)).toBe(`Range. ${shown.map((w) => `${w}.`).join(' ')}`);
  });

  it('défi : la solution seulement une fois révélée', () => {
    const step: Step = {
      type: 'predict_reveal',
      id: 'p',
      challenge: 'Que faire ?',
      solution: 'Ceci',
      impact: 'Gagné',
    };
    expect(say(step, labels)).toBe('Le défi : Que faire ?');
    // Révélé : seulement la solution, le défi vient d'être lu.
    expect(say(step, labels, { phase: 'answering', revealed: true })).toBe(
      'La solution : Ceci. Le résultat : Gagné.',
    );
  });

  it('intro, explication, liste, réflexion, récap', () => {
    expect(
      say({ type: 'intro', id: 'i', title: 'Les données', objective: 'Comprendre', estMinutes: 5 }, labels),
    ).toBe('Les données. Objectif : Comprendre.');
    expect(say({ type: 'intro', id: 'i', title: 'Les données', objective: '', estMinutes: 5 }, labels)).toBe(
      'Les données.',
    );
    expect(say({ type: 'explain', id: 'e', body: 'Texte' }, labels)).toBe('Texte.');
    expect(
      say({ type: 'checklist', id: 'c', title: 'Liste', items: ['a', 'b'], observation: 'Bien' }, labels),
    ).toBe('Liste. a. b. Bien.');
    expect(say({ type: 'reflection', id: 'r', prompt: 'Et toi ?' }, labels)).toBe('Et toi ?');
    expect(say({ type: 'recap', id: 'r', points: ['Un', 'Deux'] }, labels)).toBe('À retenir. Un. Deux.');
    expect(say({ type: 'explain', id: 'e', body: '✅' }, labels)).toBeNull();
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

  it('retour : le titre et l’explication en deux blocs (le titre se réutilise)', () => {
    const tf: Step = { type: 'true_false', id: 't', statement: 'X', answer: true, explanation: 'Parce que.' };
    expect(stepSpeech(tf, labels, { phase: 'correct' })).toEqual(['Bien joué !', 'Parce que.']);
  });

  it('association corrigée : dit le verdict, sans relire les termes', () => {
    const match: Step = { type: 'match', id: 'm', prompt: 'Relie', pairs: [{ left: 'x', right: 'y' }] };
    expect(stepSpeech(match, labels, { phase: 'correct' })).toEqual(['Bien joué !']);
    expect(stepSpeech(match, labels, { phase: 'incorrect' })).toEqual(['Pas tout à fait.']);
    expect(stepSpeech(match, labels, { phase: 'revealed' })).toEqual(['Voici la bonne réponse.']);
    // Les verdicts font partie des blocs à enregistrer ; la question ne change pas.
    expect(lessonSpeechBlocks([match], labels)).toEqual([
      'Relie. x.',
      'Bien joué !',
      'Pas tout à fait.',
      'Voici la bonne réponse.',
    ]);
  });

  it('liste tous les blocs d’une leçon, sans doublon', () => {
    const tf: Step = { type: 'true_false', id: 't', statement: 'X', answer: true, explanation: 'Parce que.' };
    const tf2: Step = { ...tf, id: 't2', statement: 'Y' };
    const reveal: Step = { type: 'predict_reveal', id: 'p', challenge: 'C', solution: 'S', impact: 'I' };
    expect(lessonSpeechBlocks([tf, tf2, reveal], labels)).toEqual([
      'X. Vrai ? Faux ?',
      'Bien joué !',
      'Parce que.',
      'Pas tout à fait.',
      'Voici la bonne réponse.',
      'Y. Vrai ? Faux ?',
      'Le défi : C.',
      'La solution : S. Le résultat : I.',
    ]);
    expect(lessonSpeechBlocks(all, labels).length).toBeGreaterThan(all.length);
  });

  it('nom d’enregistrement stable, différent dès qu’un caractère change', () => {
    expect(audioKey('Sannu')).toBe(audioKey('Sannu'));
    expect(audioKey('Sannu')).not.toBe(audioKey('Sannu.'));
    expect(audioKey('Sannu')).toMatch(/^[0-9a-f]{16}-5$/);
  });

  it('prend les mots lus dans le fichier de langue', () => {
    const l = speechLabelsFrom({ objective: 'Manufa', correctTitle: 'Madalla!', incorrectTitle: 'Ba haka ba', revealedShownTitle: 'Amsar' });
    expect(l.objective).toBe('Manufa');
    expect(l.recap).toBe('');
    expect([l.feedback('correct'), l.feedback('incorrect'), l.feedback('revealed')]).toEqual([
      'Madalla!',
      'Ba haka ba',
      'Amsar',
    ]);
  });
});
