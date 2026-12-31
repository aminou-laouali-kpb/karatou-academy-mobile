/** Fin de leçon (E09) et indicateur de synchronisation : en attente, enregistrée, refusée. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';
import type { ReactNode } from 'react';

import LessonCompleteScreen from '../../../../app/lesson-complete';
import { SyncStatus } from '@/components/SyncStatus';
import { useAuth } from '@/features/auth/store';
import i18n from '@/i18n';

import type { AttemptResult } from '../attemptResult';
import { offlineQueue, purgeUserQueue } from '../queue';
import { useLessonStore } from '../store';

jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(),
  impactAsync: jest.fn(),
  NotificationFeedbackType: { Success: 'success', Warning: 'warning' },
  ImpactFeedbackStyle: { Light: 'light' },
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn(), push: jest.fn(), canGoBack: () => true },
}));
jest.mock('expo-status-bar', () => ({ StatusBar: () => null }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/features/reminders/hooks', () => ({ useAskReminderPermissionOnce: jest.fn() }));
let mockLessons = 3;
jest.mock('@/features/catalog/api', () => ({
  useCatalog: () => ({ data: { modules: [{ slug: 'ia', lessons: Array(mockLessons).fill({}) }] } }),
}));

const summary = {
  moduleSlug: 'ia',
  courseId: 'l1',
  title: 'Qu’est-ce que l’IA ?',
  xp: { completion: 20, steps: 6, perfect: 10, video: 0, total: 36 },
  accuracy: 1,
  gradedCount: 3,
  durationMs: 120000,
  firstCompletion: true,
  quizPassed: true,
  attemptId: 'a1',
  sent: true,
};

const wrap = (ui: ReactNode) => <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>;

const enqueue = () =>
  offlineQueue.enqueue({
    id: 'a1',
    kind: 'lesson_completed',
    userId: 'u1',
    payload: {
      moduleSlug: 'ia',
      courseId: 'l1',
      lang: 'fr',
      results: {},
      startedAt: '2026-11-23T10:00:00Z',
      completedAt: '2026-11-23T10:10:00Z',
    },
  });

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  jest.mocked(router.replace).mockClear();
  jest.mocked(router.push).mockClear();
  purgeUserQueue('u1');
  useAuth.setState({ status: 'signedIn', session: { user: { id: 'u1' } } as never });
  useLessonStore.getState().reset();
  useLessonStore.getState().setLastSummary(summary);
});

describe('écran de fin de leçon', () => {
  it('progression jamais chargée : aucun chiffre d’XP inventé', async () => {
    useLessonStore.getState().setLastSummary({ ...summary, xpKnown: false });
    enqueue();
    await render(wrap(<LessonCompleteScreen />));
    expect(screen.getByTestId('lesson-complete-xp-later')).toBeOnTheScreen();
    expect(screen.queryByText('+36 XP')).toBeNull();
  });

  it('en attente : XP présenté comme une estimation', async () => {
    enqueue();
    await render(wrap(<LessonCompleteScreen />));
    expect(screen.getByText('+36 XP')).toBeOnTheScreen();
    expect(screen.getByText(/Estimation/)).toBeOnTheScreen();
    expect(screen.getByText(/En attente de synchronisation/)).toBeOnTheScreen();
  });

  it('enregistrée : chiffres du serveur', async () => {
    useLessonStore.getState().setLastResult('a1', {
      xpGained: 30,
      xpBreakdown: [],
      totalXp: 130,
      level: 2,
      streak: { current: 0, status: 'none' },
      dailyGoal: null,
      quests: [],
      newBadges: [],
    } as unknown as AttemptResult);
    await render(wrap(<LessonCompleteScreen />));
    expect(screen.getByText('+30 XP')).toBeOnTheScreen();
    expect(screen.getByText(/Progression enregistrée/)).toBeOnTheScreen();
  });

  it('quiz réussi ici mais pas pour le serveur : son verdict l’emporte', async () => {
    useLessonStore.getState().setLastResult('a1', {
      status: 'failed',
      xpGained: 0,
      xpBreakdown: [],
      totalXp: 100,
      level: 2,
      streak: { current: 0, status: 'none' },
      dailyGoal: null,
      quests: [],
      newBadges: [],
    } as unknown as AttemptResult);
    await render(wrap(<LessonCompleteScreen />));
    expect(screen.getByTestId('lesson-complete-failed')).toBeOnTheScreen();
    expect(screen.queryByText(/XP/)).toBeNull();
  });

  it('module terminé : mène au certificat, sauf s’il est trop court pour certifier', async () => {
    useLessonStore.getState().setLastResult('a1', {
      status: 'completed',
      xpGained: 30,
      xpBreakdown: [],
      totalXp: 130,
      level: 2,
      streak: { current: 0, status: 'none' },
      dailyGoal: null,
      quests: [],
      newBadges: [],
      moduleCompleted: true,
    } as unknown as AttemptResult);
    const { rerender } = await render(wrap(<LessonCompleteScreen />));
    expect(screen.getByTestId('lesson-complete-certificate')).toBeOnTheScreen();
    mockLessons = 1;
    await rerender(wrap(<LessonCompleteScreen />));
    expect(screen.queryByTestId('lesson-complete-certificate')).toBeNull();
    mockLessons = 3;
  });

  it('refusée : le dit, sans XP ni « enregistrée », et propose de refaire la leçon', async () => {
    useLessonStore.getState().addRejected({ id: 'a1', moduleSlug: 'ia', courseId: 'l1' });
    await render(wrap(<LessonCompleteScreen />));
    expect(screen.getByText('Leçon non enregistrée')).toBeOnTheScreen();
    expect(screen.queryByText(/\+36 XP/)).toBeNull();
    expect(screen.queryByText(/Progression enregistrée/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Refaire la leçon' }));
    expect(router.replace).toHaveBeenCalledWith({
      pathname: '/lesson/[moduleSlug]/[courseId]',
      params: { moduleSlug: 'ia', courseId: 'l1' },
    });
  });
});

describe('SyncStatus', () => {
  it('annonce une leçon refusée au lieu de « Tout est synchronisé »', async () => {
    useLessonStore.getState().addRejected({ id: 'a1', moduleSlug: 'ia', courseId: 'l1' });
    await render(wrap(<SyncStatus showSynced />));
    expect(screen.getByText(/1 leçon n'a pas pu être enregistrée/)).toBeOnTheScreen();
    expect(screen.queryByTestId('sync-status-synced')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Refaire la leçon' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/lesson/[moduleSlug]/[courseId]',
      params: { moduleSlug: 'ia', courseId: 'l1' },
    });
    await fireEvent.press(screen.getByRole('button', { name: 'Fermer' }));
    expect(screen.queryByTestId('sync-status-rejected')).toBeNull();
    expect(screen.getByTestId('sync-status-synced')).toBeOnTheScreen();
  });
});
