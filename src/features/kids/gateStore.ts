import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { mmkvJSONStorage } from '@/lib/persistStorage';

import { addFailure, NO_FAILURES, type GateFailures } from './parentGate';

type GateState = {
  failures: GateFailures;
  fail: (now: number) => void;
  reset: () => void;
};

/**
 * Erreurs au contrôle parent, communes à tous les écrans protégés et gardées sur le
 * téléphone : fermer l'app ou passer par un autre écran n'efface pas la pause.
 */
export const useGateFailures = create<GateState>()(
  persist(
    (set) => ({
      failures: NO_FAILURES,
      fail: (now) => set((s) => ({ failures: addFailure(s.failures, now) })),
      reset: () => set({ failures: NO_FAILURES }),
    }),
    { name: 'kids-gate.v1', storage: mmkvJSONStorage, version: 1 },
  ),
);
