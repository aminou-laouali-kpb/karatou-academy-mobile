import { effectiveStatus, isCertifying, isRefusedForGood, parseCertificates, verifyUrl } from '../model';

describe('certificats', () => {
  const now = new Date('2026-11-30T12:00:00Z');

  it('lit les lignes, du plus récent au plus ancien', () => {
    const list = parseCertificates(
      [
        { id: '1', uid: 'KA-2026-ANA-AAAAAA', user_name: 'Awa', module_slug: 'm1', module_name: 'Analyse', issued_at: '2026-01-10T00:00:00Z', expires_at: '2027-01-10T00:00:00Z', status: 'active' },
        { id: '2', uid: 'KA-2025-EXC-BBBBBB', user_name: 'Awa', module_slug: 'm2', module_name: 'Excel', issued_at: '2025-03-01T00:00:00Z', expires_at: '2026-03-01T00:00:00Z', status: 'active' },
        { id: '3', uid: '', status: 'active' },
        null,
      ],
      now,
    );
    expect(list.map((c) => c.uid)).toEqual(['KA-2026-ANA-AAAAAA', 'KA-2025-EXC-BBBBBB']);
    expect(list[0]?.status).toBe('active');
    expect(list[1]?.status).toBe('expired');
    expect(parseCertificates(undefined)).toEqual([]);
  });

  it('calcule le statut affiché', () => {
    expect(effectiveStatus('revoked', null, now)).toBe('revoked');
    expect(effectiveStatus('expired', null, now)).toBe('expired');
    expect(effectiveStatus('active', null, now)).toBe('active');
  });

  it('construit le lien de vérification public', () => {
    expect(verifyUrl('KA-2026-ANA-AAAAAA')).toBe('https://verify.karatou.academy/verify/KA-2026-ANA-AAAAAA');
  });

  it('reconnaît un refus définitif : révoqué, ou module trop court', () => {
    expect(isRefusedForGood({ message: 'certificate revoked' })).toBe(true);
    expect(isRefusedForGood({ message: 'module not certifying' })).toBe(true);
    expect(isRefusedForGood({ message: 'module not completed (1 / 3)' })).toBe(false);
    expect(isRefusedForGood(null)).toBe(false);
  });

  it('un module de moins de trois leçons ne certifie pas', () => {
    expect(isCertifying({ lessons: ['l1', 'l2'] })).toBe(false);
    expect(isCertifying({ lessons: ['l1', 'l2', 'l3'] })).toBe(true);
  });
});
