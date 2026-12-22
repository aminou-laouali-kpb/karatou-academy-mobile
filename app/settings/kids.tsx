import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { ParentGate } from '@/features/kids/components';
import { useKidsMode } from '@/features/kids/store';
import { track } from '@/lib/analytics';

const RULES = ['onlyKids', 'noLeague', 'noReferral', 'noLeaderboards'] as const;

/**
 * Mode Kids : ce qu'il change, l'activer, ou le quitter après un contrôle parent.
 * Le réglage reste sur cet appareil (pas encore de type de compte en base).
 */
export default function KidsModeScreen() {
  const { t } = useTranslation();
  const enabled = useKidsMode((s) => s.enabled);
  const setEnabled = useKidsMode((s) => s.setEnabled);

  const enable = () => {
    // Avant l'activation : ensuite, plus aucun événement n'est mesuré.
    track('kids_mode_enabled', { source: 'settings' });
    setEnabled(true);
  };

  const disable = () => {
    setEnabled(false);
    track('kids_mode_disabled', { source: 'settings' });
    router.back();
  };

  return (
    <Screen back>
      <View className="gap-2">
        <Text variant="h1">{t('kids.title')}</Text>
        <Text variant="body" className="text-gray-600">
          {t('kids.intro')}
        </Text>
      </View>

      <Card className="gap-2">
        {RULES.map((rule) => (
          <Text key={rule} variant="body">
            {`• ${t(`kids.rules.${rule}`)}`}
          </Text>
        ))}
        <Text variant="meta">{t('kids.deviceOnly')}</Text>
      </Card>

      {enabled ? (
        <ParentGate hint={t('kids.gate.hint')} submitLabel={t('kids.disable')} onPass={disable} />
      ) : (
        <Button testID="kids-enable" label={t('kids.enable')} onPress={enable} />
      )}
    </Screen>
  );
}
