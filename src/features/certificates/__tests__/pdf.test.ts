import type { Certificate } from '../model';
import {
  buildCertificateHtml,
  escapeHtml,
  formatCertificateDate,
  qrSvg,
  type CertificatePdfLabels,
} from '../pdf';

const labels: CertificatePdfLabels = {
  eyebrow: 'Certificat de réussite',
  completed: 'a terminé avec succès le module',
  issuedOn: (date) => `Délivré le ${date}`,
  expiresOn: (date) => `Valable jusqu'au ${date}`,
  uid: 'Numéro du certificat',
  scanToVerify: 'Scanne pour vérifier',
  tagline: 'Apprendre, pratiquer, réussir',
  status: 'Révoqué',
};

const cert: Certificate = {
  id: '1',
  uid: 'KA-2026-ANA-AAAAAA',
  userName: 'Awa Diallo',
  moduleSlug: 'analyse',
  moduleName: 'Analyse de données',
  issuedAt: '2026-01-10T00:00:00Z',
  expiresAt: '2027-01-10T00:00:00Z',
  status: 'active',
};

describe('certificat PDF', () => {
  it('échappe les caractères HTML', () => {
    expect(escapeHtml(`<b>"Tom" & 'Jerry'</b>`)).toBe(
      '&lt;b&gt;&quot;Tom&quot; &amp; &#39;Jerry&#39;&lt;/b&gt;',
    );
  });

  it("n'injecte aucun HTML venu des données ou des libellés", () => {
    const html = buildCertificateHtml(
      { ...cert, userName: '<script>alert(1)</script>', moduleName: '<img src=x onerror=alert(1)>' },
      { ...labels, eyebrow: '<b>x</b>' },
      'fr"><script>',
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img');
    expect(html).not.toContain('<b>x</b>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('lang="fr&quot;&gt;&lt;script&gt;"');
  });

  it('contient le nom, le module, les libellés, le numéro et le lien de vérification', () => {
    const html = buildCertificateHtml(cert, labels, 'fr');
    expect(html).toContain('<html lang="fr">');
    expect(html).toContain('Karatou Academy');
    for (const text of [
      'Awa Diallo',
      'Analyse de données',
      'Certificat de réussite',
      'a terminé avec succès le module',
      'Numéro du certificat',
      'Scanne pour vérifier',
      'Apprendre, pratiquer, réussir',
      'KA-2026-ANA-AAAAAA',
    ]) {
      expect(html).toContain(text);
    }
    expect(html).toContain('https://verify.karatou.academy/verify/KA-2026-ANA-AAAAAA');
    expect(html).toContain('size: A4 landscape');
    expect(html).not.toMatch(/https?:\/\/(?!verify\.karatou\.academy|www\.w3\.org)/);
    expect(html).not.toContain('Révoqué');
  });

  it("affiche les dates de délivrance et d'expiration dans la langue", () => {
    const html = buildCertificateHtml(cert, labels, 'en');
    expect(html).toContain(`Délivré le ${formatCertificateDate(cert.issuedAt, 'en')}`);
    expect(html).toContain(`Valable jusqu&#39;au ${formatCertificateDate('2027-01-10T00:00:00Z', 'en')}`);
    expect(formatCertificateDate('2026-01-10T00:00:00Z', 'en')).toMatch(/2026/);
    expect(formatCertificateDate('pas une date', 'fr')).toBe('pas une date');
  });

  it("omet l'expiration quand il n'y en a pas et signale un certificat révoqué", () => {
    const html = buildCertificateHtml({ ...cert, expiresAt: null, status: 'revoked' }, labels, 'fr');
    expect(html).not.toContain('Valable jusqu');
    expect(html).toContain('<div class="status">Révoqué</div>');
  });

  it('intègre un QR code SVG', () => {
    const html = buildCertificateHtml(cert, labels, 'fr');
    expect(html).toMatch(/<svg[^>]*viewBox="0 0 \d+ \d+"[^>]*>.*<path d="M[\d ]+h1v1h-1z/s);
  });

  it('génère un QR déterministe et carré', () => {
    const a = qrSvg('https://verify.karatou.academy/verify/X', 100);
    expect(a).toBe(qrSvg('https://verify.karatou.academy/verify/X', 100));
    expect(a).toContain('width="100" height="100"');
    const [, w, h] = /viewBox="0 0 (\d+) (\d+)"/.exec(a) ?? [];
    expect(w).toBe(h);
    expect(a).not.toBe(qrSvg('https://verify.karatou.academy/verify/Y', 100));
  });
});
