import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Text } from '@/components/ui';

import { useUpdateOffer } from '../store';

/** Accueil : mise à jour trouvée en données mobiles. Rien n'est téléchargé sans accord. */
export function UpdateCard() {
  const { t } = useTranslation();
  const { offered, status, install, dismiss } = useUpdateOffer();
  if (!offered) return null;
  const installing = status === 'installing';
  return (
    <Card testID="update-card" className="gap-3 border-blue-200 bg-blue-50">
      <View className="gap-1">
        <Text variant="label">{t('updates.title')}</Text>
        <Text variant="meta">{t('updates.body')}</Text>
      </View>
      {status === 'error' ? (
        <Text variant="meta" className="text-red-700" accessibilityLiveRegion="polite">
          {t('updates.error')}
        </Text>
      ) : null}
      <Button
        testID="update-install"
        label={t('updates.install')}
        loading={installing}
        onPress={() => void install()}
      />
      {installing ? null : (
        <Button testID="update-later" variant="ghost" label={t('updates.later')} onPress={dismiss} />
      )}
    </Card>
  );
}
