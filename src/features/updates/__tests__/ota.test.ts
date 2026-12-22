import * as Updates from 'expo-updates';

import { CHECK_EVERY_MS, fetchUpdateIfAny, shouldCheck } from '../ota';

jest.mock('expo-updates', () => ({
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
}));

const NOW = 1_000_000_000;

describe('mises à jour à distance', () => {
  it('ne vérifie qu’en Wi-Fi, au plus toutes les six heures', () => {
    const base = { enabled: true, connectionType: 'wifi', lastCheck: null, now: NOW };
    expect(shouldCheck(base)).toBe(true);
    expect(shouldCheck({ ...base, connectionType: 'cellular' })).toBe(false);
    expect(shouldCheck({ ...base, connectionType: null })).toBe(false);
    expect(shouldCheck({ ...base, enabled: false })).toBe(false);
    // Portail captif : Wi-Fi sans Internet. Joignabilité inconnue : on essaie.
    expect(shouldCheck({ ...base, internetReachable: false })).toBe(false);
    expect(shouldCheck({ ...base, internetReachable: null })).toBe(true);
    expect(shouldCheck({ ...base, lastCheck: NOW - CHECK_EVERY_MS + 1 })).toBe(false);
    expect(shouldCheck({ ...base, lastCheck: NOW - CHECK_EVERY_MS })).toBe(true);
  });

  it('télécharge la version disponible sans redémarrer l’app', async () => {
    jest.mocked(Updates.checkForUpdateAsync).mockResolvedValueOnce({ isAvailable: false } as never);
    await expect(fetchUpdateIfAny()).resolves.toBe(false);
    expect(Updates.fetchUpdateAsync).not.toHaveBeenCalled();

    jest.mocked(Updates.checkForUpdateAsync).mockResolvedValueOnce({ isAvailable: true } as never);
    jest.mocked(Updates.fetchUpdateAsync).mockResolvedValueOnce({ isNew: true } as never);
    await expect(fetchUpdateIfAny()).resolves.toBe(true);
  });
});
