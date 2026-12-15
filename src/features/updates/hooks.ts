import { useNetInfo } from '@react-native-community/netinfo';
import * as Updates from 'expo-updates';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { Sentry } from '@/lib/sentry';


import { fetchUpdateIfAny, shouldCheck } from './ota';

/** Vérifie les mises à jour au démarrage et à chaque retour dans l'app, en Wi-Fi seulement. */
export function useOtaUpdates() {
  const { type } = useNetInfo();
  const lastCheck = useRef<number | null>(null);
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const now = Date.now();
    if (!active || !shouldCheck({ enabled: Updates.isEnabled && !__DEV__, connectionType: type, lastCheck: lastCheck.current, now })) {
      return;
    }
    lastCheck.current = now;
    fetchUpdateIfAny().catch((error: unknown) => {
      Sentry.captureException(error, { extra: { kind: 'ota_update' } });
    });
  }, [active, type]);
}
