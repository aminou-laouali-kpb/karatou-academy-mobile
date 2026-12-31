import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Text } from '@/components/ui';
import { colors } from '@/theme/tokens';

import type { Track } from '../model';
import { useTrackFacts } from '../useTrackFacts';

/** Fiche du parcours : niveau, durée, ce qu'on saura faire, compétences, outils. Le vide ne s'affiche pas. */
export function TrackDetails({ track }: { track: Track }) {
  const { t } = useTranslation();
  const facts = useTrackFacts(track);
  return (
    <>
      {facts ? (
        <Text testID="track-facts" variant="label" className="text-gray-700">
          {facts}
        </Text>
      ) : null}
      {track.outcomes.length ? (
        <View testID="track-outcomes" className="gap-2 rounded-lg border border-gray-200 bg-white p-4">
          <Text variant="eyebrow">{t('tracks.outcomes')}</Text>
          {track.outcomes.map((outcome) => (
            <View key={outcome} className="flex-row gap-2">
              <Ionicons name="checkmark-circle" size={20} color={colors.emerald[700]} />
              <Text variant="body" className="flex-1">
                {outcome}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
      <Tags title={t('tracks.skills')} items={track.skills} />
      <Tags title={t('tracks.tools')} items={track.tools} />
    </>
  );
}

function Tags({ title, items }: { title: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <View className="gap-2">
      <Text variant="eyebrow">{title}</Text>
      <View className="flex-row flex-wrap gap-2">
        {items.map((item) => (
          <View key={item} className="rounded-full bg-blue-50 px-3 py-1">
            <Text variant="meta" className="text-blue-700">
              {item}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Dernière étape du parcours : ce que l'apprenant produit. */
export function TrackProject({ project }: { project: string }) {
  const { t } = useTranslation();
  return (
    <View
      testID="track-project"
      className="flex-row items-center gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4"
    >
      <Ionicons name="flag" size={24} color={colors.blue[700]} />
      <View className="flex-1 gap-1">
        <Text variant="eyebrow">{t('tracks.project')}</Text>
        <Text variant="label">{project}</Text>
      </View>
    </View>
  );
}
