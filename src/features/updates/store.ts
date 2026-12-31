import * as Updates from 'expo-updates';
import { create } from 'zustand';

import { flushQueryCache } from '@/lib/queryClient';
import { storage } from '@/lib/storage';

type UpdateOffer = {
  /** Mise à jour trouvée en données mobiles : à proposer sur l'accueil. */
  offered: boolean;
  status: 'idle' | 'installing' | 'error';
  offer: () => void;
  /** « Plus tard », ou version déjà prise en Wi-Fi. */
  dismiss: () => void;
  /** Télécharge puis relance l'app : l'apprenant vient de le demander. */
  install: () => Promise<void>;
};

export const useUpdateOffer = create<UpdateOffer>()((set, get) => ({
  offered: false,
  status: 'idle',
  offer: () => set({ offered: true, status: 'idle' }),
  dismiss: () => set({ offered: false, status: 'idle' }),
  install: async () => {
    if (get().status === 'installing') return;
    set({ status: 'installing' });
    try {
      await Updates.fetchUpdateAsync();
      // Les leçons tout juste téléchargées doivent survivre au redémarrage.
      flushQueryCache();
      await Updates.reloadAsync();
    } catch {
      set({ status: 'error' });
    }
  },
}));

const MOBILE_CHECK_KEY = 'updates.mobile-check';

/** Dernière vérification en données mobiles, gardée d'un lancement à l'autre. */
export function lastMobileCheck(): number | null {
  const at = Number(storage.getString(MOBILE_CHECK_KEY));
  return Number.isFinite(at) && at > 0 ? at : null;
}

export function rememberMobileCheck(at: number | null) {
  if (at === null) storage.remove(MOBILE_CHECK_KEY);
  else storage.set(MOBILE_CHECK_KEY, String(at));
}
