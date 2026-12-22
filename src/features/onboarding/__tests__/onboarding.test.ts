import { act } from '@testing-library/react-native';

import { storage } from '@/lib/storage';

import { isQuestionStep, nextStep, QUESTION_STEPS, questionSteps, suggestedReminder } from '../options';
import { SYNCED_BEFORE_UPDATE, useOnboarding } from '../store';

describe('enchaînement des questions', () => {
  it('suit l’ordre de la fiche, puis le plan', () => {
    expect(QUESTION_STEPS).toEqual([
      'language',
      'learner',
      'goal',
      'level',
      'moment',
      'dailyGoal',
      'reminder',
    ]);
    expect(nextStep('language')).toBe('learner');
    expect(nextStep('learner')).toBe('goal');
    expect(nextStep('reminder')).toBe('plan');
  });

  it('saute la question de l’objectif pour un enfant', () => {
    expect(questionSteps(true)).not.toContain('goal');
    expect(questionSteps(true)).toHaveLength(QUESTION_STEPS.length - 1);
    expect(nextStep('learner', true)).toBe('level');
    expect(nextStep('reminder', true)).toBe('plan');
  });

  it('refuse une étape inconnue', () => {
    expect(isQuestionStep('goal')).toBe(true);
    expect(isQuestionStep('plan')).toBe(false);
    expect(isQuestionStep(undefined)).toBe(false);
  });

  it('propose un rappel selon le moment', () => {
    expect(suggestedReminder('morning')).toBe('07:00');
    expect(suggestedReminder('night')).toBe('21:00');
    expect(suggestedReminder(undefined)).toBe('19:00');
  });
});

describe('réponses enregistrées', () => {
  afterEach(() => act(() => useOnboarding.getState().reset()));

  it('garde les réponses et distingue « pas de rappel » de « pas répondu »', () => {
    act(() => {
      useOnboarding.getState().setAnswer('goal', 'career');
      useOnboarding.getState().setAnswer('reminderTime', null);
    });
    expect(useOnboarding.getState().answers).toEqual({ goal: 'career', reminderTime: null });
  });

  it('marque la fin, puis la synchronisation', () => {
    act(() => useOnboarding.getState().complete());
    expect(useOnboarding.getState().completedAt).not.toBeNull();
    expect(useOnboarding.getState().syncedFor).toBeNull();
    act(() => useOnboarding.getState().markSynced('u1'));
    expect(useOnboarding.getState().syncedFor).toBe('u1');
  });

  it('un onboarding refait est de nouveau à envoyer', () => {
    act(() => {
      useOnboarding.getState().markSynced('u1');
      useOnboarding.getState().complete();
    });
    expect(useOnboarding.getState().syncedFor).toBeNull();
  });

  it('mise à jour de l’app : garde les réponses, ne les marque pas à renvoyer', async () => {
    const answers = { goal: 'career', dailyGoalXp: 60 };
    const migrate = async (syncedAt: string | null) => {
      const state = { answers, completedAt: '2026-11-01T00:00:00Z', syncedAt };
      storage.set('onboarding.v1', JSON.stringify({ state, version: 1 }));
      await act(async () => useOnboarding.persist.rehydrate());
      return useOnboarding.getState();
    };
    expect(await migrate('2026-11-01T00:00:05Z')).toMatchObject({
      answers,
      completedAt: '2026-11-01T00:00:00Z',
      syncedFor: SYNCED_BEFORE_UPDATE,
    });
    // Jamais envoyé avant la mise à jour : reste à envoyer.
    expect((await migrate(null)).syncedFor).toBeNull();
  });
});
