import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { PendingState } from '@/components/PendingState';
import { Button, Card, Text } from '@/components/ui';
import { issueTrackCertificate } from '@/features/certificates/api';
import { useCertificateClaim } from '@/features/certificates/claim';
import { trackCertificateKey } from '@/features/certificates/model';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

import { trackCertificateState, type Track } from '../model';

/** Fin de parcours : obtenir (ou revoir) le certificat du parcours, vérifiable par QR code. */
export function TrackCertificateCard({ track }: { track: Track }) {
  const { t } = useTranslation();
  const offline = useIsOffline();
  const { certificates, existing, busy, error, claim } = useCertificateClaim(
    trackCertificateKey(track.slug),
    (userId) => issueTrackCertificate(track.slug, userId),
  );
  const state = trackCertificateState(track, Boolean(existing));
  // Tant que la liste des certificats n'est pas lue, on ne sait pas s'il est déjà délivré :
  // pas de bouton « Obtenir » (ni de « ton certificat t'attend »).
  const unknown = state === 'ready' && !certificates.data;

  return (
    <Card testID="track-certificate" className="gap-3 border-gold-100 bg-gold-50">
      <View className="flex-row items-center gap-3">
        <Ionicons
          name="ribbon"
          size={32}
          color={state === 'locked' ? colors.gray[400] : colors.gold[500]}
          importantForAccessibility="no"
        />
        <View className="flex-1 gap-1">
          <Text variant="label">{t('tracks.certificate.title')}</Text>
          {unknown ? null : <Text variant="meta">{t(`tracks.certificate.${state}`)}</Text>}
        </View>
      </View>
      {state === 'earned' ? (
        <Button
          testID="track-certificate-view"
          variant="secondary"
          label={t('certificates.view')}
          onPress={() => void claim()}
        />
      ) : null}
      {unknown ? <PendingState query={certificates} /> : null}
      {state === 'ready' && !unknown ? (
        <Button
          testID="track-certificate-claim"
          label={offline ? t('common.offline') : t('tracks.certificate.claim')}
          disabled={offline}
          loading={busy}
          onPress={() => void claim()}
        />
      ) : null}
      {error ? (
        <Text variant="meta" className="text-red-700" accessibilityLiveRegion="polite">
          {t(error === 'syncFirst' ? 'tracks.certificate.syncFirst' : 'common.error')}
        </Text>
      ) : null}
    </Card>
  );
}
