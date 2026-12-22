import { useLessonStore } from '@/features/lesson/store';
import { useOnboarding } from '@/features/onboarding/store';
import { useReminderSettings } from '@/features/reminders/store';
import { queryClient } from '@/lib/queryClient';

/**
 * Efface du téléphone ce qui appartient au compte qui vient de partir : leçon en
 * cours, réflexions, bilan, réponses de l'onboarding, heure des rappels, données en
 * cache à son nom.
 * Sans cela, le compte suivant (téléphone partagé) reprendrait la leçon du précédent.
 *
 * Gardés exprès : les leçons téléchargées et le catalogue (contenu public, déjà payé
 * en data), le mode Kids (il appartient au téléphone) et la file hors ligne (chaque
 * élément attend le retour de son compte ; voir `purgeUserQueue` pour une suppression).
 */
export function resetUserScopedState(previousUserId: string): void {
  useLessonStore.getState().reset();
  useOnboarding.getState().reset();
  // La permission de notifier, elle, est accordée au téléphone : on la garde.
  useReminderSettings.setState({ enabled: undefined, time: undefined, newCourses: true });
  queryClient.removeQueries({ predicate: (query) => query.queryKey.includes(previousUserId) });
}
