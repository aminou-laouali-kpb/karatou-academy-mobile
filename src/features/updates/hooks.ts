import { useNetInfo } from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Sentry } from '@/lib/sentry';

import { fetchUpdateIfAny, isUpdateAvailable, updateMode } from './ota';
import { lastMobileCheck, rememberMobileCheck, useUpdateOffer } from './store';

/**
 * Vérifie les mises à jour au démarrage et à chaque retour dans l'app : téléchargées en
 * silence en Wi-Fi, seulement proposées en données mobiles (`UpdateCard`).
 */
export function useOtaUpdates() {
  const { type, isInternetReachable } = useNetInfo();
  const lastCheck = useRef<number | null>(null);
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const now = Date.now();
    const mode = updateMode({
      enabled: Updates.isEnabled && !__DEV__,
      connectionType: type,
      internetReachable: isInternetReachable,
      lastCheck: lastCheck.current,
      lastMobileCheck: lastMobileCheck(),
      now,
    });
    if (!active || !mode) return;
    if (mode === 'ask') {
      rememberMobileCheck(now);
      isUpdateAvailable()
        .then((available) => {
          if (available) useUpdateOffer.getState().offer();
        })
        // Réseau instable : nouvel essai au prochain retour dans l'app.
        .catch(() => rememberMobileCheck(null));
      return;
    }
    lastCheck.current = now;
    fetchUpdateIfAny()
      .then((downloaded) => {
        if (downloaded) useUpdateOffer.getState().dismiss();
      })
      .catch((error: unknown) => {
        // Échec : on n'attend pas six heures, nouvel essai au prochain retour dans l'app.
        lastCheck.current = null;
        Sentry.captureException(error, { extra: { kind: 'ota_update' } });
      });
  }, [active, type, isInternetReachable]);
}
