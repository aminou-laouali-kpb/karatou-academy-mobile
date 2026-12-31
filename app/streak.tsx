import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { StreakCalendar } from '@/components/gamification';
import { PendingState } from '@/components/PendingState';
import { Card, Screen, Text } from '@/components/ui';
import { useLearnerHome, useStreakCalendar } from '@/features/gamification/api';
import { monthStart } from '@/features/gamification/model';
import { colors } from '@/theme/tokens';

export { PageError as ErrorBoundary } from '@/components/ErrorScreen';

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** E10 Série : jours d'affilée, record, gels de série et calendrier du mois. */
export default function StreakScreen() {
  const { t } = useTranslation();
  const home = useLearnerHome();
  const today = home.data?.streak.today ?? localToday();
  const [offset, setOffset] = useState(0);
  const month = monthStart(today, offset);
  const calendar = useStreakCalendar(month);
  const streak = home.data?.streak;
  // Noms des mois traduits (Intl ne connaît pas toujours le hausa sur Android).
  const monthLabel = `${t('streak.months').split(',')[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
  const weekdays = t('streak.weekdays').split(',');

  return (
    <Screen back>
      {!streak ? (
        <PendingState query={home} />
      ) : (
        <>
          <View
            className="items-center gap-2"
            accessible
            accessibilityRole="header"
            accessibilityLabel={`${streak.current} ${t('streak.title', { count: streak.current })}. ${t(`streak.status.${streak.status}`)}`}
          >
            <Ionicons
              name="flame"
              size={72}
              color={streak.status === 'active' ? colors.orange[500] : colors.gray[400]}
            />
            <Text variant="display" testID="streak-current">
              {streak.current}
            </Text>
            <Text variant="h3">{t('streak.title', { count: streak.current })}</Text>
            <Text variant="body" className="text-center text-gray-600">
              {t(`streak.status.${streak.status}`)}
            </Text>
          </View>

          <View className="flex-row gap-3">
            <Card className="flex-1 items-center gap-1">
              <Text variant="eyebrow">{t('streak.longest')}</Text>
              <Text variant="h2">{t('gamification.streakDays', { count: streak.longest })}</Text>
            </Card>
            <Card className="flex-1 items-center gap-1">
              <Text variant="eyebrow">{t('streak.freezesTitle')}</Text>
              <View className="flex-row items-center gap-1">
                {[0, 1].map((i) => (
                  <Ionicons
                    key={i}
                    name="snow"
                    size={26}
                    color={i < streak.freezes ? colors.cyan[500] : colors.gray[300]}
                  />
                ))}
              </View>
              <Text variant="meta">{t('streak.freezes', { count: streak.freezes })}</Text>
            </Card>
          </View>
          <Text variant="meta">{t('streak.freezeHelp')}</Text>

          <Card className="gap-3">
            <View className="flex-row items-center justify-between">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('streak.previousMonth')}
                onPress={() => setOffset((o) => o - 1)}
                className="h-11 w-11 items-center justify-center"
              >
                <Ionicons name="chevron-back" size={24} color={colors.gray[700]} />
              </Pressable>
              <Text variant="h3" className="capitalize">
                {monthLabel}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('streak.nextMonth')}
                accessibilityState={{ disabled: offset >= 0 }}
                disabled={offset >= 0}
                onPress={() => setOffset((o) => Math.min(0, o + 1))}
                className="h-11 w-11 items-center justify-center"
              >
                <Ionicons
                  name="chevron-forward"
                  size={24}
                  color={offset >= 0 ? colors.gray[300] : colors.gray[700]}
                />
              </Pressable>
            </View>
            {/* Mois en cours de chargement : grille vide, sans saut. Hors ligne, une grille vide
                se lirait « aucune activité » : on dit que le mois manque. */}
            {!calendar.data && (calendar.isError || calendar.isPaused) ? (
              <PendingState query={calendar} />
            ) : (
              <StreakCalendar month={month} days={calendar.data ?? []} today={today} weekdays={weekdays} />
            )}
            <View className="flex-row flex-wrap gap-4">
              <Legend color={colors.orange[700]} label={t('streak.day.active')} />
              <Legend color={colors.cyan[700]} label={t('streak.day.frozen')} />
            </View>
          </Card>
        </>
      )}
    </Screen>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <View className="h-3 w-3 rounded-full" style={{ backgroundColor: color }} />
      <Text variant="meta">{label}</Text>
    </View>
  );
}
