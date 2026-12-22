/**
 * Rappels locaux (S8, fiche §2 « Notifications ») : rappel quotidien à l'heure
 * choisie et « ta série est en danger » à 20 h. Pur TS, sans expo-notifications :
 * on calcule ici CE QU'IL FAUT programmer ; le hook `useReminders` l'applique.
 *
 * Plutôt qu'un déclencheur quotidien répété, on programme des rappels datés pour
 * les prochains jours : cela permet d'annuler celui d'aujourd'hui quand l'objectif
 * est atteint. Le plan est recalculé à chaque ouverture de l'app et après chaque leçon.
 * Sans ouverture, les rappels quotidiens s'arrêtent après `days` jours ; quelques
 * relances espacées prennent le relais pendant un mois (`planComebacks`), puis plus
 * rien : on ne relance pas indéfiniment quelqu'un qui a décroché.
 */

import type { StreakStatus } from '@/features/gamification/model';

export type ReminderKind = 'daily' | 'streak' | 'comeback';

export type PlannedReminder = {
  /** Identifiant stable (ex. `daily-2026-11-30`), utile pour comparer deux plans. */
  id: string;
  kind: ReminderKind;
  date: Date;
  /** Série en cours, pour le texte du rappel « série en danger ». */
  streak?: number;
};

/** Ce que l'on sait de l'apprenant (RPC `karatou_get_learner_home`), ou `null` si inconnu. */
export type ReminderHomeState = {
  streakStatus: StreakStatus;
  streakCurrent: number;
  goalReached: boolean;
};

export type ReminderPlanInput = {
  enabled: boolean;
  /** Heure locale `HH:MM` du rappel quotidien. */
  time: string;
  home: ReminderHomeState | null;
  now: Date;
  /** Mode Kids : aucun rappel sur la série, seulement le rappel quotidien neutre. */
  kids?: boolean;
  /** Nombre de jours de rappels quotidiens programmés d'avance. */
  days?: number;
  /** Heure locale du rappel « série en danger ». */
  streakTime?: string;
};

export const STREAK_REMINDER_TIME = '20:00';
export const REMINDER_DAYS = 7;
/** Relances après la semaine de rappels quotidiens : J+10, J+14, J+21 et J+30. */
export const COMEBACK_OFFSETS = [9, 13, 20, 29] as const;
/** À partir de cette heure, le rappel quotidien est déjà un rappel du soir. */
const EVENING = '18:00';

/** `HH:MM` → minutes depuis minuit ; `null` si le format est invalide. */
export function parseTime(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Date locale du jour `now + offset`, à `minutes` après minuit (gère les changements d'heure). */
function at(now: Date, offset: number, minutes: number): Date {
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + offset,
    Math.floor(minutes / 60),
    minutes % 60,
  );
}

function dayKey(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/**
 * Rappels à programmer, triés par date. Règles :
 * - rappels coupés → rien ;
 * - rappel quotidien chaque jour à `time`, sauf aujourd'hui si l'objectif est atteint ;
 * - « série en danger » aujourd'hui à 20 h si la série tient mais que rien n'a été fait
 *   aujourd'hui (`at_risk`), et demain à 20 h si l'apprenant a pratiqué aujourd'hui (`active`) ;
 * - un jour avec un rappel de série, le rappel quotidien du soir (≥ 18 h) est retiré :
 *   une seule relance le soir ;
 * - mode Kids : pas de rappel de série, un enfant n'est pas pressé par une perte ;
 * - rien dans le passé.
 */
export function planReminders({
  enabled,
  time,
  home,
  now,
  kids = false,
  days = REMINDER_DAYS,
  streakTime = STREAK_REMINDER_TIME,
}: ReminderPlanInput): PlannedReminder[] {
  const dailyMinutes = parseTime(time);
  const streakMinutes = parseTime(streakTime);
  if (!enabled || dailyMinutes === null || streakMinutes === null) return [];

  const streakDays = new Set<number>();
  if (!kids && home && home.streakCurrent > 0) {
    if (home.streakStatus === 'at_risk') streakDays.add(0);
    if (home.streakStatus === 'active') streakDays.add(1);
  }

  const plan: PlannedReminder[] = [];
  for (const offset of streakDays) {
    const date = at(now, offset, streakMinutes);
    if (date > now) {
      plan.push({ id: `streak-${dayKey(date)}`, kind: 'streak', date, streak: home!.streakCurrent });
    } else {
      streakDays.delete(offset);
    }
  }

  const evening = parseTime(EVENING)!;
  for (let offset = 0; offset < days; offset += 1) {
    if (offset === 0 && home?.goalReached) continue;
    if (streakDays.has(offset) && dailyMinutes >= evening) continue;
    const date = at(now, offset, dailyMinutes);
    if (date > now) plan.push({ id: `daily-${dayKey(date)}`, kind: 'daily', date });
  }

  return plan.sort((a, b) => a.date.getTime() - b.date.getTime());
}

/**
 * Relances « ton parcours t'attend », à l'heure du rappel quotidien, les jours
 * `offsets` (après la fenêtre des rappels quotidiens). Elles ne sonnent que si
 * l'app n'a pas été rouverte d'ici là : chaque ouverture recalcule tout le plan.
 */
export function planComebacks({
  enabled,
  time,
  now,
  offsets = COMEBACK_OFFSETS,
}: {
  enabled: boolean;
  time: string;
  now: Date;
  offsets?: readonly number[];
}): PlannedReminder[] {
  const minutes = parseTime(time);
  if (!enabled || minutes === null) return [];
  return offsets
    .map((offset): PlannedReminder => {
      const date = at(now, offset, minutes);
      return { id: `comeback-${dayKey(date)}`, kind: 'comeback', date };
    })
    .filter((r) => r.date > now);
}

/** Signature d'un plan : on ne reprogramme que si elle change. */
export function planSignature(plan: PlannedReminder[], lang: string): string {
  return [lang, ...plan.map((r) => `${r.id}@${r.date.getTime()}:${r.streak ?? ''}`)].join('|');
}
