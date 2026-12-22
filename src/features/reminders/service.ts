import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { COURSES_CHANNEL_ID } from '@/features/notifications/push';
import i18n from '@/i18n';

import type { PlannedReminder } from './plan';
import { reminderRoute, type ReminderRoute } from './routing';
import type { ReminderPermission } from './store';

/** Rappels locaux ; les push « nouveau cours » sont dans `features/notifications`. */
const CHANNEL_ID = 'reminders';
const supported = Platform.OS === 'ios' || Platform.OS === 'android';

/** État de la permission, sans rien demander. */
export async function getReminderPermission(): Promise<ReminderPermission> {
  if (!supported) return 'denied';
  const { status } = await Notifications.getPermissionsAsync();
  return status as ReminderPermission;
}

/**
 * Demande la permission système (une seule fois si l'apprenant refuse : le
 * système ne réaffiche pas la question, il faut passer par les réglages du téléphone).
 */
export async function requestReminderPermission(): Promise<ReminderPermission> {
  if (!supported) return 'denied';
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted' || !current.canAskAgain) return current.status as ReminderPermission;
  await ensureChannels();
  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return status as ReminderPermission;
}

/**
 * Canaux Android (rappels et nouveaux cours). À créer avant de demander la permission :
 * à partir d'Android 13, le système n'affiche pas la question sans au moins un canal.
 */
async function ensureChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t('reminders.channel'),
    importance: AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync(COURSES_CHANNEL_ID, {
    name: i18n.t('notifications.coursesChannel'),
    importance: AndroidImportance.DEFAULT,
  });
}

/** Prochaine leçon à nommer dans le rappel quotidien (carte « Continuer » de l'accueil). */
export type NextLesson = { title: string; moduleSlug: string };

function content(reminder: PlannedReminder, next: NextLesson | null): Notifications.NotificationContentInput {
  if (reminder.kind === 'streak') {
    return {
      title: i18n.t('reminders.streak.title'),
      body: i18n.t('reminders.streak.body', { count: reminder.streak ?? 1 }),
      data: { url: '/streak' satisfies ReminderRoute },
    };
  }
  if (reminder.kind === 'comeback') {
    return {
      title: i18n.t('reminders.comeback.title'),
      body: i18n.t('reminders.comeback.body'),
      data: { url: '/home' satisfies ReminderRoute },
    };
  }
  if (next) {
    return {
      title: i18n.t('reminders.daily.title'),
      body: i18n.t('reminders.daily.next', { title: next.title }),
      data: { url: `/module/${next.moduleSlug}` satisfies ReminderRoute },
    };
  }
  return {
    title: i18n.t('reminders.daily.title'),
    body: i18n.t('reminders.daily.body'),
    data: { url: '/home' satisfies ReminderRoute },
  };
}

/**
 * Appelle `open` avec l'écran d'un rappel touché, que l'app ait été fermée (réponse
 * qui l'a lancée), en arrière-plan ou ouverte. Une réponse traitée est effacée :
 * sinon le même rappel rouvrirait l'écran au démarrage suivant.
 */
export function onReminderTap(open: (route: ReminderRoute) => void): () => void {
  if (!supported) return () => undefined;
  const handle = (response: Notifications.NotificationResponse | null) => {
    if (!response || response.actionIdentifier !== Notifications.DEFAULT_ACTION_IDENTIFIER) return;
    Notifications.clearLastNotificationResponse();
    const route = reminderRoute(response.notification.request.content.data);
    if (route) open(route);
  };
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}

/** Remplace tous les rappels programmés par ceux du plan (dans la langue de l'interface). */
export async function applyReminderPlan(
  plan: PlannedReminder[],
  next: NextLesson | null = null,
): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (plan.length === 0) return;
  await ensureChannels();
  for (const reminder of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: content(reminder, next),
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: reminder.date,
        channelId: CHANNEL_ID,
      },
    });
  }
}

/** Retire tous les rappels (déconnexion, rappels coupés). */
export async function clearReminders(): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
}
