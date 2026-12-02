import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';

import type { PlannedReminder } from './plan';
import type { ReminderPermission } from './store';

/** Notifications locales uniquement (pas de serveur push en v1, fiche §2). */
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
  const { status } = await Notifications.requestPermissionsAsync({
    ios: { allowAlert: true, allowSound: true, allowBadge: false },
  });
  return status as ReminderPermission;
}

async function ensureChannel() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
    name: i18n.t('reminders.channel'),
    importance: AndroidImportance.DEFAULT,
  });
}

function content(reminder: PlannedReminder): Notifications.NotificationContentInput {
  if (reminder.kind === 'streak') {
    return {
      title: i18n.t('reminders.streak.title'),
      body: i18n.t('reminders.streak.body', { count: reminder.streak ?? 1 }),
      data: { url: '/home' },
    };
  }
  return {
    title: i18n.t('reminders.daily.title'),
    body: i18n.t('reminders.daily.body'),
    data: { url: '/home' },
  };
}

/** Remplace tous les rappels programmés par ceux du plan (dans la langue de l'interface). */
export async function applyReminderPlan(plan: PlannedReminder[]): Promise<void> {
  if (!supported) return;
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (plan.length === 0) return;
  await ensureChannel();
  for (const reminder of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: reminder.id,
      content: content(reminder),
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
