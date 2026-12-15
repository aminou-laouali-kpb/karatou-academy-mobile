import { LinearGradient } from 'expo-linear-gradient';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { ProgressBar, Text } from '@/components/ui';
import { isLanguage, type Language } from '@/i18n';
import { moduleGradient } from '@/theme/moduleGradients';

import { moduleVideos } from '../filters';
import { levelKey, moduleContentLanguage } from '../localize';
import type { Module } from '../types';
import { useMountTime, isNewModule } from '../whatsNew';

/**
 * Carte module (E05) : dégradé + emoji, durée, nombre de leçons, niveau, progression.
 * Une pastille prévient quand le texte ou les vidéos ne sont pas dans la langue attendue.
 */
export function ModuleCard({
  module,
  progress,
  onPress,
  videoLanguage,
  now: nowProp,
}: {
  module: Module;
  progress: number;
  onPress: () => void;
  /** Langue attendue pour les vidéos (filtre de la liste) ; par défaut celle de l'app. */
  videoLanguage?: Language;
  /** Pour les tests : instant de référence du badge « Nouveau ». */
  now?: number;
}) {
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const level = levelKey(module.level);
  const percent = Math.round(progress * 100);
  const mounted = useMountTime();
  const fresh = isNewModule(module, nowProp ?? mounted);
  const meta = [
    module.duration,
    t('catalog.lessons', { count: module.lessons.length }),
    level ? t(`catalog.levels.${level}`) : module.level,
  ].join(' · ');
  // Module pas (encore) écrit dans la langue de l'apprenant : on le dit avant qu'il l'ouvre.
  const contentLang = moduleContentLanguage(module, lang);
  const contentIn = contentLang
    ? t('catalog.contentIn', { language: t(`languageName.${contentLang}`) })
    : null;
  // Vidéos absentes de la langue attendue : on dit ce que l'apprenant trouvera à la place.
  const expected = videoLanguage ?? lang;
  const videos = moduleVideos(module, expected);
  const videoNote =
    videos.status === 'none'
      ? `📖 ${t('catalog.videoPill.none')}`
      : videos.status !== 'other'
        ? null
        : videos.inLanguage > 0
          ? `🎬 ${t('catalog.videoPill.partial', {
              count: videos.inLanguage,
              total: videos.total,
              language: t(`languageName.${expected}`),
            })}`
          : videos.otherLanguage && videos.otherLanguage !== contentLang
            ? `🎬 ${t('catalog.videoPill.in', { language: t(`languageName.${videos.otherLanguage}`) })}`
            : null;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[
        fresh ? t('catalog.new') : null,
        module.title,
        contentIn,
        videoNote,
        meta,
        progress >= 1 ? t('catalog.completed') : t('catalog.progress', { percent }),
      ]
        .filter(Boolean)
        .join('. ')}
      onPress={onPress}
    >
      {({ pressed }) => (
        <View
          className={`overflow-hidden rounded-lg border border-gray-200 bg-white ${pressed ? 'opacity-90' : ''}`}
        >
          <LinearGradient
            colors={moduleGradient(module.color)}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{ height: 88, paddingHorizontal: 16, justifyContent: 'center' }}
          >
            <View className="flex-row items-center justify-between">
              <Text
                style={{ fontSize: 40, lineHeight: 48 }}
                accessibilityElementsHidden
                importantForAccessibility="no"
              >
                {module.emoji}
              </Text>
              <View className="items-end gap-1">
                {fresh ? (
                  <View testID="module-new" className="rounded-full bg-gold-500 px-3 py-1">
                    <Text variant="meta" className="font-body-semibold text-gray-900">
                      ✨ {t('catalog.new')}
                    </Text>
                  </View>
                ) : null}
                <View className="rounded-full bg-white/90 px-3 py-1">
                  <Text variant="meta" className="font-body-semibold text-blue-900">
                    🎓 {t('catalog.certifying')}
                  </Text>
                </View>
              </View>
            </View>
          </LinearGradient>
          <View className="gap-2 p-4">
            {contentIn || videoNote ? (
              <View className="flex-row flex-wrap gap-2">
                {contentIn ? (
                  <View testID="module-content-lang" className="rounded-full bg-blue-50 px-3 py-1">
                    <Text variant="meta" className="font-body-semibold text-blue-900">
                      🗣️ {contentIn}
                    </Text>
                  </View>
                ) : null}
                {videoNote ? (
                  <View testID="module-video-note" className="rounded-full bg-gray-100 px-3 py-1">
                    <Text variant="meta" className="font-body-semibold text-gray-700">
                      {videoNote}
                    </Text>
                  </View>
                ) : null}
              </View>
            ) : null}
            <Text variant="h3">{module.title}</Text>
            {module.subtitle ? (
              <Text variant="body" className="text-gray-500" numberOfLines={2}>
                {module.subtitle}
              </Text>
            ) : null}
            <Text variant="meta">{meta}</Text>
            {progress > 0 && (
              <View className="gap-1 pt-1">
                <ProgressBar value={progress} tone={progress >= 1 ? 'gold' : 'blue'} />
                <Text variant="meta">
                  {progress >= 1 ? t('catalog.completed') : t('catalog.progress', { percent })}
                </Text>
              </View>
            )}
          </View>
        </View>
      )}
    </Pressable>
  );
}
