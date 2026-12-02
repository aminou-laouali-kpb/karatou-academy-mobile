/** Écrans qu'un rappel peut ouvrir quand on le touche. */
export type ReminderRoute = '/home' | '/streak';

const ROUTES: readonly ReminderRoute[] = ['/home', '/streak'];

/**
 * Écran à ouvrir d'après les données d'un rappel touché ; `null` si elles ne
 * désignent pas un écran connu (on n'ouvre jamais une adresse arbitraire).
 */
export function reminderRoute(data: unknown): ReminderRoute | null {
  if (!data || typeof data !== 'object') return null;
  const url = (data as { url?: unknown }).url;
  return ROUTES.find((route) => route === url) ?? null;
}
