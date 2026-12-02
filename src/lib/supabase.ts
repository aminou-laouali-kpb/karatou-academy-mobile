import 'react-native-url-polyfill/auto';

import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import type { Database } from './database.types';
import { env } from './env';

if (!env.supabaseUrl || !env.supabaseAnonKey) {
  console.warn(
    '[supabase] EXPO_PUBLIC_SUPABASE_URL ou EXPO_PUBLIC_SUPABASE_ANON_KEY manquant (voir .env.example).',
  );
}

/**
 * Client Supabase partagé avec la web app (même projet « Karatou Academy »).
 * Session persistée dans AsyncStorage, jeton rafraîchi automatiquement
 * tant que l'app est au premier plan.
 */
const supabaseUrl = env.supabaseUrl || 'http://localhost:54321';

/** Clé de la session dans AsyncStorage : celle que supabase-js choisit par défaut. */
export const authStorageKey = `sb-${new URL(supabaseUrl).hostname.split('.')[0]}-auth-token`;

export const supabase = createClient<Database>(
  supabaseUrl,
  env.supabaseAnonKey || 'missing-anon-key',
  {
    auth: {
      ...(Platform.OS !== 'web' ? { storage: AsyncStorage } : {}),
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // PKCE : les liens d'e-mail et l'OAuth reviennent avec un `?code=` à échanger
      // (karatou://auth/callback, karatou://reset-password).
      flowType: 'pkce',
    },
  },
);

// Recommandation Supabase pour React Native : ne rafraîchir le jeton
// que lorsque l'app est active.
if (Platform.OS !== 'web') {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') {
      supabase.auth.startAutoRefresh();
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}
