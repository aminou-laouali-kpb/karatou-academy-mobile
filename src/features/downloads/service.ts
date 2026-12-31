import type { QueryClient } from '@tanstack/react-query';

import type { Module } from '@/features/catalog/types';
import { lessonQueryKey, lessonQueryOptions } from '@/features/lesson/api';

import { DOWNLOAD_LANGS, downloadedLangs, jsonBytes, type DownloadLang } from './logic';
import type { DownloadedModule } from './store';

export type DownloadProgress = { done: number; total: number };

/**
 * Télécharge le corps de toutes les leçons d'un module et les met dans le cache
 * TanStack Query persisté (mêmes clés et même requête que le lecteur) : la leçon
 * s'ouvre ensuite en mode avion. Seulement dans les langues demandées : les trois
 * d'office coûteraient trois fois la data. Avec `previous` (module déjà téléchargé), ne
 * prend que ce qui manque : nouvelle langue, leçon ajoutée depuis, leçon disparue du cache.
 *
 * Une requête à la fois (doux en 2G) ; une erreur arrête tout et rien n'est
 * marqué téléchargé (les leçons déjà reçues restent en cache).
 */
export async function downloadModule(
  queryClient: QueryClient,
  module: Pick<Module, 'slug' | 'title' | 'emoji' | 'lessons'>,
  langs: readonly DownloadLang[],
  {
    previous,
    onProgress,
    now = Date.now,
  }: {
    previous?: DownloadedModule;
    onProgress?: (progress: DownloadProgress) => void;
    now?: () => number;
  } = {},
): Promise<DownloadedModule> {
  const kept = previous ? downloadedLangs(previous) : [];
  const all = DOWNLOAD_LANGS.filter((lang) => langs.includes(lang) || kept.includes(lang));
  const onPhone = (id: string, lang: DownloadLang) =>
    previous?.lessonIds.includes(id) === true &&
    kept.includes(lang) &&
    queryClient.getQueryData(lessonQueryKey(id, lang)) !== undefined;
  const jobs = module.lessons.flatMap(({ id }) =>
    all.filter((lang) => !onPhone(id, lang)).map((lang) => ({ id, lang })),
  );
  onProgress?.({ done: 0, total: jobs.length });
  for (const [index, job] of jobs.entries()) {
    await queryClient.fetchQuery({
      ...lessonQueryOptions(job.id, job.lang),
      // Toujours la version du serveur, et gardée tant que le module n'est pas supprimé.
      staleTime: 0,
      gcTime: Infinity,
    });
    onProgress?.({ done: index + 1, total: jobs.length });
  }
  const lessonIds = module.lessons.map((lesson) => lesson.id);
  return {
    slug: module.slug,
    title: module.title,
    emoji: module.emoji,
    lessonIds,
    langs: all,
    bytes: lessonIds
      .flatMap((id) => all.map((lang) => queryClient.getQueryData(lessonQueryKey(id, lang))))
      .reduce<number>((sum, data) => sum + jsonBytes(data), 0),
    downloadedAt: now(),
  };
}

/** Leçons du module absentes de son téléchargement : ajoutées au cours depuis. */
export const missingLessons = (
  module: Pick<Module, 'lessons'> | undefined,
  entry: Pick<DownloadedModule, 'lessonIds'> | undefined,
) => (module && entry ? module.lessons.filter((lesson) => !entry.lessonIds.includes(lesson.id)).length : 0);

/** Retire du cache les leçons d'un module téléchargé. */
export function removeModule(queryClient: QueryClient, entry: Pick<DownloadedModule, 'lessonIds'>) {
  for (const id of entry.lessonIds) {
    for (const lang of DOWNLOAD_LANGS)
      queryClient.removeQueries({ queryKey: lessonQueryKey(id, lang), exact: true });
  }
}

/** Nombre de leçons d'un module bien dans le cache, dans toutes ses langues (contrôle d'intégrité). */
export function cachedLessonCount(
  queryClient: QueryClient,
  entry: Pick<DownloadedModule, 'lessonIds' | 'langs'>,
) {
  return entry.lessonIds.filter((id) =>
    downloadedLangs(entry).every((lang) => queryClient.getQueryData(lessonQueryKey(id, lang)) !== undefined),
  ).length;
}
