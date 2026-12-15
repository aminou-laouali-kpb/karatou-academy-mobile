import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import i18n from '@/i18n';
import { supabase } from '@/lib/supabase';

/**
 * Notifications push (S12) : la base envoie « nouveau cours » et « le cours que tu
 * attendais est là » (déclencheurs + tâche pg_cron, repo web). Ici, on enregistre
 * seulement le jeton Expo du téléphone, avec sa langue et le choix « Nouveaux cours ».
 */
export const COURSES_CHANNEL_ID = 'courses';

/** Identifiant du projet EAS, indispensable pour obtenir un jeton Expo. */
export function easProjectId(): string | null {
  const extra = Constants.expoConfig?.extra as { eas?: { projectId?: unknown } } | undefined;
  const id = extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  return typeof id === 'string' && id.length > 0 ? id : null;
}

/** Jeton du téléphone, ou `null` (simulateur, web, pas de projet EAS). */
export async function getPushToken(): Promise<string | null> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return null;
  if (!Device.isDevice) return null;
  const projectId = easProjectId();
  if (!projectId) return null;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(COURSES_CHANNEL_ID, {
      name: i18n.t('notifications.coursesChannel'),
      importance: AndroidImportance.DEFAULT,
    });
  }
  const { data } = await Notifications.getExpoPushTokenAsync({ projectId });
  return data;
}

export async function registerPushToken(token: string, language: string, newCourses: boolean) {
  const { error } = await supabase.rpc('karatou_register_push_token', {
    p_token: token,
    p_platform: Platform.OS,
    p_language: language,
    p_new_courses: newCourses,
  });
  if (error) throw error;
}

export async function unregisterPushToken(token: string) {
  const { error } = await supabase.rpc('karatou_unregister_push_token', { p_token: token });
  if (error) throw error;
}

/** Dernier jeton enregistré pendant cette session de l'app (pour le retirer à la déconnexion). */
let registered: string | null = null;

export function rememberPushToken(token: string | null) {
  registered = token;
}

/**
 * À la déconnexion, avant de fermer la session : ce téléphone ne reçoit plus les
 * notifications de ce compte. Sans réseau, tant pis : le prochain compte connecté
 * reprend le jeton, et la base efface ceux qu'Expo déclare morts.
 */
export async function forgetPushToken() {
  const token = registered;
  registered = null;
  if (!token) return;
  try {
    await unregisterPushToken(token);
  } catch {
    // Sans conséquence pour la déconnexion.
  }
}
