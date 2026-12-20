import { useEffect, useRef } from 'react';

import { useLeaderboardVisibility, useSetLeaderboardVisibility } from '@/features/gamification/api';
import { useIsOffline } from '@/lib/network';

import { useIsKidsMode } from './store';

/**
 * Faut-il retirer l'apprenant des classements ? Oui en mode Kids quand le serveur le
 * montre encore (`true`). Pas tant que la valeur est inconnue ou hors ligne.
 */
export function shouldHideFromLeaderboards(kids: boolean, visible: boolean | undefined, offline: boolean): boolean {
  return kids && visible === true && !offline;
}

/**
 * En mode Kids, retire l'apprenant des classements côté serveur (RPC
 * `karatou_update_learning_prefs`), une fois par session : c'est la seule protection
 * qui vaut aussi pour les autres apprenants. Monté dans la mise en page racine.
 */
export function useKidsPrivacy() {
  const kids = useIsKidsMode();
  const offline = useIsOffline();
  const visibility = useLeaderboardVisibility();
  const setVisibility = useSetLeaderboardVisibility();
  const tried = useRef(false);

  useEffect(() => {
    if (!kids) {
      tried.current = false;
      return;
    }
    if (tried.current || setVisibility.isPending) return;
    if (shouldHideFromLeaderboards(kids, visibility.data, offline)) {
      tried.current = true;
      setVisibility.mutate(false);
    }
  }, [kids, offline, visibility.data, setVisibility]);
}
