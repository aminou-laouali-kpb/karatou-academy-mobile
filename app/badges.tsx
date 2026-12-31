import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BadgeTile } from '@/components/gamification';
import { PendingState } from '@/components/PendingState';
import { Card, Screen, Text } from '@/components/ui';
import { useBadges } from '@/features/gamification/api';

export { PageError as ErrorBoundary } from '@/components/ErrorScreen';

/** E13 Badges : les badges gagnés d'abord, puis ceux qui restent à débloquer. */
export default function BadgesScreen() {
  const { t, i18n } = useTranslation();
  const badges = useBadges();
  const { data } = badges;
  const earned = (data ?? []).filter((b) => b.earnedAt !== null);
  const locked = (data ?? []).filter((b) => b.earnedAt === null);

  return (
    <Screen back>
      <View className="gap-1">
        <Text variant="h1">{t('badges.title')}</Text>
        {data ? (
          <Text variant="body" className="text-gray-600">
            {t('badges.count', { earned: earned.length, total: data.length })}
          </Text>
        ) : null}
      </View>

      {!data ? (
        <PendingState query={badges} />
      ) : (
        <>
          {earned.length === 0 ? (
            <Card>
              <Text variant="body">{t('badges.empty')}</Text>
            </Card>
          ) : (
            <Section title={t('badges.earnedTitle')}>
              {earned.map((badge) => (
                <BadgeTile key={badge.key} badge={badge} lang={i18n.language} />
              ))}
            </Section>
          )}
          {locked.length > 0 ? (
            <Section title={t('badges.lockedTitle')}>
              {locked.map((badge) => (
                <BadgeTile key={badge.key} badge={badge} lang={i18n.language} />
              ))}
            </Section>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-3">
      <Text variant="eyebrow">{title}</Text>
      <View className="flex-row flex-wrap justify-between gap-y-3">{children}</View>
    </View>
  );
}
