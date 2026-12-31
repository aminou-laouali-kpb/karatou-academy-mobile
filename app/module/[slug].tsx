import Ionicons from '@expo/vector-icons/Ionicons';
import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/components/OfflineBanner';
import { Button, ProgressBar, Screen, Text } from '@/components/ui';
import { useCatalog, useProgress } from '@/features/catalog/api';
import {
  ContentLanguagePill,
  useContentLanguageText,
} from '@/features/catalog/components/ContentLanguagePill';
import { IntroVideo } from '@/features/catalog/components/IntroVideo';
import { LessonSheet } from '@/features/catalog/components/LessonSheet';
import { CertificateNode, PathNode } from '@/features/catalog/components/PathNode';
import { introVideoFor } from '@/features/catalog/localize';
import { buildPath, completedSet, type PathNode as PathNodeModel } from '@/features/catalog/path';
import type { Module } from '@/features/catalog/types';
import { issueCertificate } from '@/features/certificates/api';
import { useCertificateClaim } from '@/features/certificates/claim';
import { isCertifying } from '@/features/certificates/model';
import { useIsKidsMode } from '@/features/kids/store';
import { courseUrl, shareMessage } from '@/features/share/share';
import { isLanguage } from '@/i18n';
import { track } from '@/lib/analytics';
import { useIsOffline } from '@/lib/network';
import { moduleGradient } from '@/theme/moduleGradients';
import { colors } from '@/theme/tokens';

export { PageError as ErrorBoundary } from '@/components/ErrorScreen';

/** E06 Parcours du module : en-tête, vidéo d'intro, nœuds en zigzag, certificat. */
export default function ModuleScreen() {
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const insets = useSafeAreaInsets();
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const kids = useIsKidsMode();
  const catalog = useCatalog();
  const { data: progress = [] } = useProgress();
  const sheet = useRef<BottomSheetModal>(null);
  const [selected, setSelected] = useState<PathNodeModel | null>(null);

  const module = catalog.data?.modules.find((m) => m.slug === slug);
  const path = useMemo(
    () => (module ? buildPath(module, completedSet(progress, module.slug)) : null),
    [module, progress],
  );

  // Hors ligne sans catalogue en cache, la requête est en pause : on le dit au lieu d'attendre.
  if (catalog.isPending && catalog.fetchStatus === 'paused') {
    return (
      <Screen back>
        <OfflineBanner />
        <Text variant="body" className="text-gray-500">
          {t('common.offlineEmpty')}
        </Text>
      </Screen>
    );
  }
  if (catalog.isPending) {
    return (
      <Screen back>
        <ActivityIndicator size="large" color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  // Lien ou notification vers un cours pour adultes : réessayer n'y changerait rien.
  if (!module && kids && catalog.data) {
    return (
      <Screen back>
        <Text variant="body">{t('kids.notForKids')}</Text>
      </Screen>
    );
  }
  if (!module || !path) {
    return (
      <Screen back footer={<Button label={t('common.retry')} onPress={() => void catalog.refetch()} />}>
        <Text variant="body">{catalog.isError ? t('common.error') : t('module.notFound')}</Text>
      </Screen>
    );
  }

  const video = introVideoFor(module, lang);
  const percent = Math.round(path.progress * 100);

  return (
    <View className="flex-1 bg-gray-50">
      <StatusBar style="light" />
      {/* Liste virtualisée : un module long ne monte que les nœuds visibles (Android d'entrée de gamme). */}
      <FlatList
        data={path.nodes}
        keyExtractor={(node) => node.lesson.id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 40 }}
        initialNumToRender={8}
        maxToRenderPerBatch={8}
        windowSize={7}
        ItemSeparatorComponent={NodeGap}
        ListHeaderComponent={
          <>
            <LinearGradient
              colors={moduleGradient(module.color)}
              style={{ paddingTop: insets.top + 4, paddingBottom: 24 }}
            >
              <View className="flex-row items-center justify-between px-2">
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('common.back')}
                  onPress={() => (router.canGoBack() ? router.back() : router.replace('/learn'))}
                  className="h-11 w-11 items-center justify-center"
                >
                  <Ionicons name="chevron-back" size={26} color={colors.white} />
                </Pressable>
                {/* Mode Kids : pas de message envoyé hors de l'app. */}
                {kids ? null : (
                  <Pressable
                    testID="module-share"
                    accessibilityRole="button"
                    accessibilityLabel={t('share.course')}
                    onPress={() =>
                      void shareMessage(
                        t('share.courseMessage', { title: module.title, url: courseUrl(module.slug) }),
                      ).then((channel) => {
                        if (channel !== 'cancelled') track('course_shared', { module: module.slug, channel });
                      })
                    }
                    className="h-11 w-11 items-center justify-center"
                  >
                    <Ionicons name="logo-whatsapp" size={24} color={colors.white} />
                  </Pressable>
                )}
              </View>
              <View className="gap-2 px-5">
                <Text
                  style={{ fontSize: 44, lineHeight: 52 }}
                  accessibilityElementsHidden
                  importantForAccessibility="no"
                >
                  {module.emoji}
                </Text>
                <Text variant="h1" className="text-white">
                  {module.title}
                </Text>
                {module.subtitle ? (
                  <Text variant="body" className="text-white">
                    {module.subtitle}
                  </Text>
                ) : null}
                <ModuleLanguage module={module} />
                <View className="gap-1 pt-2">
                  <ProgressBar value={path.progress} tone="gold" className="bg-white/25" />
                  <Text variant="meta" className="text-white">
                    {path.completed
                      ? t('catalog.completed')
                      : `${t('catalog.progress', { percent })} · ${t('catalog.lessons', { count: module.lessons.length })}`}
                  </Text>
                </View>
              </View>
            </LinearGradient>

            <View className="gap-6 px-5 pt-5">
              <OfflineBanner />
              {video && <IntroVideo url={video.url} videoLang={video.lang} userLang={lang} />}
              <Text variant="eyebrow">{t('module.path')}</Text>
            </View>
          </>
        }
        ListHeaderComponentStyle={{ paddingBottom: 24 }}
        renderItem={({ item: node }) => (
          <View className="items-center px-5">
            <PathNode
              node={node}
              onPress={() => {
                setSelected(node);
                sheet.current?.present();
              }}
            />
          </View>
        )}
        ListFooterComponent={
          isCertifying(module) ? <ModuleCertificate slug={module.slug} ready={path.completed} /> : undefined
        }
      />

      <LessonSheet
        ref={sheet}
        node={selected}
        module={module}
        onStart={(node) => {
          sheet.current?.dismiss();
          router.push({
            pathname: '/lesson/[moduleSlug]/[courseId]',
            params: { moduleSlug: module.slug, courseId: node.lesson.id },
          });
        }}
      />
    </View>
  );
}

/** Certificat du module : délivré par la base en fin de module, ou demandé ici s'il manque. */
function ModuleCertificate({ slug, ready }: { slug: string; ready: boolean }) {
  const { t } = useTranslation();
  const offline = useIsOffline();
  const { existing, busy, error, claim } = useCertificateClaim(slug, (userId) =>
    issueCertificate(slug, userId),
  );
  const unavailable = offline && !existing;
  return (
    <View className="px-5 pt-5">
      <CertificateNode
        ready={ready}
        label={unavailable ? t('common.offline') : t('certificates.view')}
        busy={busy}
        disabled={unavailable}
        onOpen={() => void claim()}
      >
        {error ? (
          <Text variant="meta" className="text-center text-red-700" accessibilityLiveRegion="polite">
            {t(error === 'syncFirst' ? 'tracks.certificate.syncFirst' : 'common.error')}
          </Text>
        ) : null}
      </CertificateNode>
    </View>
  );
}

function ModuleLanguage({ module }: { module: Module }) {
  return <ContentLanguagePill text={useContentLanguageText(module)} />;
}

/** Espace vertical entre deux nœuds du parcours (équivalent de l'ancien gap-5). */
function NodeGap() {
  return <View className="h-5" />;
}
