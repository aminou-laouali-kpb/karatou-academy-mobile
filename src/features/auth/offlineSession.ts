import type { Session } from '@supabase/supabase-js';

/**
 * Session enregistrée sur le téléphone, relue telle quelle quand le jeton
 * d'accès a expiré et ne peut pas être rafraîchi faute de réseau (mode avion).
 * L'apprenant reste connecté pour jouer ses leçons téléchargées ; le jeton est
 * rafraîchi au retour du réseau. `null` si le contenu n'est pas une session.
 */
export function parseStoredSession(raw: string | null): Session | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<Session> | null;
    if (
      !value ||
      typeof value.access_token !== 'string' ||
      typeof value.refresh_token !== 'string' ||
      typeof value.user?.id !== 'string'
    ) {
      return null;
    }
    return value as Session;
  } catch {
    return null;
  }
}
