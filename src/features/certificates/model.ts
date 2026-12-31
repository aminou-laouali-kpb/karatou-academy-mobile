/**
 * Certificats de module (E14), lus dans `karatou_certificates` (RLS : les siens).
 * Pur TS pour rester testable.
 */

export type CertificateStatus = 'active' | 'expired' | 'revoked';

export type Certificate = {
  id: string;
  uid: string;
  userName: string;
  moduleSlug: string;
  moduleName: string;
  issuedAt: string;
  expiresAt: string | null;
  status: CertificateStatus;
};

/** Même domaine que les QR codes de la web app (`src/lib/verification.ts`). */
export const VERIFY_BASE_URL = 'https://verify.karatou.academy';

export const verifyUrl = (uid: string) => `${VERIFY_BASE_URL}/verify/${encodeURIComponent(uid)}`;

/** Préfixe des certificats de parcours dans `module_slug` (`track:<slug>`). */
export const TRACK_PREFIX = 'track:';
export const isTrackCertificate = (c: Pick<Certificate, 'moduleSlug'>) => c.moduleSlug.startsWith(TRACK_PREFIX);
export const trackCertificateKey = (trackSlug: string) => `${TRACK_PREFIX}${trackSlug}`;

const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** Un certificat actif dont la date est passée est affiché comme expiré. */
export function effectiveStatus(status: string, expiresAt: string | null, now: Date): CertificateStatus {
  if (status === 'revoked') return 'revoked';
  if (status === 'expired') return 'expired';
  if (expiresAt && Date.parse(expiresAt) < now.getTime()) return 'expired';
  return 'active';
}

export function parseCertificates(rows: unknown, now = new Date()): Certificate[] {
  return (Array.isArray(rows) ? rows : [])
    .filter((r): r is Record<string, unknown> => Boolean(r) && typeof r === 'object')
    .map((r) => {
      const expiresAt = str(r.expires_at) || null;
      return {
        id: str(r.id),
        uid: str(r.uid),
        userName: str(r.user_name),
        moduleSlug: str(r.module_slug),
        moduleName: str(r.module_name),
        issuedAt: str(r.issued_at),
        expiresAt,
        status: effectiveStatus(str(r.status), expiresAt, now),
      };
    })
    .filter((c) => c.uid !== '')
    .sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
}

/** En dessous, un module ne donne pas de certificat : trop court pour attester quoi que ce soit. */
export const MIN_CERTIFYING_LESSONS = 3;

export const isCertifying = (module: { lessons: readonly unknown[] }) =>
  module.lessons.length >= MIN_CERTIFYING_LESSONS;

const messageOf = (error: unknown) => String((error as { message?: unknown } | null)?.message ?? '');

/**
 * Refus attendus de la base, inutiles à réessayer comme à signaler : certificat révoqué, ou
 * module trop court pour certifier.
 */
export const isRefusedForGood = (error: unknown) =>
  /certificate revoked|module not certifying/i.test(messageOf(error));
