import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { forwardRef, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Button, Chip, Sheet, Text } from '@/components/ui';
import type { Language } from '@/i18n';

import type { ProgressFilter } from '../filters';
import type { LevelKey } from '../types';

/** Choix de l'apprenant dans la feuille de filtres. Tout à `null` = réglage de base. */
export type FilterChoices = {
  /** `null` = la langue de l'app (réglage de base) ; `'all'` = toutes les langues. */
  video: Language | 'all' | null;
  level: LevelKey | null;
  progress: ProgressFilter | null;
};

export const NO_FILTER_CHOICES: FilterChoices = { video: null, level: null, progress: null };

/** Nombre de filtres qui s'écartent du réglage de base (pastille du bouton « Filtres »). */
export function activeChoiceCount(choices: FilterChoices): number {
  return [choices.video, choices.level, choices.progress].filter((value) => value !== null).length;
}

const PROGRESS: ProgressFilter[] = ['notStarted', 'inProgress', 'done'];

/**
 * Feuille de filtres de la liste des cours (E05) : langue des vidéos (celle de l'app
 * par défaut), niveau et avancement. Chaque choix s'applique tout de suite.
 */
export const CatalogFilterSheet = forwardRef<
  BottomSheetModal,
  {
    choices: FilterChoices;
    onChange: (choices: FilterChoices) => void;
    /** Langue de l'app : proposée en premier, c'est le réglage de base. */
    appLanguage: Language;
    /** Niveaux présents dans le catalogue. */
    levels: LevelKey[];
    /** Nombre de cours affichés avec ces choix. */
    resultCount: number;
    onClose: () => void;
  }
>(function CatalogFilterSheet({ choices, onChange, appLanguage, levels, resultCount, onClose }, ref) {
  const { t } = useTranslation();
  const languages: Language[] = [appLanguage, ...(['fr', 'en', 'ha'] as const).filter((l) => l !== appLanguage)];
  const active = activeChoiceCount(choices);

  return (
    <Sheet ref={ref}>
      <View className="flex-row items-center justify-between gap-3">
        <Text variant="h2" className="flex-1">
          {t('catalog.filters.title')}
        </Text>
        {active > 0 ? (
          <Pressable
            testID="filters-reset"
            accessibilityRole="button"
            accessibilityLabel={t('catalog.filters.reset')}
            onPress={() => onChange(NO_FILTER_CHOICES)}
            hitSlop={8}
            className="min-h-[44px] justify-center"
          >
            <Text variant="label" className="text-blue-700">
              {t('catalog.filters.reset')}
            </Text>
          </Pressable>
        ) : null}
      </View>

      <Group title={t('catalog.filters.videoLanguage')}>
        {languages.map((language) => (
          <Chip
            key={language}
            label={t(`language.${language}`)}
            selected={(choices.video ?? appLanguage) === language}
            onPress={() => onChange({ ...choices, video: language === appLanguage ? null : language })}
          />
        ))}
        <Chip
          label={t('catalog.filters.allLanguages')}
          selected={choices.video === 'all'}
          onPress={() => onChange({ ...choices, video: 'all' })}
        />
      </Group>

      {levels.length > 1 ? (
        <Group title={t('catalog.filters.level')}>
          <Chip
            label={t('catalog.filters.any')}
            selected={choices.level === null}
            onPress={() => onChange({ ...choices, level: null })}
          />
          {levels.map((level) => (
            <Chip
              key={level}
              label={t(`catalog.levels.${level}`)}
              selected={choices.level === level}
              onPress={() => onChange({ ...choices, level })}
            />
          ))}
        </Group>
      ) : null}

      <Group title={t('catalog.filters.progress')}>
        <Chip
          label={t('catalog.filters.any')}
          selected={choices.progress === null}
          onPress={() => onChange({ ...choices, progress: null })}
        />
        {PROGRESS.map((progress) => (
          <Chip
            key={progress}
            label={t(`catalog.filters.${progress}`)}
            selected={choices.progress === progress}
            onPress={() => onChange({ ...choices, progress })}
          />
        ))}
      </Group>

      <Button testID="filters-show" label={t('catalog.filters.show', { count: resultCount })} onPress={onClose} />
    </Sheet>
  );
});

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-1">
      <Text variant="eyebrow">{title}</Text>
      <View className="flex-row flex-wrap gap-x-2">{children}</View>
    </View>
  );
}
