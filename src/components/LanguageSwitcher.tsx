import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { isBetaLanguage, setLanguage, UI_LANGUAGES } from '@/i18n';

import { Chip, Text } from './ui';

/** Choix de langue FR / EN / HA (+ zarma en bêta), appliqué à chaud. `onDark` : sur un fond sombre. */
export function LanguageSwitcher({ tone = 'default' }: { tone?: 'default' | 'onDark' }) {
  const { t, i18n } = useTranslation();
  const note = tone === 'onDark' ? 'text-blue-100' : undefined;
  return (
    <View className="gap-2">
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('language.label')}
        className="flex-row flex-wrap gap-2"
      >
        {UI_LANGUAGES.map((lang) => (
          <Chip
            key={lang}
            label={
              isBetaLanguage(lang)
                ? `${t(`language.${lang}`)} · ${t('language.beta')}`
                : t(`language.${lang}`)
            }
            selected={i18n.language === lang}
            onPress={() => void setLanguage(lang)}
          />
        ))}
      </View>
      {isBetaLanguage(i18n.language) ? (
        <Text variant="meta" className={note}>
          {t('language.betaNotice')}
        </Text>
      ) : null}
      <Text variant="meta" className={note}>
        {t('language.poweredBy')}
      </Text>
    </View>
  );
}
