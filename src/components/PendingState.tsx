import { useTranslation } from 'react-i18next';
import { ActivityIndicator } from 'react-native';

import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

import { Button, Card, Text } from './ui';

/** Ce qu'il faut savoir d'une requête (un résultat de useQuery convient tel quel). */
export type PendingQuery = {
  isPending: boolean;
  isPaused?: boolean;
  refetch: () => unknown;
};

/**
 * Ce que montre un écran tant qu'il n'a aucune donnée : attente, hors ligne, ou erreur avec
 * « Réessayer ». À afficher quand `query.data` est absent.
 * Hors ligne sans cache, la requête reste en attente mais en pause : on le dit au lieu de
 * laisser tourner l'indicateur sans fin (elle repart seule au retour du réseau).
 */
export function PendingState({ query }: { query: PendingQuery }) {
  const { t } = useTranslation();
  const offline = useIsOffline();

  if (query.isPending && (query.isPaused || offline)) {
    return (
      <Text variant="body" className="text-center text-gray-600" testID="pending-offline">
        {t('common.offlineEmpty')}
      </Text>
    );
  }
  if (query.isPending) {
    return (
      <ActivityIndicator size="large" color={colors.blue[500]} accessibilityLabel={t('common.loading')} />
    );
  }
  return (
    <Card className="gap-3">
      <Text variant="body">{t('common.error')}</Text>
      <Button variant="secondary" label={t('common.retry')} onPress={() => void query.refetch()} />
    </Card>
  );
}
