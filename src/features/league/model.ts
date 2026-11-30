/**
 * Ligue hebdomadaire (E11, §7.6) : réponses de `karatou_get_league` et de
 * `karatou_get_org_leaderboard`. Pur TS pour rester testable.
 */

export type Zone = 'promotion' | 'stay' | 'demotion';

export type LeagueMember = {
  rank: number;
  /** `null` quand l'apprenant masque son profil des classements. */
  displayName: string | null;
  avatarUrl: string | null;
  country: string | null;
  weeklyXp: number;
  isMe: boolean;
  zone: Zone;
};

export type League = {
  unlocked: boolean;
  joined: boolean;
  endsAt: string | null;
  /** 1 Bronze … 5 Diamant. */
  tier: number;
  zonesActive: boolean;
  members: LeagueMember[];
};

/** Leçons terminées nécessaires pour débloquer la ligue (§7.6). */
export const LEAGUE_UNLOCK_LESSONS = 3;
export const TIERS = ['bronze', 'silver', 'gold', 'sapphire', 'diamond'] as const;

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Json) : null);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const text = (v: unknown) => (typeof v === 'string' && v ? v : null);

export const tierKey = (tier: number) => TIERS[Math.min(TIERS.length, Math.max(1, Math.round(tier))) - 1]!;

export function parseMembers(value: unknown): LeagueMember[] {
  return (Array.isArray(value) ? value : [])
    .map(obj)
    .filter((m): m is Json => m !== null)
    .map((m) => ({
      rank: num(m.rank),
      displayName: m.hidden === true ? null : text(m.display_name),
      avatarUrl: m.hidden === true ? null : text(m.avatar_url),
      country: m.hidden === true ? null : text(m.country),
      weeklyXp: num(m.weekly_xp),
      isMe: m.is_me === true,
      zone: (m.zone === 'promotion' || m.zone === 'demotion' ? m.zone : 'stay') as Zone,
    }))
    .sort((a, b) => a.rank - b.rank);
}

export function parseLeague(data: unknown): League | null {
  const d = obj(data);
  if (!d) return null;
  return {
    unlocked: d.unlocked === true,
    joined: d.joined === true,
    endsAt: text(d.ends_at),
    tier: Math.max(1, num(d.tier)),
    zonesActive: d.zones_active === true,
    members: parseMembers(d.members),
  };
}

/** Temps restant avant la clôture, découpé pour l'affichage. */
export function timeLeft(endsAt: string | null, now: Date): { days: number; hours: number } | null {
  if (!endsAt) return null;
  const ms = Date.parse(endsAt) - now.getTime();
  if (!Number.isFinite(ms)) return null;
  const hours = Math.max(0, Math.floor(ms / 3_600_000));
  return { days: Math.floor(hours / 24), hours: hours % 24 };
}
