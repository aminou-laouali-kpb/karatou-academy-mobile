import { act } from '@testing-library/react-native';

import { isCorrectAnswer, makeChallenge } from '../parentGate';
import { shouldHideFromLeaderboards } from '../privacy';
import { useKidsMode } from '../store';

describe('contrôle parent', () => {
  it('tire des facteurs de 6 à 9 et de 12 à 19', () => {
    expect(makeChallenge(() => 0)).toEqual({ a: 6, b: 12 });
    expect(makeChallenge(() => 0.999)).toEqual({ a: 9, b: 19 });
  });

  it('tire une question au hasard par défaut', () => {
    const { a, b } = makeChallenge();
    expect(a).toBeGreaterThanOrEqual(6);
    expect(a).toBeLessThanOrEqual(9);
    expect(b).toBeGreaterThanOrEqual(12);
    expect(b).toBeLessThanOrEqual(19);
  });

  it('accepte le bon produit, espaces compris', () => {
    expect(isCorrectAnswer({ a: 7, b: 13 }, '91')).toBe(true);
    expect(isCorrectAnswer({ a: 7, b: 13 }, ' 91 ')).toBe(true);
  });

  it('refuse une mauvaise réponse ou ce qui n’est pas un entier', () => {
    const challenge = { a: 7, b: 13 };
    expect(isCorrectAnswer(challenge, '90')).toBe(false);
    expect(isCorrectAnswer(challenge, '')).toBe(false);
    expect(isCorrectAnswer(challenge, '91.0')).toBe(false);
    expect(isCorrectAnswer(challenge, '-91')).toBe(false);
    expect(isCorrectAnswer(challenge, '7*13')).toBe(false);
  });
});

describe('sortie des classements', () => {
  it('retire un enfant encore visible, en ligne', () => {
    expect(shouldHideFromLeaderboards(true, true, false)).toBe(true);
  });

  it('ne fait rien hors mode Kids, hors ligne, déjà masqué ou valeur inconnue', () => {
    expect(shouldHideFromLeaderboards(false, true, false)).toBe(false);
    expect(shouldHideFromLeaderboards(true, true, true)).toBe(false);
    expect(shouldHideFromLeaderboards(true, false, false)).toBe(false);
    expect(shouldHideFromLeaderboards(true, undefined, false)).toBe(false);
  });
});

describe('mode Kids enregistré', () => {
  afterEach(() => act(() => useKidsMode.getState().setEnabled(false)));

  it('est désactivé par défaut, puis s’active et se désactive', () => {
    expect(useKidsMode.getState().enabled).toBe(false);
    act(() => useKidsMode.getState().setEnabled(true));
    expect(useKidsMode.getState().enabled).toBe(true);
    act(() => useKidsMode.getState().setEnabled(false));
    expect(useKidsMode.getState().enabled).toBe(false);
  });
});
