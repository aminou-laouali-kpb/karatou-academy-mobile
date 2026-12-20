/**
 * Contrôle parent avant de quitter le mode Kids : une multiplication qu'un jeune enfant
 * ne fait pas de tête (facteurs de 6 à 9 et de 12 à 19). Ce n'est pas une sécurité forte,
 * seulement un frein, comme dans les apps pour enfants des stores.
 */
export type ParentChallenge = { a: number; b: number };

/** `random` renvoie un nombre dans [0, 1[ (Math.random par défaut, injectable pour les tests). */
export function makeChallenge(random: () => number = Math.random): ParentChallenge {
  const a = 6 + Math.floor(random() * 4);
  const b = 12 + Math.floor(random() * 8);
  return { a, b };
}

/** Accepte la réponse avec espaces autour ; refuse tout ce qui n'est pas un entier. */
export function isCorrectAnswer(challenge: ParentChallenge, answer: string): boolean {
  const trimmed = answer.trim();
  if (!/^\d+$/.test(trimmed)) return false;
  return Number(trimmed) === challenge.a * challenge.b;
}
