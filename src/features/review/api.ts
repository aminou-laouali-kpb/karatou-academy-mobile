import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/store';
import { useCatalog } from '@/features/catalog/api';
import type { LearnerHome } from '@/features/gamification/model';
import { useIsKidsMode } from '@/features/kids/store';
import { lessonQueryOptions } from '@/features/lesson/api';
import type { Language } from '@/i18n';
import { reviewCard, SESSION_SIZE, type CardText, type ReviewItem, type Step } from '@/lesson-engine';
import { supabase } from '@/lib/supabase';

export type ReviewDeck = {
  items: ReviewItem[];
  steps: Step[];
  /**
   * Langue de chaque carte (clé de l'élément) : une leçon peut n'exister qu'en haoussa.
   * Absente d'un paquet mis en cache par une version plus ancienne de l'app.
   */
  langs?: Record<string, Language>;
};

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Cours dont les cartes peuvent être révisées : `null` = tous. En mode Kids, seulement ceux
 * pour enfants, car le compte peut être celui d'un parent qui a suivi des cours pour adultes.
 * `undefined` : le catalogue n'est pas encore là, on ne sait pas.
 */
function useReviewableModules(): string[] | null | undefined {
  const kids = useIsKidsMode();
  const catalog = useCatalog();
  return kids ? catalog.data?.modules.map((m) => m.slug) : null;
}

/** Nombre de cartes à réviser annoncé sur l'accueil (en mode Kids : cours pour enfants seulement). */
export function useReviewsDue(home: Pick<LearnerHome, 'reviewsDue' | 'streak'> | undefined): number {
  const userId = useAuth((s) => s.session?.user.id);
  const modules = useReviewableModules();
  const total = home?.reviewsDue ?? 0;
  const today = home?.streak.today ?? localToday();
  const { data } = useQuery({
    queryKey: ['review-due-count', userId, modules, today, total],
    enabled: Boolean(userId && modules?.length && total > 0),
    queryFn: async (): Promise<number> => {
      const { count, error } = await supabase
        .from('karatou_review_items')
        .select('item_key', { count: 'exact', head: true })
        .lte('due_date', today)
        .in('module_slug', modules!);
      if (error) throw error;
      return count ?? 0;
    },
  });
  return modules === null ? total : (data ?? 0);
}

/**
 * Cartes dues aujourd'hui (au plus 10), les plus fragiles d'abord (boîte basse),
 * transformées en étapes QCM avec le contenu des leçons (cache hors ligne compris).
 * Une carte dont la leçon a changé et ne contient plus l'élément est ignorée.
 */
export function useReviewDeck(lang: Language, text: CardText, today?: string | null) {
  const userId = useAuth((s) => s.session?.user.id);
  const client = useQueryClient();
  const modules = useReviewableModules();
  return useQuery({
    queryKey: ['review-due', userId, lang, modules],
    enabled: Boolean(userId) && modules !== undefined,
    // Une session commencée ne doit pas changer sous les doigts de l'apprenant.
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async (): Promise<ReviewDeck> => {
      const due = supabase
        .from('karatou_review_items')
        .select('item_key, module_slug, course_id, kind')
        .lte('due_date', today ?? localToday());
      const { data, error } = await (modules ? due.in('module_slug', modules) : due)
        .order('box', { ascending: true })
        .order('due_date', { ascending: true })
        .limit(SESSION_SIZE * 2);
      if (error) throw error;
      const items: ReviewItem[] = (data ?? []).map((r) => ({
        itemKey: r.item_key,
        moduleSlug: r.module_slug,
        courseId: r.course_id,
        kind: r.kind === 'quiz' ? 'quiz' : 'glossary',
      }));

      const courseIds = [...new Set(items.map((i) => i.courseId))];
      const bodies = new Map(
        await Promise.all(
          courseIds.map(async (id) => {
            const body = await client.fetchQuery(lessonQueryOptions(id, lang)).catch(() => null);
            return [id, body] as const;
          }),
        ),
      );
      // Leurres des cartes de glossaire : les définitions de toutes les leçons de la session.
      const pool = [...bodies.values()].flatMap((b) => b?.body.glossary.map((g) => g.definition) ?? []);

      const kept: ReviewItem[] = [];
      const steps: Step[] = [];
      const langs: Record<string, Language> = {};
      for (const item of items) {
        if (kept.length >= SESSION_SIZE) break;
        const lesson = bodies.get(item.courseId);
        const step = lesson ? reviewCard(item, lesson.body, pool, text) : null;
        if (lesson && step) {
          kept.push(item);
          steps.push(step);
          langs[item.itemKey] = lesson.bodyLang;
        }
      }
      return { items: kept, steps, langs };
    },
  });
}
