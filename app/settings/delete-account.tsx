import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Screen, Text, TextField } from '@/components/ui';
import type { AuthErrorKey } from '@/features/auth/authErrors';
import { FormError } from '@/features/auth/components';
import { deleteAccount } from '@/features/auth/service';
import { useAuth } from '@/features/auth/store';
import { ParentGate } from '@/features/kids/components';
import { useIsKidsMode } from '@/features/kids/store';
import { purgeUserQueue } from '@/features/lesson/queue';
import { useOnboarding } from '@/features/onboarding/store';
import { useIsOffline } from '@/lib/network';
import { queryClient } from '@/lib/queryClient';

/**
 * Suppression du compte dans l'app (exigence Apple et Google). En mode Kids, un parent
 * répond d'abord ; le contrôle est ici et non sur le bouton, car un lien ouvre cet écran.
 */
export default function DeleteAccountScreen() {
  const { t } = useTranslation();
  const kids = useIsKidsMode();
  const [passed, setPassed] = useState(false);
  if (!kids || passed) return <DeleteAccount />;
  return (
    <Screen back>
      <Text variant="h1">{t('deleteAccount.title')}</Text>
      <ParentGate onPass={() => setPassed(true)} />
    </Screen>
  );
}

/** Confirmation explicite : l'apprenant tape le mot demandé. */
function DeleteAccount() {
  const { t } = useTranslation();
  const offline = useIsOffline();
  const word = t('deleteAccount.word');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState<AuthErrorKey | null>(null);
  const [loading, setLoading] = useState(false);
  const confirmed = typed.trim().toUpperCase() === word.toUpperCase();

  const submit = async () => {
    setError(null);
    setLoading(true);
    // Lu avant l'appel : la suppression ferme la session.
    const userId = useAuth.getState().session?.user.id;
    const result = await deleteAccount();
    setLoading(false);
    if (!result.ok) return setError(result.error);
    // Plus rien de ce compte ne doit rester sur le téléphone.
    if (userId) purgeUserQueue(userId);
    queryClient.clear();
    useOnboarding.getState().reset();
  };

  return (
    <Screen
      back
      footer={
        <Button
          label={t('deleteAccount.submit')}
          disabled={!confirmed || offline}
          loading={loading}
          className="opacity-100"
          onPress={() => void submit()}
        />
      }
    >
      <Text variant="h1">{t('deleteAccount.title')}</Text>
      <Card className="border-red-500 bg-red-50">
        <Text variant="body" className="text-red-700">
          {t('deleteAccount.body')}
        </Text>
      </Card>
      <View className="gap-4">
        <TextField
          label={t('deleteAccount.confirmLabel', { word })}
          value={typed}
          onChangeText={setTyped}
          autoCapitalize="characters"
          autoCorrect={false}
        />
        <FormError error={offline ? 'network' : error} />
      </View>
    </Screen>
  );
}
