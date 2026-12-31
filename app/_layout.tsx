import '../global.css';
import '@/i18n';

import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { PostHogProvider } from 'posthog-react-native';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AppError } from '@/components/ErrorScreen';
import { InterfaceLanguage } from '@/components/ui/Text';
import { startAuthListener, useAuth } from '@/features/auth/store';
import { useSyncLearningPrefs } from '@/features/gamification/api';
import { startOfflineQueue } from '@/features/lesson/queue';
import { useSyncPreferredLanguage } from '@/features/profile/api';
import { usePushRegistration } from '@/features/notifications/hooks';
import { startPushTokenCleanup } from '@/features/notifications/push';
import { useKidsPrivacy } from '@/features/kids/privacy';
import { useOtaUpdates } from '@/features/updates/hooks';
import { useReminders, useReminderTaps } from '@/features/reminders/hooks';
import { posthog } from '@/lib/analytics';
import '@/lib/network';
import {
  PERSIST_BUSTER,
  PERSIST_MAX_AGE,
  queryClient,
  queryPersister,
  shouldPersistQuery,
} from '@/lib/queryClient';
import { initSentry, Sentry } from '@/lib/sentry';
import { appFonts } from '@/theme/fonts';

/** Dernier recours : une erreur qu'aucune page n'a rattrapée. */
export { AppError as ErrorBoundary };

initSentry();
void SplashScreen.preventAutoHideAsync();
startPushTokenCleanup();
startAuthListener();
startOfflineQueue();

function Analytics({ children }: { children: ReactNode }) {
  if (!posthog) return <>{children}</>;
  return (
    <PostHogProvider client={posthog} autocapture={{ captureScreens: false, captureTouches: false }}>
      {children}
    </PostHogProvider>
  );
}

/**
 * Routes selon la session : onboarding et auth pour les visiteurs,
 * onglets et réglages pour les apprenants connectés. Les liens de retour
 * (confirmation d'e-mail, OAuth, mot de passe) restent accessibles à tous.
 */
function RootStack() {
  const signedIn = useAuth((s) => s.status === 'signedIn');
  const recovering = useAuth((s) => s.recovering);
  useSyncPreferredLanguage();
  useSyncLearningPrefs();
  useReminders();
  useReminderTaps();
  usePushRegistration();
  useOtaUpdates();
  useKidsPrivacy();
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(onboarding)" />
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !recovering}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="module/[slug]" />
        <Stack.Screen name="track/[slug]" />
        <Stack.Screen name="downloads" />
        <Stack.Screen name="streak" />
        <Stack.Screen name="badges" />
        <Stack.Screen name="certificates" />
        <Stack.Screen name="review" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
        <Stack.Screen name="redeem/[code]" />
        <Stack.Screen
          name="lesson/[moduleSlug]/[courseId]"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen
          name="pilot/zarma"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
        <Stack.Screen
          name="lesson-complete"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
      </Stack.Protected>
      <Stack.Screen name="index" />
      <Stack.Screen name="auth/callback" />
      <Stack.Screen name="reset-password" />
      <Stack.Protected guard={__DEV__}>
        <Stack.Screen name="dev/ui" />
        <Stack.Screen name="dev/steps" />
        <Stack.Screen
          name="dev/lesson"
          options={{ presentation: 'fullScreenModal', gestureEnabled: false }}
        />
      </Stack.Protected>
    </Stack>
  );
}

function RootLayout() {
  const { i18n } = useTranslation();
  const [fontsLoaded, fontError] = useFonts(appFonts);
  const authLoading = useAuth((s) => s.status === 'loading');
  const ready = (fontsLoaded || Boolean(fontError)) && !authLoading;

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <PersistQueryClientProvider
          client={queryClient}
          persistOptions={{
            persister: queryPersister,
            maxAge: PERSIST_MAX_AGE,
            buster: PERSIST_BUSTER,
            dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
          }}
        >
          <Analytics>
            <InterfaceLanguage value={i18n.language}>
              <BottomSheetModalProvider>
                <StatusBar style="dark" />
                <RootStack />
              </BottomSheetModalProvider>
            </InterfaceLanguage>
          </Analytics>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default Sentry.wrap(RootLayout);
