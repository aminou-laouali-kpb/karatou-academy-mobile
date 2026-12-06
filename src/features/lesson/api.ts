import { useQuery } from '@tanstack/react-query';

import { bodyLanguageOrder } from '@/features/catalog/localize';
import type { Language } from '@/i18n';
import { parseAuthoredSteps, parseLessonContent, type LessonContent, type Step } from '@/lesson-engine';
import { supabase } from '@/lib/supabase';

const DAY = 24 * 60 * 60 * 1000;

/**
 * `steps` : étapes rédigées (`interactive_steps`) dans la langue du corps, ou
 * `null` (le lecteur dérive alors les étapes du corps). Absent d'un cache
 * persisté par une version plus ancienne de l'app : traité comme `null`.
 */
export type LessonBody = { body: LessonContent; bodyLang: Language; steps?: Step[] | null } | null;

/** Clé du cache d'un corps de leçon : partagée par le lecteur et les téléchargements (E17). */
export const lessonQueryKey = (courseId: string, lang: Language) => ['lesson', courseId, lang] as const;

async function fetchBody(courseId: string, lang: Language) {
  // `lang` vient de l'ensemble connu (fr, en, ha) : sûr dans le chemin jsonb.
  // Corps et étapes rédigées dans la même langue, en une requête.
  const { data, error } = await supabase
    .from('karatou_courses')
    .select(`body:lesson_content->${lang}, steps:interactive_steps->${lang}`)
    .eq('id', courseId)
    .maybeSingle();
  if (error) throw error;
  const row = data as { body?: unknown; steps?: unknown } | null;
  const body = parseLessonContent(row?.body);
  return body ? { body, steps: parseAuthoredSteps(row?.steps) } : null;
}

/**
 * Corps d'une leçon dans une langue (une seule langue par requête : léger en 2G),
 * avec repli sur le français, puis l'anglais et le haoussa (un cours écrit seulement
 * en haoussa s'ouvre aussi en français). `null` si la leçon n'a encore aucun corps en base.
 */
export async function fetchLessonBody(courseId: string, lang: Language): Promise<LessonBody> {
  for (const candidate of bodyLanguageOrder(lang)) {
    const found = await fetchBody(courseId, candidate);
    if (found) return { ...found, bodyLang: candidate };
  }
  return null;
}

/** Options de requête d'un corps de leçon (gardé 30 jours dans le cache persisté). */
export const lessonQueryOptions = (courseId: string, lang: Language) => ({
  queryKey: lessonQueryKey(courseId, lang),
  staleTime: DAY,
  gcTime: 30 * DAY,
  queryFn: () => fetchLessonBody(courseId, lang),
});

/** Corps de la leçon pour le lecteur : une leçon ouverte (ou téléchargée) reste jouable hors ligne. */
export function useLessonBody(courseId: string | undefined, lang: Language) {
  return useQuery({ ...lessonQueryOptions(courseId ?? '', lang), enabled: Boolean(courseId) });
}
