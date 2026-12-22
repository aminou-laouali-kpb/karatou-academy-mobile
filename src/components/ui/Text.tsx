import { createContext, useContext } from 'react';
import { Text as RNText, type TextProps as RNTextProps } from 'react-native';

import i18n from '@/i18n';

import { cn } from './cn';

export type TextVariant =
  'display' | 'h1' | 'h2' | 'h3' | 'body-lg' | 'body' | 'label' | 'meta' | 'eyebrow' | 'mono';

const variantClass: Record<TextVariant, string> = {
  display: 'font-heading text-display text-gray-900',
  h1: 'font-heading text-h1 text-gray-900',
  h2: 'font-heading text-h2 text-gray-900',
  h3: 'font-body-semibold text-h3 text-gray-900',
  'body-lg': 'font-body text-body-lg text-gray-900',
  body: 'font-body text-body text-gray-900',
  label: 'font-body-medium text-label text-gray-900',
  meta: 'font-body text-meta text-gray-600',
  eyebrow: 'font-body-semibold text-eyebrow uppercase text-gray-600',
  mono: 'font-code text-body text-gray-900',
};

const headingVariants: TextVariant[] = ['display', 'h1', 'h2', 'h3'];

/**
 * Literata n'a pas les lettres hausa (ƙ, ɗ, ɓ, ƴ et leurs majuscules) : un titre hausa
 * mélangerait deux polices au milieu d'un mot. En hausa, les titres passent donc en
 * Inter gras, qui les a toutes (vérifié dans les fichiers .ttf). Même règle pour le zarma
 * (ɲ, ŋ, voyelles nasales).
 */
const SERIF_FREE_LANGUAGES = new Set(['ha', 'dje']);

/**
 * Langue du contenu affiché, quand elle peut différer de celle de l'interface : une leçon
 * écrite seulement en haoussa s'ouvre aussi dans une app en français.
 */
export const ContentLanguage = createContext<string | null>(null);

/**
 * Langue de l'interface, fournie une fois à la racine : chaque texte s'abonnerait sinon
 * à i18next (des centaines d'abonnements sur une longue liste).
 */
export const InterfaceLanguage = createContext<string | null>(null);

export type TextProps = RNTextProps & { variant?: TextVariant; className?: string };

/**
 * Texte typographié selon les tokens du §10.2.
 * Respecte la taille de police du système, plafonnée à ×1,3
 * pour que les mises en page tiennent sur les petits écrans.
 */
export function Text({ variant = 'body', className, maxFontSizeMultiplier = 1.3, ...props }: TextProps) {
  const interfaceLanguage = useContext(InterfaceLanguage) ?? i18n.language;
  const contentLanguage = useContext(ContentLanguage);
  // L'une ou l'autre : une leçon mêle son texte et des mots de l'interface.
  const noSerif = [interfaceLanguage, contentLanguage ?? ''].some((lang) => SERIF_FREE_LANGUAGES.has(lang));
  return (
    <RNText
      accessibilityRole={headingVariants.includes(variant) ? 'header' : undefined}
      maxFontSizeMultiplier={maxFontSizeMultiplier}
      className={cn(
        variantClass[variant],
        noSerif && variantClass[variant].includes('font-heading') && 'font-body-bold',
        className,
      )}
      {...props}
    />
  );
}
