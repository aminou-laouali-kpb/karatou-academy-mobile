import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, View } from 'react-native';

import { PendingState } from '@/components/PendingState';
import { Button, Card, Screen, Text } from '@/components/ui';
import { useCertificates } from '@/features/certificates/api';
import type { Certificate } from '@/features/certificates/model';
import { formatCertificateDate } from '@/features/certificates/pdf';
import { useCertificateTitle } from '@/features/certificates/title';
import { colors } from '@/theme/tokens';

export { PageError as ErrorBoundary } from '@/components/ErrorScreen';

/** E14 Certificats : un par module terminé, actif ou expiré. */
export default function CertificatesScreen() {
  const { t } = useTranslation();
  const certificates = useCertificates();
  const titleOf = useCertificateTitle();
  const { data } = certificates;

  return (
    <Screen back>
      <Text variant="h1">{t('certificates.title')}</Text>
      {!data ? (
        <PendingState query={certificates} />
      ) : data.length === 0 ? (
        <Card className="items-center gap-3" testID="certificates-empty">
          <Ionicons name="ribbon-outline" size={48} color={colors.gray[400]} />
          <Text variant="body" className="text-center text-gray-600">
            {t('certificates.empty')}
          </Text>
          <Button variant="secondary" label={t('home.explore')} onPress={() => router.push('/learn')} />
        </Card>
      ) : (
        <View className="gap-3" testID="certificates-list">
          {data.map((c) => (
            <CertificateRow key={c.uid} certificate={c} title={titleOf(c)} />
          ))}
        </View>
      )}
    </Screen>
  );
}

function CertificateRow({ certificate: c, title }: { certificate: Certificate; title: string }) {
  const { t, i18n } = useTranslation();
  const active = c.status === 'active';
  const date = formatCertificateDate(c.issuedAt, i18n.language, 'medium');
  return (
    <Pressable
      testID={`certificate-${c.uid}`}
      accessibilityRole="button"
      accessibilityLabel={`${title}. ${t(`certificates.status.${c.status}`)}. ${t('certificates.issuedOn', { date })}`}
      onPress={() => router.push({ pathname: '/certificates/[uid]', params: { uid: c.uid } })}
    >
      <Card className="flex-row items-center gap-3">
        <Ionicons name="ribbon" size={36} color={active ? colors.gold[500] : colors.gray[400]} />
        <View className="flex-1 gap-1">
          <Text variant="h3">{title}</Text>
          <Text variant="meta">{t('certificates.issuedOn', { date })}</Text>
          <Text variant="meta" className={active ? 'text-emerald-700' : 'text-red-700'}>
            {t(`certificates.status.${c.status}`)}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.gray[400]} />
      </Card>
    </Pressable>
  );
}
