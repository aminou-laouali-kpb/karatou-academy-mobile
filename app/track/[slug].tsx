import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { Button, ProgressBar, Screen, Text, cn } from '@/components/ui';
import {
  useFollowTrack,
  useFollowedTracks,
  useNotifyRequests,
  useToggleNotify,
  useTracks,
} from '@/features/tracks/api';
import { formatTrackPrice, PremiumSheet } from '@/features/tracks/components/PremiumSheet';
import { TrackCertificateCard } from '@/features/tracks/components/TrackCertificateCard';
import { nextStep, type TrackStep } from '@/features/tracks/model';
import { track as trackEvent } from '@/lib/analytics';
import { moduleGradient } from '@/theme/moduleGradients';
import { colors } from '@/theme/tokens';

/**
 * Parcours : les cours dans l'ordre, jusqu'à un métier. Les cours disponibles s'ouvrent ;
 * les cours à venir proposent « Me prévenir » (notification à leur sortie).
 */
export default function TrackScreen() {
  const { t, i18n } = useTranslation();
  const insets = useSafeAreaInsets();
  const premiumSheet = useRef<BottomSheetModal>(null);
  const [premiumStep, setPremiumStep] = useState<TrackStep | null>(null);
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const tracks = useTracks();
  const { data: followed } = useFollowedTracks();
  const follow = useFollowTrack();
  const { data: notify } = useNotifyRequests();
  const toggleNotify = useToggleNotify();

  const track = tracks.data?.find((item) => item.slug === slug);
  useEffect(() => {
    if (track) trackEvent('track_opened', { track: track.slug });
  }, [track?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  if (tracks.isPending) {
    return (
      <Screen back>
        <ActivityIndicator size="large" color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  if (!track) {
    return (
      <Screen back footer={<Button label={t('common.retry')} onPress={() => void tracks.refetch()} />}>
        <Text variant="body">{tracks.isError ? t('common.error') : t('tracks.notFound')}</Text>
      </Screen>
    );
  }

  const isFollowing = followed?.has(track.id) ?? false;
  const next = nextStep(track);
  const openModule = (step: TrackStep) =>
    step.module && router.push({ pathname: '/module/[slug]', params: { slug: step.module.slug } });
  // Étape Premium : on annonce l'offre avant d'ouvrir (rien n'est verrouillé pendant la bêta).
  const onStepPress = (step: TrackStep) => {
    if (step.access !== 'premium') return openModule(step);
    setPremiumStep(step);
    trackEvent('track_premium_seen', { track: track.slug });
    premiumSheet.current?.present();
  };

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="light" />
      <FlatList
        data={track.steps}
        keyExtractor={(step) => step.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        ItemSeparatorComponent={StepConnector}
        ListHeaderComponent={
          <>
            <LinearGradient
              colors={moduleGradient(track.color)}
              style={{ paddingTop: insets.top + 4, paddingBottom: 24 }}
            >
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('common.back')}
                onPress={() => (router.canGoBack() ? router.back() : router.replace('/learn'))}
                className="ml-2 h-11 w-11 items-center justify-center"
              >
                <Ionicons name="chevron-back" size={26} color={colors.white} />
              </Pressable>
              <View className="gap-2 px-5">
                <Text
                  style={{ fontSize: 44, lineHeight: 52 }}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                >
                  {track.emoji}
                </Text>
                <Text variant="h1" className="text-white">
                  {track.title}
                </Text>
                {track.subtitle ? (
                  <Text variant="body" className="text-white/90">
                    {track.subtitle}
                  </Text>
                ) : null}
                {track.isPaid ? (
                  <View testID="track-premium-badge" className="flex-row flex-wrap gap-2 pt-1">
                    <View className="rounded-full bg-gold-400 px-3 py-1">
                      <Text variant="label" className="text-gray-900">
                        {t('tracks.offer.headerBadge')}
                      </Text>
                    </View>
                    {track.price ? (
                      <View className="rounded-full bg-white/20 px-3 py-1">
                        <Text variant="label" className="text-white">
                          {formatTrackPrice(track.price, i18n.language)}
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
                <View className="gap-1 pt-2">
                  <ProgressBar value={track.progress} tone="gold" className="bg-white/25" />
                  <Text variant="meta" className="text-white">
                    {`${t('tracks.availableCount', { count: track.available, total: track.steps.length })} · ${t('tracks.doneCount', { done: track.done, available: track.available })}`}
                  </Text>
                </View>
              </View>
            </LinearGradient>

            <View className="gap-4 px-5 pt-5">
              <OfflineBanner />
              {track.description ? <Text variant="body">{track.description}</Text> : null}
              <View className="gap-2">
                <Button
                  testID="track-follow"
                  variant={isFollowing ? 'secondary' : 'primary'}
                  label={isFollowing ? t('tracks.unfollow') : t('tracks.follow')}
                  onPress={() => follow.mutate({ trackId: track.id, follow: !isFollowing })}
                />
                <Text variant="meta" className="text-center">
                  {isFollowing ? t('tracks.following') : t('tracks.followHint')}
                </Text>
              </View>
              {next === null && track.available > 0 && track.done === track.available ? (
                <Text variant="label" className="text-emerald-700">
                  {t('tracks.allDone')}
                </Text>
              ) : null}
              <TrackCertificateCard track={track} />
              <Text variant="eyebrow">{t('tracks.steps')}</Text>
            </View>
          </>
        }
        ListHeaderComponentStyle={{ paddingBottom: 16 }}
        renderItem={({ item: step, index }) => (
          <View className="px-5">
            <StepRow
              step={step}
              index={index}
              isNext={step.id === next?.id}
              notifying={notify?.has(step.id) ?? false}
              onOpen={() => onStepPress(step)}
              onNotify={(on) => toggleNotify.mutate({ itemId: step.id, on })}
            />
          </View>
        )}
      />
      <PremiumSheet
        ref={premiumSheet}
        track={track}
        onContinue={() => {
          premiumSheet.current?.dismiss();
          if (premiumStep) openModule(premiumStep);
        }}
        onRedeem={() => {
          premiumSheet.current?.dismiss();
          router.push('/settings/scholarship');
        }}
      />
    </View>
  );
}

function StepConnector() {
  return <View className="ml-[42px] h-4 w-0.5 bg-gray-200" />;
}

function StepRow({
  step,
  index,
  isNext,
  notifying,
  onOpen,
  onNotify,
}: {
  step: TrackStep;
  index: number;
  isNext: boolean;
  notifying: boolean;
  onOpen: () => void;
  onNotify: (on: boolean) => void;
}) {
  const { t } = useTranslation();
  const coming = step.state === 'comingSoon';
  const status = coming
    ? t('tracks.comingSoon')
    : step.state === 'done'
      ? t('tracks.stateDone')
      : step.state === 'inProgress'
        ? t('tracks.stateInProgress', { percent: Math.round(step.progress * 100) })
        : t('tracks.stateTodo');

  const badge = (
    <View
      className={cn(
        'h-11 w-11 items-center justify-center rounded-full',
        step.state === 'done' && 'bg-gold-400',
        (step.state === 'inProgress' || isNext) && step.state !== 'done' && 'bg-blue-500',
        step.state === 'todo' && !isNext && 'border-2 border-blue-200 bg-white',
        coming && 'border-2 border-dashed border-gray-300 bg-gray-50',
      )}
    >
      {step.state === 'done' ? (
        <Ionicons name="checkmark" size={22} color={colors.white} />
      ) : coming ? (
        <Ionicons name="time-outline" size={20} color={colors.gray[500]} />
      ) : (
        <Text
          variant="label"
          className={isNext || step.state === 'inProgress' ? 'text-white' : 'text-blue-700'}
        >
          {index + 1}
        </Text>
      )}
    </View>
  );

  const content = (
    <View className="flex-1 gap-1">
      <Text variant="meta">{t('tracks.step', { n: index + 1 })}</Text>
      <Text variant="label" className={coming ? 'text-gray-500' : undefined}>
        {step.module ? `${step.module.emoji} ${step.title}` : step.title}
      </Text>
      <View className="flex-row flex-wrap items-center gap-2">
        <Text variant="meta" className={step.state === 'done' ? 'text-emerald-700' : undefined}>
          {status}
        </Text>
        {step.access !== 'open' ? <AccessPill access={step.access} /> : null}
      </View>
    </View>
  );

  if (coming) {
    return (
      <View
        testID={`track-step-${index + 1}`}
        className="ml-5 flex-row items-center gap-3 rounded-lg border border-dashed border-gray-300 bg-white p-3"
      >
        {badge}
        {content}
        <Pressable
          testID={`track-notify-${index + 1}`}
          accessibilityRole="button"
          accessibilityLabel={`${notifying ? t('tracks.notifyOn') : t('tracks.notifyMe')}, ${step.title}`}
          accessibilityHint={t('tracks.notifyHint')}
          accessibilityState={{ checked: notifying }}
          onPress={() => onNotify(!notifying)}
          className={cn(
            'min-h-[44px] flex-row items-center gap-1 rounded-full border px-3',
            notifying ? 'border-emerald-500 bg-emerald-50' : 'border-blue-500 bg-white',
          )}
        >
          <Ionicons
            name={notifying ? 'notifications' : 'notifications-outline'}
            size={16}
            color={notifying ? colors.emerald[700] : colors.blue[700]}
          />
          <Text
            variant="meta"
            className={cn('font-body-semibold', notifying ? 'text-emerald-700' : 'text-blue-700')}
          >
            {notifying ? t('tracks.notifyOn') : t('tracks.notifyMe')}
          </Text>
        </Pressable>
      </View>
    );
  }

  return (
    <Pressable
      testID={`track-step-${index + 1}`}
      accessibilityRole="button"
      accessibilityLabel={[
        t('tracks.step', { n: index + 1 }),
        step.title,
        status,
        step.access === 'open' ? null : t(`tracks.offer.${step.access}`),
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onOpen}
    >
      {({ pressed }) => (
        <View
          className={cn(
            'ml-5 flex-row items-center gap-3 rounded-lg border bg-white p-3',
            isNext ? 'border-blue-500' : 'border-gray-200',
            pressed && 'bg-gray-100',
          )}
        >
          {badge}
          {content}
          {isNext ? (
            <Text variant="label" className="text-blue-700">
              {step.state === 'inProgress' ? t('tracks.resume') : t('tracks.start')}
            </Text>
          ) : (
            <Ionicons name="chevron-forward" size={20} color={colors.gray[500]} />
          )}
        </View>
      )}
    </Pressable>
  );
}

function AccessPill({ access }: { access: 'free' | 'premium' }) {
  const { t } = useTranslation();
  return (
    <View
      testID={`access-${access}`}
      className={cn('rounded-full px-2 py-0.5', access === 'free' ? 'bg-emerald-50' : 'bg-gold-50')}
    >
      <Text
        variant="meta"
        className={cn('font-body-semibold', access === 'free' ? 'text-emerald-700' : 'text-gray-900')}
      >
        {t(`tracks.offer.${access}`)}
      </Text>
    </View>
  );
}
