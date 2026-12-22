import { moduleGradient, PALETTE } from '../moduleGradients';
import { gradients } from '../tokens';

/** Contraste WCAG entre une couleur « #RRGGBB » et le blanc. */
function contrastWithWhite(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

describe('dégradés des modules', () => {
  // Le milieu d'un dégradé n'est jamais plus clair que son extrémité la plus claire.
  it.each(Object.entries(PALETTE))('%s (%s) porte du texte blanc (AA)', (_name, hex) => {
    expect(contrastWithWhite(hex)).toBeGreaterThanOrEqual(4.5);
  });

  it('le dégradé de repli aussi', () => {
    for (const hex of gradients.blue) expect(contrastWithWhite(hex)).toBeGreaterThanOrEqual(4.5);
  });

  it('fonce les teintes claires du web en gardant leur famille', () => {
    expect(moduleGradient('from-emerald-700 to-teal-600')).toEqual(['#047857', '#0F766E']);
    expect(moduleGradient('from-orange-700 to-orange-500')).toEqual(['#C2410C', '#C2410C']);
    expect(moduleGradient('from-orange-600 to-amber-500')).toEqual(['#C2410C', '#B45309']);
  });
});
