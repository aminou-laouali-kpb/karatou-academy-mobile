import { router } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Screen, Text, TextField } from '@/components/ui';
import { isCorrectAnswer, makeChallenge } from '@/features/kids/parentGate';
import { useKidsMode } from '@/features/kids/store';
import { track } from '@/lib/analytics';

const RULES = ['noLeague', 'noReferral', 'noLeaderboards'] as const;

/**
 * Mode Kids : ce qu'il change, l'activer, ou le quitter après un contrôle parent.
 * Le réglage reste sur cet appareil (pas encore de type de compte en base).
 */
export default function KidsModeScreen() {
  const { t } = useTranslation();
  const enabled = useKidsMode((s) => s.enabled);
  const setEnabled = useKidsMode((s) => s.setEnabled);
  const [challenge, setChallenge] = useState(() => makeChallenge());
  const [answer, setAnswer] = useState('');
  const [error, setError] = useState(false);

  const enable = () => {
    setEnabled(true);
    track('kids_mode_enabled', { source: 'settings' });
  };

  const disable = () => {
    if (!isCorrectAnswer(challenge, answer)) {
      setError(true);
      setAnswer('');
      setChallenge(makeChallenge());
      return;
    }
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
        <Card testID="kids-parent-gate" className="gap-3">
          <Text variant="h3">{t('kids.gate.title')}</Text>
          <Text variant="body" className="text-gray-600">
            {t('kids.gate.hint')}
          </Text>
          <TextField
            testID="kids-gate-input"
            label={t('kids.gate.question', { a: challenge.a, b: challenge.b })}
            value={answer}
            onChangeText={(value) => {
              setAnswer(value);
              setError(false);
            }}
            keyboardType="number-pad"
            maxLength={4}
            error={error ? t('kids.gate.wrong') : null}
          />
          <Button
            testID="kids-disable"
            variant="secondary"
            label={t('kids.disable')}
            disabled={answer.trim() === ''}
            onPress={disable}
          />
        </Card>
      ) : (
        <Button testID="kids-enable" label={t('kids.enable')} onPress={enable} />
      )}
    </Screen>
  );
}
