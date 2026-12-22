import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { AppState } from 'react-native';

import { useAuth } from '@/features/auth/store';
import { useCatalog, useProgress } from '@/features/catalog/api';
import { languageFirst } from '@/features/catalog/filters';
import { continueTarget } from '@/features/catalog/path';
import { useLearnerHome } from '@/features/gamification/api';
import { kidsLast } from '@/features/kids/catalog';
import { useIsKidsMode } from '@/features/kids/store';
import { useOnboarding } from '@/features/onboarding/store';
import { isLanguage } from '@/i18n';
import { track } from '@/lib/analytics';
import { Sentry } from '@/lib/sentry';

import { planComebacks, planReminders, planSignature } from './plan';
import {
  applyReminderPlan,
  clearReminders,
  getReminderPermission,
  onReminderTap,
  requestReminderPermission,
} from './service';
import { resolveReminderPrefs, useReminderSettings } from './store';

/** Réglage effectif des rappels (paramètres, sinon onboarding). */
export function useReminderPrefs() {
  const enabled = useReminderSettings((s) => s.enabled);
  const time = useReminderSettings((s) => s.time);
  const onboardingTime = useOnboarding((s) => s.answers.reminderTime);
  return resolveReminderPrefs({ enabled, time }, onboardingTime);
}

/**
 * Demande la permission de notifier, puis l'enregistre. À appeler sur un geste de
 * l'apprenant ou à un moment qui a du sens (fin de la 1ʳᵉ leçon), jamais au démarrage.
 */
export async function askReminderPermission() {
  try {
    const status = await requestReminderPermission();
    useReminderSettings.getState().setPermission(status, true);
    return status;
  } catch (error) {
    Sentry.captureException(error, { extra: { kind: 'reminder_permission' } });
    return 'denied' as const;
  }
}

/**
 * Fin d'une leçon réussie : si les rappels sont voulus et que la permission n'a
 * jamais été demandée, on la demande maintenant (l'apprenant voit l'intérêt).
 */
export function useAskReminderPermissionOnce(when: boolean) {
  const { enabled } = useReminderPrefs();
  const asked = useReminderSettings((s) => s.permissionAsked);
  useEffect(() => {
    if (!when || !enabled || asked) return;
    const timer = setTimeout(() => void askReminderPermission(), 800);
    return () => clearTimeout(timer);
  }, [when, enabled, asked]);
}

/**
 * Applique le plan de rappels (logique pure dans `plan.ts`) : au démarrage, au
 * retour dans l'app, après chaque leçon (l'accueil est rechargé), au changement
 * de réglage, de langue ou de mode Kids (ni série en danger, ni relance pour un enfant).
 * Sans permission, rien n'est programmé ; déconnecté, tout est retiré.
 */
export function useReminders() {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const kids = useIsKidsMode();
  const { enabled, time } = useReminderPrefs();
  const permission = useReminderSettings((s) => s.permission);
  const { data: home } = useLearnerHome();
  const { i18n } = useTranslation();
  const lang = i18n.language;
  const catalog = useCatalog();
  const progress = useProgress();
  // Même leçon que la carte « Continuer » de l'accueil.
  const next = useMemo(() => {
    if (!catalog.data) return null;
    const target = continueTarget(
      kidsLast(languageFirst(catalog.data.modules, isLanguage(lang) ? lang : 'fr'), catalog.data.rubriques),
      progress.data ?? [],
    );
    return target ? { title: target.lesson.title, moduleSlug: target.module.slug } : null;
  }, [catalog.data, progress.data, lang]);
  const [tick, setTick] = useState(0);
  const applied = useRef<string | null>(null);

  // Retour dans l'app : l'heure a changé, la permission a pu changer dans les réglages.
  useEffect(() => {
    const readPermission = () =>
      getReminderPermission()
        .then((status) => useReminderSettings.getState().setPermission(status))
        .catch(() => undefined);
    void readPermission();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void readPermission();
      setTick((n) => n + 1);
    });
    return () => sub.remove();
  }, []);

  const streakStatus = home?.streak.status;
  const streakCurrent = home?.streak.current ?? 0;
  const goalReached = home?.dailyGoal.reached ?? false;

  useEffect(() => {
    const granted = permission === 'granted';
    const now = new Date();
    const plan =
      signedIn && granted
        ? [
            ...planReminders({
              enabled,
              time,
              home: streakStatus ? { streakStatus, streakCurrent, goalReached } : null,
              now,
              kids,
            }),
            ...(kids ? [] : planComebacks({ enabled, time, now })),
          ].sort((a, b) => a.date.getTime() - b.date.getTime())
        : [];
    const signature = `${planSignature(plan, lang)}|${next?.moduleSlug ?? ''}:${next?.title ?? ''}`;
    if (signature === applied.current) return;
    applied.current = signature;
    const run = plan.length > 0 ? applyReminderPlan(plan, next) : clearReminders();
    run.catch((error: unknown) => {
      applied.current = null;
      Sentry.captureException(error, { extra: { kind: 'reminders' } });
    });
  }, [signedIn, kids, permission, enabled, time, streakStatus, streakCurrent, goalReached, lang, tick, next]);
}

/**
 * Toucher un rappel ouvre l'écran prévu : l'accueil, ou la série pour « ta série est
 * en danger ». Fonctionne app fermée, en arrière-plan ou ouverte ; seulement connecté.
 */
export function useReminderTaps() {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  useEffect(() => {
    if (!signedIn) return;
    return onReminderTap((route) => {
      track('reminder_opened', { route });
      router.navigate(route);
    });
  }, [signedIn]);
}
