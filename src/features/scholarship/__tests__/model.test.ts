import { isSuccess, normalizeCode, parseRedeemResult } from '../model';

describe('code de bourse', () => {
  it('normalise la saisie', () => {
    expect(normalizeCode(' pnud-2026 ab ')).toBe('PNUD-2026AB');
    expect(normalizeCode('é/x')).toBe('X');
  });

  it('lit la première ligne renvoyée par la RPC', () => {
    expect(
      parseRedeemResult(
        [{ result: 'redeemed', message: 'ok', organization_id: 'o1', organization_name: 'PNUD', scholarship_code: 'PNUD-1' }],
        'pnud-1',
      ),
    ).toEqual({ outcome: 'redeemed', organizationName: 'PNUD', code: 'PNUD-1' });
    expect(parseRedeemResult([{ result: 'expired', organization_name: null }], 'X')).toEqual({
      outcome: 'expired',
      organizationName: null,
      code: 'X',
    });
  });

  it('code à usage unique déjà pris par quelqu’un d’autre : le dit, sans parler de panne', () => {
    const { outcome } = parseRedeemResult([{ result: 'claimed' }], 'X');
    expect(outcome).toBe('claimed');
    expect(isSuccess(outcome)).toBe(false);
  });

  it('ramène un résultat inconnu à « unknown »', () => {
    expect(parseRedeemResult([], 'X').outcome).toBe('unknown');
    expect(parseRedeemResult({ result: 'surprise' }, 'X').outcome).toBe('unknown');
  });

  it('sait quand la bourse est active', () => {
    expect(isSuccess('redeemed')).toBe(true);
    expect(isSuccess('already_claimed')).toBe(true);
    expect(isSuccess('invalid')).toBe(false);
  });
});
