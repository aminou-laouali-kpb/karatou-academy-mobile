import { useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams, type ErrorBoundaryProps } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { PageError } from '@/components/ErrorScreen';
import { Player, Shell } from '@/components/lesson/LessonPlayer';
import { Button, Text } from '@/components/ui';
import { useCatalog } from '@/features/catalog/api';
import { hasLesson } from '@/features/kids/catalog';
import { useIsKidsMode } from '@/features/kids/store';
import { lessonQueryKey, useLessonBody, type LessonBody } from '@/features/lesson/api';
import { useLessonStore } from '@/features/lesson/store';
import { isLanguage, SUPPORTED_LANGUAGES, type Language } from '@/i18n';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

/** En quittant, la leçon en cours est oubliée : la reprendre redonnerait la même erreur. */
export function ErrorBoundary(props: ErrorBoundaryProps) {
  return <PageError {...props} onLeave={() => useLessonStore.getState().setActive(null)} />;
}

/** Lecteur immersif (E08) : une étape à la fois, « Vérifier » puis « Continuer ». */
export default function LessonPlayerScreen() {
  const { moduleSlug, courseId } = useLocalSearchParams<{ moduleSlug: string; courseId: string }>();
  const { t, i18n } = useTranslation();
  // Hors ligne, l'apprenant peut ouvrir la leçon dans une autre langue déjà sur le téléphone.
  const [chosen, setChosen] = useState<Language | null>(null);
  const lang: Language = chosen ?? (isLanguage(i18n.language) ? i18n.language : 'fr');
  const queryClient = useQueryClient();
  const offline = useIsOffline();
  const body = useLessonBody(courseId, lang);
  const kids = useIsKidsMode();
  const catalog = useCatalog();

  // Mode Kids : ni un lien ni un ancien téléchargement n'ouvre une leçon pour adultes. Sans
  // catalogue, on ne sait pas si la leçon est pour enfants : on ne l'ouvre pas.
  const checking = kids && catalog.isPending && catalog.fetchStatus !== 'paused';
  const allowed = !kids || (catalog.data ? hasLesson(catalog.data, moduleSlug, courseId) : checking);
  if (!allowed) {
    return (
      <Shell onClose={() => (router.canGoBack() ? router.back() : router.replace('/home'))}>
        <View className="flex-1 items-center justify-center px-8" testID="lesson-not-for-kids">
          <Text variant="body" className="text-center">
            {t('kids.notForKids')}
          </Text>
        </View>
      </Shell>
    );
  }

  // Hors ligne sans cache, la requête est en pause : on l'affiche comme « hors ligne ».
  const paused = body.fetchStatus === 'paused';
  if (checking || (body.isPending && !paused)) {
    return (
      <Shell onClose={() => router.back()}>
        <View
          accessible
          accessibilityLabel={t('lesson.loading')}
          className="flex-1 items-center justify-center"
        >
          <ActivityIndicator color={colors.blue[500]} />
        </View>
      </Shell>
    );
  }

  if (!body.data) {
    const state = paused || (body.isError && offline) ? 'offline' : body.isError ? 'error' : 'empty';
    const onPhone =
      state === 'offline'
        ? SUPPORTED_LANGUAGES.map((key) => ({
            key,
            shown: queryClient.getQueryData<LessonBody>(lessonQueryKey(courseId, key))?.bodyLang,
          })).filter((l, i, all) => l.shown && all.findIndex((o) => o.shown === l.shown) === i)
        : [];
    return (
      <Shell onClose={() => router.back()}>
        <View className="flex-1 items-center justify-center gap-3 px-8">
          <Text variant="display" accessibilityElementsHidden importantForAccessibility="no">
            {state === 'empty' ? '🚧' : state === 'offline' ? '📴' : '⚠️'}
          </Text>
          <Text variant="h2" className="text-center">
            {t(`lesson.${state}Title`)}
          </Text>
          <Text variant="body" className="text-center text-gray-500">
            {t(`lesson.${state}Body`)}
          </Text>
          {state === 'error' && (
            <Button label={t('common.retry')} variant="secondary" onPress={() => void body.refetch()} />
          )}
          {onPhone.map(({ key, shown }) => (
            <Button
              key={key}
              testID={`lesson-open-${shown}`}
              label={t('lesson.openIn', { language: t(`languageName.${shown!}`) })}
              variant="secondary"
              onPress={() => setChosen(key)}
            />
          ))}
        </View>
      </Shell>
    );
  }

  return (
    <Player
      moduleSlug={moduleSlug}
      courseId={courseId}
      lang={lang}
      body={body.data.body}
      bodyLang={body.data.bodyLang}
      steps={body.data.steps ?? undefined}
    />
  );
}
