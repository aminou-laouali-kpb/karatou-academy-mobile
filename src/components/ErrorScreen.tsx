import { router, type ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Text } from '@/components/ui';
import { useDownloads } from '@/features/downloads/store';
import { useLessonStore } from '@/features/lesson/store';
import { eraseQueryCache } from '@/lib/queryClient';
import { Sentry } from '@/lib/sentry';

/**
 * Écrans d'erreur d'Expo Router (`export function ErrorBoundary` d'une route). Sans eux,
 * une erreur pendant l'affichage ferme l'app, et peut la refermer à chaque ouverture.
 */
function ErrorMessage({ error, children }: { error: Error; children: ReactNode }) {
  const { t } = useTranslation();
  useEffect(() => {
    Sentry.captureException(error, { extra: { kind: 'render' } });
    // Erreur au tout premier affichage : l'écran de démarrage cacherait encore ce message.
    void SplashScreen.hideAsync();
  }, [error]);
  return (
    <SafeAreaView className="flex-1 bg-gray-50">
      <View testID="error-screen" className="flex-1 justify-center gap-6 px-5" accessibilityRole="alert">
        <View className="gap-3">
          <Text variant="h1">{t('errorScreen.title')}</Text>
          <Text variant="body" className="text-gray-700">
            {t('errorScreen.body')}
          </Text>
        </View>
        <View className="gap-3">{children}</View>
      </View>
    </SafeAreaView>
  );
}

/** Une seule page en erreur : le reste de l'app marche, on peut en sortir. */
export function PageError({ error, retry, onLeave }: ErrorBoundaryProps & { onLeave?: () => void }) {
  const { t } = useTranslation();
  const leave = () => {
    onLeave?.();
    if (router.canGoBack()) router.back();
    else router.replace('/');
  };
  return (
    <ErrorMessage error={error}>
      <Button testID="error-retry" label={t('common.retry')} onPress={() => void retry()} />
      <Button testID="error-leave" variant="secondary" label={t('common.back')} onPress={leave} />
    </ErrorMessage>
  );
}

/** Combien de fois l'app entière est tombée en erreur depuis son lancement. */
const crashes = { count: 0 };

/**
 * Toute l'app en erreur. Si réessayer ne suffit pas, le contenu gardé sur le téléphone est
 * sans doute en cause : « Réparer » l'efface, avec la leçon en cours et la liste des
 * téléchargements. La file d'envoi (progression pas encore synchronisée) est gardée.
 */
export function AppError({ error, retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  const [again] = useState(() => crashes.count > 0);
  useEffect(() => {
    crashes.count += 1;
  }, []);
  const repair = async () => {
    eraseQueryCache();
    useDownloads.setState({ modules: {} });
    useLessonStore.getState().setActive(null);
    await retry();
  };
  return (
    <ErrorMessage error={error}>
      <Button testID="error-retry" label={t('common.retry')} onPress={() => void retry()} />
      {again ? (
        <>
          <Button
            testID="error-repair"
            variant="secondary"
            label={t('errorScreen.repair')}
            onPress={() => void repair()}
          />
          <Text variant="meta">{t('errorScreen.repairHint')}</Text>
        </>
      ) : null}
    </ErrorMessage>
  );
}
