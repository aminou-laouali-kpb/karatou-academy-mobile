import { useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/store';
import { lessonQueryOptions } from '@/features/lesson/api';
import type { Language } from '@/i18n';
import { reviewCard, SESSION_SIZE, type CardText, type ReviewItem, type Step } from '@/lesson-engine';
import { supabase } from '@/lib/supabase';

export type ReviewDeck = { items: ReviewItem[]; steps: Step[] };

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/**
 * Cartes dues aujourd'hui (au plus 10), les plus fragiles d'abord (boîte basse),
 * transformées en étapes QCM avec le contenu des leçons (cache hors ligne compris).
 * Une carte dont la leçon a changé et ne contient plus l'élément est ignorée.
 */
export function useReviewDeck(lang: Language, text: CardText, today?: string | null) {
  const userId = useAuth((s) => s.session?.user.id);
  const client = useQueryClient();
  return useQuery({
    queryKey: ['review-due', userId, lang],
    enabled: Boolean(userId),
    // Une session commencée ne doit pas changer sous les doigts de l'apprenant.
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async (): Promise<ReviewDeck> => {
      const { data, error } = await supabase
        .from('karatou_review_items')
        .select('item_key, module_slug, course_id, kind')
        .lte('due_date', today ?? localToday())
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
            return [id, body?.body ?? null] as const;
          }),
        ),
      );
      // Leurres des cartes de glossaire : les définitions de toutes les leçons de la session.
      const pool = [...bodies.values()].flatMap((b) => b?.glossary.map((g) => g.definition) ?? []);

      const kept: ReviewItem[] = [];
      const steps: Step[] = [];
      for (const item of items) {
        if (kept.length >= SESSION_SIZE) break;
        const body = bodies.get(item.courseId);
        const step = body ? reviewCard(item, body, pool, text) : null;
        if (step) {
          kept.push(item);
          steps.push(step);
        }
      }
      return { items: kept, steps };
    },
  });
}
