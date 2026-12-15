import { buildPath, completedSet } from '@/features/catalog/path';
import type { Module, ProgressRow } from '@/features/catalog/types';
import type { Language } from '@/i18n';

/** Ligne `karatou_tracks` avec ses étapes, telle que la renvoie Supabase. */
export type TrackItemRow = {
  id: string;
  position: number;
  module_id: string | null;
  planned_title: string;
  planned_translations: unknown;
};

export type TrackRow = {
  id: string;
  slug: string;
  emoji: string;
  color: string;
  title: string;
  subtitle: string;
  description: string;
  translations: unknown;
  goals: string[];
  display_order: number;
  karatou_track_items: TrackItemRow[];
};

/**
 * État d'une étape : `comingSoon` = le cours n'existe pas encore (ou n'est pas publié) ;
 * les autres suivent l'avancement de l'apprenant dans le module.
 */
export type StepState = 'done' | 'inProgress' | 'todo' | 'comingSoon';

export type TrackStep = {
  id: string;
  position: number;
  title: string;
  module: Module | null;
  state: StepState;
  /** 0 à 1, avancement dans le module. */
  progress: number;
};

export type Track = {
  id: string;
  slug: string;
  emoji: string;
  color: string;
  title: string;
  subtitle: string;
  description: string;
  goals: string[];
  steps: TrackStep[];
  /** Étapes dont le cours est disponible. */
  available: number;
  done: number;
  /** Avancement sur les cours disponibles, 0 à 1. */
  progress: number;
};

type Texts = Partial<Record<Language, { title?: string; subtitle?: string; description?: string }>>;

function translated(
  raw: unknown,
  lang: Language,
  key: 'title' | 'subtitle' | 'description',
  fallback: string,
) {
  if (lang === 'fr' || !raw || typeof raw !== 'object') return fallback;
  const value = (raw as Texts)[lang]?.[key];
  return typeof value === 'string' && value.trim() ? value : fallback;
}

/**
 * Parcours dans la langue de l'app, croisés avec le catalogue publié (déjà traduit) et
 * l'avancement. Une étape dont le module n'est pas dans le catalogue est « à venir ».
 */
export function toTracks(
  rows: TrackRow[],
  modules: Module[],
  progress: ProgressRow[],
  lang: Language,
): Track[] {
  const byId = new Map(modules.map((m) => [m.id, m]));
  return [...rows]
    .sort((a, b) => a.display_order - b.display_order)
    .map((row) => {
      const steps = [...row.karatou_track_items]
        .sort((a, b) => a.position - b.position)
        .map((item): TrackStep => {
          const module = (item.module_id && byId.get(item.module_id)) || null;
          if (!module) {
            return {
              id: item.id,
              position: item.position,
              title: translated(item.planned_translations, lang, 'title', item.planned_title),
              module: null,
              state: 'comingSoon',
              progress: 0,
            };
          }
          const path = buildPath(module, completedSet(progress, module.slug));
          return {
            id: item.id,
            position: item.position,
            title: module.title,
            module,
            state: path.completed ? 'done' : path.doneCount > 0 ? 'inProgress' : 'todo',
            progress: path.progress,
          };
        });
      const ready = steps.filter((s) => s.module);
      const done = ready.filter((s) => s.state === 'done').length;
      return {
        id: row.id,
        slug: row.slug,
        emoji: row.emoji,
        color: row.color,
        title: translated(row.translations, lang, 'title', row.title),
        subtitle: translated(row.translations, lang, 'subtitle', row.subtitle),
        description: translated(row.translations, lang, 'description', row.description),
        goals: row.goals,
        steps,
        available: ready.length,
        done,
        progress: ready.length ? ready.reduce((sum, s) => sum + s.progress, 0) / ready.length : 0,
      };
    });
}

/** Prochaine étape à suivre : un cours commencé d'abord, sinon le premier cours à faire. */
export function nextStep(track: Track): TrackStep | null {
  return (
    track.steps.find((s) => s.state === 'inProgress') ?? track.steps.find((s) => s.state === 'todo') ?? null
  );
}

/** Parcours qui correspondent à l'objectif choisi à l'inscription, puis les autres. */
export function tracksForGoal(tracks: Track[], goal: string | undefined): Track[] {
  if (!goal) return tracks;
  return [...tracks].sort((a, b) => Number(b.goals.includes(goal)) - Number(a.goals.includes(goal)));
}

/**
 * Parcours à mettre en avant sur l'accueil : celui que l'apprenant suit (le plus avancé
 * s'il en suit plusieurs et qu'il reste quelque chose à faire), sinon `null`.
 */
export function followedTrack(tracks: Track[], followed: Set<string>): Track | null {
  const mine = tracks.filter((t) => followed.has(t.id) && nextStep(t));
  return mine.sort((a, b) => b.progress - a.progress)[0] ?? null;
}

/**
 * Certificat du parcours : `earned` s'il est déjà délivré ; `ready` quand toutes les
 * étapes sont publiées et terminées ; `waiting` quand tout le disponible est fini mais
 * qu'il reste des cours à venir ; `locked` sinon. La base revérifie à l'émission.
 */
export type TrackCertificateState = 'earned' | 'ready' | 'waiting' | 'locked';

export function trackCertificateState(
  track: Pick<Track, 'steps' | 'available' | 'done'>,
  earned: boolean,
): TrackCertificateState {
  if (earned) return 'earned';
  const allDone = track.available > 0 && track.done === track.available;
  if (!allDone) return 'locked';
  return track.available === track.steps.length ? 'ready' : 'waiting';
}
