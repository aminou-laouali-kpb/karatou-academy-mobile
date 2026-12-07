import { Ionicons } from '@expo/vector-icons';
import * as Linking from 'expo-linking';
import * as Print from 'expo-print';
import { useLocalSearchParams } from 'expo-router';
import * as Sharing from 'expo-sharing';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, View } from 'react-native';

import { Button, Card, Screen, Text } from '@/components/ui';
import { useCertificates } from '@/features/certificates/api';
import { isTrackCertificate, verifyUrl } from '@/features/certificates/model';
import { A4_LANDSCAPE, buildCertificateHtml } from '@/features/certificates/pdf';
import { track } from '@/lib/analytics';
import { colors } from '@/theme/tokens';

/** E14 détail : le certificat, son lien de vérification public et le partage. */
export default function CertificateScreen() {
  const { t, i18n } = useTranslation();
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const { data } = useCertificates();
  const c = data?.find((x) => x.uid === uid);
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfError, setPdfError] = useState(false);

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

  const downloadPdf = async () => {
    setPdfBusy(true);
    setPdfError(false);
    try {
      const html = buildCertificateHtml(
        c,
        {
          eyebrow: t('certificates.eyebrow'),
          completed: isTrackCertificate(c) ? t('certificates.completedTrack') : t('certificates.completed'),
          issuedOn: (date) => t('certificates.issuedOn', { date }),
          expiresOn: (date) => t('certificates.expiresOn', { date }),
          uid: t('certificates.uid'),
          scanToVerify: t('certificates.pdf.scanToVerify'),
          tagline: t('certificates.pdf.tagline'),
          status: t(`certificates.status.${c.status}`),
        },
        i18n.language,
      );
      const { uri } = await Print.printToFileAsync({ html, ...A4_LANDSCAPE });
      if (!(await Sharing.isAvailableAsync())) throw new Error('sharing unavailable');
      await Sharing.shareAsync(uri, {
        mimeType: 'application/pdf',
        UTI: 'com.adobe.pdf',
        dialogTitle: c.moduleName,
      });
      track('certificate_shared', { channel: 'pdf' });
    } catch {
      setPdfError(true);
    } finally {
      setPdfBusy(false);
    }
  };

  return (
    <Screen
      back
      footer={
        <>
          {pdfError ? (
            <Text
              variant="meta"
              className="text-center text-red-700"
              accessibilityRole="alert"
              testID="certificate-pdf-error"
            >
              {t('certificates.pdf.error')}
            </Text>
          ) : null}
          <Button testID="certificate-share" label={t('certificates.share')} onPress={() => void share()} />
          <Button
            testID="certificate-pdf"
            variant="secondary"
            label={t('certificates.pdf.download')}
            loading={pdfBusy}
            disabled={pdfBusy}
            icon={<Ionicons name="document-outline" size={20} color={colors.blue[700]} />}
            onPress={() => void downloadPdf()}
          />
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
          {isTrackCertificate(c) ? t('certificates.completedTrack') : t('certificates.completed')}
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
