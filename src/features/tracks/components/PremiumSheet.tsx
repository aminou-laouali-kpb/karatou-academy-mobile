import type { BottomSheetModal } from '@gorhom/bottom-sheet';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Button, Sheet, Text } from '@/components/ui';
import { formatLocale } from '@/i18n/format';

import type { Track } from '../model';

/** Prix lisible : « 5 000 FCFA » pour le franc CFA, sinon montant + devise. */
export function formatTrackPrice(price: NonNullable<Track['price']>, uiLanguage: string): string {
  const amount = price.amount.toLocaleString(formatLocale(uiLanguage));
  return price.currency === 'XOF' ? `${amount} FCFA` : `${amount} ${price.currency}`;
}

/**
 * Feuille d'une étape Premium. Pendant la bêta, rien n'est verrouillé : on annonce l'offre
 * et on laisse continuer, ou saisir un code partenaire / une bourse.
 */
export const PremiumSheet = forwardRef<
  BottomSheetModal,
  { track: Track; onContinue: () => void; onRedeem: () => void }
>(function PremiumSheet({ track, onContinue, onRedeem }, ref) {
  const { t, i18n } = useTranslation();
  return (
    <Sheet ref={ref}>
      <View className="gap-2">
        <Text variant="eyebrow">{t('tracks.offer.premium')}</Text>
        <Text variant="h2">{t('tracks.offer.sheetTitle')}</Text>
        <Text variant="body" className="text-gray-700">
          {t('tracks.offer.sheetBody')}
        </Text>
        {track.price ? (
          <Text variant="label">
            {t('tracks.offer.sheetPrice', { price: formatTrackPrice(track.price, i18n.language) })}
          </Text>
        ) : null}
      </View>
      <Button testID="premium-continue" label={t('tracks.offer.continue')} onPress={onContinue} />
      <Button
        testID="premium-redeem"
        variant="secondary"
        label={t('tracks.offer.haveCode')}
        onPress={onRedeem}
      />
    </Sheet>
  );
});
