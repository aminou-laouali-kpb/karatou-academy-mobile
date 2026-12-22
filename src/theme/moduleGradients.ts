import { colors, gradients } from './tokens';

/**
 * Les couleurs de modules et de rubriques sont stockées comme classes Tailwind du web
 * (`from-blue-800 to-blue-600`). Cette table les traduit pour expo-linear-gradient
 * (fiche §10.1). Les teintes absentes de nos tokens reprennent la palette Tailwind.
 *
 * Du texte blanc est posé sur ces dégradés : les teintes claires du web, illisibles sous
 * du blanc, sont rendues dans leur teinte foncée (contraste AA vérifié par un test).
 */
export const PALETTE: Record<string, string> = {
  'blue-500': colors.blue[500],
  'blue-600': colors.blue[600],
  'blue-700': colors.blue[700],
  'blue-800': colors.blue[800],
  'cyan-500': colors.cyan[700],
  'cyan-700': colors.cyan[700],
  'emerald-700': colors.emerald[700],
  // Plus foncé que gold-700 (4,04:1 avec du blanc).
  'gold-500': '#9A5F04',
  'orange-500': colors.orange[700],
  'orange-700': colors.orange[700],
  'orange-600': colors.orange[700],
  'amber-500': '#B45309',
  'lime-500': '#4D7C0F',
  'lime-700': '#4D7C0F',
  'teal-600': '#0F766E',
  'teal-700': '#0F766E',
  'indigo-700': '#4338CA',
  'slate-700': '#334155',
};

export function moduleGradient(className: string): [string, string] {
  const from = className.match(/from-([a-z]+-\d{2,3})/)?.[1];
  const to = className.match(/to-([a-z]+-\d{2,3})/)?.[1];
  const start = from ? PALETTE[from] : undefined;
  const end = to ? PALETTE[to] : undefined;
  if (!start || !end) return gradients.blue;
  return [start, end];
}
