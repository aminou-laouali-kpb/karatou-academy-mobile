import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { cn, ProgressBar, Text, EmojiText } from '@/components/ui';
import type { Badge, CalendarDay, Streak } from '@/features/gamification/model';
import { localizedText, monthGrid } from '@/features/gamification/model';
import { type AttemptQuest, questType } from '@/features/lesson/attemptResult';
import { colors } from '@/theme/tokens';

type IconName = ComponentProps<typeof Ionicons>['name'];

/** Icônes des badges : la base stocke des noms Lucide (web), on les traduit en Ionicons. */
const BADGE_ICONS: Record<string, IconName> = {
  footprints: 'footsteps',
  flame: 'flame',
  sparkles: 'sparkles',
  'book-open': 'book',
  library: 'library',
  timer: 'timer',
  'check-circle': 'checkmark-circle',
  award: 'ribbon',
  compass: 'compass',
  languages: 'language',
  sunrise: 'sunny',
  moon: 'moon',
  trophy: 'trophy',
  'trending-up': 'trending-up',
};

export const badgeIcon = (icon: string): IconName => BADGE_ICONS[icon] ?? 'medal';

/** Pastille cliquable (série, XP) en haut de l'accueil. */
export function StatPill({
  icon,
  color,
  value,
  accessibilityLabel,
  onPress,
  testID,
}: {
  icon: IconName;
  color: string;
  value: string;
  accessibilityLabel: string;
  onPress?: () => void;
  testID?: string;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={accessibilityLabel}
      disabled={!onPress}
      onPress={onPress}
      className="min-h-[44px] flex-row items-center gap-1.5 rounded-full border-2 border-gray-200 bg-white px-3"
    >
      <Ionicons name={icon} size={20} color={color} />
      <Text variant="label">{value}</Text>
    </Pressable>
  );
}

/** Flamme de la série : orange si active, grise si en danger ou perdue. */
export function streakColor(streak: Pick<Streak, 'status'>) {
  return streak.status === 'active' ? colors.orange[500] : colors.gray[400];
}

/** Objectif du jour : XP gagné sur la cible, barre dorée. */
export function DailyGoal({ earned, target, reached }: { earned: number; target: number; reached: boolean }) {
  const { t } = useTranslation();
  const label = t('gamification.dailyGoal', { earned, target });
  return (
    <View className="gap-2">
      <View className="flex-row items-center justify-between gap-3">
        {reached ? (
          <EmojiText emoji="🎯" variant="label">
            {t('gamification.dailyGoalReached')}
          </EmojiText>
        ) : (
          <Text variant="label">{label}</Text>
        )}
        {reached ? <Text variant="meta">{t('gamification.xp', { count: earned })}</Text> : null}
      </View>
      <ProgressBar value={target > 0 ? earned / target : 0} tone="gold" accessibilityLabel={label} />
    </View>
  );
}

/** Les 3 quêtes du jour, avec leur avancement. */
export function QuestList({ quests }: { quests: AttemptQuest[] }) {
  const { t } = useTranslation();
  return (
    <View className="gap-3">
      {quests.map((quest) => {
        const progress = Math.min(quest.progress, quest.target);
        const title = t(`lessonComplete.quests.${questType(quest.key)}`, { count: quest.target });
        return (
          <View
            key={quest.key}
            className="gap-1.5"
            accessible
            accessibilityLabel={`${title}, ${
              quest.completed ? t('gamification.questDone') : `${progress}/${quest.target}`
            }`}
          >
            <View className="flex-row items-center gap-2">
              <Ionicons
                name={quest.completed ? 'checkmark-circle' : 'ellipse-outline'}
                size={20}
                color={quest.completed ? colors.emerald[500] : colors.gray[400]}
              />
              <Text variant="body" className={cn('flex-1', quest.completed && 'text-emerald-700')}>
                {title}
              </Text>
              <Text variant="meta">
                {progress}/{quest.target}
              </Text>
            </View>
            {!quest.completed ? (
              <ProgressBar
                value={quest.target > 0 ? progress / quest.target : 0}
                tone="emerald"
                className="h-2"
              />
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

/** Tuile d'un badge : en couleur si gagné, grisé sinon. */
export function BadgeTile({ badge, lang }: { badge: Badge; lang: string }) {
  const { t } = useTranslation();
  const earned = badge.earnedAt !== null;
  const name = localizedText(badge.name, lang, badge.key);
  const description = localizedText(badge.description, lang);
  return (
    <View
      accessible
      accessibilityLabel={`${name}. ${description} ${earned ? t('badges.earned') : t('badges.locked')}`}
      className={cn(
        'w-[47%] items-center gap-2 rounded-lg border-2 p-3',
        earned ? 'border-gold-400 bg-gold-50' : 'border-gray-200 bg-white',
      )}
    >
      <View
        className={cn(
          'h-14 w-14 items-center justify-center rounded-full',
          earned ? 'bg-gold-400' : 'bg-gray-100',
        )}
      >
        <Ionicons
          name={earned ? badgeIcon(badge.icon) : 'lock-closed'}
          size={28}
          color={earned ? colors.blue[900] : colors.gray[400]}
        />
      </View>
      <Text variant="label" className="text-center">
        {name}
      </Text>
      <Text variant="meta" className="text-center">
        {description}
      </Text>
    </View>
  );
}

/** Calendrier d'un mois : jours actifs (orange), gelés (cyan), aujourd'hui entouré. */
export function StreakCalendar({
  month,
  days,
  today,
  weekdays,
}: {
  month: string;
  days: CalendarDay[];
  today: string | null;
  /** Initiales des jours, du lundi au dimanche. */
  weekdays: string[];
}) {
  const { t } = useTranslation();
  const byDay = new Map(days.map((d) => [d.day, d]));
  return (
    <View className="gap-1">
      <View className="flex-row">
        {weekdays.map((w, i) => (
          <Text key={i} variant="meta" className="flex-1 text-center" importantForAccessibility="no">
            {w}
          </Text>
        ))}
      </View>
      {monthGrid(month).map((week, i) => (
        <View key={i} className="flex-row">
          {week.map((cell, j) => {
            if (!cell) return <View key={j} className="aspect-square flex-1" />;
            const info = byDay.get(cell.date);
            const state = info?.active ? 'active' : info?.frozen ? 'frozen' : 'none';
            return (
              <View
                key={j}
                className="aspect-square flex-1 items-center justify-center p-0.5"
                accessible
                accessibilityLabel={`${cell.day}, ${t(`streak.day.${state}`)}`}
              >
                <View
                  className={cn(
                    'h-full w-full items-center justify-center rounded-full',
                    state === 'active' && 'bg-orange-700',
                    state === 'frozen' && 'bg-cyan-700',
                    cell.date === today && 'border-2 border-blue-500',
                  )}
                >
                  <Text
                    variant="meta"
                    className={cn(state !== 'none' ? 'font-body-semibold text-white' : 'text-gray-700')}
                  >
                    {cell.day}
                  </Text>
                </View>
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}
