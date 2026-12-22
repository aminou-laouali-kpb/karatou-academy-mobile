import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { mmkvJSONStorage } from '@/lib/persistStorage';

import type { DailyGoalXp, Goal, Learner, Level, Moment, ReminderTime } from './options';

export type OnboardingAnswers = {
  /** `child` active le mode Kids (store `kids`). */
  learner?: Learner;
  goal?: Goal;
  level?: Level;
  moment?: Moment;
  dailyGoalXp?: DailyGoalXp;
  /** `null` = l'apprenant ne veut pas de rappel. */
  reminderTime?: ReminderTime | null;
};

/**
 * Réponses envoyées par une version de l'app qui ne notait pas pour quel compte :
 * on ne les renvoie pas (elles écraseraient un objectif changé depuis).
 */
export const SYNCED_BEFORE_UPDATE = 'before-update';

type OnboardingState = {
  answers: OnboardingAnswers;
  /** Date ISO de fin de l'onboarding (plan affiché). */
  completedAt: string | null;
  /**
   * Compte qui a déjà reçu ces réponses et le fuseau du téléphone (RPC
   * `karatou_update_learning_prefs`). Par compte : un 2e compte sur le même
   * téléphone doit recevoir les siens.
   */
  syncedFor: string | null;
  setAnswer: <K extends keyof OnboardingAnswers>(key: K, value: OnboardingAnswers[K]) => void;
  complete: () => void;
  markSynced: (userId: string) => void;
  reset: () => void;
};

export const useOnboarding = create<OnboardingState>()(
  persist(
    (set) => ({
      answers: {},
      completedAt: null,
      syncedFor: null,
      setAnswer: (key, value) => set((state) => ({ answers: { ...state.answers, [key]: value } })),
      // Nouvelles réponses : à envoyer, même si d'anciennes l'ont déjà été.
      complete: () => set({ completedAt: new Date().toISOString(), syncedFor: null }),
      markSynced: (userId) => set({ syncedFor: userId }),
      reset: () => set({ answers: {}, completedAt: null, syncedFor: null }),
    }),
    {
      name: 'onboarding.v1',
      storage: mmkvJSONStorage,
      version: 2,
      // v1 : `syncedAt`, une date commune à tous les comptes du téléphone.
      migrate: (persisted) => {
        const { syncedAt, ...rest } = persisted as Partial<OnboardingState> & { syncedAt?: string | null };
        return { ...rest, syncedFor: syncedAt ? SYNCED_BEFORE_UPDATE : null } as OnboardingState;
      },
    },
  ),
);
