import { act } from '@testing-library/react-native';

import { addFailure, isCorrectAnswer, makeChallenge, NO_FAILURES, pauseLeft } from '../parentGate';
import { shouldHideFromLeaderboards } from '../privacy';
import { useKidsMode } from '../store';

describe('contrôle parent', () => {
  it('tire des facteurs de 6 à 9 et de 12 à 49', () => {
    expect(makeChallenge(() => 0)).toEqual({ a: 6, b: 12 });
    expect(makeChallenge(() => 0.999)).toEqual({ a: 9, b: 49 });
  });

  it('pose au moins cent questions différentes, sans dizaine ronde', () => {
    const steps = Array.from({ length: 100 }, (_, i) => i / 100);
    const questions = steps.flatMap((x) =>
      steps.map((y) => {
        const values = [x, y];
        return makeChallenge(() => values.shift()!);
      }),
    );
    expect(questions.some(({ b }) => b % 10 === 0)).toBe(false);
    expect(new Set(questions.map(({ a, b }) => `${a}x${b}`)).size).toBeGreaterThanOrEqual(100);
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

describe('pause après des erreurs', () => {
  const T = 1_800_000_000_000;
  const failTimes = (n: number) => {
    let failures = NO_FAILURES;
    for (let i = 0; i < n; i += 1) failures = addFailure(failures, T);
    return failures;
  };

  it('laisse deux erreurs, puis 30 s, 60 s, et jamais plus de 120 s', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 50].map((n) => pauseLeft(failTimes(n), T) / 1000)).toEqual([
      0, 0, 0, 30, 60, 120, 120, 120,
    ]);
  });

  it('se termine toute seule', () => {
    expect(pauseLeft(failTimes(3), T + 29_000)).toBe(1000);
    expect(pauseLeft(failTimes(3), T + 30_000)).toBe(0);
  });

  it('oublie les erreurs après un quart d’heure', () => {
    expect(addFailure(failTimes(5), T + 15 * 60_000)).toEqual({ count: 1, lastAt: T + 15 * 60_000 });
    expect(addFailure(failTimes(5), T + 14 * 60_000).count).toBe(6);
  });

  it('n’enferme pas un parent si l’horloge du téléphone recule', () => {
    expect(pauseLeft(failTimes(5), T - 3_600_000)).toBe(0);
    expect(addFailure(failTimes(5), T - 3_600_000).count).toBe(1);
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
