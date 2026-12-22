import { act, renderRouter, screen } from 'expo-router/testing-library';
import { router, Stack } from 'expo-router';
import { Text } from 'react-native';

import * as nativeIntent from '../../../../app/+native-intent';
import NotFoundScreen from '../../../../app/+not-found';
import Index from '../../../../app/index';
import i18n from '@/i18n';
import { storage } from '@/lib/storage';

import { enterApp, linkTarget, PENDING_LINK_MAX_AGE_MS } from '../pendingLink';
import { useAuth } from '../store';

jest.mock('@/lib/supabase', () => ({ authStorageKey: 'k', supabase: { auth: {} } }));

const page = (name: string) =>
  function Page() {
    return <Text>{name}</Text>;
  };

/** Même garde que `app/_layout.tsx`, avec des écrans vides. */
function RootLayout() {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="home" />
        <Stack.Screen name="module/[slug]" />
        <Stack.Screen name="track/[slug]" />
        <Stack.Screen name="redeem/[code]" />
        <Stack.Screen name="lesson/[moduleSlug]/[courseId]" />
      </Stack.Protected>
      <Stack.Screen name="index" />
    </Stack>
  );
}

const routes = {
  _layout: RootLayout,
  index: Index,
  welcome: page('welcome'),
  'sign-in': page('sign-in'),
  home: page('home'),
  'module/[slug]': page('module'),
  'track/[slug]': page('track'),
  'redeem/[code]': page('redeem'),
  'lesson/[moduleSlug]/[courseId]': page('lesson'),
  '+native-intent': nativeIntent,
  '+not-found': NotFoundScreen,
} as unknown as Parameters<typeof renderRouter>[0];

const WEB = 'https://course.karatou.academy';
const setStatus = (status: 'signedIn' | 'signedOut') => useAuth.setState({ status, recovering: false });
const warmLink = (path: string) => nativeIntent.redirectSystemPath({ path, initial: false });
const signIn = () =>
  act(() => {
    setStatus('signedIn');
    enterApp();
  });

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  storage.remove('auth.pending-link');
  setStatus('signedOut');
});
// `renderRouter` fige l'horloge ; chaque test repart loin du précédent (`REPEAT_MS`).
let now = Date.now();
beforeEach(() => {
  now += 60 * 60 * 1000;
  jest.useFakeTimers({ now });
});
afterAll(() => jest.useRealTimers());

describe('écran désigné par un lien', () => {
  it('ouvre les liens de cours partagés du web', () => {
    expect(linkTarget(`${WEB}/learn/kudi-waya`)).toBe('/module/kudi-waya');
    expect(linkTarget(`${WEB}/learn/kudi-waya/?utm_source=whatsapp#top`)).toBe('/module/kudi-waya');
    expect(linkTarget(`${WEB}/learn/kudi-waya/c1`)).toBe('/lesson/kudi-waya/c1');
    expect(linkTarget('/learn/kudi-waya')).toBe('/module/kudi-waya');
  });

  it('ouvre les liens du schéma karatou', () => {
    expect(linkTarget('karatou://redeem/PNUD-2026')).toBe('/redeem/PNUD-2026');
    expect(linkTarget('karatou:///track/ia')).toBe('/track/ia');
    expect(linkTarget('karatou://lesson/ia/c2')).toBe('/lesson/ia/c2');
  });

  it('ne reconnaît rien d’autre', () => {
    for (const link of [
      '/',
      'karatou:///',
      `${WEB}/learn`,
      'karatou://settings/delete-account',
      'karatou://auth/callback?code=abc',
      'karatou://learn/https%3A%2F%2Fevil.example',
      `${WEB}/learn/..%2F..%2Fsettings`,
      `${WEB}/learn/../settings/delete-account`,
      `${WEB}/learn/%E0%A4%A`,
      `${WEB}/learn/${'a'.repeat(200)}`,
      `${WEB}/learn/a/b/c`,
    ]) {
      expect(linkTarget(link)).toBeNull();
    }
  });
});

describe('liens reçus app ouverte', () => {
  it('connecté : mène tout de suite à l’écran', () => {
    setStatus('signedIn');
    expect(warmLink(`${WEB}/learn/kudi-waya`)).toBe('/module/kudi-waya');
    expect(storage.getString('auth.pending-link')).toBeUndefined();
  });

  it('laisse passer les liens de connexion et refuse un cours mal formé', () => {
    expect(warmLink('karatou://auth/callback?code=abc')).toBe('karatou://auth/callback?code=abc');
    expect(warmLink('karatou://reset-password?code=abc')).toBe('karatou://reset-password?code=abc');
    expect(warmLink(`${WEB}/learn/..%2Fsettings`)).toBe('/not-found');
    expect(storage.getString('auth.pending-link')).toBeUndefined();
  });

  it('pas connecté : garde l’écran affiché, puis ouvre le code de bourse après la connexion', async () => {
    await renderRouter(routes, { initialUrl: '/' });
    await act(() => router.push('/sign-in'));
    expect(warmLink('karatou://redeem/PNUD-2026')).toBeNull();
    expect(screen).toHavePathname('/sign-in');

    await signIn();
    expect(screen).toHavePathname('/redeem/PNUD-2026');
    await act(() => router.back());
    expect(screen).toHavePathname('/home');
  });
});

describe('liens qui ouvrent l’app', () => {
  it('connecté : la leçon s’ouvre par-dessus l’accueil', async () => {
    setStatus('signedIn');
    await renderRouter(routes, { initialUrl: `${WEB}/learn/kudi-waya/c1` });
    expect(screen).toHavePathname('/lesson/kudi-waya/c1');
    await act(() => router.back());
    expect(screen).toHavePathname('/home');
  });

  it('pas connecté : bienvenue d’abord, puis le cours après la connexion, une seule fois', async () => {
    await renderRouter(routes, { initialUrl: `${WEB}/learn/kudi-waya` });
    expect(screen).toHavePathname('/welcome');
    await signIn();
    expect(screen).toHavePathname('/module/kudi-waya');

    jest.setSystemTime(Date.now() + 60_000);
    await act(() => setStatus('signedOut'));
    await signIn();
    expect(screen).toHavePathname('/home');
  });

  it('un double retour OAuth ne perd pas l’écran', async () => {
    await renderRouter(routes, { initialUrl: '/redeem/PNUD-2026' });
    await signIn();
    expect(screen).toHavePathname('/redeem/PNUD-2026');
    await act(() => enterApp());
    expect(screen).toHavePathname('/redeem/PNUD-2026');
  });

  it('oublie un lien de plus d’un jour ou un contenu altéré', async () => {
    await renderRouter(routes, { initialUrl: '/redeem/PNUD-2026' });
    expect(storage.getString('auth.pending-link')).toContain('/redeem/PNUD-2026');
    jest.setSystemTime(Date.now() + PENDING_LINK_MAX_AGE_MS + 1);
    await signIn();
    expect(screen).toHavePathname('/home');

    storage.set('auth.pending-link', JSON.stringify({ target: 'https://evil.example/x', at: Date.now() }));
    await act(() => enterApp());
    expect(screen).toHavePathname('/home');
  });

  it('montre un écran traduit pour un lien inconnu, avec un retour à l’accueil', async () => {
    setStatus('signedIn');
    await renderRouter(routes, { initialUrl: `${WEB}/learn/%E0%A4%A` });
    expect(screen.getByText('Page introuvable')).toBeOnTheScreen();
    await act(() => router.replace('/'));
    expect(screen).toHavePathname('/home');
  });
});
