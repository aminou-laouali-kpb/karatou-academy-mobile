import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { storage } from '@/lib/storage';

import en from './locales/en.json';
import fr from './locales/fr.json';
import dje from './locales/dje.json';
import ha from './locales/ha.json';

/** Langues de contenu : cours, profil, notifications. La base n'accepte que celles-ci. */
export const SUPPORTED_LANGUAGES = ['fr', 'en', 'ha'] as const;
export type Language = (typeof SUPPORTED_LANGUAGES)[number];

/**
 * Langues d'interface en bêta : traduction partielle, le reste retombe en français.
 * Elles ne sont jamais envoyées au serveur ; les cours restent en français.
 */
export const BETA_LANGUAGES = ['dje'] as const;
export type BetaLanguage = (typeof BETA_LANGUAGES)[number];
export type UiLanguage = Language | BetaLanguage;
export const UI_LANGUAGES: readonly UiLanguage[] = [...SUPPORTED_LANGUAGES, ...BETA_LANGUAGES];

const STORAGE_KEY = 'app.language';

export function isLanguage(value: unknown): value is Language {
  return typeof value === 'string' && (SUPPORTED_LANGUAGES as readonly string[]).includes(value);
}

export function isUiLanguage(value: unknown): value is UiLanguage {
  return typeof value === 'string' && (UI_LANGUAGES as readonly string[]).includes(value);
}

export function isBetaLanguage(value: unknown): value is BetaLanguage {
  return typeof value === 'string' && (BETA_LANGUAGES as readonly string[]).includes(value);
}

/** Vrai si la langue a été choisie dans l'app ; faux si elle vient seulement du téléphone. */
export function hasSavedLanguage(): boolean {
  return isUiLanguage(storage.getString(STORAGE_KEY));
}

/** Langue enregistrée, sinon langue du téléphone si gérée (zarma compris), sinon français. */
export function detectInitialLanguage(): UiLanguage {
  const saved = storage.getString(STORAGE_KEY);
  if (isUiLanguage(saved)) return saved;
  const deviceLang = getLocales()[0]?.languageCode;
  return isUiLanguage(deviceLang) ? deviceLang : 'fr';
}

export const resources = {
  fr: { translation: fr },
  en: { translation: en },
  ha: { translation: ha },
  dje: { translation: dje },
} as const;

const i18n = createInstance();

void i18n.use(initReactI18next).init({
  resources,
  lng: detectInitialLanguage(),
  fallbackLng: 'fr',
  supportedLngs: [...UI_LANGUAGES],
  interpolation: { escapeValue: false },
  returnNull: false,
});

/** Change la langue à chaud et la mémorise. */
export async function setLanguage(lang: UiLanguage) {
  storage.set(STORAGE_KEY, lang);
  await i18n.changeLanguage(lang);
}

/** Garde la langue affichée comme si elle avait été choisie (compte créé dans cette langue). */
export function keepCurrentLanguage() {
  if (!hasSavedLanguage() && isUiLanguage(i18n.language)) storage.set(STORAGE_KEY, i18n.language);
}

export default i18n;
