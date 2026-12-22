import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Screen, Text } from '@/components/ui';

/** Lien inconnu, périmé ou mal formé : un message dans la langue de l'app et une sortie. */
export default function NotFoundScreen() {
  const { t } = useTranslation();
  return (
    <Screen
      footer={
        <Button testID="not-found-home" label={t('notFound.action')} onPress={() => router.replace('/')} />
      }
    >
      <View className="items-center gap-4 pt-16">
        <Text variant="display" accessibilityElementsHidden importantForAccessibility="no">
          🧭
        </Text>
        <Text variant="h1" className="text-center">
          {t('notFound.title')}
        </Text>
        <Text variant="body-lg" className="text-center text-gray-700">
          {t('notFound.body')}
        </Text>
      </View>
    </Screen>
  );
}
