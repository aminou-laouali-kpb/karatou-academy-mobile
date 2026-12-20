import { Ionicons } from '@expo/vector-icons';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { Button, Card, Chip, Text, cn } from '@/components/ui';
import { useCatalog, useProgress } from '@/features/catalog/api';
import {
  CatalogFilterSheet,
  NO_FILTER_CHOICES,
  activeChoiceCount,
  type FilterChoices,
} from '@/features/catalog/components/CatalogFilterSheet';
import { ModuleCard } from '@/features/catalog/components/ModuleCard';
import { availableLevels, filterCatalog, type CatalogSection } from '@/features/catalog/filters';
import { buildPath, completedSet } from '@/features/catalog/path';
import { ZarmaPilotCard } from '@/features/pilot/components/ZarmaPilotCard';
import { showsZarmaPilot } from '@/features/pilot/zarma';
import { TrackList } from '@/features/tracks/components/TrackList';
import type { Module, ProgressRow } from '@/features/catalog/types';
import { isLanguage } from '@/i18n';
import { track } from '@/lib/analytics';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

/** Groupes repliés sous la liste : cours dans d'autres langues, cours sans vidéo. */
type ExtraSection = Exclude<CatalogSection, 'main'>;
const EXTRA_SECTIONS: ExtraSection[] = ['otherLanguages', 'noVideo'];

type Row =
  | { kind: 'heading'; key: string; text: string }
  | { kind: 'note'; key: string; text: string }
  | { kind: 'module'; key: string; module: Module }
  | { kind: 'toggle'; key: string; section: ExtraSection; count: number; open: boolean };

const NO_PROGRESS: ProgressRow[] = [];

/**
 * E05 Apprendre : chips de rubriques, filtres, puis cartes de modules.
 * Réglage de base : seulement les cours dont les vidéos sont dans la langue de l'app ;
 * les cours dans d'autres langues et les cours sans vidéo s'ouvrent d'un geste.
 */
export default function LearnScreen() {
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const catalog = useCatalog();
  const { data: progress = NO_PROGRESS } = useProgress();
  const offline = useIsOffline();
  const sheet = useRef<BottomSheetModal>(null);
  const [rubrique, setRubrique] = useState<string | null>(null);
  const [choices, setChoices] = useState<FilterChoices>(NO_FILTER_CHOICES);
  const [opened, setOpened] = useState<Partial<Record<ExtraSection, boolean>>>({});
  const [tab, setTab] = useState<'courses' | 'tracks'>('courses');

  const all = catalog.data?.modules;
  const active = activeChoiceCount(choices);
  // Un ancien cache ne dit pas quelles vidéos existent : on ne trie alors pas par langue.
  const videosKnown = useMemo(
    () => (all ?? []).every((module) => module.lessons.every((lesson) => lesson.videos)),
    [all],
  );
  const videoLanguage = choices.video === 'all' || !videosKnown ? null : (choices.video ?? lang);

  const sections = useMemo(
    () =>
      filterCatalog(all ?? [], progress, {
        rubriqueId: rubrique,
        videoLanguage,
        level: choices.level,
        progress: choices.progress,
      }),
    [all, progress, rubrique, videoLanguage, choices.level, choices.progress],
  );

  const rows = useMemo((): Row[] => {
    const cards = (modules: Module[]): Row[] =>
      modules.map((module) => ({ kind: 'module', key: module.id, module }));
    if (!videoLanguage) return cards(sections.main);

    const language = t(`languageName.${videoLanguage}`);
    const extras = EXTRA_SECTIONS.filter((section) => sections[section].length > 0);
    const out: Row[] = [];
    if (sections.main.length > 0) {
      out.push({ kind: 'heading', key: 'main', text: t('catalog.sections.main', { language }) });
      out.push(...cards(sections.main));
    } else if (extras.length > 0) {
      // Aucun cours dans la langue voulue : on dit pourquoi avant de montrer les autres.
      const narrowed = Boolean(rubrique || choices.level || choices.progress);
      const key = narrowed ? 'catalog.emptyLanguageFiltered' : 'catalog.emptyLanguage';
      out.push({ kind: 'note', key: 'main-empty', text: t(key, { language }) });
    }
    for (const section of extras) {
      // Rien dans la langue voulue : les autres cours sont montrés d'emblée.
      const open = opened[section] ?? sections.main.length === 0;
      out.push({ kind: 'toggle', key: section, section, count: sections[section].length, open });
      if (open) out.push(...cards(sections[section]));
    }
    return out;
  }, [sections, videoLanguage, opened, rubrique, choices.level, choices.progress, t]);

  // Rubriques qui ont au moins un module publié.
  const rubriques = useMemo(() => {
    const used = new Set(all?.map((m) => m.rubriqueId));
    return (catalog.data?.rubriques ?? []).filter((r) => used.has(r.id));
  }, [all, catalog.data]);
  const levels = useMemo(() => availableLevels(all ?? []), [all]);

  // La base ne nomme les rubriques qu'en français : l'app les traduit (clé = slug).
  const rubriqueName = (r: { slug: string; name: string }) =>
    i18n.language === 'fr' ? r.name : t(`catalog.rubriques.${r.slug}`, { defaultValue: r.name });

  const changeChoices = (next: FilterChoices) => {
    for (const filter of ['video', 'level', 'progress'] as const) {
      if (next[filter] !== choices[filter]) {
        track('catalog_filtered', { filter, value: next[filter] ?? 'default' });
      }
    }
    setChoices(next);
  };

  const toggleSection = (section: ExtraSection, open: boolean) => {
    if (open) track('catalog_section_opened', { section, language: videoLanguage ?? 'all' });
    setOpened((current) => ({ ...current, [section]: open }));
  };

  const shownCount = sections.main.length || sections.otherLanguages.length + sections.noVideo.length;

  return (
    <SafeAreaView className="flex-1 bg-gray-50" edges={['top']}>
      <View className="gap-3 px-5 pb-2 pt-4">
        <View className="flex-row items-center justify-between gap-3">
          <Text variant="h1" className="flex-1">
            {t('catalog.title')}
          </Text>
          {tab === 'courses' ? (
            <Pressable
              testID="catalog-filters"
              accessibilityRole="button"
              accessibilityLabel={
                active > 0
                  ? `${t('catalog.filters.title')}, ${t('catalog.filters.active', { count: active })}`
                  : t('catalog.filters.title')
              }
              onPress={() => sheet.current?.present()}
              hitSlop={4}
              className="min-h-[44px] justify-center"
            >
              {({ pressed }) => (
                <View
                  className={cn(
                    'h-10 flex-row items-center gap-2 rounded-full border px-4',
                    active > 0 ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white',
                    pressed && 'bg-gray-100',
                  )}
                >
                  <Ionicons name="options-outline" size={18} color={colors.gray[700]} />
                  <Text variant="label" className="text-gray-700">
                    {t('catalog.filters.button')}
                  </Text>
                  {active > 0 ? (
                    <View className="h-5 min-w-[20px] items-center justify-center rounded-full bg-blue-500 px-1.5">
                      <Text variant="meta" className="font-body-semibold text-white">
                        {active}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            </Pressable>
          ) : null}
        </View>
        <View className="flex-row gap-2" accessibilityRole="tablist">
          {(['courses', 'tracks'] as const).map((value) => (
            <Pressable
              key={value}
              testID={`learn-tab-${value}`}
              accessibilityRole="tab"
              accessibilityState={{ selected: tab === value }}
              onPress={() => {
                if (value !== tab) track('catalog_tab_changed', { tab: value });
                setTab(value);
              }}
              className={cn(
                'min-h-[44px] flex-1 items-center justify-center rounded-full border',
                tab === value ? 'border-gray-900 bg-gray-900' : 'border-gray-200 bg-white',
              )}
            >
              <Text variant="label" className={tab === value ? 'text-white' : 'text-gray-700'}>
                {value === 'courses' ? t('tracks.tabCourses') : t('tracks.tabTracks')}
              </Text>
            </Pressable>
          ))}
        </View>
        {tab === 'courses' && rubriques.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="gap-2 pr-5"
          >
            <Chip label={t('catalog.all')} selected={rubrique === null} onPress={() => setRubrique(null)} />
            {rubriques.map((r) => (
              <Chip
                key={r.id}
                label={`${r.icon} ${rubriqueName(r)}`}
                selected={rubrique === r.id}
                onPress={() => setRubrique(r.id)}
              />
            ))}
          </ScrollView>
        )}
      </View>

      {tab === 'tracks' ? (
        <TrackList />
      ) : catalog.isPending ? (
        <View className="flex-1 items-center justify-center">
          {offline ? (
            <Text variant="body" className="px-8 text-center text-gray-500">
              {t('common.offlineEmpty')}
            </Text>
          ) : (
            <ActivityIndicator
              size="large"
              color={colors.blue[500]}
              accessibilityLabel={t('common.loading')}
            />
          )}
        </View>
      ) : catalog.isError && !catalog.data ? (
        <View className="flex-1 justify-center px-5">
          <Card className="gap-3">
            <Text variant="body">{t('common.error')}</Text>
            <Button variant="secondary" label={t('common.retry')} onPress={() => void catalog.refetch()} />
          </Card>
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(row) => row.key}
          contentContainerClassName="gap-4 px-5 pb-10 pt-2"
          initialNumToRender={6}
          maxToRenderPerBatch={6}
          windowSize={7}
          ListHeaderComponent={
            <View className="gap-4">
              <OfflineBanner />
              {showsZarmaPilot(i18n.language) ? <ZarmaPilotCard /> : null}
            </View>
          }
          ListEmptyComponent={
            <View className="gap-4 pt-10">
              <Text variant="body" className="text-center text-gray-500">
                {active > 0 ? t('catalog.emptyFiltered') : t('catalog.empty')}
              </Text>
              {active > 0 ? (
                <Button
                  variant="secondary"
                  label={t('catalog.filters.reset')}
                  onPress={() => changeChoices(NO_FILTER_CHOICES)}
                />
              ) : null}
            </View>
          }
          refreshing={catalog.isRefetching}
          onRefresh={() => void catalog.refetch()}
          renderItem={({ item }) => {
            switch (item.kind) {
              case 'heading':
                return <Text variant="eyebrow">{item.text}</Text>;
              case 'note':
                return (
                  <Text variant="body" className="text-gray-700">
                    {item.text}
                  </Text>
                );
              case 'toggle':
                return (
                  <SectionToggle
                    section={item.section}
                    count={item.count}
                    open={item.open}
                    onPress={() => toggleSection(item.section, !item.open)}
                  />
                );
              case 'module':
                return (
                  <ModuleCard
                    module={item.module}
                    videoLanguage={videoLanguage ?? undefined}
                    progress={buildPath(item.module, completedSet(progress, item.module.slug)).progress}
                    onPress={() =>
                      router.push({ pathname: '/module/[slug]', params: { slug: item.module.slug } })
                    }
                  />
                );
            }
          }}
        />
      )}

      <CatalogFilterSheet
        ref={sheet}
        choices={choices}
        onChange={changeChoices}
        appLanguage={lang}
        levels={levels}
        resultCount={shownCount}
        onClose={() => sheet.current?.dismiss()}
      />
    </SafeAreaView>
  );
}

/** Bouton qui ouvre ou replie un groupe de cours sous la liste principale. */
function SectionToggle({
  section,
  count,
  open,
  onPress,
}: {
  section: ExtraSection;
  count: number;
  open: boolean;
  onPress: () => void;
}) {
  const { t } = useTranslation();
  const label = t(`catalog.sections.${section}`);
  return (
    <Pressable
      testID={`catalog-section-${section}`}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count}`}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
    >
      {({ pressed }) => (
        <View
          className={cn(
            'min-h-[52px] flex-row items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3',
            pressed && 'bg-gray-100',
          )}
        >
          <Text variant="label" className="flex-1">
            {label}
          </Text>
          <View className="rounded-full bg-gray-100 px-2.5 py-0.5">
            <Text variant="meta" className="font-body-semibold text-gray-700">
              {count}
            </Text>
          </View>
          <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.gray[500]} />
        </View>
      )}
    </Pressable>
  );
}
