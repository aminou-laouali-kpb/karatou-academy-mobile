import { routeIncomingLink } from '@/features/auth/pendingLink';

/** Appelé par Expo Router pour chaque lien reçu du système, avant de choisir l'écran. */
export function redirectSystemPath({ path, initial }: { path: string; initial: boolean }): string | null {
  try {
    return routeIncomingLink(path, initial);
  } catch {
    // Une erreur ici fermerait l'app : le lien suit alors le chemin ordinaire.
    return path;
  }
}
