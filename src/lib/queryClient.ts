import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import { focusManager, QueryClient } from '@tanstack/react-query';
import type { PersistedClient, Persister } from '@tanstack/react-query-persist-client';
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

/**
 * Durée de vie du cache persisté : sans limite. Passé une limite, TanStack Query efface tout
 * au lancement, leçons téléchargées comprises, alors qu'un apprenant peut rester des semaines
 * sans ouvrir l'app ni avoir de réseau. Ce qui est périmé se rafraîchit dès qu'il y en a.
 */
export const PERSIST_MAX_AGE = Infinity;
/** À changer quand la forme des données en cache change : l'ancien cache est alors ignoré. */
export const PERSIST_BUSTER = 'v1';

/**
 * Requêtes enregistrées dans MMKV : toutes celles qui ont des données, même si
 * leur dernier rafraîchissement a échoué (réseau instable). Par défaut,
 * TanStack Query n'enregistre que les succès : une leçon téléchargée dont la
 * mise à jour échoue aurait disparu du téléphone au redémarrage.
 */
export function shouldPersistQuery(query: { state: { status: string; data: unknown } }): boolean {
  return query.state.status === 'success' || query.state.data !== undefined;
}

const CACHE_KEY = 'REACT_QUERY_OFFLINE_CACHE';

/**
 * Délai minimal entre deux enregistrements du cache. Chacun écrit tout le cache d'un
 * bloc, leçons téléchargées comprises : à 1 s (valeur par défaut), un téléphone
 * d'entrée de gamme passerait son temps à le réécrire.
 */
export const PERSIST_THROTTLE_MS = 5000;

/** Dernier état du cache, pas encore écrit. */
let unsaved: PersistedClient | null = null;

const throttledPersister = createSyncStoragePersister({
  key: CACHE_KEY,
  throttleTime: PERSIST_THROTTLE_MS,
  storage: {
    getItem: (key) => storage.getString(key) ?? null,
    setItem: (key, value) => {
      storage.set(key, value);
      unsaved = null;
    },
    removeItem: (key) => {
      storage.remove(key);
      unsaved = null;
    },
  },
});

/** Persiste le cache TanStack Query dans MMKV (catalogue lisible en mode avion). */
export const queryPersister: Persister = {
  ...throttledPersister,
  persistClient: (client) => {
    unsaved = client;
    return throttledPersister.persistClient(client);
  },
};

/**
 * Écrit tout de suite ce qui attend le délai : l'app peut être tuée en arrière-plan, et
 * une leçon tout juste téléchargée doit s'ouvrir au prochain lancement. Sans rien en
 * attente (cache pas encore relu au démarrage), n'écrit rien.
 */
export function flushQueryCache() {
  if (!unsaved) return;
  try {
    storage.set(CACHE_KEY, JSON.stringify(unsaved));
    unsaved = null;
  } catch {
    // Stockage plein : comme pour l'enregistrement différé, le cache reste en mémoire.
  }
}

/**
 * Repart d'un cache vide, en mémoire et sur le téléphone. Un enregistrement encore en attente
 * réécrirait l'ancien contenu : il est remplacé par un cache vide.
 */
export function eraseQueryCache() {
  queryClient.clear();
  void queryPersister.persistClient({
    timestamp: Date.now(),
    buster: PERSIST_BUSTER,
    clientState: { queries: [], mutations: [] },
  });
  flushQueryCache();
}

if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'background') flushQueryCache();
  });
}
