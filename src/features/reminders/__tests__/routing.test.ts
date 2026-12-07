import { reminderRoute } from '../routing';
import { resolveReminderPrefs, useReminderSettings } from '../store';

jest.mock('@/lib/persistStorage', () => ({ mmkvJSONStorage: undefined }));

describe('reminderRoute', () => {
  it('ouvre l’accueil, la série ou un cours', () => {
    expect(reminderRoute({ url: '/home' })).toBe('/home');
    expect(reminderRoute({ url: '/streak' })).toBe('/streak');
    expect(reminderRoute({ url: '/module/outils-ia-gratuits' })).toBe('/module/outils-ia-gratuits');
  });

  it('refuse toute autre adresse', () => {
    for (const url of [
      '/settings',
      'https://exemple.com',
      '/module/',
      '/module/../settings',
      '/module/Abc',
      '/module/a/b',
      '/module/a-',
      `/module/${'a'.repeat(120)}`,
      42,
    ]) {
      expect(reminderRoute({ url })).toBeNull();
    }
    expect(reminderRoute(null)).toBeNull();
    expect(reminderRoute('x')).toBeNull();
  });
});

describe('heure libre', () => {
  it('garde une heure libre valide, ignore une heure invalide', () => {
    expect(resolveReminderPrefs({ time: '06:45' }, '19:00')).toEqual({ enabled: true, time: '06:45' });
    expect(resolveReminderPrefs({ time: '25:00' }, '07:00').time).toBe('07:00');
    useReminderSettings.getState().setTime('08:15');
    expect(useReminderSettings.getState().time).toBe('08:15');
    useReminderSettings.getState().setTime('8h');
    expect(useReminderSettings.getState().time).toBe('08:15');
    expect(useReminderSettings.getState().newCourses).toBe(true);
  });
});
