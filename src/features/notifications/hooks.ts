import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth/store';
import { useIsKidsMode } from '@/features/kids/store';
import { isLanguage } from '@/i18n';
import { useReminderSettings } from '@/features/reminders/store';
import { Sentry } from '@/lib/sentry';

import { getPushToken, registerPushToken, rememberPushToken } from './push';

/**
 * Enregistre le jeton push du téléphone (connecté, notifications autorisées), et le
 * réenregistre quand la langue ou le choix « Nouveaux cours » change. On ne demande
 * jamais la permission ici : c'est le rôle des rappels, sur un geste de l'apprenant.
 *
 * En mode Kids, le téléphone ne demande pas les nouveautés : la base les annonce toutes,
 * cours pour adultes compris. Le choix de l'apprenant reste gardé pour la sortie du mode.
 */
export function usePushRegistration() {
  const userId = useAuth((s) => (s.status === 'signedIn' ? s.session?.user.id : undefined));
  const permission = useReminderSettings((s) => s.permission);
  const kids = useIsKidsMode();
  const newCourses = useReminderSettings((s) => s.newCourses) && !kids;
  const { i18n } = useTranslation();
  // Le zarma (bêta) n'est pas une langue de contenu : le serveur reçoit le français.
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const done = useRef<string | null>(null);

  useEffect(() => {
    if (!userId) done.current = null;
    if (!userId || permission !== 'granted') return;
    const key = `${userId}|${lang}|${newCourses}`;
    if (done.current === key) return;
    done.current = key;
    let cancelled = false;
    (async () => {
      const token = await getPushToken();
      if (!token || cancelled) return;
      await registerPushToken(token, lang, newCourses);
      rememberPushToken(token);
    })().catch((error: unknown) => {
      done.current = null;
      Sentry.captureException(error, { extra: { kind: 'push_register' } });
    });
    return () => {
      cancelled = true;
    };
  }, [userId, permission, newCourses, lang]);
}
