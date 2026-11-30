/**
 * Données de gamification lues depuis les RPC B2 (`karatou_get_learner_home`,
 * `karatou_get_streak_calendar`, tables des badges). Le JSON vient du réseau :
 * on le lit prudemment, un champ absent ne doit pas faire planter l'écran.
 * Pur TS (sans supabase ni React) pour rester testable.
 */

import type { AttemptQuest, LocalizedText } from '@/features/lesson/attemptResult';

export type StreakStatus = 'active' | 'at_risk' | 'broken' | 'none';

export type Streak = {
  status: StreakStatus;
  current: number;
  longest: number;
  freezes: number;
  /** Jour local de l'apprenant (AAAA-MM-JJ), selon son fuseau côté serveur. */
  today: string | null;
};

export type LearnerHome = {
  totalXp: number;
  level: number;
  levelFloorXp: number;
  nextLevelXp: number;
  dailyGoalXp: number;
  streak: Streak;
  dailyGoal: { earned: number; target: number; reached: boolean };
  quests: AttemptQuest[];
  lessonsCompleted: number;
  reviewsDue: number;
  badges: { earned: number; total: number };
};

export type CalendarDay = { day: string; active: boolean; frozen: boolean; xp: number };

export type Badge = {
  key: string;
  name: LocalizedText;
  description: LocalizedText;
  icon: string;
  category: string;
  order: number;
  /** Date ISO d'obtention, `null` si le badge n'est pas encore gagné. */
  earnedAt: string | null;
};

type Json = Record<string, unknown>;

const obj = (value: unknown): Json | null =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as Json) : null;
const num = (value: unknown) => (typeof value === 'number' && Number.isFinite(value) ? value : 0);
const str = (value: unknown) => (typeof value === 'string' ? value : '');
const list = (value: unknown) =>
  (Array.isArray(value) ? value : []).map(obj).filter((v): v is Json => v !== null);

const STREAK_STATUSES: readonly StreakStatus[] = ['active', 'at_risk', 'broken', 'none'];

export function parseLocalized(value: unknown): LocalizedText {
  const o = obj(value);
  if (!o) return typeof value === 'string' ? { fr: value, en: value, ha: value } : {};
  return { fr: str(o.fr) || undefined, en: str(o.en) || undefined, ha: str(o.ha) || undefined };
}

/** Texte dans la langue de l'interface, avec repli FR puis EN. */
export const localizedText = (text: LocalizedText, lang: string, fallback = '') =>
  text[lang as keyof LocalizedText] ?? text.fr ?? text.en ?? fallback;

export function parseStreak(value: unknown): Streak {
  const s = obj(value);
  const status = str(s?.status) as StreakStatus;
  return {
    status: STREAK_STATUSES.includes(status) ? status : 'none',
    current: num(s?.current),
    longest: num(s?.longest),
    freezes: num(s?.freezes),
    today: str(s?.today) || null,
  };
}

export function parseQuests(value: unknown): AttemptQuest[] {
  return list(value).map((q) => ({
    key: str(q.key),
    target: num(q.target),
    progress: num(q.progress),
    completed: q.completed === true,
  }));
}

/** `null` si la réponse n'a pas la forme attendue. */
export function parseLearnerHome(data: unknown): LearnerHome | null {
  const d = obj(data);
  const stats = obj(d?.stats);
  if (!d || !stats || typeof stats.total_xp !== 'number') return null;
  const goal = obj(d.daily_goal);
  const badges = obj(d.badges);
  const dailyGoalXp = num(stats.daily_goal_xp);
  return {
    totalXp: num(stats.total_xp),
    level: Math.max(1, num(stats.level)),
    levelFloorXp: num(stats.level_floor_xp),
    nextLevelXp: num(stats.next_level_xp),
    dailyGoalXp,
    streak: parseStreak(d.streak),
    dailyGoal: {
      earned: num(goal?.earned),
      target: num(goal?.target) || dailyGoalXp,
      reached: goal?.reached === true,
    },
    quests: parseQuests(d.quests),
    lessonsCompleted: num(d.lessons_completed),
    reviewsDue: num(d.reviews_due),
    badges: { earned: num(badges?.earned), total: num(badges?.total) },
  };
}

export function parseCalendar(data: unknown): CalendarDay[] {
  return list(data)
    .map((d) => ({ day: str(d.day), active: d.active === true, frozen: d.frozen === true, xp: num(d.xp) }))
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d.day));
}

/** Badges du catalogue, avec leur date d'obtention, dans l'ordre d'affichage. */
export function mergeBadges(all: unknown, earned: unknown): Badge[] {
  const earnedAt = new Map(list(earned).map((e) => [str(e.badge_key), str(e.earned_at) || null]));
  return list(all)
    .map((b) => ({
      key: str(b.key),
      name: parseLocalized(b.name),
      description: parseLocalized(b.description),
      icon: str(b.icon),
      category: str(b.category),
      order: num(b.display_order),
      earnedAt: earnedAt.get(str(b.key)) ?? null,
    }))
    .filter((b) => b.key !== '')
    .sort((a, b) => a.order - b.order);
}

/** Niveau n : 25 × n × (n − 1) XP cumulés (§7.2). Calcul d'affichage, la base fait foi. */
export const xpForLevel = (level: number) => 25 * level * (level - 1);

/** Avancement vers le niveau suivant, de 0 à 1. */
export function levelProgress(home: Pick<LearnerHome, 'totalXp' | 'level' | 'levelFloorXp' | 'nextLevelXp'>) {
  const floor = home.levelFloorXp || xpForLevel(home.level);
  const next = home.nextLevelXp || xpForLevel(home.level + 1);
  const span = next - floor;
  if (span <= 0) return 1;
  return Math.min(1, Math.max(0, (home.totalXp - floor) / span));
}

/** Premier jour du mois (AAAA-MM-01) d'une date AAAA-MM-JJ, décalé de `offset` mois. */
export function monthStart(isoDay: string, offset = 0): string {
  const y = Number(isoDay.slice(0, 4));
  const m = Number(isoDay.slice(5, 7));
  const index = y * 12 + (m - 1) + offset;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

/**
 * Grille du mois, semaines du lundi au dimanche : `null` pour les cases hors du
 * mois. Chaque case porte le jour (1 à 31) et sa date AAAA-MM-JJ.
 */
export function monthGrid(month: string): ({ date: string; day: number } | null)[][] {
  const y = Number(month.slice(0, 4));
  const m = Number(month.slice(5, 7));
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const firstWeekday = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7; // lundi = 0
  const cells: ({ date: string; day: number } | null)[] = Array(firstWeekday).fill(null);
  for (let day = 1; day <= days; day++) {
    cells.push({ date: `${month.slice(0, 8)}${String(day).padStart(2, '0')}`, day });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Fuseau IANA de l'appareil, `null` si inconnu. */
export function deviceTimezone(read: () => string | null | undefined): string | null {
  try {
    const tz = read();
    return tz && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+$|^UTC$/.test(tz) ? tz : null;
  } catch {
    return null;
  }
}
