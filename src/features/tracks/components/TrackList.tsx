import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, View } from 'react-native';

import { OfflineBanner } from '@/components/OfflineBanner';
import { Button, Card, Text } from '@/components/ui';
import { useOnboarding } from '@/features/onboarding/store';
import { isLanguage } from '@/i18n';
import { colors } from '@/theme/tokens';

import { useFollowedTracks, useTracks } from '../api';
import { tracksForGoal, tracksLanguageFirst, type Track } from '../model';
import { TrackCard } from './TrackCard';

type Row = { kind: 'heading'; key: string; text: string } | { kind: 'track'; key: string; track: Track };

/** Onglet Apprendre › Parcours : parcours suivis, puis ceux de l'objectif, puis les autres. */
export function TrackList() {
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const tracks = useTracks();
  const { data: followed } = useFollowedTracks();
  const goal = useOnboarding((s) => s.answers.goal);

  const rows = useMemo((): Row[] => {
    // Dans chaque groupe : d'abord les parcours dont les vidéos sont dans la langue de l'app.
    const all = tracksForGoal(tracksLanguageFirst(tracks.data ?? [], lang), goal);
    const mine = all.filter((track) => followed?.has(track.id));
    const rest = all.filter((track) => !followed?.has(track.id));
    const forGoal = goal ? rest.filter((track) => track.goals.includes(goal)) : [];
    const others = rest.filter((track) => !forGoal.includes(track));
    const out: Row[] = [];
    const add = (list: Track[], heading?: string) => {
      if (!list.length) return;
      if (heading) out.push({ kind: 'heading', key: `h-${heading}`, text: heading });
      out.push(...list.map((track): Row => ({ kind: 'track', key: track.id, track })));
    };
    add(mine, t('tracks.homeTitle'));
    add(forGoal, t('tracks.forYou'));
    add(others, mine.length || forGoal.length ? t('tracks.tabTracks') : undefined);
    return out;
  }, [tracks.data, followed, goal, lang, t]);

  if (tracks.isPending) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
      </View>
    );
  }
  if (tracks.isError && !tracks.data) {
    return (
      <View className="flex-1 justify-center px-5">
        <Card className="gap-3">
          <Text variant="body">{t('common.error')}</Text>
          <Button variant="secondary" label={t('common.retry')} onPress={() => void tracks.refetch()} />
        </Card>
      </View>
    );
  }

  return (
    <FlatList
      data={rows}
      keyExtractor={(row) => row.key}
      contentContainerClassName="gap-4 px-5 pb-10 pt-2"
      ListHeaderComponent={
        <View className="gap-3">
          <OfflineBanner />
          <Text variant="body" className="text-gray-700">
            {t('tracks.listIntro')}
          </Text>
        </View>
      }
      ListEmptyComponent={
        <Text variant="body" className="pt-10 text-center text-gray-500">
          {t('tracks.empty')}
        </Text>
      }
      refreshing={tracks.isRefetching}
      onRefresh={() => void tracks.refetch()}
      renderItem={({ item }) =>
        item.kind === 'heading' ? (
          <Text variant="eyebrow">{item.text}</Text>
        ) : (
          <TrackCard
            track={item.track}
            following={followed?.has(item.track.id) ?? false}
            onPress={() => router.push({ pathname: '/track/[slug]', params: { slug: item.track.slug } })}
          />
        )
      }
    />
  );
}
