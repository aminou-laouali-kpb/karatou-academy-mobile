import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getCalendars } from 'expo-localization';
import { useEffect } from 'react';

import { useAuth } from '@/features/auth/store';
import { useOnboarding } from '@/features/onboarding/store';
import type { DailyGoalXp } from '@/features/onboarding/options';
import type { Json } from '@/lib/database.types';
import { Sentry } from '@/lib/sentry';
import { supabase } from '@/lib/supabase';

import { deviceTimezone, mergeBadges, parseCalendar, parseLearnerHome } from './model';

/** Même clé que celle invalidée par la file hors ligne après chaque leçon. */
export const learnerHomeKey = (userId: string | undefined) => ['learner-home', userId] as const;

/** Accueil gamifié : XP, niveau, série, objectif du jour, quêtes (RPC B2). */
export function useLearnerHome() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: learnerHomeKey(userId),
    enabled: Boolean(userId),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('karatou_get_learner_home');
      if (error) throw error;
      const home = parseLearnerHome(data);
      if (!home) throw new Error('unexpected learner home payload');
      return home;
    },
  });
}

/** Jours actifs et gelés d'un mois (`month` = AAAA-MM-01). */
export function useStreakCalendar(month: string | null) {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['streak-calendar', userId, month],
    enabled: Boolean(userId && month),
    queryFn: async () => {
      const { data, error } = await supabase.rpc('karatou_get_streak_calendar', { month: month! });
      if (error) throw error;
      return parseCalendar(data);
    },
  });
}

/** Les 17 badges, avec ceux que l'apprenant a gagnés. */
export function useBadges() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['badges', userId],
    enabled: Boolean(userId),
    queryFn: async () => {
      const [all, mine] = await Promise.all([
        supabase.from('karatou_badges').select('key, name, description, icon, category, display_order'),
        supabase.from('karatou_user_badges').select('badge_key, earned_at').eq('user_id', userId!),
      ]);
      if (all.error) throw all.error;
      if (mine.error) throw mine.error;
      return mergeBadges(all.data, mine.data);
    },
  });
}

type LearningPrefs = {
  daily_goal_xp?: DailyGoalXp;
  timezone?: string;
  show_in_leaderboards?: boolean;
  onboarding?: Record<string, Json | undefined>;
};

async function updateLearningPrefs(prefs: LearningPrefs) {
  const { error } = await supabase.rpc('karatou_update_learning_prefs', { prefs: prefs as Json });
  if (error) throw error;
}

/** Modifie l'objectif quotidien (ou une autre préférence) ; l'accueil est rechargé. */
export function useUpdateLearningPrefs() {
  const userId = useAuth((s) => s.session?.user.id);
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateLearningPrefs,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: learnerHomeKey(userId) }),
  });
}

const leaderboardVisibilityKey = (userId: string | undefined) => ['leaderboard-visibility', userId] as const;

/** « Apparaître dans les classements » : lu sur la ligne de l'apprenant (RLS : sa propre ligne). */
export function useLeaderboardVisibility() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: leaderboardVisibilityKey(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('karatou_learner_stats')
        .select('show_in_leaderboards')
        .eq('user_id', userId!)
        .maybeSingle();
      if (error) throw error;
      // Pas encore de ligne (aucune activité) : visible par défaut.
      return data?.show_in_leaderboards ?? true;
    },
  });
}

/**
 * Change la visibilité dans les classements (RPC `karatou_update_learning_prefs`),
 * de façon optimiste ; les classements sont rechargés ensuite.
 */
export function useSetLeaderboardVisibility() {
  const userId = useAuth((s) => s.session?.user.id);
  const queryClient = useQueryClient();
  const key = leaderboardVisibilityKey(userId);
  return useMutation({
    mutationFn: (visible: boolean) => updateLearningPrefs({ show_in_leaderboards: visible }),
    onMutate: async (visible) => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<boolean>(key);
      queryClient.setQueryData(key, visible);
      return { previous };
    },
    onError: (_error, _visible, context) => {
      if (context?.previous !== undefined) queryClient.setQueryData(key, context.previous);
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: key });
      void queryClient.invalidateQueries({ queryKey: ['league', userId] });
      void queryClient.invalidateQueries({ queryKey: ['org-leaderboard', userId] });
    },
  });
}

const readTimezone = () => deviceTimezone(() => getCalendars()[0]?.timeZone);

/**
 * Envoie une fois au serveur les réponses de l'onboarding (objectif quotidien,
 * réponses) et le fuseau de l'appareil, dont dépendent la série et l'objectif.
 * Réessaie à chaque ouverture tant que l'envoi n'a pas réussi.
 */
export function useSyncLearningPrefs() {
  const userId = useAuth((s) => s.session?.user.id);
  const completedAt = useOnboarding((s) => s.completedAt);
  const syncedAt = useOnboarding((s) => s.syncedAt);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId || syncedAt) return;
    const { answers, markSynced } = useOnboarding.getState();
    const timezone = readTimezone();
    const prefs: LearningPrefs = {
      ...(timezone ? { timezone } : {}),
      ...(completedAt && answers.dailyGoalXp ? { daily_goal_xp: answers.dailyGoalXp } : {}),
      ...(completedAt
        ? {
            onboarding: {
              goal: answers.goal,
              level: answers.level,
              moment: answers.moment,
              reminder_time: answers.reminderTime ?? null,
              completed_at: completedAt,
            },
          }
        : {}),
    };
    if (Object.keys(prefs).length === 0) return;
    let cancelled = false;
    updateLearningPrefs(prefs)
      .then(() => {
        if (cancelled) return;
        markSynced();
        void queryClient.invalidateQueries({ queryKey: learnerHomeKey(userId) });
      })
      .catch((error: unknown) => Sentry.captureException(error, { extra: { kind: 'learning_prefs' } }));
    return () => {
      cancelled = true;
    };
  }, [userId, completedAt, syncedAt, queryClient]);
}
