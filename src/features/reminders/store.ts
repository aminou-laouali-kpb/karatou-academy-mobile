import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { REMINDER_TIMES, type ReminderTime } from '@/features/onboarding/options';
import { mmkvJSONStorage } from '@/lib/persistStorage';

import { parseTime } from './plan';

export type ReminderPermission = 'granted' | 'denied' | 'undetermined';

/**
 * Réglages des rappels (E15), sur le téléphone. Tant que l'apprenant n'a rien
 * changé ici (`undefined`), on reprend sa réponse de l'onboarding.
 */
type RemindersState = {
  enabled?: boolean;
  /** Heure locale `HH:MM` : une heure proposée ou une heure libre. */
  time?: string;
  /** Notification push à chaque nouveau cours publié (vrai par défaut). */
  newCourses: boolean;
  /** Vrai une fois la permission système demandée (on ne la redemande pas d'office). */
  permissionAsked: boolean;
  /** Dernier état connu de la permission système (relu à chaque retour dans l'app). */
  permission?: ReminderPermission;
  setEnabled: (enabled: boolean) => void;
  setTime: (time: string) => void;
  setNewCourses: (newCourses: boolean) => void;
  setPermission: (permission: ReminderPermission, asked?: boolean) => void;
};

export const useReminderSettings = create<RemindersState>()(
  persist(
    (set) => ({
      permissionAsked: false,
      newCourses: true,
      setEnabled: (enabled) => set({ enabled }),
      setTime: (time) => {
        if (parseTime(time) !== null) set({ time, enabled: true });
      },
      setNewCourses: (newCourses) => set({ newCourses }),
      setPermission: (permission, asked) =>
        set((s) => ({ permission, permissionAsked: s.permissionAsked || Boolean(asked) })),
    }),
    { name: 'reminders.v1', storage: mmkvJSONStorage, version: 1 },
  ),
);

export const DEFAULT_REMINDER_TIME: ReminderTime = '19:00';

const isReminderTime = (value: unknown): value is ReminderTime =>
  typeof value === 'string' && (REMINDER_TIMES as readonly string[]).includes(value);

/**
 * Réglage effectif : le choix fait dans les paramètres, sinon la réponse de
 * l'onboarding (`null` = « pas de rappel »), sinon rappels actifs à 19 h.
 */
export function resolveReminderPrefs(
  settings: { enabled?: boolean; time?: string },
  onboardingTime: ReminderTime | null | undefined,
): { enabled: boolean; time: string } {
  const chosen = settings.time && parseTime(settings.time) !== null ? settings.time : undefined;
  const time = chosen ?? (isReminderTime(onboardingTime) ? onboardingTime : DEFAULT_REMINDER_TIME);
  const enabled = settings.enabled ?? onboardingTime !== null;
  return { enabled, time };
}
