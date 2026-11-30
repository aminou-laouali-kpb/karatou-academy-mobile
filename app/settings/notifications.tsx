import { useTranslation } from 'react-i18next';
import { Linking, View } from 'react-native';

import { Button, Card, OptionCard, Screen, Text } from '@/components/ui';
import { SettingSwitch } from '@/components/SettingSwitch';
import { REMINDER_TIMES } from '@/features/onboarding/options';
import { askReminderPermission, useReminderPrefs } from '@/features/reminders/hooks';
import { useReminderSettings } from '@/features/reminders/store';

/** E15 Rappels : rappel quotidien (on/off, heure) ; « série en danger » à 20 h. Notifications locales. */
export default function NotificationsScreen() {
  const { t } = useTranslation();
  const { enabled, time } = useReminderPrefs();
  const permission = useReminderSettings((s) => s.permission);
  const setEnabled = useReminderSettings((s) => s.setEnabled);
  const setTime = useReminderSettings((s) => s.setTime);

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
        hint={t('reminders.streakHint')}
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
              selected={time === value}
              onPress={() => setTime(value)}
            />
          ))}
        </View>
      ) : null}
    </Screen>
  );
}
