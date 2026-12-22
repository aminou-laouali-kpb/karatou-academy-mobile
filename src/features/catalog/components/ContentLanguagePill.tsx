import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { EmojiText } from '@/components/ui';
import { formatLocale } from '@/i18n/format';

import { moduleContentNotice } from '../localize';
import type { Module } from '../types';

/**
 * « En haoussa », « En partie en français » : ce que l'apprenant trouvera si le module n'est
 * pas (tout) écrit dans sa langue ; `null` = rien à signaler. À mettre aussi dans le libellé
 * d'accessibilité quand la pastille est dans une carte appuyable.
 */
export function useContentLanguageText(module: Pick<Module, 'lessons'> | null | undefined): string | null {
  const { t, i18n } = useTranslation();
  const notice = module ? moduleContentNotice(module, formatLocale(i18n.language)) : null;
  if (!notice) return null;
  const language = t(`languageName.${notice.language}`);
  return notice.partial ? t('catalog.contentPartlyIn', { language }) : t('catalog.contentIn', { language });
}

/** Pastille de la langue du texte d'un module (carte, accueil, en-tête du module). */
export function ContentLanguagePill({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <View testID="module-content-lang" className="self-start rounded-full bg-blue-50 px-3 py-1">
      <EmojiText emoji="🗣️" variant="meta" className="font-body-semibold text-blue-900">
        {text}
      </EmojiText>
    </View>
  );
}
