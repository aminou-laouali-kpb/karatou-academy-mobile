import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from '@/features/auth/store';
import { issueCertificate } from '@/features/certificates/api';
import { classifyStatus, createOfflineQueue, type QueueItem, type ReviewItemRef } from '@/lib/offlineQueue';
import { queryClient } from '@/lib/queryClient';
import { Sentry } from '@/lib/sentry';
import { storage } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

import { parseAttemptResult } from './attemptResult';
import { checkAttemptStatus } from './attemptStatus';
import { useLessonStore } from './store';

const KEY = 'offline-queue-v1';

/**
 * Envoi d'une leçon terminée par la RPC `karatou_record_lesson_attempt` (B2) :
 * le serveur corrige le quiz, écrit la progression et calcule l'XP. La clé
 * d'idempotence est l'`id` de l'élément : un renvoi ne crédite rien de plus.
 */
async function send(item: QueueItem) {
  // Jeton expiré et pas encore rafraîchi (retour du réseau) : on attend, sans
  // envoyer en anonyme une tentative que le serveur refuserait pour de bon.
  const { data } = await supabase.auth.getSession();
  if (data.session?.user.id !== item.userId) throw new Error('session not ready');
  if (item.kind === 'review_session') return sendReview(item);
  return sendAttempt(item);
}

type ReviewRow = { item_key: string; module_slug: string; course_id: string; kind: string; correct: boolean | null };

const reviewRows = (items: ReviewItemRef[], correct: (i: number) => boolean | null): ReviewRow[] =>
  items.map((r, i) => ({
    item_key: r.itemKey,
    module_slug: r.moduleSlug,
    course_id: r.courseId,
    kind: r.kind,
    correct: correct(i),
  }));

async function recordReview(sessionId: string, rows: ReviewRow[], finishedAt?: string) {
  const { data, error, status } = await supabase.rpc('karatou_record_review', {
    results: { session_id: sessionId, ...(finishedAt ? { finished_at: finishedAt } : {}), items: rows },
  });
  if (error) throw classifyStatus(status, error);
  return data;
}

/** Session de révision : le serveur déplace les cartes de boîte et crédite l'XP (idempotent). */
async function sendReview(item: Extract<QueueItem, { kind: 'review_session' }>) {
  const { results, finishedAt } = item.payload;
  if (results.length > 0) {
    await recordReview(item.id, reviewRows(results, (i) => results[i]!.correct), finishedAt);
  }
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['review-due', item.userId] }),
    queryClient.invalidateQueries({ queryKey: ['learner-home', item.userId] }),
  ]);
}

async function sendAttempt(item: Extract<QueueItem, { kind: 'lesson_completed' }>) {
  const { payload } = item;
  const counts = Object.values(payload.results);
  const { data, error, status } = await supabase.rpc('karatou_record_lesson_attempt', {
    payload: {
      attempt_id: item.id,
      module_slug: payload.moduleSlug,
      course_id: payload.courseId,
      language: payload.lang,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      started_at: payload.startedAt,
      finished_at: payload.completedAt,
      graded_steps: counts.length,
      correct_first_try: counts.filter((r) => r === 'firstTry').length,
      correct_after_retry: counts.filter((r) => r === 'afterRetry').length,
      // Lecture suivie dans le lecteur (80 % au moins) ; le serveur ajoute 5 XP et avance la quête.
      video_watched: payload.videoWatched === true,
      step_results: Object.entries(payload.results).map(([id, result]) => ({ id, result })),
      ...(payload.quizAnswers ? { quiz_answers: payload.quizAnswers } : {}),
    },
  });
  if (error) throw classifyStatus(status, error);
  checkAttemptStatus((data as { lesson_status?: string } | null)?.lesson_status);
  // L'écran de fin remplace son estimation par ces chiffres officiels.
  const result = parseAttemptResult(data);
  if (result) useLessonStore.getState().setLastResult(item.id, result);
  // Module bouclé : le certificat est émis tout de suite (§E14). Un échec
  // passager relance l'élément ; la tentative et l'émission sont idempotentes.
  if (result?.moduleCompleted) await issueCertificate(payload.moduleSlug, item.userId);
  // Inscription au paquet de révision (`correct: null` : rien n'est noté ni crédité).
  // La clé de session est celle de la tentative ; une inscription rejouée ne change rien.
  if (payload.reviewItems?.length) {
    await recordReview(item.id, reviewRows(payload.reviewItems, () => null));
  }
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['progress', item.userId] }),
    queryClient.invalidateQueries({ queryKey: ['learner-home', item.userId] }),
  ]);
}

export const offlineQueue = createOfflineQueue({
  load: () => {
    try {
      return JSON.parse(storage.getString(KEY) ?? '[]') as QueueItem[];
    } catch {
      return [];
    }
  },
  save: (items) => storage.set(KEY, JSON.stringify(items)),
  isOnline: () => onlineManager.isOnline(),
  currentUserId: () => useAuth.getState().session?.user.id ?? null,
  send,
  report: (error, item) => Sentry.captureException(error, { extra: { kind: item.kind, id: item.id } }),
});

let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** Prévoit le prochain essai automatique d'un élément en échec passager. */
function scheduleRetry() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  const at = offlineQueue.nextRetryAt();
  if (at === null) return;
  // Petite marge : l'élément est bien « dû » quand le minuteur se déclenche.
  retryTimer = setTimeout(() => void offlineQueue.flush().then(scheduleRetry), Math.max(0, at - Date.now()) + 500);
}

const flushAndSchedule = (force = false) => offlineQueue.flush({ force }).then(scheduleRetry);

/** Envoie ce qui peut l'être (après une mise en file) et prévoit les nouveaux essais. */
export function syncQueue() {
  return flushAndSchedule();
}

/**
 * Vide la file au démarrage, au retour du réseau, au retour au premier plan,
 * à chaque connexion, puis à l'échéance de chaque nouvel essai prévu.
 */
export function startOfflineQueue() {
  void flushAndSchedule();
  const offOnline = onlineManager.subscribe((online) => {
    if (online) void flushAndSchedule();
  });
  const offAuth = useAuth.subscribe((state, previous) => {
    if (state.session?.user.id && state.session.user.id !== previous.session?.user.id)
      void flushAndSchedule();
  });
  const appState = AppState.addEventListener('change', (state) => {
    if (state === 'active') void flushAndSchedule();
  });
  return () => {
    offOnline();
    offAuth();
    appState.remove();
    if (retryTimer) clearTimeout(retryTimer);
  };
}

/** Bouton « Réessayer maintenant » : envoie tout de suite, sans attendre le délai prévu. */
export function retrySyncNow() {
  return flushAndSchedule(true);
}

/** Éléments en attente de synchronisation (pour l'affichage). */
export function usePendingItems(): QueueItem[] {
  return useSyncExternalStore(offlineQueue.subscribe, offlineQueue.items);
}

/** Vrai pendant un envoi de la file. */
export function useIsSyncing(): boolean {
  return useSyncExternalStore(offlineQueue.subscribe, offlineQueue.isSyncing);
}
