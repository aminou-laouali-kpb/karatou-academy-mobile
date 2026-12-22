import { useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth/store';
import { kidsCatalog } from '@/features/kids/catalog';
import { useIsKidsMode } from '@/features/kids/store';
import { usePendingItems } from '@/features/lesson/queue';
import type { QueueItem } from '@/lib/offlineQueue';
import { isLanguage } from '@/i18n';
import { supabase } from '@/lib/supabase';

import { toCatalog, type ModuleRow, type RubriqueRow } from './localize';
import type { Catalog, ProgressRow } from './types';

export { videoLanguage } from './localize';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = DAY / 24;

type CatalogRows = { modules: ModuleRow[]; rubriques: RubriqueRow[] };

/**
 * Faux pour un catalogue mis en cache avant que les leçons portent leurs vidéos :
 * il reste affiché (mode avion), mais il est rechargé dès que le réseau le permet.
 */
export function knowsLessonVideos(data: Pick<CatalogRows, 'modules'> | undefined): boolean {
  const lesson = data?.modules.find((m) => m.karatou_courses.length > 0)?.karatou_courses[0];
  return !lesson || lesson.video_fr !== undefined;
}

/**
 * Catalogue publié : léger (sans le corps des leçons, seulement le titre et les liens
 * vidéo de chaque langue), revérifié toutes les heures (un cours ajouté dans Supabase
 * apparaît vite), gardé 30 jours hors ligne.
 *
 * En mode Kids, il ne contient que les cours pour enfants : trié ici, à la source, pour que
 * l'accueil, les nouveautés, les rappels et la liste des cours suivent tous la même règle.
 */
export function useCatalog() {
  const { i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const kids = useIsKidsMode();
  return useQuery({
    // v2 : les leçons portent leurs langues disponibles (cache v1 ignoré, sans toucher aux téléchargements).
    queryKey: ['catalog', 2],
    // Même clé qu'avant l'ajout des vidéos : l'ancien cache sert encore en mode avion,
    // mais il est périmé d'office tant qu'il ne dit pas quelles vidéos existent.
    staleTime: (query) => (knowsLessonVideos(query.state.data as CatalogRows | undefined) ? HOUR : 0),
    gcTime: 30 * DAY,
    queryFn: async (): Promise<CatalogRows> => {
      const [modules, rubriques] = await Promise.all([
        supabase
          .from('karatou_modules')
          .select(
            'id, slug, rubrique_id, title, subtitle, description, emoji, color, duration, level, is_free, display_order, published_at, intro_video, translations, karatou_courses(id, title, description, duration, display_order, status, translations, body_fr:lesson_content->fr->>title, body_en:lesson_content->en->>title, body_ha:lesson_content->ha->>title, video_fr:lesson_content->fr->video, video_en:lesson_content->en->video, video_ha:lesson_content->ha->video)',
          )
          .eq('status', 'published')
          .order('display_order'),
        supabase
          .from('karatou_rubriques')
          .select('id, slug, name, icon, color, display_order')
          .eq('status', 'published')
          .order('display_order'),
      ]);
      if (modules.error) throw modules.error;
      if (rubriques.error) throw rubriques.error;
      return { modules: modules.data as ModuleRow[], rubriques: rubriques.data as RubriqueRow[] };
    },
    // La langue et le mode Kids s'appliquent à la lecture : en changer ne refait aucune requête.
    select: (data): Catalog => {
      const catalog = toCatalog(data.modules, data.rubriques, lang);
      return kids ? kidsCatalog(catalog) : catalog;
    },
  });
}

/**
 * Leçons terminées par l'apprenant (sur le web comme sur le mobile), plus
 * celles finies sur le mobile qui attendent encore la synchronisation.
 */
export function useProgress() {
  const userId = useAuth((s) => s.session?.user.id);
  const pending = usePendingItems();
  const query = useQuery({
    queryKey: ['progress', userId],
    enabled: Boolean(userId),
    staleTime: 60 * 1000,
    gcTime: 30 * DAY,
    queryFn: async (): Promise<ProgressRow[]> => {
      const { data, error } = await supabase
        .from('karatou_learner_progress')
        .select('module_slug, course_id, completed_at')
        .eq('user_id', userId!);
      if (error) throw error;
      return data.map((r) => ({
        moduleSlug: r.module_slug,
        courseId: r.course_id,
        completedAt: r.completed_at,
      }));
    },
  });
  const data = useMemo(() => mergePending(query.data, pending, userId), [query.data, pending, userId]);
  return { ...query, data };
}

/**
 * Ajoute les leçons en attente d'envoi qui ne sont pas encore dans la base,
 * sauf celles dont le quiz ne sera pas validé (moins de 70 %).
 */
export function mergePending(
  rows: ProgressRow[] | undefined,
  pending: QueueItem[],
  userId: string | undefined,
): ProgressRow[] | undefined {
  const mine = pending.filter(
    (item): item is Extract<QueueItem, { kind: 'lesson_completed' }> =>
      item.kind === 'lesson_completed' && item.userId === userId && item.payload.quizPassed !== false,
  );
  if (mine.length === 0) return rows;
  const merged = [...(rows ?? [])];
  for (const { payload } of mine) {
    if (!merged.some((r) => r.moduleSlug === payload.moduleSlug && r.courseId === payload.courseId)) {
      merged.push({
        moduleSlug: payload.moduleSlug,
        courseId: payload.courseId,
        completedAt: payload.completedAt,
      });
    }
  }
  return merged;
}
