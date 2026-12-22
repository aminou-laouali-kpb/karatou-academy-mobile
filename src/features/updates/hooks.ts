import { useNetInfo } from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Sentry } from '@/lib/sentry';

import { fetchUpdateIfAny, shouldCheck } from './ota';

/** Vérifie les mises à jour au démarrage et à chaque retour dans l'app, en Wi-Fi seulement. */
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
    const due = shouldCheck({
      enabled: Updates.isEnabled && !__DEV__,
      connectionType: type,
      internetReachable: isInternetReachable,
      lastCheck: lastCheck.current,
      now,
    });
    if (!active || !due) return;
    lastCheck.current = now;
    fetchUpdateIfAny().catch((error: unknown) => {
      // Échec : on n'attend pas six heures, nouvel essai au prochain retour dans l'app.
      lastCheck.current = null;
      Sentry.captureException(error, { extra: { kind: 'ota_update' } });
    });
  }, [active, type, isInternetReachable]);
}
