import type { Language } from '@/i18n';
import { youtubeIdOf } from '@/lesson-engine';
import type { Json } from '@/lib/database.types';

import type { Catalog, Lesson, LevelKey, Module, Rubrique } from './types';

/**
 * Conversion des lignes Supabase en catalogue, dans la langue de l'apprenant.
 * Comme sur le web (`localizeModule`) : le français est dans les colonnes,
 * les autres langues dans `translations.{en,ha}` ; champ absent = français.
 */

type Translations = Partial<Record<Language, Record<string, unknown>>>;

export type CourseRow = {
  id: string;
  title: string;
  description: string;
  duration: string;
  display_order: number;
  status: string;
  translations: Json;
  /** Titre du corps de la leçon dans chaque langue (sélection légère) : présent = corps disponible. */
  body_fr?: string | null;
  body_en?: string | null;
  body_ha?: string | null;
  /** Objet `video` (`{ fr, en, ha }` → URL YouTube) du corps de chaque langue ; absent d'un ancien cache. */
  video_fr?: Json;
  video_en?: Json;
  video_ha?: Json;
};

export type ModuleRow = {
  id: string;
  slug: string;
  rubrique_id: string | null;
  title: string;
  subtitle: string;
  description: string;
  emoji: string;
  color: string;
  duration: string;
  level: string;
  is_free: boolean;
  display_order: number;
  intro_video: Json;
  translations: Json;
  /** Absent d'un catalogue mis en cache avant S14. */
  published_at?: string | null;
  karatou_courses: CourseRow[];
};

export type RubriqueRow = {
  id: string;
  slug: string;
  name: string;
  icon: string;
  color: string;
  display_order: number;
};

function pick(translations: Json, lang: Language, key: string, fallback: string): string {
  if (lang === 'fr' || !translations || typeof translations !== 'object' || Array.isArray(translations))
    return fallback;
  const value = (translations as Translations)[lang]?.[key];
  return typeof value === 'string' && value.trim() ? value : fallback;
}

function videosOf(value: Json): Partial<Record<Language, string>> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  const out: Partial<Record<Language, string>> = {};
  for (const lang of ['fr', 'en', 'ha'] as const) {
    const url = (value as Record<string, unknown>)[lang];
    if (typeof url === 'string' && url) out[lang] = url;
  }
  return out;
}

const LANGUAGES = ['fr', 'en', 'ha'] as const satisfies readonly Language[];

/** Langues où la leçon a un corps ; `null` si la ligne ne le dit pas (ancien cache). */
function lessonLanguages(row: CourseRow): Language[] | null {
  const titles = { fr: row.body_fr, en: row.body_en, ha: row.body_ha };
  if (LANGUAGES.every((l) => titles[l] === undefined)) return null;
  return LANGUAGES.filter((l) => typeof titles[l] === 'string' && titles[l]!.trim() !== '');
}

/**
 * Vidéo jouée sous un corps de leçon écrit en `lang` : celle de cette langue, ou rien
 * (comme le lecteur : jamais la vidéo française sous un texte haoussa ou anglais). Une
 * vidéo identique à la version française est la vidéo française. `null` = pas de vidéo.
 */
export function videoLanguage(video: unknown, lang: Language): Language | null {
  if (!video || typeof video !== 'object') return null;
  const urls = video as Record<string, unknown>;
  const idOf = (key: Language) => (typeof urls[key] === 'string' ? youtubeIdOf(urls[key]) : null);
  const own = idOf(lang);
  const fr = idOf('fr');
  return own && (lang === 'fr' || own !== fr) ? lang : null;
}

/**
 * Vidéo lue sous chaque corps de la leçon (voir `Lesson.videos`) ; `null` si la ligne
 * ne le dit pas (ancien cache). Même règle que le lecteur : la vidéo suit la langue du
 * corps affiché, donc une vidéo en haoussa ne compte que si le corps haoussa existe.
 * (Une vidéo posée dans des étapes rédigées, hors de `lesson_content`, n'est pas vue ici.)
 */
function lessonVideos(row: CourseRow): Lesson['videos'] {
  const raw = { fr: row.video_fr, en: row.video_en, ha: row.video_ha };
  if (LANGUAGES.every((l) => raw[l] === undefined)) return null;
  const bodies = lessonLanguages(row);
  const videos: NonNullable<Lesson['videos']> = {};
  for (const l of LANGUAGES) {
    const played = !bodies || bodies.includes(l) ? videoLanguage(raw[l], l) : null;
    if (played) videos[l] = played;
  }
  return videos;
}

export function toLesson(row: CourseRow, lang: Language): Lesson {
  return {
    id: row.id,
    title: pick(row.translations, lang, 'title', row.title),
    description: pick(row.translations, lang, 'description', row.description),
    duration: row.duration,
    languages: lessonLanguages(row),
    videos: lessonVideos(row),
  };
}

/**
 * Ordre des langues essayées pour le corps d'une leçon : celle de l'apprenant,
 * puis le français, l'anglais et le haoussa. Un cours écrit seulement en haoussa
 * s'ouvre donc aussi pour un apprenant francophone.
 */
export function bodyLanguageOrder(lang: Language): Language[] {
  return [lang, ...LANGUAGES.filter((l) => l !== lang)];
}

/** Langue dans laquelle une leçon s'affichera ; `null` si inconnue ou sans corps. */
export function lessonContentLanguage(lesson: Lesson, lang: Language): Language | null {
  if (!lesson.languages) return null;
  return bodyLanguageOrder(lang).find((l) => lesson.languages!.includes(l)) ?? null;
}

/**
 * Langue de la vidéo qu'un apprenant verra en ouvrant la leçon (pastille de la
 * feuille E07). `null` = pas de vidéo, ou on ne sait pas (ancien cache).
 */
export function lessonVideoLanguage(lesson: Lesson, lang: Language): Language | null {
  const shown = lessonContentLanguage(lesson, lang);
  return (shown && lesson.videos?.[shown]) ?? null;
}

/** Vrai si la leçon a une vidéo dans cette langue (sous le corps de cette langue). */
export function hasVideoIn(lesson: Lesson, lang: Language): boolean {
  return lesson.videos?.[lang] === lang;
}

/** Langue à signaler ; `partial` = au moins la moitié des leçons sont dans la langue de l'apprenant. */
export type ContentNotice = { language: Language; partial: boolean };

/**
 * Ce qu'il faut signaler avant d'ouvrir un module (pastille « En haoussa » ou « En partie
 * en français ») quand des leçons ne sont pas dans la langue de l'apprenant : la langue de
 * la majorité des leçons concernées. `null` = tout est dans sa langue, ou on ne sait pas.
 */
export function moduleContentNotice(module: Pick<Module, 'lessons'>, lang: Language): ContentNotice | null {
  const counts = new Map<Language, number>();
  let known = 0;
  let foreign = 0;
  for (const lesson of module.lessons) {
    const shown = lessonContentLanguage(lesson, lang);
    if (!shown) continue;
    known += 1;
    if (shown === lang) continue;
    foreign += 1;
    counts.set(shown, (counts.get(shown) ?? 0) + 1);
  }
  let best: Language | null = null;
  for (const l of bodyLanguageOrder(lang)) {
    if ((counts.get(l) ?? 0) > (best ? counts.get(best)! : 0)) best = l;
  }
  return best && { language: best, partial: foreign * 2 <= known };
}

/**
 * Langue d'un module surtout écrit dans une autre langue que celle de l'apprenant, sinon
 * `null` : une leçon en français sur dix ne fait pas du module un cours « en français ».
 */
export function moduleContentLanguage(module: Pick<Module, 'lessons'>, lang: Language): Language | null {
  const notice = moduleContentNotice(module, lang);
  return notice && !notice.partial ? notice.language : null;
}

export function toModule(row: ModuleRow, lang: Language): Module {
  return {
    id: row.id,
    slug: row.slug,
    rubriqueId: row.rubrique_id,
    title: pick(row.translations, lang, 'title', row.title),
    subtitle: pick(row.translations, lang, 'subtitle', row.subtitle),
    description: pick(row.translations, lang, 'description', row.description),
    emoji: row.emoji,
    color: row.color,
    duration: row.duration,
    level: pick(row.translations, lang, 'level', row.level),
    // La colonne est en français (`Débutant`…) : clé stable, quelle que soit la langue affichée.
    levelKey: levelKey(row.level),
    isFree: row.is_free,
    publishedAt: row.published_at ?? null,
    introVideo: videosOf(row.intro_video),
    // Seules les leçons publiées comptent (comme le certificat, après le correctif B3).
    lessons: [...row.karatou_courses]
      .filter((c) => c.status === 'published')
      .sort((a, b) => a.display_order - b.display_order)
      .map((c) => toLesson(c, lang)),
  };
}

export function toCatalog(modules: ModuleRow[], rubriques: RubriqueRow[], lang: Language): Catalog {
  return {
    rubriques: [...rubriques]
      .sort((a, b) => a.display_order - b.display_order)
      .map((r): Rubrique => ({ id: r.id, slug: r.slug, name: r.name, icon: r.icon, color: r.color })),
    modules: [...modules]
      .sort((a, b) => a.display_order - b.display_order)
      .map((m) => toModule(m, lang))
      .filter((m) => m.lessons.length > 0),
  };
}

/**
 * Niveau → clé i18n quand la base n'a que le libellé français
 * (`Débutant`, `Intermédiaire`, `Avancé`). `null` = afficher tel quel.
 */
export function levelKey(level: string): LevelKey | null {
  const l = level.trim().toLowerCase();
  if (l.startsWith('débutant') || l === 'beginner') return 'beginner';
  if (l.startsWith('intermédiaire') || l === 'intermediate') return 'intermediate';
  if (l.startsWith('avancé') || l === 'advanced') return 'advanced';
  return null;
}

/**
 * Vidéo d'intro du module dans la langue de l'apprenant, ou rien : jamais la vidéo
 * française devant un module affiché en haoussa ou en anglais.
 */
export function introVideoFor(module: Module, lang: Language): { url: string; lang: Language } | null {
  const own = module.introVideo[lang];
  if (!own) return null;
  const french = module.introVideo.fr;
  if (lang !== 'fr' && french && youtubeIdOf(own) === youtubeIdOf(french)) return null;
  return { url: own, lang };
}

/** Identifiant YouTube d'une URL embed, watch ou youtu.be. */
export function youtubeId(url: string): string | null {
  const match = url.match(/(?:youtube\.com\/(?:embed\/|watch\?v=|shorts\/)|youtu\.be\/)([\w-]{6,})/);
  return match?.[1] ?? null;
}
