import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { SyncStatus } from '@/components/SyncStatus';
import { DailyGoal, QuestList, StatPill, streakColor } from '@/components/gamification';
import { Button, Card, ProgressBar, Text } from '@/components/ui';
import { useCatalog, useProgress } from '@/features/catalog/api';
import {
  ContentLanguagePill,
  useContentLanguageText,
} from '@/features/catalog/components/ContentLanguagePill';
import { WhatsNewCard } from '@/features/catalog/components/WhatsNewCard';
import { languageFirst } from '@/features/catalog/filters';
import { continueTarget, type ContinueTarget } from '@/features/catalog/path';
import { useLearnerHome } from '@/features/gamification/api';
import { HomeTrackCard } from '@/features/tracks/components/HomeTrackCard';
import type { LearnerHome } from '@/features/gamification/model';
import { useProfile } from '@/features/profile/api';
import { kidsLast } from '@/features/kids/catalog';
import { useIsKidsMode } from '@/features/kids/store';
import { useReviewsDue } from '@/features/review/api';
import { UpdateCard } from '@/features/updates/components/UpdateCard';
import { isLanguage } from '@/i18n';
import { useIsOffline } from '@/lib/network';
import { moduleGradient } from '@/theme/moduleGradients';
import { colors } from '@/theme/tokens';

export { PageError as ErrorBoundary } from '@/components/ErrorScreen';

/**
 * E04 Accueil : série et XP en haut, une action principale « Continuer »,
 * puis l'objectif du jour et les quêtes (RPC `karatou_get_learner_home`).
 */
export default function HomeScreen() {
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const { data: profile } = useProfile();
  const catalog = useCatalog();
  const progress = useProgress();
  const offline = useIsOffline();
  const home = useLearnerHome();
  const kids = useIsKidsMode();
  const reviewsDue = useReviewsDue(home.data);
  const firstName = profile?.full_name?.split(' ')[0];
  // Un module déjà commencé reste prioritaire ; sinon on propose d'abord un cours
  // dont le texte et les vidéos sont dans la langue de l'apprenant.
  const target = useMemo(
    () =>
      catalog.data
        ? continueTarget(
            kidsLast(languageFirst(catalog.data.modules, lang), catalog.data.rubriques),
            progress.data ?? [],
          )
        : null,
    [catalog.data, progress.data, lang],
  );

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <ScrollView contentContainerClassName="gap-6 px-5 pb-10 pt-4">
        {home.data ? <StatsRow home={home.data} /> : null}
        <Text variant="h1">
          {firstName ? t('home.greeting', { name: firstName }) : t('home.greetingNoName')}
        </Text>
        <OfflineBanner />
        <SyncStatus />
        <UpdateCard />
        {reviewsDue > 0 ? (
          <Card className="flex-row items-center gap-3 border-blue-200 bg-blue-50">
            <Ionicons name="albums" size={28} color={colors.blue[500]} />
            <View className="flex-1 gap-1">
              <Text variant="label">{t('review.homeTitle', { count: reviewsDue })}</Text>
              <Text variant="meta">{t('review.homeHint')}</Text>
            </View>
            <Button testID="home-review" label={t('review.start')} onPress={() => router.push('/review')} />
          </Card>
        ) : null}
        {/* Mode Kids : pas de pression sur la série, comme pour les rappels. */}
        {!kids && home.data?.streak.status === 'at_risk' && home.data.streak.current > 0 ? (
          <Card className="flex-row items-center gap-3 border-orange-500 bg-orange-50">
            <Text style={{ fontSize: 28, lineHeight: 34 }} importantForAccessibility="no">
              🔥
            </Text>
            <Text variant="label" className="flex-1">
              {t('home.streakAtRisk', { count: home.data.streak.current })}
            </Text>
          </Card>
        ) : null}

        {catalog.isPending ? (
          offline ? (
            <Text variant="body" className="text-gray-500">
              {t('common.offlineEmpty')}
            </Text>
          ) : (
            <ActivityIndicator color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
          )
        ) : catalog.isError && !catalog.data ? (
          <Card className="gap-3">
            <Text variant="body">{t('common.error')}</Text>
            <Button variant="secondary" label={t('common.retry')} onPress={() => void catalog.refetch()} />
          </Card>
        ) : target ? (
          <ContinueCard target={target} />
        ) : (
          <Card>
            {/* Mode Kids sans aucun cours pour enfants publié : rien n'est « terminé ». */}
            <Text variant="body">
              {kids && catalog.data?.modules.length === 0 ? t('kids.empty') : t('home.allDone')}
            </Text>
          </Card>
        )}

        <WhatsNewCard />

        <HomeTrackCard />

        {home.data ? <TodayCard home={home.data} /> : null}

        <Button variant="secondary" label={t('home.explore')} onPress={() => router.push('/learn')} />
      </ScrollView>
    </SafeAreaView>
  );
}

function ContinueCard({ target }: { target: ContinueTarget }) {
  const { t } = useTranslation();
  const contentIn = useContentLanguageText(target.module);
  const open = () => router.push({ pathname: '/module/[slug]', params: { slug: target.module.slug } });
  return (
    <View className="gap-2">
      <Text variant="eyebrow">{target.started ? t('home.continueTitle') : t('home.startTitle')}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[target.module.title, target.lesson.title, contentIn].filter(Boolean).join(', ')}
        onPress={open}
        className="overflow-hidden rounded-lg border border-gray-200 bg-white"
      >
        <LinearGradient
          colors={moduleGradient(target.module.color)}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ padding: 16 }}
        >
          <View className="flex-row items-center gap-3">
            <Text
              style={{ fontSize: 36, lineHeight: 44 }}
              accessibilityElementsHidden
              importantForAccessibility="no"
            >
              {target.module.emoji}
            </Text>
            <View className="flex-1">
              <Text variant="label" className="text-white">
                {target.module.title}
              </Text>
              <Text variant="h3" className="text-white">
                {target.lesson.title}
              </Text>
            </View>
          </View>
        </LinearGradient>
        <View className="gap-3 p-4">
          <ContentLanguagePill text={contentIn} />
          <View className="gap-1">
            <ProgressBar value={target.doneCount / target.total} />
            <Text variant="meta">
              {t('home.lessonOf', { current: target.doneCount + 1, total: target.total })}
            </Text>
          </View>
          <Button label={t('home.continue')} onPress={open} />
        </View>
      </Pressable>
    </View>
  );
}

function StatsRow({ home }: { home: LearnerHome }) {
  const { t } = useTranslation();
  const { streak } = home;
  return (
    <View className="flex-row flex-wrap gap-2">
      <StatPill
        testID="home-streak"
        icon="flame"
        color={streakColor(streak)}
        value={String(streak.current)}
        accessibilityLabel={t('home.streakLabel', { count: streak.current })}
        onPress={() => router.push('/streak')}
      />
      {streak.freezes > 0 ? (
        <StatPill
          icon="snow"
          color={colors.cyan[500]}
          value={String(streak.freezes)}
          accessibilityLabel={t('streak.freezes', { count: streak.freezes })}
          onPress={() => router.push('/streak')}
        />
      ) : null}
      <StatPill
        testID="home-xp"
        icon="star"
        color={colors.gold[400]}
        value={t('gamification.xp', { count: home.totalXp })}
        accessibilityLabel={t('home.xpLabel', { xp: home.totalXp, level: home.level })}
        onPress={() => router.push('/profile')}
      />
      <StatPill
        icon="ribbon"
        color={colors.blue[500]}
        value={`${home.badges.earned}/${home.badges.total}`}
        accessibilityLabel={t('home.badgesLabel', { earned: home.badges.earned, total: home.badges.total })}
        onPress={() => router.push('/badges')}
      />
    </View>
  );
}

/** Objectif du jour et quêtes du jour. */
function TodayCard({ home }: { home: LearnerHome }) {
  const { t } = useTranslation();
  return (
    <View className="gap-2">
      <Text variant="eyebrow">{t('home.today')}</Text>
      <Card className="gap-5">
        <DailyGoal {...home.dailyGoal} />
        {home.quests.length > 0 ? (
          <View className="gap-3">
            <Text variant="label">{t('lessonComplete.questsTitle')}</Text>
            <QuestList quests={home.quests} />
            <Text variant="meta">{t('home.questsReward')}</Text>
          </View>
        ) : null}
      </Card>
    </View>
  );
}
