import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, View } from 'react-native';

import { Button, Card, OptionCard, Screen, Text } from '@/components/ui';
import { SettingSwitch } from '@/components/SettingSwitch';
import { useIsKidsMode } from '@/features/kids/store';
import { REMINDER_TIMES } from '@/features/onboarding/options';
import { askReminderPermission, useReminderPrefs } from '@/features/reminders/hooks';
import { parseTime } from '@/features/reminders/plan';
import { useReminderSettings } from '@/features/reminders/store';
import { colors } from '@/theme/tokens';

/**
 * E15 Rappels : rappel quotidien (on/off, heure proposée ou libre) ; « série en danger »
 * à 20 h (sauf en mode Kids) ; notification push à chaque nouveau cours.
 */
export default function NotificationsScreen() {
  const { t } = useTranslation();
  const { enabled, time } = useReminderPrefs();
  const kids = useIsKidsMode();
  const permission = useReminderSettings((s) => s.permission);
  const setEnabled = useReminderSettings((s) => s.setEnabled);
  const setTime = useReminderSettings((s) => s.setTime);
  const newCourses = useReminderSettings((s) => s.newCourses);
  const setNewCourses = useReminderSettings((s) => s.setNewCourses);
  const preset = (REMINDER_TIMES as readonly string[]).includes(time);
  const [custom, setCustom] = useState(!preset);

  const toggle = (value: boolean) => {
    setEnabled(value);
    // Geste de l'apprenant : bon moment pour demander la permission système.
    if (value && permission !== 'granted') void askReminderPermission();
  };

  return (
    <Screen back>
      <View className="gap-2">
        <Text variant="h1">{t('reminders.title')}</Text>
        <Text variant="body" className="text-gray-600">
          {t('reminders.hint')}
        </Text>
      </View>

      <SettingSwitch
        testID="reminders-enabled"
        label={t('reminders.enabled')}
        hint={kids ? undefined : t('reminders.streakHint')}
        value={enabled}
        onValueChange={toggle}
      />

      {enabled && permission === 'denied' ? (
        <Card className="gap-3 border-gold-500 bg-gold-50" testID="reminders-denied">
          <Text variant="label">{t('reminders.denied.title')}</Text>
          <Text variant="body" className="text-gray-700">
            {t('reminders.denied.body')}
          </Text>
          <Button
            variant="secondary"
            label={t('reminders.denied.open')}
            onPress={() => void Linking.openSettings()}
          />
        </Card>
      ) : null}

      {enabled && permission === 'undetermined' ? (
        <Button
          testID="reminders-allow"
          variant="secondary"
          label={t('reminders.allow')}
          onPress={() => void askReminderPermission()}
        />
      ) : null}

      {enabled ? (
        <View className="gap-3" accessibilityRole="radiogroup">
          <Text variant="eyebrow">{t('reminders.time')}</Text>
          {REMINDER_TIMES.map((value) => (
            <OptionCard
              key={value}
              testID={`reminder-${value}`}
              label={t('onboarding.reminder.at', { time: value })}
              selected={!custom && time === value}
              onPress={() => {
                setCustom(false);
                setTime(value);
              }}
            />
          ))}
          <OptionCard
            testID="reminder-custom"
            label={custom ? t('reminders.customAt', { time }) : t('reminders.custom')}
            selected={custom}
            onPress={() => setCustom(true)}
          />
          {custom ? <TimeStepper value={time} onChange={setTime} /> : null}
        </View>
      ) : null}

      {/* Mode Kids : aucune annonce de nouveaux cours, elles parlent aussi des cours pour adultes. */}
      {kids ? null : (
        <SettingSwitch
          testID="notify-new-courses"
          label={t('notifications.newCourses')}
          hint={t('notifications.newCoursesHint')}
          value={newCourses}
          onValueChange={(value) => {
            setNewCourses(value);
            if (value && permission !== 'granted') void askReminderPermission();
          }}
        />
      )}
    </Screen>
  );
}

/** Heure libre : heures ± 1, minutes ± 5 (pas de sélecteur natif à installer). */
function TimeStepper({ value, onChange }: { value: string; onChange: (time: string) => void }) {
  const { t } = useTranslation();
  const minutes = parseTime(value) ?? 19 * 60;
  const shift = (delta: number) => {
    const next = (((minutes + delta) % 1440) + 1440) % 1440;
    const pad = (n: number) => String(n).padStart(2, '0');
    onChange(`${pad(Math.floor(next / 60))}:${pad(next % 60)}`);
  };
  const step = (label: string, icon: 'remove' | 'add', delta: number, testID: string) => (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => shift(delta)}
      className="h-12 w-12 items-center justify-center rounded-full border border-gray-200 bg-white"
    >
      <Ionicons name={icon} size={22} color={colors.gray[700]} />
    </Pressable>
  );
  const hh = value.slice(0, 2);
  const mm = value.slice(3, 5);
  return (
    <Card className="flex-row items-center justify-center gap-4" testID="reminder-stepper">
      <View className="items-center gap-2">
        {step(t('reminders.hourLater'), 'add', 60, 'reminder-hour-up')}
        {step(t('reminders.hourEarlier'), 'remove', -60, 'reminder-hour-down')}
      </View>
      <Text
        variant="h1"
        accessibilityLiveRegion="polite"
        accessibilityLabel={t('reminders.customAt', { time: value })}
      >
        {hh}:{mm}
      </Text>
      <View className="items-center gap-2">
        {step(t('reminders.minutesLater'), 'add', 5, 'reminder-min-up')}
        {step(t('reminders.minutesEarlier'), 'remove', -5, 'reminder-min-down')}
      </View>
    </Card>
  );
}
