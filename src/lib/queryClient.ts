import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { focusManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { storage } from './storage';

const DAY = 24 * 60 * 60 * 1000;

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 7 * DAY, // garde le cache une semaine pour le mode hors ligne
      staleTime: 5 * 60 * 1000,
      retry: 2,
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'offlineFirst' },
  },
});

// Retour au premier plan = « focus » : les requêtes périmées (catalogue…) se
// rafraîchissent, donc un cours ajouté dans Supabase apparaît sans relancer l'app.
if (Platform.OS !== 'web') {
  focusManager.setEventListener((setFocused) => {
    const sub = AppState.addEventListener('change', (state) => setFocused(state === 'active'));
    return () => sub.remove();
  });
}

// La durée de garde n'est pas persistée : sans ce réglage, un corps de leçon
// restauré au démarrage (téléchargé ou déjà ouvert) retomberait à 7 jours.
queryClient.setQueryDefaults(['lesson'], { gcTime: 30 * DAY });

/** Durée de vie du cache persisté (le catalogue reste lisible un mois en mode avion). */
export const PERSIST_MAX_AGE = 30 * DAY;

/**
 * Requêtes enregistrées dans MMKV : toutes celles qui ont des données, même si
 * leur dernier rafraîchissement a échoué (réseau instable). Par défaut,
 * TanStack Query n'enregistre que les succès : une leçon téléchargée dont la
 * mise à jour échoue aurait disparu du téléphone au redémarrage.
 */
export function shouldPersistQuery(query: { state: { status: string; data: unknown } }): boolean {
  return query.state.status === 'success' || query.state.data !== undefined;
}

/** Persiste le cache TanStack Query dans MMKV (catalogue lisible en mode avion). */
export const queryPersister = createSyncStoragePersister({
  storage: {
    getItem: (key) => storage.getString(key) ?? null,
    setItem: (key, value) => storage.set(key, value),
    removeItem: (key) => {
      storage.remove(key);
    },
  },
});
