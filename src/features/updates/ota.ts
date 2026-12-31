import * as Updates from 'expo-updates';

export type ConnectionType = string | null | undefined;

/**
 * Mises à jour à distance (EAS Update). La data mobile est chère :
 * - en Wi-Fi : vérification au plus toutes les six heures ; la nouvelle version est
 *   téléchargée en silence et s'applique au prochain lancement, jamais pendant une leçon ;
 * - en données mobiles : une vérification par jour (quelques Ko), puis on demande. Sans
 *   cela, un apprenant qui n'a jamais de Wi-Fi ne recevrait aucun correctif.
 *
 * Un réseau sans Internet (portail captif) ne compte pas ; joignabilité inconnue (`null`) :
 * on essaie.
 */
export const CHECK_EVERY_MS = 6 * 60 * 60 * 1000;
export const MOBILE_CHECK_EVERY_MS = 24 * 60 * 60 * 1000;

/** `download` : prendre la mise à jour en silence ; `ask` : seulement la proposer. */
export type UpdateMode = 'download' | 'ask';

const due = (last: number | null, every: number, now: number) => last === null || now - last >= every;

export function updateMode({
  enabled,
  connectionType,
  internetReachable,
  lastCheck,
  lastMobileCheck,
  now,
}: {
  enabled: boolean;
  connectionType: ConnectionType;
  internetReachable?: boolean | null;
  lastCheck: number | null;
  lastMobileCheck: number | null;
  now: number;
}): UpdateMode | null {
  if (!enabled || internetReachable === false) return null;
  if (connectionType === 'wifi') return due(lastCheck, CHECK_EVERY_MS, now) ? 'download' : null;
  if (!connectionType || connectionType === 'none' || connectionType === 'unknown') return null;
  return due(lastMobileCheck, MOBILE_CHECK_EVERY_MS, now) ? 'ask' : null;
}

/** Demande au serveur s'il existe une nouvelle version, sans la télécharger. */
export async function isUpdateAvailable(): Promise<boolean> {
  return (await Updates.checkForUpdateAsync()).isAvailable;
}

/** Télécharge la mise à jour disponible ; vrai si une nouvelle version attend le prochain lancement. */
export async function fetchUpdateIfAny(): Promise<boolean> {
  if (!(await isUpdateAvailable())) return false;
  const result = await Updates.fetchUpdateAsync();
  return result.isNew;
}
