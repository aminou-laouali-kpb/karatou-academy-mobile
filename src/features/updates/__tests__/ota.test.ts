import * as Updates from 'expo-updates';

import { CHECK_EVERY_MS, fetchUpdateIfAny, MOBILE_CHECK_EVERY_MS, updateMode } from '../ota';

jest.mock('expo-updates', () => ({
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
}));

const NOW = 1_000_000_000;

describe('mises à jour à distance', () => {
  const base = { enabled: true, connectionType: 'wifi', lastCheck: null, lastMobileCheck: null, now: NOW };

  it('en Wi-Fi : télécharge, au plus toutes les six heures', () => {
    expect(updateMode(base)).toBe('download');
    expect(updateMode({ ...base, enabled: false })).toBeNull();
    // Portail captif : Wi-Fi sans Internet. Joignabilité inconnue : on essaie.
    expect(updateMode({ ...base, internetReachable: false })).toBeNull();
    expect(updateMode({ ...base, internetReachable: null })).toBe('download');
    expect(updateMode({ ...base, lastCheck: NOW - CHECK_EVERY_MS + 1 })).toBeNull();
    expect(updateMode({ ...base, lastCheck: NOW - CHECK_EVERY_MS })).toBe('download');
  });

  it('en données mobiles : propose seulement, une fois par jour', () => {
    const mobile = { ...base, connectionType: 'cellular' };
    expect(updateMode(mobile)).toBe('ask');
    expect(updateMode({ ...mobile, lastMobileCheck: NOW - MOBILE_CHECK_EVERY_MS + 1 })).toBeNull();
    expect(updateMode({ ...mobile, lastMobileCheck: NOW - MOBILE_CHECK_EVERY_MS })).toBe('ask');
    expect(updateMode({ ...mobile, internetReachable: false })).toBeNull();
    // Hors ligne, ou réseau pas encore connu : rien.
    for (const connectionType of [null, 'none', 'unknown'])
      expect(updateMode({ ...base, connectionType })).toBeNull();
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
