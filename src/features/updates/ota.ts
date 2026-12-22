import * as Updates from 'expo-updates';

export type ConnectionType = string | null | undefined;

/**
 * Mises à jour à distance (EAS Update) : on ne vérifie qu'en Wi-Fi (la data mobile est
 * chère), au plus une fois toutes les six heures. Un Wi-Fi sans Internet (portail captif)
 * ne compte pas ; joignabilité inconnue (`null`) : on essaie. La nouvelle version est téléchargée
 * en silence et s'applique au prochain lancement de l'app : jamais de redémarrage
 * pendant une leçon.
 */
export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;

export function shouldCheck({
  enabled,
  connectionType,
  internetReachable,
  lastCheck,
  now,
}: {
  enabled: boolean;
  connectionType: ConnectionType;
  internetReachable?: boolean | null;
  lastCheck: number | null;
  now: number;
}): boolean {
  if (!enabled || connectionType !== 'wifi' || internetReachable === false) return false;
  return lastCheck === null || now - lastCheck >= CHECK_EVERY_MS;
}

/** Télécharge la mise à jour disponible ; vrai si une nouvelle version attend le prochain lancement. */
export async function fetchUpdateIfAny(): Promise<boolean> {
  const check = await Updates.checkForUpdateAsync();
  if (!check.isAvailable) return false;
  const result = await Updates.fetchUpdateAsync();
  return result.isNew;
}
