import { router } from 'expo-router';

import { storage } from '@/lib/storage';

import { useAuth } from './store';

/**
 * Liens entrants (`karatou://…`, ou une page de cours partagée du web) : écran de l'app
 * qu'ils désignent, et mémoire de cet écran tant que l'apprenant n'est pas connecté.
 */
export type LinkTarget =
  `/module/${string}` | `/track/${string}` | `/redeem/${string}` | `/lesson/${string}/${string}`;

/** Slug, identifiant de leçon ou code : jamais de « / », d'espace ni de « .. ». */
const ID = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;

function decode(segment: string): string {
  try {
    return decodeURIComponent(segment);
  } catch {
    return '';
  }
}

/** `https://hôte/a/b?c`, `karatou://a/b` et `/a/b` donnent tous `['a', 'b']`. */
function segments(link: string): string[] {
  const path = link
    .replace(/^https?:\/\/[^/?#]*/i, '')
    .replace(/^[a-z][a-z0-9+.-]*:\/\//i, '')
    .replace(/[?#].*$/s, '');
  return path.split('/').filter(Boolean).map(decode);
}

/**
 * Écran désigné par un lien, ou `null`. Seuls les cours, leçons, parcours et codes de
 * bourse comptent, et l'adresse est reconstruite : rien d'extérieur ne peut passer.
 * `/learn/<cours>` et `/learn/<cours>/<leçon>` sont les adresses de la web app.
 */
export function linkTarget(link: string): LinkTarget | null {
  const [root, ...ids] = segments(link);
  if (!ids.every((id) => ID.test(id))) return null;
  const [first, second] = ids;
  if (ids.length === 1) {
    if (root === 'module' || root === 'learn') return `/module/${first!}`;
    if (root === 'track' || root === 'redeem') return `/${root}/${first!}`;
  }
  if (ids.length === 2 && (root === 'lesson' || root === 'learn')) return `/lesson/${first!}/${second!}`;
  return null;
}

const KEY = 'auth.pending-link';
/** Au-delà d'un jour, ouvrir ce lien surprendrait plus qu'il n'aiderait. */
export const PENDING_LINK_MAX_AGE_MS = 24 * 60 * 60 * 1000;

function savePendingLink(target: LinkTarget) {
  storage.set(KEY, JSON.stringify({ target, at: Date.now() }));
}

/** Rend le lien en attente une seule fois ; `null` s'il n'y en a pas ou s'il est trop vieux. */
function takePendingLink(): LinkTarget | null {
  const raw = storage.getString(KEY);
  if (!raw) return null;
  storage.remove(KEY);
  try {
    const { target, at } = JSON.parse(raw) as { target?: unknown; at?: unknown };
    if (typeof target !== 'string' || typeof at !== 'number') return null;
    return Date.now() - at <= PENDING_LINK_MAX_AGE_MS ? linkTarget(target) : null;
  } catch {
    return null;
  }
}

/**
 * Décide où mène un lien reçu du système (`app/+native-intent.tsx`) :
 * - app ouverte et connectée : directement l'écran demandé ;
 * - app fermée : l'entrée de l'app, qui ouvre l'accueil puis l'écran (« Retour » mène ainsi quelque part) ;
 * - pas connecté : on garde l'écran pour après la connexion, sans bouger de l'écran affiché.
 * Les autres liens (confirmation d'e-mail, mot de passe…) passent tels quels.
 */
export function routeIncomingLink(link: string, initial: boolean): string | null {
  const target = linkTarget(link);
  if (!target) {
    const [root, ...rest] = segments(link);
    return root === 'learn' && rest.length > 0 ? '/not-found' : link;
  }
  const { status, recovering } = useAuth.getState();
  if (!initial && status === 'signedIn' && !recovering) return target;
  savePendingLink(target);
  return initial ? '/' : null;
}

/** Un retour OAuth peut arriver deux fois (navigateur + routeur) : le second appel rouvre le même écran. */
const REPEAT_MS = 10_000;
let last: { target: LinkTarget; at: number } | null = null;

/** Entre dans l'app une fois connecté : l'accueil, puis l'écran du lien en attente s'il y en a un. */
export function enterApp() {
  const pending = takePendingLink();
  if (pending) last = { target: pending, at: Date.now() };
  const target = pending ?? (last && Date.now() - last.at < REPEAT_MS ? last.target : null);
  router.replace('/home');
  if (target) router.push(target);
}
