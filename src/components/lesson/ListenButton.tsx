import Ionicons from '@expo/vector-icons/Ionicons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/components/ui/cn';
import { useListen, useListenStore } from '@/features/lesson/listen';
import { useAudioManifest, recordedUrls, RECORDED_LANGUAGES } from '@/features/lesson/recorded';
import type { UiLanguage } from '@/i18n';
import dje from '@/i18n/locales/dje.json';
import en from '@/i18n/locales/en.json';
import fr from '@/i18n/locales/fr.json';
import ha from '@/i18n/locales/ha.json';
import { speechLabelsFrom, stepSpeech, type Phase, type SpeechLabels, type Step } from '@/lesson-engine';
import { colors } from '@/theme/tokens';

const LOCALES = { fr, en, ha, dje } as const;

/** Mots lus autour du contenu, dans la langue de la leçon (pas celle de l'interface). */
export const speechLabels = (lang: UiLanguage): SpeechLabels => speechLabelsFrom(LOCALES[lang].lesson);

/**
 * « Écouter » : lit l'étape avec la voix du téléphone (aucune donnée, hors ligne), ou
 * avec l'enregistrement de la leçon quand il existe (haoussa, zarma : ~240 Ko par minute). Allumé, il lit aussi les étapes suivantes jusqu'à ce qu'on l'éteigne.
 */
export function ListenButton({
  step,
  phase,
  revealed,
  lang,
  courseId,
}: {
  step: Step;
  phase: Phase;
  revealed?: boolean;
  /** Langue du contenu de la leçon. */
  lang: UiLanguage;
  /** Pour trouver les enregistrements de la leçon (haoussa, pilote zarma). */
  courseId?: string;
}) {
  const { t } = useTranslation();
  const labels = useMemo(() => speechLabels(lang), [lang]);
  const blocks = stepSpeech(step, labels, { phase, revealed });
  const text = blocks.length > 0 ? blocks.join(' ') : null;
  const listening = useListenStore((s) => s.on);
  const manifest = useAudioManifest(courseId, lang, listening);
  const urls = recordedUrls(blocks, lang, manifest.data ?? null);
  const recorded = RECORDED_LANGUAGES.includes(lang);
  const { on, status, toggle } = useListen({
    text,
    urls,
    waiting: recorded && manifest.isLoading,
    // Hors ligne, la demande de la liste est en pause : on ne l'aura pas non plus.
    unreachable: recorded && !manifest.data && (manifest.isError || manifest.fetchStatus === 'paused'),
    lang,
  });

  if (!text && !on) return null;
  return (
    <View className="items-end gap-1 pt-2">
      <Pressable
        testID="lesson-listen"
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        accessibilityLabel={on ? t('lesson.listen.stop') : t('lesson.listen.start')}
        accessibilityHint={t(recorded ? 'lesson.listen.hintRecorded' : 'lesson.listen.hint')}
        onPress={toggle}
        className={cn(
          'min-h-[44px] flex-row items-center gap-2 rounded-full border-2 px-4',
          on ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white',
        )}
      >
        <Ionicons
          name={on ? (status === 'speaking' ? 'volume-high' : 'volume-medium') : 'volume-high-outline'}
          size={20}
          color={on ? colors.blue[700] : colors.gray[600]}
        />
        <Text variant="label" className={on ? 'text-blue-700' : 'text-gray-700'}>
          {on ? t('lesson.listen.on') : t('lesson.listen.start')}
        </Text>
      </Pressable>
      {status === 'noVoice' ? (
        <Text testID="lesson-listen-novoice" variant="meta" accessibilityLiveRegion="polite" className="text-right">
          {t('lesson.listen.noVoice', { language: t(`languageName.${lang}`) })}
        </Text>
      ) : null}
      {status === 'failed' ? (
        <Text testID="lesson-listen-failed" variant="meta" accessibilityLiveRegion="polite" className="text-right">
          {t('lesson.listen.failed')}
        </Text>
      ) : null}
    </View>
  );
}
