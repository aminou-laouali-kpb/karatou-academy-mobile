import { onlineManager } from '@tanstack/react-query';
import { useSyncExternalStore } from 'react';
import { AppState, Platform } from 'react-native';

import { useAuth } from '@/features/auth/store';
import { issueCertificate } from '@/features/certificates/api';
import type { Language } from '@/i18n';
import {
  classifyStatus,
  createOfflineQueue,
  PermanentError,
  type QueueItem,
  type ReviewItemRef,
} from '@/lib/offlineQueue';
import { queryClient } from '@/lib/queryClient';
import { Sentry } from '@/lib/sentry';
import { storage } from '@/lib/storage';
import { supabase } from '@/lib/supabase';

import { lessonQueryOptions } from './api';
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
  // Quiz réussi ici mais pas pour le serveur : le corrigé du téléphone n'est plus le bon.
  if (result?.status === 'failed' && payload.quizPassed !== false) reloadLesson(payload.courseId);
  // Une ancienne tentative refusée de cette leçon n'est plus à refaire.
  useLessonStore.getState().forgetRejected(payload);
  // Module bouclé : le certificat est émis tout de suite (§E14). Un échec
  // passager relance l'élément ; la tentative et l'émission sont idempotentes.
  if (result?.moduleCompleted) {
    await afterRecorded(item, () => issueCertificate(payload.moduleSlug, item.userId));
  }
  // Inscription au paquet de révision (`correct: null` : rien n'est noté ni crédité).
  // La clé de session est celle de la tentative ; une inscription rejouée ne change rien.
  const { reviewItems } = payload;
  if (reviewItems?.length) {
    await afterRecorded(item, () => recordReview(item.id, reviewRows(reviewItems, () => null)));
  }
  await Promise.all([
    queryClient.invalidateQueries({ queryKey: ['progress', item.userId] }),
    queryClient.invalidateQueries({ queryKey: ['learner-home', item.userId] }),
  ]);
}

/**
 * Suites d'une leçon déjà enregistrée : un refus définitif est signalé, mais ne
 * doit pas faire passer la leçon elle-même pour refusée.
 */
async function afterRecorded(item: QueueItem, run: () => Promise<unknown>) {
  try {
    await run();
  } catch (error) {
    if (!(error instanceof PermanentError)) throw error;
    capture(error, { kind: item.kind, id: item.id });
  }
}

const capture = (error: unknown, extra: Record<string, unknown>) => Sentry.captureException(error, { extra });

/**
 * Leçon refusée pour de bon : on le retient (l'écran de fin et l'accueil proposent
 * de la refaire) et on recharge son contenu, qui a sans doute changé : la refaire
 * avec l'ancien, gardé en cache, donnerait le même refus.
 */
function onLessonRejected({ id, payload }: Extract<QueueItem, { kind: 'lesson_completed' }>) {
  const { moduleSlug, courseId } = payload;
  useLessonStore.getState().addRejected({ id, moduleSlug, courseId });
  reloadLesson(courseId);
}

/** Reprend sur le serveur le contenu d'une leçon, dans chaque langue gardée sur le téléphone. */
function reloadLesson(courseId: string) {
  const queryKey = ['lesson', courseId];
  void queryClient.invalidateQueries({ queryKey, refetchType: 'none' });
  for (const cached of queryClient.getQueryCache().findAll({ queryKey })) {
    void queryClient.prefetchQuery(lessonQueryOptions(courseId, cached.queryKey[2] as Language));
  }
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
  report: (error, item) => {
    if (error instanceof PermanentError && item.kind === 'lesson_completed') onLessonRejected(item);
    capture(error, { kind: item.kind, id: item.id });
  },
  onSaveError: (error) => capture(error, { kind: 'offline_queue_save' }),
});

let retryTimer: ReturnType<typeof setTimeout> | null = null;

/** Prévoit le prochain essai automatique d'un élément en échec passager. */
function scheduleRetry() {
  if (retryTimer) clearTimeout(retryTimer);
  retryTimer = null;
  // Hors ligne, rien à prévoir : le retour du réseau relance la file.
  if (!onlineManager.isOnline()) return;
  const at = offlineQueue.nextRetryAt();
  if (at === null) return;
  // Petite marge : l'élément est bien « dû » quand le minuteur se déclenche.
  retryTimer = setTimeout(() => void flushAndSchedule(), Math.max(0, at - Date.now()) + 500);
}

/** Ne rejette jamais : les appelants n'attendent pas le résultat, et les nouveaux essais restent prévus. */
function flushAndSchedule(force = false): Promise<void> {
  return offlineQueue
    .flush({ force })
    .catch((error: unknown) => capture(error, { kind: 'offline_queue_flush' }))
    .finally(scheduleRetry)
    .then(() => undefined);
}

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

/**
 * Compte supprimé : retire ses éléments en attente du téléphone. À la simple
 * déconnexion on les garde : ils partiront quand ce compte se reconnectera.
 */
export function purgeUserQueue(userId: string): void {
  offlineQueue.purgeUser(userId);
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
