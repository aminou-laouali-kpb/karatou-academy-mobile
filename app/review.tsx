import { Ionicons } from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Shell, StepView } from '@/components/lesson/LessonPlayer';
import { Button, ProgressBar, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/store';
import { useLearnerHome } from '@/features/gamification/api';
import { offlineQueue, syncQueue } from '@/features/lesson/queue';
import { useReviewDeck } from '@/features/review/api';
import { isLanguage, type Language } from '@/i18n';
import { currentStep, reviewResults, startSession, type Session } from '@/lesson-engine';
import { track } from '@/lib/analytics';
import { colors } from '@/theme/tokens';

/** E16 Révision : 10 cartes dues (glossaire + questions ratées), posées avec le lecteur. */
export default function ReviewScreen() {
  const { t, i18n } = useTranslation();
  const lang: Language = isLanguage(i18n.language) ? i18n.language : 'fr';
  const userId = useAuth((s) => s.session?.user.id);
  const home = useLearnerHome();
  const text = useMemo(() => ({ glossaryPrompt: (term: string) => t('review.glossaryPrompt', { term }) }), [t]);
  const deck = useReviewDeck(lang, text, home.data?.streak.today);
  const [session, setSession] = useState<Session | null>(null);
  const [done, setDone] = useState<{ correct: number; total: number } | null>(null);

  const close = () => (router.canGoBack() ? router.back() : router.replace('/home'));

  if (done) {
    return (
      <Shell onClose={close}>
        <View className="flex-1 items-center justify-center gap-4 px-6">
          <Ionicons name="checkmark-circle" size={72} color={colors.emerald[500]} />
          <Text variant="h1" className="text-center">
            {t('review.doneTitle')}
          </Text>
          <Text variant="body" className="text-center text-gray-600" testID="review-score">
            {t('review.doneScore', { correct: done.correct, total: done.total })}
          </Text>
          <Text variant="meta" className="text-center">
            {t('review.doneHint')}
          </Text>
          <Button testID="review-close" label={t('common.continue')} onPress={close} />
        </View>
      </Shell>
    );
  }

  // Hors ligne, les cartes du jour (lues sur le serveur) ne peuvent pas se charger :
  // pas de roue sans fin, on le dit.
  if (deck.isPending && deck.fetchStatus === 'paused') {
    return (
      <Shell onClose={close}>
        <View className="flex-1 items-center justify-center gap-4 px-6" testID="review-offline">
          <Ionicons name="cloud-offline-outline" size={64} color={colors.gray[400]} />
          <Text variant="h2" className="text-center">
            {t('review.offlineTitle')}
          </Text>
          <Text variant="body" className="text-center text-gray-600">
            {t('review.offlineBody')}
          </Text>
          <Button label={t('common.continue')} onPress={close} />
        </View>
      </Shell>
    );
  }

  if (deck.isPending) {
    return (
      <Shell onClose={close}>
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
        </View>
      </Shell>
    );
  }

  if (deck.isError || !deck.data || deck.data.steps.length === 0) {
    return (
      <Shell onClose={close}>
        <View className="flex-1 items-center justify-center gap-4 px-6">
          <Ionicons name="albums-outline" size={64} color={colors.gray[400]} />
          <Text variant="h2" className="text-center">
            {deck.isError ? t('common.error') : t('review.emptyTitle')}
          </Text>
          {!deck.isError ? (
            <Text variant="body" className="text-center text-gray-600">
              {t('review.emptyBody')}
            </Text>
          ) : null}
          <Button
            label={deck.isError ? t('common.retry') : t('common.continue')}
            onPress={() => (deck.isError ? void deck.refetch() : close())}
          />
        </View>
      </Shell>
    );
  }

  const { items, steps } = deck.data;
  // La durée ne compte pas en révision : horodatage neutre, le rendu reste pur.
  const active = session ?? startSession(steps, 0);
  const step = currentStep(active);

  const finish = (finished: Session) => {
    const results = reviewResults(items, finished.results);
    if (userId && results.length > 0) {
      offlineQueue.enqueue({
        id: Crypto.randomUUID(),
        kind: 'review_session',
        userId,
        payload: { results, finishedAt: new Date().toISOString() },
      });
      void syncQueue();
    }
    track('review_session_completed', { cards: results.length });
    setDone({ correct: results.filter((r) => r.correct).length, total: results.length });
  };

  if (!step) return null;
  return (
    <Shell
      onClose={close}
      progress={
        <ProgressBar
          value={active.index / active.steps.length}
          accessibilityLabel={t('lesson.progress', { current: active.index + 1, total: active.steps.length })}
        />
      }
    >
      <StepView
        key={`${active.index}-${step.id}`}
        session={active}
        lang={lang}
        reflectionKey="review"
        hideXp
        onUpdate={setSession}
        onFinish={finish}
      />
    </Shell>
  );
}
