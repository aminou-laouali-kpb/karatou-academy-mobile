import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';
import { track } from '@/lib/analytics';

/** Carte de la leçon pilote en zarma, en tête de l'onglet Apprendre (app en zarma). */
export function ZarmaPilotCard() {
  const { t } = useTranslation();
  return (
    <Card testID="zarma-pilot-card" className="gap-3 border-blue-200 bg-blue-50">
      <View className="flex-row items-center gap-2">
        <View className="rounded-full bg-blue-500 px-2 py-0.5">
          <Text variant="meta" className="text-white">
            {t('zarmaPilot.badge')}
          </Text>
        </View>
        <Text variant="meta" className="flex-1 text-blue-700">
          {t('language.poweredBy')}
        </Text>
      </View>
      <Text variant="h3">{t('zarmaPilot.title')}</Text>
      <Text variant="body" className="text-gray-700">
        {t('zarmaPilot.body')}
      </Text>
      <Button
        testID="zarma-pilot-open"
        label={t('zarmaPilot.cta')}
        onPress={() => {
          track('zarma_pilot_opened');
          router.push('/pilot/zarma');
        }}
      />
    </Card>
  );
}
