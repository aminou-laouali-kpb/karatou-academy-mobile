import { Redirect } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Card, Screen, Text, TextField } from '@/components/ui';
import { useAuth } from '@/features/auth/store';
import { useIsKidsMode } from '@/features/kids/store';
import { useMountTime } from '@/features/catalog/whatsNew';
import { useClaimReferral, useMyReferral } from '@/features/referral/api';
import { CODE_LENGTH, canClaim, normalizeReferralCode } from '@/features/referral/model';
import { inviteUrl, shareMessage } from '@/features/share/share';
import { track } from '@/lib/analytics';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

/**
 * Parrainage : mon code à envoyer sur WhatsApp, mes filleuls, et (compte de moins de
 * 14 jours) la saisie du code reçu. L'XP est donné par la base, jamais par l'app.
 */
export default function InviteScreen() {
  // Mode Kids : pas de parrainage (le bouton est masqué ; ceci couvre les liens profonds).
  if (useIsKidsMode()) return <Redirect href="/profile" />;
  return <Invite />;
}

function Invite() {
  const { t } = useTranslation();
  const offline = useIsOffline();
  const now = useMountTime();
  const createdAt = useAuth((s) => s.session?.user.created_at);
  const mine = useMyReferral();
  const claim = useClaimReferral();
  const [code, setCode] = useState('');

  const invite = () => {
    if (!mine.data) return;
    void shareMessage(t('referral.message', { code: mine.data.code, url: inviteUrl() })).then((channel) => {
      if (channel !== 'cancelled') track('invite_shared', { channel });
    });
  };
  const outcome = claim.data;

  return (
    <Screen back>
      <View className="gap-2">
        <Text variant="h1">{t('referral.title')}</Text>
        <Text variant="body" className="text-gray-600">
          {t('referral.hint')}
        </Text>
      </View>

      <Card testID="referral-mine" className="items-center gap-3 border-gold-100 bg-gold-50 py-6">
        <Text variant="eyebrow">{t('referral.yourCode')}</Text>
        {mine.data ? (
          <Text
            testID="referral-code"
            selectable
            variant="h1"
            accessibilityLabel={t('referral.codeLabel', { code: mine.data.code.split('').join(' ') })}
            style={{ letterSpacing: 6 }}
          >
            {mine.data.code}
          </Text>
        ) : mine.isError || offline ? (
          <Text variant="meta">{offline ? t('common.offline') : t('common.error')}</Text>
        ) : (
          <ActivityIndicator color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
        )}
        {mine.data ? (
          <Text variant="meta" className="text-center">
            {t('referral.stats', { count: mine.data.invited, rewarded: mine.data.rewarded })}
          </Text>
        ) : null}
        <Button
          testID="referral-share"
          label={t('share.invite')}
          disabled={!mine.data}
          onPress={invite}
        />
      </Card>

      {canClaim(createdAt, now) ? (
        <View className="gap-3">
          <Text variant="h3">{t('referral.claimTitle')}</Text>
          {outcome === 'ok' ? (
            <Card accessibilityLiveRegion="polite">
              <Text variant="label">{t('referral.result.ok')}</Text>
            </Card>
          ) : (
            <>
              <TextField
                testID="referral-input"
                label={t('referral.claimLabel')}
                value={code}
                onChangeText={(v) => setCode(normalizeReferralCode(v))}
                autoCapitalize="characters"
                autoCorrect={false}
                autoComplete="off"
                maxLength={CODE_LENGTH}
                error={
                  outcome
                    ? t(`referral.result.${outcome}`)
                    : claim.isError
                      ? t('common.error')
                      : null
                }
              />
              <Button
                testID="referral-claim"
                variant="secondary"
                label={offline ? t('common.offline') : t('referral.claim')}
                loading={claim.isPending}
                disabled={offline || code.length !== CODE_LENGTH}
                onPress={() => claim.mutate(code)}
              />
            </>
          )}
        </View>
      ) : null}
    </Screen>
  );
}
