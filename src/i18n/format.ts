import { isLanguage, type Language } from './index';
import ha from './locales/ha.json';

/**
 * Locale des dates et des nombres pour une langue d'interface. Le zarma (bêta) n'a pas de
 * locale connue des téléphones et ses textes retombent en français : ses dates aussi.
 */
export function formatLocale(uiLanguage: string): Language {
  return isLanguage(uiLanguage) ? uiLanguage : 'fr';
}

const HAUSA_MONTHS = ha.streak.months.split(',');

/**
 * Date (sans l'heure) dans la langue de l'app ; une date illisible est rendue telle quelle.
 * `utc` : pour les dates de document (certificats), identiques partout quel que soit le fuseau.
 */
export function formatDate(
  iso: string,
  uiLanguage: string,
  { dateStyle = 'long', utc = false }: { dateStyle?: 'medium' | 'long'; utc?: boolean } = {},
): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  const locale = formatLocale(uiLanguage);
  // Intl ne connaît pas toujours le haoussa sur Android (repli dans la langue du téléphone) :
  // on prend les noms de mois de l'app.
  if (locale === 'ha') {
    const [day, month, year] = utc
      ? [date.getUTCDate(), date.getUTCMonth(), date.getUTCFullYear()]
      : [date.getDate(), date.getMonth(), date.getFullYear()];
    return `${day} ${HAUSA_MONTHS[month]} ${year}`;
  }
  try {
    return date.toLocaleDateString(locale, { dateStyle, ...(utc ? { timeZone: 'UTC' } : {}) });
  } catch {
    return date.toISOString().slice(0, 10);
  }
}
