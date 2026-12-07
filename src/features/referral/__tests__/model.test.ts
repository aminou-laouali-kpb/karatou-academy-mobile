import { canClaim, normalizeReferralCode, parseClaimOutcome, parseMyReferral } from '../model';

const NOW = Date.parse('2026-12-07T12:00:00Z');

describe('parrainage', () => {
  it('nettoie le code saisi', () => {
    expect(normalizeReferralCode(' ab c2-9x ')).toBe('ABC29X');
    expect(normalizeReferralCode('o0i1lmnpqr')).toBe('LMNPQR');
  });

  it('lit les réponses de la base', () => {
    expect(parseClaimOutcome('too_late')).toBe('too_late');
    expect(parseClaimOutcome('???')).toBe('invalid');
    expect(parseMyReferral([{ code: 'ABC234', invited: 3, rewarded: 1 }])).toEqual({
      code: 'ABC234',
      invited: 3,
      rewarded: 1,
    });
    expect(parseMyReferral([])).toBeNull();
    expect(parseMyReferral(null)).toBeNull();
  });

  it('propose la saisie du code pendant 14 jours après l’inscription', () => {
    expect(canClaim('2026-12-01T12:00:00Z', NOW)).toBe(true);
    expect(canClaim('2026-11-20T12:00:00Z', NOW)).toBe(false);
    expect(canClaim(undefined, NOW)).toBe(false);
    expect(canClaim('pas une date', NOW)).toBe(false);
  });
});
