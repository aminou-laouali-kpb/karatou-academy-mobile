import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { mmkvJSONStorage } from '@/lib/persistStorage';

type KidsModeState = {
  /** Mode Kids actif sur cet appareil : pas de ligue ni de parrainage, absent des classements. */
  enabled: boolean;
  setEnabled: (enabled: boolean) => void;
};

/**
 * Mode Kids, gardé sur l'appareil seulement. Tant que la base n'a pas de type de compte
 * (`profiles.account_type`, phase 2 dans le repo web), un enfant qui se connecte sur un
 * autre appareil n'est pas en mode Kids : seule la sortie des classements est gardée par
 * le serveur (`show_in_leaderboards`).
 */
export const useKidsMode = create<KidsModeState>()(
  persist(
    (set) => ({
      enabled: false,
      setEnabled: (enabled) => set({ enabled }),
    }),
    { name: 'kids-mode.v1', storage: mmkvJSONStorage, version: 1 },
  ),
);

/** Raccourci pour les écrans : `true` si le mode Kids est actif. */
export const useIsKidsMode = () => useKidsMode((s) => s.enabled);
