import { useEffect, useRef, useState } from 'react';

import { useAuth } from '@/features/auth/store';
import { useLeaderboardVisibility, useSetLeaderboardVisibility } from '@/features/gamification/api';
import { useIsOffline } from '@/lib/network';

import { useIsKidsMode } from './store';

/**
 * Faut-il retirer l'apprenant des classements ? Oui en mode Kids quand le serveur le
 * montre encore (`true`). Pas tant que la valeur est inconnue ou hors ligne.
 */
export function shouldHideFromLeaderboards(
  kids: boolean,
  visible: boolean | undefined,
  offline: boolean,
): boolean {
  return kids && visible === true && !offline;
}

/** Attente avant chaque essai : tout de suite, puis de plus en plus tard, puis on arrête. */
export const HIDE_DELAYS_MS = [0, 5_000, 30_000, 120_000] as const;

/**
 * En mode Kids, retire l'apprenant des classements côté serveur (RPC
 * `karatou_update_learning_prefs`) : c'est la seule protection qui vaut aussi pour les
 * autres apprenants. Fait pour chaque compte qui se connecte, et réessayé après un échec
 * un nombre limité de fois (on repart de zéro au retour du réseau). Monté dans la mise en
 * page racine.
 */
export function useKidsPrivacy() {
  const kids = useIsKidsMode();
  const offline = useIsOffline();
  const userId = useAuth((s) => s.session?.user.id);
  const { data: visible } = useLeaderboardVisibility();
  const { mutate, isPending } = useSetLeaderboardVisibility();
  const tries = useRef<{ userId?: string; count: number }>({ count: 0 });
  const [failures, setFailures] = useState(0);

  useEffect(() => {
    if (!kids || offline || tries.current.userId !== userId) tries.current = { userId, count: 0 };
    if (isPending || !shouldHideFromLeaderboards(kids, visible, offline)) return;
    const delay = HIDE_DELAYS_MS[tries.current.count];
    if (delay === undefined) return;
    const timer = setTimeout(() => {
      tries.current.count += 1;
      // Un échec relance l'effet, qui attend alors le délai suivant.
      mutate(false, { onError: () => setFailures((n) => n + 1) });
    }, delay);
    return () => clearTimeout(timer);
  }, [kids, offline, userId, visible, isPending, failures, mutate]);
}
