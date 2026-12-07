import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { Card, Text } from '@/components/ui';
import { isLanguage } from '@/i18n';
import { colors } from '@/theme/tokens';

import { useCatalog } from '../api';
import { useMountTime, useWhatsNewStore, whatsNew } from '../whatsNew';

const SHOWN = 3;

/**
 * Accueil : « Quoi de neuf » liste les cours publiés depuis la dernière visite de la
 * bannière (au plus trois). La croix la ferme jusqu'au prochain cours publié.
 */
export function WhatsNewCard({ now: nowProp }: { now?: number }) {
  const mounted = useMountTime();
  const now = nowProp ?? mounted;
  const { t, i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const catalog = useCatalog();
  const seenAt = useWhatsNewStore((s) => s.seenAt);
  const dismiss = useWhatsNewStore((s) => s.dismiss);
  const fresh = useMemo(
    () => (catalog.data ? whatsNew(catalog.data.modules, lang, now, seenAt) : []),
    [catalog.data, lang, now, seenAt],
  );
  if (fresh.length === 0) return null;

  return (
    <Card testID="whats-new" className="gap-3 border-gold-100 bg-gold-50">
      <View className="flex-row items-center justify-between">
        <Text variant="eyebrow">✨ {t('whatsNew.title')}</Text>
        <Pressable
          testID="whats-new-dismiss"
          accessibilityRole="button"
          accessibilityLabel={t('whatsNew.dismiss')}
          onPress={() => dismiss()}
          hitSlop={8}
          className="h-11 w-11 items-center justify-center"
        >
          <Ionicons name="close" size={22} color={colors.gray[500]} />
        </Pressable>
      </View>
      <Text variant="body">{t('whatsNew.count', { count: fresh.length })}</Text>
      {fresh.slice(0, SHOWN).map((module) => (
        <Pressable
          key={module.id}
          testID={`whats-new-${module.slug}`}
          accessibilityRole="button"
          accessibilityLabel={`${t('catalog.new')}, ${module.title}`}
          onPress={() => router.push({ pathname: '/module/[slug]', params: { slug: module.slug } })}
          className="min-h-11 flex-row items-center gap-3"
        >
          <Text style={{ fontSize: 28, lineHeight: 34 }} importantForAccessibility="no">
            {module.emoji}
          </Text>
          <Text variant="label" className="flex-1">
            {module.title}
          </Text>
          <Ionicons name="chevron-forward" size={20} color={colors.gray[500]} />
        </Pressable>
      ))}
      {fresh.length > SHOWN ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/learn')}
          className="min-h-11 justify-center"
        >
          <Text variant="label" className="text-blue-700">
            {t('whatsNew.seeAll')}
          </Text>
        </Pressable>
      ) : null}
    </Card>
  );
}
