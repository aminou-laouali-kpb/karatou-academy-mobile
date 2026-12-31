import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Card, ProgressBar, Text } from '@/components/ui';
import { useOnboarding } from '@/features/onboarding/store';
import { isLanguage } from '@/i18n';
import { colors } from '@/theme/tokens';

import { useFollowedTracks, useTracks } from '../api';
import { followedTrack, nextStep, tracksForGoal, tracksLanguageFirst } from '../model';

/**
 * Accueil : le parcours suivi et sa prochaine étape ; sans parcours suivi, un parcours
 * proposé selon l'objectif choisi à l'inscription. Rien tant que les données manquent.
 */
export function HomeTrackCard() {
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const tracks = useTracks();
  const { data: followed } = useFollowedTracks();
  const goal = useOnboarding((s) => s.answers.goal);

  const { track, mine } = useMemo(() => {
    const list = tracks.data ?? [];
    const current = followed ? followedTrack(list, followed) : null;
    if (current) return { track: current, mine: true };
    if (followed && followed.size > 0) return { track: null, mine: true };
    // Proposition : d'abord un parcours dans la langue de l'app, puis celui de l'objectif.
    return { track: tracksLanguageFirst(tracksForGoal(list, goal), lang)[0] ?? null, mine: false };
  }, [tracks.data, followed, goal, lang]);

  if (!track) return null;
  const next = nextStep(track);
  const open = () => router.push({ pathname: '/track/[slug]', params: { slug: track.slug } });
  const title = mine ? t('tracks.homeTitle') : t('tracks.homeSuggest');
  const hint = mine && next ? t('tracks.homeNext', { title: next.title }) : t('tracks.homeSuggestHint');

  return (
    <Pressable
      testID="home-track"
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${track.title}, ${hint}`}
      onPress={open}
    >
      <Card className="gap-3">
        <Text variant="eyebrow">{title}</Text>
        <View className="flex-row items-center gap-3">
          <Text style={{ fontSize: 32, lineHeight: 40 }} importantForAccessibility="no">
            {track.emoji}
          </Text>
          <View className="flex-1 gap-1">
            <Text variant="h3">{track.title}</Text>
            <Text variant="meta">{hint}</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.gray[500]} />
        </View>
        {mine ? <ProgressBar value={track.progress} tone="gold" /> : null}
      </Card>
    </Pressable>
  );
}
