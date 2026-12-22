import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getCalendars } from 'expo-localization';
import { useEffect, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/store';
import { usePendingItems } from '@/features/lesson/queue';
import { useOnboarding } from '@/features/onboarding/store';
import type { DailyGoalXp } from '@/features/onboarding/options';
import type { Json } from '@/lib/database.types';
import { Sentry } from '@/lib/sentry';
import { supabase } from '@/lib/supabase';

import { deviceTimezone, homeAt, mergeBadges, parseCalendar, parseLearnerHome } from './model';

/** Même clé que celle invalidée par la file hors ligne après chaque leçon. */
export const learnerHomeKey = (userId: string | undefined) => ['learner-home', userId] as const;

const QUARTER_MS = 15 * 60 * 1000;

function subscribeClock(onChange: () => void) {
  const timer = setInterval(onChange, 60 * 1000);
  const appState = AppState.addEventListener('change', onChange);
  return () => {
    clearInterval(timer);
    appState.remove();
  };
}

/** Quart d'heure en cours : minuit en ouvre toujours un, quel que soit le fuseau. */
const currentQuarter = () => Math.floor(Date.now() / QUARTER_MS) * QUARTER_MS;

/**
 * Accueil gamifié : XP, niveau, série, objectif du jour, quêtes (RPC B2). La réponse en
 * cache est ramenée au jour présent (`homeAt`) : après minuit ou des jours hors ligne,
 * l'objectif d'hier n'est jamais montré comme atteint aujourd'hui.
 */
export function useLearnerHome() {
  const userId = useAuth((s) => s.session?.user.id);
  const pending = usePendingItems();
  const now = useSyncExternalStore(subscribeClock, currentQuarter);
  const query = useQuery({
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
  const activity = pending.flatMap((item) =>
    item.kind === 'lesson_completed' && item.userId === userId && item.payload.quizPassed !== false
      ? [Date.parse(item.payload.completedAt)]
      : [],
  );
  return { ...query, data: query.data && homeAt(query.data, query.dataUpdatedAt, now, activity) };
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
 * Envoie une fois par compte les réponses de l'onboarding (objectif quotidien,
 * réponses) et le fuseau de l'appareil, dont dépendent la série et l'objectif.
 * Réessaie à chaque ouverture tant que l'envoi n'a pas réussi.
 */
export function useSyncLearningPrefs() {
  const userId = useAuth((s) => s.session?.user.id);
  const completedAt = useOnboarding((s) => s.completedAt);
  const syncedFor = useOnboarding((s) => s.syncedFor);
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!userId || syncedFor === userId) return;
    const { answers, markSynced } = useOnboarding.getState();
    const timezone = readTimezone();
    // Réponses déjà envoyées (avant la mise à jour de l'app, voir `SYNCED_BEFORE_UPDATE`) :
    // seul le fuseau repart.
    const sendAnswers = completedAt && syncedFor === null;
    const prefs: LearningPrefs = {
      ...(timezone ? { timezone } : {}),
      ...(sendAnswers && answers.dailyGoalXp ? { daily_goal_xp: answers.dailyGoalXp } : {}),
      ...(sendAnswers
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
        markSynced(userId);
        void queryClient.invalidateQueries({ queryKey: learnerHomeKey(userId) });
      })
      .catch((error: unknown) => Sentry.captureException(error, { extra: { kind: 'learning_prefs' } }));
    return () => {
      cancelled = true;
    };
  }, [userId, completedAt, syncedFor, queryClient]);
}
