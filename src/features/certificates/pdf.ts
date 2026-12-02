/**
 * Gabarit HTML du certificat PDF (E14), imprimé par expo-print.
 * Pur TS : aucune image distante, aucune police réseau (l'export doit marcher
 * hors ligne). Tout texte interpolé est échappé contre l'injection HTML.
 */
import createQrCode from 'qrcode-generator';

import { colors } from '@/theme/tokens';

import { type Certificate, verifyUrl } from './model';

/** A4 paysage, en points (1/72 pouce), pour `Print.printToFileAsync`. */
export const A4_LANDSCAPE = { width: 842, height: 595 } as const;

export type CertificatePdfLabels = {
  eyebrow: string;
  completed: string;
  issuedOn: (date: string) => string;
  expiresOn: (date: string) => string;
  uid: string;
  scanToVerify: string;
  tagline: string;
  /** Statut affiché seulement si le certificat n'est plus valide. */
  status: string;
};

const HTML_ESCAPES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch] ?? ch);

/** Date longue dans la langue de l'app ; repli ISO si la locale est inconnue du moteur. */
export function formatCertificateDate(iso: string, language: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return date.toLocaleDateString(language, { dateStyle: 'long', timeZone: 'UTC' });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}

/** QR code en SVG (un seul `<path>`, modules noirs), sans dépendance native. */
export function qrSvg(text: string, size = 120): string {
  const qr = createQrCode(0, 'M');
  qr.addData(text);
  qr.make();
  const count = qr.getModuleCount();
  const margin = 2;
  const total = count + margin * 2;
  let d = '';
  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (qr.isDark(row, col)) d += `M${col + margin} ${row + margin}h1v1h-1z`;
    }
  }
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" ` +
    `viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges" role="img" ` +
    `aria-label="${escapeHtml(text)}"><rect width="${total}" height="${total}" fill="#FFFFFF"/>` +
    `<path d="${d}" fill="#000000"/></svg>`
  );
}

export function buildCertificateHtml(c: Certificate, labels: CertificatePdfLabels, language: string): string {
  const e = escapeHtml;
  const url = verifyUrl(c.uid);
  const issued = labels.issuedOn(formatCertificateDate(c.issuedAt, language));
  const expires = c.expiresAt ? labels.expiresOn(formatCertificateDate(c.expiresAt, language)) : null;
  const inactive = c.status !== 'active';

  return `<!DOCTYPE html>
<html lang="${e(language)}">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>${e(c.moduleName)} · ${e(c.uid)}</title>
<style>
  @page { size: A4 landscape; margin: 0; }
  * { box-sizing: border-box; }
  html, body { margin: 0; padding: 0; width: 297mm; height: 210mm; }
  body { font-family: Inter, 'Helvetica Neue', Helvetica, Arial, sans-serif; color: ${colors.gray[800]}; background: #FFFFFF; }
  .page { width: 297mm; height: 210mm; padding: 12mm; }
  .frame { position: relative; width: 100%; height: 100%; border: 3px solid ${colors.gold[400]}; border-radius: 6mm; padding: 14mm 18mm; display: flex; flex-direction: column; align-items: center; text-align: center; }
  .frame::before { content: ''; position: absolute; inset: 3mm; border: 1px solid ${colors.blue[500]}; border-radius: 4mm; }
  .brand { font-family: Literata, Georgia, 'Times New Roman', serif; font-weight: 700; font-size: 20pt; color: ${colors.blue[500]}; letter-spacing: 0.5pt; }
  .tagline { font-size: 9pt; color: ${colors.gray[500]}; margin-top: 1mm; }
  .eyebrow { margin-top: 10mm; font-size: 11pt; font-weight: 600; text-transform: uppercase; letter-spacing: 2pt; color: ${colors.gold[700]}; }
  .name { margin-top: 6mm; font-family: Literata, Georgia, 'Times New Roman', serif; font-size: 32pt; font-weight: 700; color: ${colors.gray[900]}; }
  .completed { margin-top: 4mm; font-size: 12pt; color: ${colors.gray[600]}; }
  .module { margin-top: 3mm; font-family: Literata, Georgia, 'Times New Roman', serif; font-size: 20pt; font-weight: 600; color: ${colors.blue[700]}; }
  .dates { margin-top: 6mm; font-size: 10pt; color: ${colors.gray[600]}; }
  .status { margin-top: 2mm; font-size: 10pt; font-weight: 700; color: ${colors.red[700]}; }
  .footer { margin-top: auto; width: 100%; display: flex; align-items: flex-end; justify-content: space-between; text-align: left; }
  .uid-label { font-size: 8pt; text-transform: uppercase; letter-spacing: 1pt; color: ${colors.gray[500]}; }
  .uid { font-family: 'DM Mono', Menlo, Consolas, 'Courier New', monospace; font-size: 12pt; color: ${colors.gray[900]}; margin-top: 1mm; }
  .url { font-size: 8pt; color: ${colors.gray[500]}; margin-top: 1mm; word-break: break-all; }
  .qr { text-align: center; font-size: 8pt; color: ${colors.gray[500]}; }
  .qr svg { display: block; margin: 0 auto 1mm; }
</style>
</head>
<body>
<div class="page"><div class="frame">
  <div class="brand">Karatou Academy</div>
  <div class="tagline">${e(labels.tagline)}</div>
  <div class="eyebrow">${e(labels.eyebrow)}</div>
  <div class="name">${e(c.userName)}</div>
  <div class="completed">${e(labels.completed)}</div>
  <div class="module">${e(c.moduleName)}</div>
  <div class="dates">${e(issued)}${expires ? ` · ${e(expires)}` : ''}</div>
  ${inactive ? `<div class="status">${e(labels.status)}</div>` : ''}
  <div class="footer">
    <div>
      <div class="uid-label">${e(labels.uid)}</div>
      <div class="uid">${e(c.uid)}</div>
      <div class="url">${e(url)}</div>
    </div>
    <div class="qr">${qrSvg(url)}${e(labels.scanToVerify)}</div>
  </div>
</div></div>
</body>
</html>`;
}
