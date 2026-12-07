import { Ionicons } from '@expo/vector-icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Text } from '@/components/ui';
import { cn } from '@/components/ui/cn';
import { useListen } from '@/features/lesson/listen';
import i18n, { type Language } from '@/i18n';
import { stepSpeech, type Draft, type Phase, type SpeechLabels, type Step } from '@/lesson-engine';
import { colors } from '@/theme/tokens';

/** Mots lus autour du contenu, dans la langue de la leçon (pas celle de l'interface). */
export function speechLabels(lang: Language): SpeechLabels {
  const t = i18n.getFixedT(lang);
  return {
    objective: t('lesson.objective'),
    challenge: t('lesson.challenge'),
    solution: t('lesson.solution'),
    impact: t('lesson.impact'),
    recap: t('lesson.recap'),
    true: t('lesson.true'),
    false: t('lesson.false'),
    feedback: (phase) =>
      phase === 'correct'
        ? t('lesson.correctTitle')
        : phase === 'incorrect'
          ? t('lesson.incorrectTitle')
          : t('lesson.revealedShownTitle'),
  };
}

/**
 * « Écouter » : lit l'étape avec la voix du téléphone (aucune donnée, marche hors ligne).
 * Allumé, il lit aussi les étapes suivantes jusqu'à ce qu'on l'éteigne.
 */
export function ListenButton({
  step,
  phase,
  draft,
  lang,
}: {
  step: Step;
  phase: Phase;
  draft: Draft;
  /** Langue du contenu de la leçon. */
  lang: Language;
}) {
  const { t } = useTranslation();
  const labels = useMemo(() => speechLabels(lang), [lang]);
  const text = stepSpeech(step, labels, { phase, draft });
  const { on, status, toggle } = useListen(text, lang);

  if (!text && !on) return null;
  return (
    <View className="items-end gap-1 pt-2">
      <Pressable
        testID="lesson-listen"
        accessibilityRole="switch"
        accessibilityState={{ checked: on }}
        accessibilityLabel={on ? t('lesson.listen.stop') : t('lesson.listen.start')}
        accessibilityHint={t('lesson.listen.hint')}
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
    </View>
  );
}
