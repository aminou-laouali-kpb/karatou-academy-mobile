import type { Language } from '@/i18n';

import { hasVideoIn, moduleContentLanguage } from './localize';
import { buildPath, completedSet } from './path';
import type { LevelKey, Module, ProgressRow } from './types';

/**
 * Filtres de la liste des cours (E05), logique pure et testée.
 * Réglage de base : seulement les cours dont les vidéos existent dans la langue
 * de l'app ; les autres restent à un geste, rangés par raison.
 */

const LANGUAGES = ['fr', 'en', 'ha'] as const satisfies readonly Language[];
const LEVELS = ['beginner', 'intermediate', 'advanced'] as const satisfies readonly LevelKey[];

/**
 * Vidéos d'un module par rapport à une langue :
 * - `own` : toutes ses vidéos existent dans cette langue ;
 * - `other` : au moins une vidéo n'existe que dans une autre langue ;
 * - `none` : aucune leçon n'a de vidéo ;
 * - `unknown` : ancien cache, on ne sait pas (le module n'est alors jamais écarté).
 */
export type VideoStatus = 'own' | 'other' | 'none' | 'unknown';

export type ModuleVideos = {
  status: VideoStatus;
  /** Leçons qui ont une vidéo, dans n'importe quelle langue. */
  total: number;
  /** Parmi elles, celles qui en ont une dans la langue. */
  inLanguage: number;
  /** Langue la plus fréquente des vidéos absentes de la langue (le français en cas d'égalité). */
  otherLanguage: Language | null;
};

export function moduleVideos(module: Pick<Module, 'lessons'>, lang: Language): ModuleVideos {
  if (module.lessons.some((lesson) => !lesson.videos)) {
    return { status: 'unknown', total: 0, inLanguage: 0, otherLanguage: null };
  }
  let total = 0;
  let inLanguage = 0;
  const others = new Map<Language, number>();
  for (const lesson of module.lessons) {
    const langs = LANGUAGES.filter((l) => hasVideoIn(lesson, l));
    if (langs.length === 0) continue;
    total += 1;
    if (langs.includes(lang)) inLanguage += 1;
    else for (const l of langs) others.set(l, (others.get(l) ?? 0) + 1);
  }
  let otherLanguage: Language | null = null;
  for (const l of LANGUAGES) {
    if ((others.get(l) ?? 0) > (otherLanguage ? others.get(otherLanguage)! : 0)) otherLanguage = l;
  }
  const status = total === 0 ? 'none' : inLanguage === total ? 'own' : 'other';
  return { status, total, inLanguage, otherLanguage };
}

export type ProgressFilter = 'notStarted' | 'inProgress' | 'done';

export function moduleProgressState(module: Module, rows: ProgressRow[]): ProgressFilter {
  const path = buildPath(module, completedSet(rows, module.slug));
  if (path.completed) return 'done';
  return path.doneCount > 0 ? 'inProgress' : 'notStarted';
}

export type CatalogFilters = {
  rubriqueId: string | null;
  /** Langue voulue pour les vidéos ; `null` = toutes les langues (aucun tri par langue). */
  videoLanguage: Language | null;
  level: LevelKey | null;
  progress: ProgressFilter | null;
};

export type CatalogSection = 'main' | 'otherLanguages' | 'noVideo';

/**
 * - `main` : cours dont les vidéos sont dans la langue voulue (tous les cours sans filtre de langue) ;
 * - `otherLanguages` : cours dont des vidéos n'existent que dans d'autres langues ;
 * - `noVideo` : cours sans vidéo.
 */
export type CatalogSections = Record<CatalogSection, Module[]>;

/** Applique les filtres, puis range les cours par disponibilité des vidéos (ordre du catalogue gardé). */
export function filterCatalog(
  modules: Module[],
  rows: ProgressRow[],
  filters: CatalogFilters,
): CatalogSections {
  const sections: CatalogSections = { main: [], otherLanguages: [], noVideo: [] };
  for (const module of modules) {
    if (filters.rubriqueId && module.rubriqueId !== filters.rubriqueId) continue;
    if (filters.level && module.levelKey !== filters.level) continue;
    if (filters.progress && moduleProgressState(module, rows) !== filters.progress) continue;
    const status = filters.videoLanguage ? moduleVideos(module, filters.videoLanguage).status : 'own';
    if (status === 'other') sections.otherLanguages.push(module);
    else if (status === 'none') sections.noVideo.push(module);
    else sections.main.push(module);
  }
  return sections;
}

/** Niveaux présents dans le catalogue, du plus simple au plus avancé (options du filtre). */
export function availableLevels(modules: Module[]): LevelKey[] {
  const present = new Set(modules.map((m) => m.levelKey));
  return LEVELS.filter((level) => present.has(level));
}

/**
 * Modules rangés pour proposer d'abord ceux de la langue de l'apprenant (carte
 * « Commencer » de l'accueil) : d'abord ceux dont le texte est (surtout) dans sa langue,
 * même règle que la pastille « En haoussa » ; puis, dans chaque groupe, vidéos dans sa
 * langue, cours sans vidéo, vidéos dans d'autres langues. L'ordre du catalogue départage.
 */
export function languageFirst(modules: Module[], lang: Language): Module[] {
  const videoRank: Record<VideoStatus, number> = { own: 0, unknown: 0, none: 1, other: 2 };
  const rank = (module: Module) =>
    (moduleContentLanguage(module, lang) ? 3 : 0) + videoRank[moduleVideos(module, lang).status];
  return modules
    .map((module, index) => ({ module, index, rank: rank(module) }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map((entry) => entry.module);
}
