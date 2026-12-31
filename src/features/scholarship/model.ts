/**
 * Résultat de `karatou_redeem_scholarship` (E18). Pur TS pour rester testable.
 */

export type RedeemOutcome =
  | 'redeemed'
  | 'already_claimed'
  /** Code à usage unique, déjà utilisé par quelqu'un d'autre. */
  | 'claimed'
  | 'invalid'
  | 'expired'
  | 'role_not_allowed'
  | 'rate_limited'
  | 'auth_required'
  | 'unknown';

export type RedeemResult = {
  outcome: RedeemOutcome;
  organizationName: string | null;
  code: string;
};

const OUTCOMES: readonly RedeemOutcome[] = [
  'redeemed',
  'already_claimed',
  'claimed',
  'invalid',
  'expired',
  'role_not_allowed',
  'rate_limited',
  'auth_required',
];

/** Code saisi ou reçu par lien : majuscules, sans espaces ni caractères parasites. */
export const normalizeCode = (raw: string) => raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 40);

/** La RPC renvoie une table : on lit la première ligne. */
export function parseRedeemResult(data: unknown, code: string): RedeemResult {
  const row = Array.isArray(data) ? data[0] : data;
  const o = row && typeof row === 'object' ? (row as Record<string, unknown>) : {};
  const outcome = OUTCOMES.find((r) => r === o.result) ?? 'unknown';
  const name = typeof o.organization_name === 'string' && o.organization_name ? o.organization_name : null;
  const returned = typeof o.scholarship_code === 'string' && o.scholarship_code ? o.scholarship_code : code;
  return { outcome, organizationName: name, code: returned };
}

export const isSuccess = (outcome: RedeemOutcome) => outcome === 'redeemed' || outcome === 'already_claimed';
