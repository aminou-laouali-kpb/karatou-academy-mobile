import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Sheet, Text, EmojiText } from '@/components/ui';
import { DownloadButton } from '@/features/downloads/components/DownloadButton';
import { isLanguage } from '@/i18n';

import { lessonContentLanguage, lessonVideoLanguage } from '../localize';
import type { PathNode } from '../path';
import type { Module } from '../types';

/** XP de base d'une leçon terminée la 1ʳᵉ fois (fiche §7.1), accordée par le serveur. */
export const LESSON_BASE_XP = 20;

/**
 * E07 Feuille leçon : titre, durée, XP à gagner, langue du texte et de la vidéo, « Commencer »,
 * et « Télécharger le module » pour le mode avion (E17).
 */
export const LessonSheet = forwardRef<
  BottomSheetModal,
  { node: PathNode | null; module?: Module; onStart: (node: PathNode) => void }
>(function LessonSheet({ node, module, onStart }, ref) {
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  // Lu dans le catalogue déjà chargé : ouvrir la feuille ne coûte aucune requête.
  const videoLang = node ? lessonVideoLanguage(node.lesson, lang) : null;
  const contentLang = node ? lessonContentLanguage(node.lesson, lang) : null;

  return (
    <Sheet ref={ref}>
      {node && (
        <>
          <View className="gap-1">
            <Text variant="eyebrow">{t('module.lessonNumber', { number: node.index + 1 })}</Text>
            <Text variant="h2">{node.lesson.title}</Text>
            {node.lesson.description ? (
              <Text variant="body" className="text-gray-500">
                {node.lesson.description}
              </Text>
            ) : null}
          </View>
          <View className="flex-row flex-wrap gap-2">
            <Pill emoji="⏱" text={node.lesson.duration} />
            {node.state === 'done' ? (
              <Pill emoji="✓" text={t('lessonSheet.done')} tone="gold" />
            ) : (
              <Pill emoji="⭐" text={t('lessonSheet.xp', { count: LESSON_BASE_XP })} tone="gold" />
            )}
            {contentLang && contentLang !== lang ? (
              <Pill
                emoji="🗣️"
                text={t('catalog.contentIn', { language: t(`languageName.${contentLang}`) })}
              />
            ) : null}
            {videoLang && (
              <Pill
                emoji="▶"
                text={t('module.videoLang', { language: t(`language.${videoLang}`) })}
                tone={videoLang === lang ? 'default' : 'muted'}
              />
            )}
          </View>
          {node.state === 'locked' ? (
            <EmojiText emoji="🔒" variant="body" className="text-gray-700">
              {t('lessonSheet.locked')}
            </EmojiText>
          ) : (
            <Button
              label={node.state === 'done' ? t('lessonSheet.replay') : t('lessonSheet.start')}
              variant={node.state === 'done' ? 'secondary' : 'primary'}
              onPress={() => onStart(node)}
            />
          )}
          {module ? <DownloadButton module={module} /> : null}
        </>
      )}
    </Sheet>
  );
});

function Pill({
  emoji,
  text,
  tone = 'default',
}: {
  emoji: string;
  text: string;
  tone?: 'default' | 'gold' | 'muted';
}) {
  const bg = tone === 'gold' ? 'bg-gold-50' : tone === 'muted' ? 'bg-gray-100' : 'bg-blue-50';
  return (
    <View className={`rounded-full px-3 py-1 ${bg}`}>
      <EmojiText emoji={emoji} variant="label" className="text-gray-900">
        {text}
      </EmojiText>
    </View>
  );
}
