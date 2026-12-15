/**
 * Parrainage (S14). La base crée les codes, enregistre les filleuls et donne l'XP
 * (50 au parrain, 20 au filleul) quand le filleul finit sa première leçon.
 */

/** Alphabet des codes : six caractères sans 0, O, 1 ni I. */
const CODE_CHARS = /[^A-HJ-NP-Z2-9]/g;
export const CODE_LENGTH = 6;
/** Le code se déclare dans les 14 jours qui suivent l'inscription. */
export const CLAIM_WINDOW_DAYS = 14;

export type ClaimOutcome = 'ok' | 'already' | 'invalid' | 'self' | 'too_late';
const OUTCOMES: readonly ClaimOutcome[] = ['ok', 'already', 'invalid', 'self', 'too_late'];

export type MyReferral = { code: string; invited: number; rewarded: number };

/** Majuscules, sans espace ni caractère hors alphabet (O → 0 refusé, comme en base). */
export function normalizeReferralCode(raw: string): string {
  return raw.toUpperCase().replace(CODE_CHARS, '').slice(0, CODE_LENGTH);
}

export function parseClaimOutcome(value: unknown): ClaimOutcome {
  return OUTCOMES.find((o) => o === value) ?? 'invalid';
}

export function parseMyReferral(rows: unknown): MyReferral | null {
  const row = Array.isArray(rows) ? (rows[0] as Record<string, unknown> | undefined) : undefined;
  if (!row || typeof row.code !== 'string') return null;
  return {
    code: row.code,
    invited: typeof row.invited === 'number' ? row.invited : 0,
    rewarded: typeof row.rewarded === 'number' ? row.rewarded : 0,
  };
}

/** Vrai si le compte a été créé il y a moins de 14 jours (la base revérifie). */
export function canClaim(createdAt: string | undefined, now: number): boolean {
  if (!createdAt) return false;
  const created = Date.parse(createdAt);
  return !Number.isNaN(created) && now - created < CLAIM_WINDOW_DAYS * 24 * 60 * 60 * 1000;
}
