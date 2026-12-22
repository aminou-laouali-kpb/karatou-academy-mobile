import { formatDate, formatLocale } from '../format';

describe('locale des dates et des nombres', () => {
  it('garde les langues de contenu et rabat le zarma (bêta) sur le français', () => {
    expect(['fr', 'en', 'ha', 'dje', 'xx'].map(formatLocale)).toEqual(['fr', 'en', 'ha', 'fr', 'fr']);
  });

  it('écrit la date dans la langue de l’app', () => {
    const utc = { utc: true };
    expect(formatDate('2026-01-10T00:00:00Z', 'fr', utc)).toBe('10 janvier 2026');
    expect(formatDate('2026-01-10T00:00:00Z', 'en', utc)).toBe('January 10, 2026');
    expect(formatDate('2026-01-10T00:00:00Z', 'dje', utc)).toBe('10 janvier 2026');
    // Le haoussa ne dépend pas d'Intl : mois traduits par l'app.
    expect(formatDate('2026-01-10T00:00:00Z', 'ha', utc)).toBe('10 Janairu 2026');
  });

  it('avec utc, le jour ne dépend pas du fuseau du téléphone', () => {
    expect(formatDate('2026-01-10T23:59:59Z', 'fr', { utc: true })).toBe('10 janvier 2026');
    expect(formatDate('2026-01-10T00:00:01Z', 'ha', { utc: true })).toBe('10 Janairu 2026');
  });

  it('rend telle quelle une date illisible', () => {
    expect(formatDate('pas une date', 'fr')).toBe('pas une date');
  });
});
