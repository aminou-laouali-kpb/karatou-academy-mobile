import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { useCertificates } from '@/features/certificates/api';
import { verifyUrl } from '@/features/certificates/model';
import { track } from '@/lib/analytics';
import { colors } from '@/theme/tokens';

/** E14 détail : le certificat, son lien de vérification public et le partage. */
export default function CertificateScreen() {
  const { t, i18n } = useTranslation();
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const { data } = useCertificates();
  const c = data?.find((x) => x.uid === uid);

  if (!c) {
    return (
      <Screen back>
        <Text variant="body">{t('common.error')}</Text>
      </Screen>
    );
  }

  const url = verifyUrl(c.uid);
  const active = c.status === 'active';
  const fmt = (iso: string) => new Date(iso).toLocaleDateString(i18n.language, { dateStyle: 'long' });

  const share = async () => {
    const result = await Share.share({
      message: t('certificates.shareMessage', { module: c.moduleName, url }),
      url,
    });
    if (result.action === Share.sharedAction) {
      track('certificate_shared', { channel: result.activityType ?? 'unknown' });
    }
  };

  return (
    <Screen
      back
      footer={
        <>
          <Button testID="certificate-share" label={t('certificates.share')} onPress={() => void share()} />
          <Button
            variant="secondary"
            label={t('certificates.openVerify')}
            onPress={() => void Linking.openURL(url)}
          />
        </>
      }
    >
      <Card className="items-center gap-3 border-2 border-gold-500 py-8">
        <Ionicons name="ribbon" size={64} color={active ? colors.gold[500] : colors.gray[400]} />
        <Text variant="eyebrow">{t('certificates.eyebrow')}</Text>
        <Text variant="h2" className="text-center">
          {c.userName}
        </Text>
        <Text variant="body" className="text-center text-gray-600">
          {t('certificates.completed')}
        </Text>
        <Text variant="h3" className="text-center">
          {c.moduleName}
        </Text>
        <Text variant="meta">{t('certificates.issuedOn', { date: fmt(c.issuedAt) })}</Text>
        {c.expiresAt ? (
          <Text variant="meta">{t('certificates.expiresOn', { date: fmt(c.expiresAt) })}</Text>
        ) : null}
        <Text variant="meta" className={active ? 'text-emerald-700' : 'text-red-700'}>
          {t(`certificates.status.${c.status}`)}
        </Text>
      </Card>
      <View className="gap-1">
        <Text variant="eyebrow">{t('certificates.uid')}</Text>
        <Text selectable className="font-code text-base text-gray-900" testID="certificate-uid">
          {c.uid}
        </Text>
        <Text variant="meta" selectable>
          {url}
        </Text>
      </View>
    </Screen>
  );
}
