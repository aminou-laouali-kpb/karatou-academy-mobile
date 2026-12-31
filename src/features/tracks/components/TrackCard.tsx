import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ProgressBar, Text, cn } from '@/components/ui';
import { moduleGradient } from '@/theme/moduleGradients';
import { colors } from '@/theme/tokens';

import type { Track } from '../model';
import { useTrackFacts } from '../useTrackFacts';

/** Carte d'un parcours dans la liste (onglet Apprendre › Parcours). */
export function TrackCard({
  track,
  following,
  onPress,
}: {
  track: Track;
  following: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const facts = useTrackFacts(track);
  const total = track.steps.length;
  const available = t('tracks.availableCount', { count: track.available, total });
  const done =
    following && track.available > 0
      ? t('tracks.doneCount', { done: track.done, available: track.available })
      : null;

  return (
    <Pressable
      testID={`track-card-${track.slug}`}
      accessibilityRole="button"
      accessibilityLabel={[
        track.title,
        track.subtitle,
        facts,
        available,
        done,
        following ? t('tracks.following') : null,
      ]
        .filter(Boolean)
        .join(', ')}
      onPress={onPress}
    >
      {({ pressed }) => (
        <View
          className={cn(
            'overflow-hidden rounded-xl border border-gray-200 bg-white',
            pressed && 'opacity-90',
          )}
        >
          <LinearGradient colors={moduleGradient(track.color)} style={{ padding: 16, gap: 4 }}>
            <View className="flex-row items-center gap-3">
              <Text style={{ fontSize: 32, lineHeight: 40 }} importantForAccessibility="no">
                {track.emoji}
              </Text>
              <View className="flex-1">
                <Text variant="h3" className="text-white">
                  {track.title}
                </Text>
                {track.subtitle ? (
                  <Text variant="meta" className="text-white">
                    {track.subtitle}
                  </Text>
                ) : null}
              </View>
              {following ? <Ionicons name="bookmark" size={22} color={colors.white} /> : null}
            </View>
          </LinearGradient>
          <View className="gap-2 p-4">
            {/* Une pastille par étape : pleine = cours disponible, pointillée = à venir. */}
            <View className="flex-row flex-wrap gap-1.5" importantForAccessibility="no-hide-descendants">
              {track.steps.map((step) => (
                <View
                  key={step.id}
                  className={cn(
                    'h-2 flex-1 rounded-full',
                    step.state === 'done'
                      ? 'bg-gold-400'
                      : step.state === 'comingSoon'
                        ? 'border border-dashed border-gray-300 bg-white'
                        : 'bg-blue-200',
                  )}
                />
              ))}
            </View>
            {facts ? (
              <Text variant="meta" className="font-body-semibold text-gray-900">
                {facts}
              </Text>
            ) : null}
            <Text variant="meta" className="text-gray-700">
              {available}
            </Text>
            {done ? <ProgressBar value={track.progress} tone="gold" /> : null}
          </View>
        </View>
      )}
    </Pressable>
  );
}
