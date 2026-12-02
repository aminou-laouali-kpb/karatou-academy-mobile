import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Button, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/store';
import { retrySyncNow, useIsSyncing, usePendingItems } from '@/features/lesson/queue';
import { useIsOffline } from '@/lib/network';
import { colors } from '@/theme/tokens';

/**
 * Indicateur de synchronisation (S8) : nombre d'éléments de progression
 * (leçons, révisions) encore sur le téléphone, envoi en cours, bouton
 * « Réessayer maintenant » en ligne. Une fois tout envoyé : « Tout est
 * synchronisé » — toujours si `showSynced`, sinon juste après une synchronisation.
 */
export function SyncStatus({ showSynced = false }: { showSynced?: boolean }) {
  const { t } = useTranslation();
  const userId = useAuth((s) => s.session?.user.id);
  const pending = usePendingItems().filter((item) => item.userId === userId).length;
  const syncing = useIsSyncing();
  const offline = useIsOffline();

  // « Synchronisé » s'affiche après un envoi réussi, même là où il est discret par défaut.
  const previous = useRef(pending);
  const [justSynced, setJustSynced] = useState(false);
  useEffect(() => {
    if (previous.current > 0 && pending === 0) setJustSynced(true);
    previous.current = pending;
  }, [pending]);

  if (pending === 0) {
    if (!showSynced && !justSynced) return null;
    return (
      <View
        testID="sync-status-synced"
        className="flex-row items-center gap-2 self-start rounded-full bg-emerald-50 px-3 py-1.5"
        accessibilityLiveRegion="polite"
      >
        <Ionicons name="cloud-done-outline" size={16} color={colors.emerald[700]} />
        <Text variant="meta" className="text-emerald-700">
          {t('sync.synced')}
        </Text>
      </View>
    );
  }

  return (
    <View
      testID="sync-status-pending"
      className="gap-2 rounded-md bg-orange-50 px-3 py-2"
      accessibilityLiveRegion="polite"
    >
      <View className="flex-row items-center gap-2">
        {syncing ? (
          <ActivityIndicator size="small" color={colors.orange[700]} />
        ) : (
          <Ionicons name="cloud-upload-outline" size={18} color={colors.orange[700]} />
        )}
        <Text variant="label" className="flex-1 text-orange-700">
          {t('sync.pending', { count: pending })}
        </Text>
      </View>
      {syncing ? (
        <Text variant="meta">{t('sync.syncing')}</Text>
      ) : offline ? (
        <Text variant="meta">{t('sync.waitingNetwork')}</Text>
      ) : (
        <Button
          testID="sync-retry"
          variant="secondary"
          label={t('sync.retry')}
          onPress={() => void retrySyncNow()}
        />
      )}
    </View>
  );
}
