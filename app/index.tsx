import { Redirect, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';

import { enterApp } from '@/features/auth/pendingLink';
import { useAuth } from '@/features/auth/store';

/** Point d'entrée : accueil (puis le lien qui a ouvert l'app) si connecté, sinon bienvenue (E01). */
export default function Index() {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const recovering = useAuth((s) => s.recovering);
  const inApp = signedIn && !recovering;
  useFocusEffect(
    useCallback(() => {
      if (inApp) enterApp();
    }, [inApp]),
  );
  if (inApp) return null;
  return <Redirect href={recovering ? '/reset-password' : '/welcome'} />;
}
