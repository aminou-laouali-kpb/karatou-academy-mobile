import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Card, Screen, Text, TextField } from '@/components/ui';
import { useRedeemScholarship } from '@/features/scholarship/api';
import { isSuccess, normalizeCode } from '@/features/scholarship/model';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

/** E18 Code de bourse : saisie, ou code reçu par lien `karatou://redeem/CODE`. */
export default function ScholarshipScreen() {
  const { t } = useTranslation();
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState(() => normalizeCode(params.code ?? ''));
  const offline = useIsOffline();
  const redeem = useRedeemScholarship();
  const result = redeem.data;
  const success = result ? isSuccess(result.outcome) : false;

  return (
    <Screen
      back
      footer={
        success ? (
          <Button
            testID="scholarship-done"
            label={t('scholarship.start')}
            onPress={() => router.replace('/learn')}
          />
        ) : (
          <Button
            testID="scholarship-submit"
            label={t('scholarship.submit')}
            loading={redeem.isPending}
            disabled={offline || normalizeCode(code).length < 4}
            onPress={() => redeem.mutate(code)}
          />
        )
      }
    >
      <View className="gap-2">
        <Text variant="h1">{t('scholarship.title')}</Text>
        <Text variant="body" className="text-gray-600">
          {offline ? t('scholarship.offline') : t('scholarship.hint')}
        </Text>
      </View>

      {!success ? (
        <View className="gap-3">
          <TextField
            testID="scholarship-code"
            label={t('scholarship.label')}
            value={code}
            onChangeText={(v) => setCode(normalizeCode(v))}
            autoCapitalize="characters"
            autoCorrect={false}
            autoComplete="off"
            returnKeyType="go"
            onSubmitEditing={() => !offline && redeem.mutate(code)}
            error={
              result && !success
                ? t(`scholarship.result.${result.outcome}`)
                : redeem.isError
                  ? t('common.error')
                  : null
            }
          />
          {/* Dit avant de valider : l'apprenant sait à qui il ouvre ses résultats. */}
          <Text variant="meta">{t('scholarship.privacy')}</Text>
        </View>
      ) : null}

      {result && success ? (
        <Card className="items-center gap-3" accessibilityLiveRegion="polite">
          <Ionicons name="school" size={48} color={colors.gold[500]} />
          <Text variant="h2" className="text-center">
            {t(`scholarship.result.${result.outcome}`)}
          </Text>
          {result.organizationName ? (
            <Text variant="body" className="text-center text-gray-600">
              {t('scholarship.sponsor', { name: result.organizationName })}
            </Text>
          ) : null}
        </Card>
      ) : null}
    </Screen>
  );
}
