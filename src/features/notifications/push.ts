import { onlineManager } from '@tanstack/react-query';
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import { useAuth } from '@/features/auth/store';
import i18n from '@/i18n';
import { storage } from '@/lib/storage';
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

export async function unregisterPushToken(token: string, signal: AbortSignal) {
  const { error } = await supabase
    .rpc('karatou_unregister_push_token', { p_token: token })
    .abortSignal(signal);
  if (error) throw error;
}

/** Jeton de ce téléphone connu du serveur : gardé entre deux ouvertures de l'app. */
const TOKEN_KEY = 'push.token';
/** Présent quand l'apprenant s'est déconnecté sans que le serveur confirme le retrait du jeton. */
const PENDING_KEY = 'push.removal-pending';

function clearPushToken() {
  storage.remove(TOKEN_KEY);
  storage.remove(PENDING_KEY);
}

/** Jeton enregistré pour le compte connecté : il remplace le précédent, retrait en attente compris. */
export function rememberPushToken(token: string) {
  storage.set(TOKEN_KEY, token);
  storage.remove(PENDING_KEY);
}

/**
 * À la déconnexion, avant de fermer la session : ce téléphone ne reçoit plus les
 * notifications de ce compte. Sans réponse du serveur, le retrait reste noté et
 * `startPushTokenCleanup` le reprend.
 */
export async function forgetPushToken(signal: AbortSignal) {
  const token = storage.getString(TOKEN_KEY);
  if (!token) return;
  storage.set(PENDING_KEY, '1');
  try {
    await unregisterPushToken(token, signal);
    clearPushToken();
  } catch {
    // Repris plus tard : la déconnexion n'attend pas.
  }
}

/**
 * Reprend un retrait resté en attente. Sans session, le serveur refuserait l'appel : c'est
 * le téléphone qui cesse d'écouter, et la base efface le jeton quand Expo le déclare mort.
 * Si un compte se connecte avant, il reprend le jeton (`rememberPushToken`).
 */
async function retryPushTokenRemoval() {
  if (!storage.getString(PENDING_KEY) || useAuth.getState().status !== 'signedOut') return;
  try {
    // Sinon expo-notifications redemanderait un jeton au prochain démarrage.
    await Notifications.setAutoServerRegistrationEnabledAsync(false);
    await Notifications.unregisterForNotificationsAsync();
    // Un compte connecté entre-temps a repris le jeton : ne pas effacer le sien.
    if (storage.getString(PENDING_KEY)) clearPushToken();
  } catch {
    // Android a besoin du réseau : nouvel essai à son retour.
  }
}

/** À appeler une fois au démarrage : essai à la déconnexion, à l'ouverture et au retour du réseau. */
export function startPushTokenCleanup() {
  useAuth.subscribe((state, previous) => {
    if (state.status !== previous.status) void retryPushTokenRemoval();
  });
  onlineManager.subscribe(() => void retryPushTokenRemoval());
}
