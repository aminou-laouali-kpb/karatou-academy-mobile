import { getLocales } from 'expo-localization';

import { storage } from '@/lib/storage';

import { detectInitialLanguage } from '..';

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
});
