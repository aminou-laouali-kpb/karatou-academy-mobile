import AsyncStorage from '@react-native-async-storage/async-storage';
import { isAuthRetryableFetchError, type Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { storage } from '@/lib/storage';
import { authStorageKey, supabase } from '@/lib/supabase';

import { parseStoredSession } from './offlineSession';
import { resetUserScopedState } from './resetUserState';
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

/** Dernier compte connecté sur ce téléphone. */
const LAST_USER_KEY = 'auth.last-user';

/**
 * Efface les données locales du dernier compte quand il n'est plus celui qui est connecté
 * (déconnexion, session expirée, suppression, autre compte). Il est enregistré sur le
 * téléphone : un redémarrage ou un jeton rafraîchi n'efface rien. Sans dernier compte
 * (visiteur qui se connecte, première ouverture après la mise à jour), rien non plus :
 * les réponses de l'onboarding et la leçon en cours sont gardées.
 */
function trackUser(userId: string | null) {
  const previous = storage.getString(LAST_USER_KEY) ?? null;
  if (previous === userId) return;
  if (previous) resetUserScopedState(previous);
  if (userId) storage.set(LAST_USER_KEY, userId);
  else storage.remove(LAST_USER_KEY);
}

function applySession(session: Session | null) {
  trackUser(session?.user.id ?? null);
  showSession(session);
}

/** Déconnexion voulue, quand supabase-js ne l'a pas annoncée : mêmes effets que son événement. */
export const endSession = () => applySession(null);

/**
 * Session relue sur le téléphone sans réponse de supabase-js : si elle manque, rien ne
 * dit que l'apprenant s'est déconnecté, donc on n'efface rien.
 */
function applyStoredSession(session: Session | null) {
  if (session) applySession(session);
  else showSession(null);
}

function showSession(session: Session | null) {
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
      if (useAuth.getState().status === 'loading') applyStoredSession(session);
    });
  }, STARTUP_SESSION_TIMEOUT_MS);
  void supabase.auth.getSession().then(async ({ data, error }) => {
    clearTimeout(fallback);
    // Hors ligne avec un jeton expiré, supabase-js garde la session enregistrée
    // mais n'en renvoie aucune : sans ce repli, le mode avion déconnecterait l'apprenant.
    if (!data.session && isAuthRetryableFetchError(error)) {
      applyStoredSession(await readStoredSession());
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
