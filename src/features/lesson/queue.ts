import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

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

/** Vide la file au démarrage, au retour du réseau et à chaque connexion. */
export function startOfflineQueue() {
  void offlineQueue.flush();
  const offOnline = onlineManager.subscribe((online) => {
    if (online) void offlineQueue.flush();
  });
  const offAuth = useAuth.subscribe((state, previous) => {
    if (state.session?.user.id && state.session.user.id !== previous.session?.user.id)
      void offlineQueue.flush();
  });
  return () => {
    offOnline();
    offAuth();
  };
}

/** Éléments en attente de synchronisation (pour l'affichage). */
export function usePendingItems(): QueueItem[] {
  return useSyncExternalStore(offlineQueue.subscribe, offlineQueue.items);
}
