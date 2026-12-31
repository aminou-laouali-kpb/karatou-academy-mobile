import { moduleVideos } from '@/features/catalog/filters';
import { buildPath, completedSet } from '@/features/catalog/path';
import type { Module, ProgressRow } from '@/features/catalog/types';
import type { Language } from '@/i18n';
import { parseMinutes } from '@/lesson-engine/lessonToSteps';

import { SHOW_TRACK_OFFERS } from './offer';

/** Ligne `karatou_tracks` avec ses étapes, telle que la renvoie Supabase. */
export type TrackItemRow = {
  id: string;
  position: number;
  module_id: string | null;
  planned_title: string;
  planned_translations: unknown;
  /** Absente tant que la migration « parcours v2 » du dépôt web n'est pas appliquée. */
  stage?: string | null;
};

export const TRACK_FAMILIES = ['basics', 'career', 'sector'] as const;
export type TrackFamily = (typeof TRACK_FAMILIES)[number];
export const TRACK_LEVELS = ['beginner', 'intermediate', 'advanced'] as const;
/** Niveau atteint à la fin : tous les parcours partent de zéro. */
export type TrackLevel = (typeof TRACK_LEVELS)[number];
export const TRACK_STAGES = ['foundations', 'practice', 'advanced'] as const;
export type TrackStage = (typeof TRACK_STAGES)[number];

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
  /** Colonnes d'offre : absentes (ancien cache) ou fausses = parcours ouvert, rien ne change. */
  is_paid?: boolean | null;
  price_amount?: number | null;
  price_currency?: string | null;
  free_preview_course_id?: string | null;
  /** Fiche du parcours : absente dans un ancien cache. */
  family?: string | null;
  level?: string | null;
  details?: unknown;
};

/**
 * État d'une étape : `comingSoon` = le cours n'existe pas encore (ou n'est pas publié) ;
 * les autres suivent l'avancement de l'apprenant dans le module.
 */
export type StepState = 'done' | 'inProgress' | 'todo' | 'comingSoon';

/**
 * Offre d'une étape : `open` = parcours sans offre ; `free` = l'étape d'essai gratuite
 * d'un parcours Premium ; `premium` = la suite. Affichage seulement : l'accès réel
 * sera vérifié côté base (RPC), jamais ici.
 */
export type StepAccess = 'open' | 'free' | 'premium';

export type TrackStep = {
  id: string;
  position: number;
  title: string;
  module: Module | null;
  state: StepState;
  /** 0 à 1, avancement dans le module. */
  progress: number;
  access: StepAccess;
  stage: TrackStage | null;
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
  isPaid: boolean;
  price: { amount: number; currency: string } | null;
  family: TrackFamily | null;
  level: TrackLevel | null;
  /** Durée des cours disponibles, en minutes. */
  minutes: number;
  outcomes: string[];
  skills: string[];
  tools: string[];
  project: string | null;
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

/** Valeur connue de l'app, sinon `null` : une valeur ajoutée plus tard en base n'affiche rien. */
function known<T extends string>(values: readonly T[], value: string | null | undefined): T | null {
  return values.find((v) => v === value) ?? null;
}

const strings = (raw: unknown): string[] =>
  Array.isArray(raw) ? raw.filter((v): v is string => typeof v === 'string' && v.trim() !== '') : [];

/** Fiche dans la langue de l'app ; chaque champ manquant retombe sur le français. */
function trackDetails(raw: unknown, lang: Language) {
  const all = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const texts = (key: string) => (all[key] ?? {}) as Record<string, unknown>;
  const list = (field: string) => {
    const own = strings(texts(lang)[field]);
    return own.length ? own : strings(texts('fr')[field]);
  };
  const project = strings([texts(lang).project])[0] ?? strings([texts('fr').project])[0] ?? null;
  return { outcomes: list('outcomes'), skills: list('skills'), tools: strings(all.tools), project };
}

/**
 * Parcours dans la langue de l'app, croisés avec le catalogue publié (déjà traduit) et
 * l'avancement. Une étape dont le module n'est pas dans le catalogue est « à venir ».
 * `offers` : afficher l'offre Premium (éteinte dans l'app, voir `offer.ts`).
 */
export function toTracks(
  rows: TrackRow[],
  modules: Module[],
  progress: ProgressRow[],
  lang: Language,
  offers: boolean = SHOW_TRACK_OFFERS,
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
              access: 'open',
              stage: known(TRACK_STAGES, item.stage),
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
            access: 'open',
            stage: known(TRACK_STAGES, item.stage),
          };
        });
      const isPaid = offers && row.is_paid === true;
      if (isPaid) markAccess(steps, row.free_preview_course_id ?? null);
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
        isPaid,
        price:
          isPaid && typeof row.price_amount === 'number' && row.price_amount > 0
            ? { amount: row.price_amount, currency: row.price_currency || 'XOF' }
            : null,
        family: known(TRACK_FAMILIES, row.family),
        level: known(TRACK_LEVELS, row.level),
        minutes: ready
          .flatMap((s) => s.module?.lessons ?? [])
          .reduce((sum, lesson) => sum + parseMinutes(lesson.duration), 0),
        ...trackDetails(row.details, lang),
      };
    });
}

/**
 * Étape d'essai gratuite : celle dont le module contient le cours `freeCourseId`, sinon la
 * première étape disponible. Les autres étapes disponibles sont Premium.
 */
function markAccess(steps: TrackStep[], freeCourseId: string | null) {
  const ready = steps.filter((s) => s.module);
  const free =
    (freeCourseId && ready.find((s) => s.module?.lessons.some((l) => l.id === freeCourseId))) || ready[0];
  for (const step of ready) step.access = step === free ? 'free' : 'premium';
}

/** Prochaine étape à suivre : un cours commencé d'abord, sinon le premier cours à faire. */
export function nextStep(track: Track): TrackStep | null {
  return (
    track.steps.find((s) => s.state === 'inProgress') ?? track.steps.find((s) => s.state === 'todo') ?? null
  );
}

/**
 * Parcours rangés pour proposer d'abord ceux de la langue de l'apprenant : ceux dont
 * les cours ont toutes leurs vidéos dans sa langue, puis ceux où une partie seulement,
 * puis ceux qui n'en ont aucune. L'ordre du catalogue est gardé dans chaque groupe.
 */
export function tracksLanguageFirst(tracks: Track[], lang: Language): Track[] {
  const rank = (track: Track) => {
    const statuses = track.steps.flatMap((step) =>
      step.module ? [moduleVideos(step.module, lang).status] : [],
    );
    // Ancien cache : on ne sait pas, le parcours n'est jamais reculé.
    if (statuses.includes('unknown')) return 0;
    if (!statuses.includes('own')) return 2;
    return statuses.includes('other') ? 1 : 0;
  };
  return tracks
    .map((track, index) => ({ track, index, rank: rank(track) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.track);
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
