import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { authStorageKey, supabase } from '@/lib/supabase';

import { parseStoredSession } from './offlineSession';
import { normalizeUserRole, type UserRole } from './roles';

type AuthStatus = 'loading' | 'signedOut' | 'signedIn';

type AuthState = {
  status: AuthStatus;
  session: Session | null;
  role: UserRole;
  /** Vrai après un lien de réinitialisation : l'écran « nouveau mot de passe » prend la main. */
  recovering: boolean;
  setRecovering: (value: boolean) => void;
};

export const useAuth = create<AuthState>()((set) => ({
  status: 'loading',
  session: null,
  role: 'learner',
  recovering: false,
  setRecovering: (value) => set({ recovering: value }),
}));

function applySession(session: Session | null) {
  useAuth.setState({
    session,
    status: session ? 'signedIn' : 'signedOut',
    // Le rôle vient de app_metadata (JWT), comme sur le web : c'est ce que lit la RLS.
    role: normalizeUserRole(session?.user.app_metadata?.role),
  });
}

let started = false;

/**
 * Délai maximal d'attente de la session au démarrage. Avec un jeton expiré,
 * `getSession` le rafraîchit d'abord par le réseau : sur une connexion qui ne
 * répond pas (2G saturée, réseau sans Internet), l'écran de démarrage resterait
 * affiché indéfiniment. Passé ce délai, on ouvre l'app avec la session enregistrée.
 */
export const STARTUP_SESSION_TIMEOUT_MS = 4000;

const readStoredSession = async () =>
  parseStoredSession(await AsyncStorage.getItem(authStorageKey).catch(() => null));

/** Lit la session enregistrée puis suit ses changements. À appeler une fois au démarrage. */
export function startAuthListener() {
  if (started) return;
  started = true;
  const fallback = setTimeout(() => {
    void readStoredSession().then((session) => {
      // La réponse de supabase-js, si elle arrive ensuite, reste prioritaire.
      if (useAuth.getState().status === 'loading') applySession(session);
    });
  }, STARTUP_SESSION_TIMEOUT_MS);
  void supabase.auth.getSession().then(async ({ data, error }) => {
    clearTimeout(fallback);
    // Hors ligne avec un jeton expiré, supabase-js garde la session enregistrée
    // mais n'en renvoie aucune : sans ce repli, le mode avion déconnecterait l'apprenant.
    if (!data.session && isAuthRetryableFetchError(error)) {
      applySession(await readStoredSession());
      return;
    }
    applySession(data.session);
  });
  supabase.auth.onAuthStateChange((event, session) => {
    // La session de départ est lue ci-dessus (avec le repli hors ligne).
    if (event === 'INITIAL_SESSION') return;
    if (event === 'PASSWORD_RECOVERY') useAuth.setState({ recovering: true });
    applySession(session);
  });
}
