import AsyncStorage from '@react-native-async-storage/async-storage';
import type { User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as Crypto from 'expo-crypto';
import * as WebBrowser from 'expo-web-browser';

import { forgetPushToken } from '@/features/notifications/push';
import { keepCurrentLanguage } from '@/i18n';
import { authStorageKey, supabase } from '@/lib/supabase';

import { deleteErrorKey, mapAuthError, type AuthErrorKey } from './authErrors';
import { normalizeCountryCode } from './countries';
import { parseAuthCallback } from './deepLink';
import { endSession, useAuth } from './store';
import { cleanFullName, normalizeEmail, type Gender } from './validation';

/**
 * URLs de retour : doivent figurer dans les « Redirect URLs » de Supabase Auth
 * (tâche B6 de la fiche). Le schéma `karatou` est déclaré dans app.json.
 */
export const AUTH_CALLBACK_URL = 'karatou://auth/callback';
export const RESET_PASSWORD_URL = 'karatou://reset-password';

export type AuthResult = { ok: true } | { ok: false; error: AuthErrorKey };
export type SignUpResult = AuthResult & { pendingEmailConfirmation?: boolean };

const fail = (error: AuthErrorKey) => ({ ok: false, error }) as const;

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
  return error ? fail(mapAuthError(error)) : { ok: true };
}

/**
 * Inscription avec les mêmes métadonnées que le web (`full_name`, `country`, `gender`) :
 * c'est le trigger `create_karatou_profile_for_new_user` qui crée le profil.
 * La confirmation d'e-mail est active : sans session, on attend le lien.
 */
export async function signUpWithEmail(input: {
  fullName: string;
  email: string;
  password: string;
  country: string;
  gender?: Gender;
  /** Mode Kids : un parent ou un tuteur a donné son accord ; sa date est gardée avec le compte. */
  guardianConsent?: boolean;
}): Promise<SignUpResult> {
  const country = normalizeCountryCode(input.country);
  const { data, error } = await supabase.auth.signUp({
    email: normalizeEmail(input.email),
    password: input.password,
    options: {
      emailRedirectTo: AUTH_CALLBACK_URL,
      data: {
        full_name: cleanFullName(input.fullName),
        ...(country ? { country } : {}),
        ...(input.gender ? { gender: input.gender } : {}),
        ...(input.guardianConsent ? { guardian_consent_at: new Date().toISOString() } : {}),
      },
    },
  });
  if (error || !data.user) return fail(mapAuthError(error));
  // Supabase ne signale pas un e-mail déjà inscrit (anti-énumération) : il renvoie
  // un utilisateur sans identité.
  if (data.user.identities && data.user.identities.length === 0) return fail('userExists');
  keepCurrentLanguage();
  if (!data.session) lastConfirmation = { email: normalizeEmail(input.email), at: Date.now() };
  return { ok: true, pendingEmailConfirmation: !data.session };
}

/** Délai entre deux e-mails de confirmation : celui que Supabase impose aussi. */
export const RESEND_COOLDOWN_MS = 60_000;
let lastConfirmation: { email: string; at: number } | null = null;

/** Temps à attendre avant de pouvoir renvoyer l'e-mail de confirmation à cette adresse. */
export function resendWaitMs(email: string): number {
  if (lastConfirmation?.email !== normalizeEmail(email)) return 0;
  return Math.max(0, lastConfirmation.at + RESEND_COOLDOWN_MS - Date.now());
}

/** Renvoie l'e-mail de confirmation d'une inscription. */
export async function resendConfirmation(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: normalizeEmail(email),
    options: { emailRedirectTo: AUTH_CALLBACK_URL },
  });
  if (error) return fail(mapAuthError(error));
  lastConfirmation = { email: normalizeEmail(email), at: Date.now() };
  return { ok: true };
}

export async function requestPasswordReset(email: string): Promise<AuthResult> {
  const { error } = await supabase.auth.resetPasswordForEmail(normalizeEmail(email), {
    redirectTo: RESET_PASSWORD_URL,
  });
  return error ? fail(mapAuthError(error)) : { ok: true };
}

export async function updatePassword(password: string): Promise<AuthResult> {
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return fail(mapAuthError(error));
  useAuth.getState().setRecovering(false);
  return { ok: true };
}

/** Échange le `?code=` d'un lien de retour contre une session. */
export async function completeAuthFromUrl(url: string): Promise<AuthResult> {
  const parsed = parseAuthCallback(url);
  if (parsed.kind === 'error') return fail(mapAuthError({ code: parsed.code, message: parsed.description }));
  if (parsed.kind === 'none') return fail('unknown');
  return exchangeCode(parsed.code);
}

/** Dernier lien échangé avec succès sur ce téléphone. */
let usedCode: string | null = null;

/**
 * `sessionIsEnough` : le même lien peut arriver deux fois (navigateur + routeur), donc une
 * session déjà ouverte suffit. Sauf pour un nouveau mot de passe : un lien périmé ouvert par
 * un apprenant connecté ne prouve rien, il ne doit pas mener au formulaire.
 */
export async function exchangeCode(
  code: string,
  { sessionIsEnough = true }: { sessionIsEnough?: boolean } = {},
): Promise<AuthResult> {
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    const { data: current } = await supabase.auth.getSession();
    const already = Boolean(current.session) && (sessionIsEnough || code === usedCode);
    return already ? { ok: true } : fail(mapAuthError(error));
  }
  usedCode = code;
  keepLanguageOfNewAccount(data.user);
  return { ok: true };
}

/**
 * Compte créé à l'instant par Google ou Apple : son profil a la langue par défaut de la
 * base, pas un choix. La langue affichée pendant l'inscription est la bonne.
 */
function keepLanguageOfNewAccount(user: User) {
  const signedInAt = Date.parse(user.last_sign_in_at ?? '');
  if (Math.abs(signedInAt - Date.parse(user.created_at)) < 10_000) keepCurrentLanguage();
}

/** Compte ouvert avec Google ou Apple en mode Kids : garde la date du premier accord du parent. */
export async function keepGuardianConsent(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (!data.session || data.session.user.user_metadata.guardian_consent_at) return;
  await supabase.auth.updateUser({ data: { guardian_consent_at: new Date().toISOString() } });
}

/** Google via le navigateur (OAuth Supabase + PKCE), retour sur karatou://auth/callback. */
export async function signInWithGoogle(): Promise<AuthResult> {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: AUTH_CALLBACK_URL, skipBrowserRedirect: true },
  });
  if (error || !data.url) return fail(mapAuthError(error));
  const result = await WebBrowser.openAuthSessionAsync(data.url, AUTH_CALLBACK_URL);
  if (result.type !== 'success') return fail('cancelled');
  return completeAuthFromUrl(result.url);
}

/**
 * Sign in with Apple natif (iOS). Apple ne donne le nom qu'à la 1ʳᵉ connexion :
 * on le recopie alors dans les métadonnées et dans le profil s'il est vide.
 */
export async function signInWithApple(): Promise<AuthResult> {
  const rawNonce = Crypto.randomUUID();
  const hashedNonce = await Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, rawNonce);
  let credential: AppleAuthentication.AppleAuthenticationCredential;
  try {
    credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: hashedNonce,
    });
  } catch (e) {
    return fail((e as { code?: string }).code === 'ERR_REQUEST_CANCELED' ? 'cancelled' : 'unknown');
  }
  if (!credential.identityToken) return fail('unknown');

  const { data, error } = await supabase.auth.signInWithIdToken({
    provider: 'apple',
    token: credential.identityToken,
    nonce: rawNonce,
  });
  if (error || !data.user) return fail(mapAuthError(error));
  keepLanguageOfNewAccount(data.user);

  const fullName = cleanFullName(
    [credential.fullName?.givenName, credential.fullName?.familyName].filter(Boolean).join(' '),
  );
  if (fullName) {
    await supabase.auth.updateUser({ data: { full_name: fullName } });
    await supabase
      .from('profiles')
      .update({ full_name: fullName })
      .eq('id', data.user.id)
      .is('full_name', null);
  }
  return { ok: true };
}

export async function isAppleSignInAvailable(): Promise<boolean> {
  try {
    return await AppleAuthentication.isAvailableAsync();
  } catch {
    return false;
  }
}

/** Durées maximales de la déconnexion : 3 s en tout, même sur un réseau qui ne répond pas. */
const SIGN_OUT_SERVER_MS = 2500;
const SIGN_OUT_LOCAL_MS = 500;

/** Attend `work` au plus `ms` ; ne rejette jamais. */
async function atMost(ms: number, work: Promise<unknown>): Promise<void> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, ms);
  });
  await Promise.race([work.catch(() => undefined), timeout]);
  clearTimeout(timer);
}

/** Révoque côté serveur toutes les sessions du compte, avec son propre jeton (portée « global »). */
async function revokeSessions(): Promise<void> {
  const { data } = await supabase.auth.getSession();
  if (data.session) await supabase.auth.admin.signOut(data.session.access_token);
}

/**
 * Déconnexion. `supabase.auth.signOut()` garde la session si le serveur ne répond pas :
 * on prévient donc le serveur dans un temps limité, puis on ferme la session sur ce
 * téléphone dans tous les cas.
 */
export async function signOut(): Promise<void> {
  const abort = new AbortController();
  // Tant que la session est ouverte : ce téléphone ne reçoit plus les push de ce compte.
  await atMost(SIGN_OUT_SERVER_MS, Promise.allSettled([forgetPushToken(abort.signal), revokeSessions()]));
  // Un retrait tardif enlèverait le jeton au compte qui se connecte ensuite.
  abort.abort();
  // Session effacée d'abord : avec un jeton expiré, supabase-js attendrait son rafraîchissement.
  await AsyncStorage.removeItem(authStorageKey).catch(() => undefined);
  await atMost(SIGN_OUT_LOCAL_MS, supabase.auth.signOut({ scope: 'local' }));
  // supabase-js peut encore attendre le réseau s'il vient de démarrer.
  if (useAuth.getState().status !== 'signedOut') {
    endSession();
    useAuth.setState({ recovering: false });
  }
}

/**
 * Suppression définitive du compte via l'Edge Function `delete-account`
 * (tâche B5 de la fiche, côté repo web). Exigée par Apple et Google.
 */
export async function deleteAccount(): Promise<AuthResult> {
  const { error } = await supabase.functions.invoke('delete-account', {
    method: 'POST',
    // Confirmation exigée par la fonction : un appel accidentel ne supprime rien.
    body: { confirm: 'DELETE' },
  });
  if (error) return fail(deleteErrorKey(error));
  await supabase.auth.signOut({ scope: 'local' });
  return { ok: true };
}
