/**
 * Contrôle parent du mode Kids : une multiplication qu'un jeune enfant ne fait pas de
 * tête (facteurs de 6 à 9 et de 12 à 49). Ce n'est pas une sécurité forte, seulement un
 * frein, comme dans les apps pour enfants des stores : après trois erreurs, une pause
 * courte empêche d'essayer au hasard, sans jamais enfermer un parent.
 */
export type ParentChallenge = { a: number; b: number };

/** Seconds facteurs possibles : 12 à 49, sans les dizaines rondes (trop faciles). */
const SECOND_FACTORS = Array.from({ length: 38 }, (_, i) => 12 + i).filter((n) => n % 10 !== 0);

/** `random` renvoie un nombre dans [0, 1[ (Math.random par défaut, injectable pour les tests). */
export function makeChallenge(random: () => number = Math.random): ParentChallenge {
  const a = 6 + Math.floor(random() * 4);
  const b = SECOND_FACTORS[Math.floor(random() * SECOND_FACTORS.length)]!;
  return { a, b };
}

/** Accepte la réponse avec espaces autour ; refuse tout ce qui n'est pas un entier. */
export function isCorrectAnswer(challenge: ParentChallenge, answer: string): boolean {
  const trimmed = answer.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  return Number(trimmed) === challenge.a * challenge.b;
}

/** Erreurs récentes au contrôle, et l'heure (epoch, ms) de la dernière. */
export type GateFailures = { count: number; lastAt: number };

export const NO_FAILURES: GateFailures = { count: 0, lastAt: 0 };
/** La pause commence à la 3ᵉ erreur, puis s'allonge à chaque nouvelle erreur, jusqu'à 2 min. */
const FAILURES_BEFORE_PAUSE = 3;
const PAUSES_MS = [30_000, 60_000, 120_000] as const;
/** Sans erreur pendant un quart d'heure, on repart de zéro. */
const FORGET_AFTER_MS = 15 * 60_000;

export function addFailure(failures: GateFailures, now: number): GateFailures {
  const elapsed = now - failures.lastAt;
  const recent = elapsed >= 0 && elapsed < FORGET_AFTER_MS;
  return { count: recent ? failures.count + 1 : 1, lastAt: now };
}

/** Pause restante en ms (0 = on peut répondre). */
export function pauseLeft({ count, lastAt }: GateFailures, now: number): number {
  if (count < FAILURES_BEFORE_PAUSE) return 0;
  const elapsed = now - lastAt;
  // Horloge du téléphone reculée : sans cette sortie, un parent attendrait des heures.
  if (elapsed < 0) return 0;
  const pause = PAUSES_MS[Math.min(count - FAILURES_BEFORE_PAUSE, PAUSES_MS.length - 1)]!;
  return Math.max(0, pause - elapsed);
}
