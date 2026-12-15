/**
 * Écrans qu'une notification peut ouvrir quand on la touche : l'accueil, la série,
 * ou un cours (rappel qui nomme la prochaine leçon, push « nouveau cours »).
 */
export type ReminderRoute = '/home' | '/streak' | `/module/${string}`;

const FIXED: readonly ReminderRoute[] = ['/home', '/streak'];
/** Slug de cours : minuscules, chiffres et tirets, comme en base. */
const MODULE = /^\/module\/([a-z0-9]+(?:-[a-z0-9]+)*)$/;

/**
 * Écran à ouvrir d'après les données d'une notification touchée ; `null` si elles ne
 * désignent pas un écran connu (on n'ouvre jamais une adresse arbitraire).
 */
export function reminderRoute(data: unknown): ReminderRoute | null {
  if (!data || typeof data !== 'object') return null;
  const url = (data as { url?: unknown }).url;
  if (typeof url !== 'string') return null;
  const fixed = FIXED.find((route) => route === url);
  if (fixed) return fixed;
  const match = url.length <= 100 ? MODULE.exec(url) : null;
  return match ? `/module/${match[1]!}` : null;
}
