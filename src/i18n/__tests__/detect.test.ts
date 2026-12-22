import { getLocales } from 'expo-localization';

import { storage } from '@/lib/storage';

import i18n, { detectInitialLanguage, hasSavedLanguage, keepCurrentLanguage, setLanguage } from '..';

// L'app lit la langue du téléphone dès son chargement : le faux module répond tout de suite.
jest.mock('expo-localization', () => ({ getLocales: jest.fn(() => [{ languageCode: 'fr' }]) }));

const phone = (languageCode: string | null) =>
  jest.mocked(getLocales).mockReturnValue([{ languageCode }] as unknown as ReturnType<typeof getLocales>);

describe('langue de départ de l’app', () => {
  beforeEach(() => void storage.remove('app.language'));

  it('suit la langue du téléphone quand l’app la gère, zarma compris', () => {
    phone('ha');
    expect(detectInitialLanguage()).toBe('ha');
    phone('en');
    expect(detectInitialLanguage()).toBe('en');
    phone('dje');
    expect(detectInitialLanguage()).toBe('dje');
  });

  it('retombe sur le français pour une langue non gérée ou inconnue', () => {
    phone('de');
    expect(detectInitialLanguage()).toBe('fr');
    phone(null);
    expect(detectInitialLanguage()).toBe('fr');
  });

  it('garde la langue choisie dans l’app plutôt que celle du téléphone', () => {
    phone('en');
    storage.set('app.language', 'ha');
    expect(detectInitialLanguage()).toBe('ha');
  });

  it('distingue une langue choisie d’une langue seulement détectée', async () => {
    phone('ha');
    await i18n.changeLanguage(detectInitialLanguage());
    expect(hasSavedLanguage()).toBe(false);

    // Compte créé dans la langue détectée : elle compte alors comme un choix.
    keepCurrentLanguage();
    expect(storage.getString('app.language')).toBe('ha');
    await setLanguage('dje');
    keepCurrentLanguage();
    expect(storage.getString('app.language')).toBe('dje');
    await i18n.changeLanguage('fr');
  });
});
