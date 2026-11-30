import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, OptionCard, Screen, Text } from '@/components/ui';
import { useLearnerHome, useUpdateLearningPrefs } from '@/features/gamification/api';
import { DAILY_GOALS, type DailyGoalXp } from '@/features/onboarding/options';
import { useIsOffline } from '@/lib/network';

/** Réglage de l'objectif quotidien (30, 60 ou 100 XP, §7.3), enregistré côté serveur. */
export default function DailyGoalScreen() {
  const { t } = useTranslation();
  const home = useLearnerHome();
  const offline = useIsOffline();
  const current = home.data?.dailyGoalXp;
  const [choice, setChoice] = useState<DailyGoalXp | null>(null);
  const selected = choice ?? current;
  const update = useUpdateLearningPrefs();

  const save = () => {
    if (!choice || choice === current) return router.back();
    update.mutate({ daily_goal_xp: choice }, { onSuccess: () => router.back() });
  };

  return (
    <Screen
      back
      footer={
        <>
          {update.isError ? (
            <Text variant="meta" className="text-center text-red-700">
              {t('common.error')}
            </Text>
          ) : null}
          <Button
            testID="goal-save"
            label={t('settings.goal.save')}
            loading={update.isPending}
            disabled={offline || !selected}
            onPress={save}
          />
        </>
      }
    >
      <View className="gap-2">
        <Text variant="h1">{t('settings.goal.title')}</Text>
        <Text variant="body" className="text-gray-600">
          {offline ? t('settings.goal.offline') : t('settings.goal.hint')}
        </Text>
      </View>
      <View className="gap-3" accessibilityRole="radiogroup">
        {DAILY_GOALS.map((goal) => (
          <OptionCard
            key={goal.key}
            testID={`goal-${goal.xp}`}
            label={t(`onboarding.dailyGoal.${goal.key}`)}
            description={t('onboarding.dailyGoal.detail', { minutes: goal.minutes, xp: goal.xp })}
            selected={selected === goal.xp}
            onPress={() => setChoice(goal.xp)}
          />
        ))}
      </View>
    </Screen>
  );
}
