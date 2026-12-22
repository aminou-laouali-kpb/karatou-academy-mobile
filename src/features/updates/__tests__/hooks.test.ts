import { useNetInfo } from '@react-native-community/netinfo';
import { renderHook } from '@testing-library/react-native';
import * as Updates from 'expo-updates';
import { AppState } from 'react-native';

import { useOtaUpdates } from '../hooks';

jest.mock('expo-updates', () => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
}));

const network = (isInternetReachable: boolean | null) =>
  jest.mocked(useNetInfo).mockReturnValue({ type: 'wifi', isConnected: true, isInternetReachable } as never);

const globals = globalThis as { __DEV__?: boolean };

describe('useOtaUpdates', () => {
  beforeEach(() => {
    globals.__DEV__ = false;
    AppState.currentState = 'active';
    jest.mocked(Updates.checkForUpdateAsync).mockReset();
  });
  afterEach(() => {
    globals.__DEV__ = true;
  });

  it('une vérification ratée est refaite sans attendre six heures ; une réussie, non', async () => {
    jest.mocked(Updates.checkForUpdateAsync).mockRejectedValueOnce(new Error('portail captif'));
    network(null);
    const { rerender } = await renderHook(() => useOtaUpdates());
    expect(Updates.checkForUpdateAsync).toHaveBeenCalledTimes(1);

    jest.mocked(Updates.checkForUpdateAsync).mockResolvedValue({ isAvailable: false } as never);
    network(true);
    await rerender({});
    expect(Updates.checkForUpdateAsync).toHaveBeenCalledTimes(2);

    network(null);
    await rerender({});
    network(true);
    await rerender({});
    expect(Updates.checkForUpdateAsync).toHaveBeenCalledTimes(2);
  });

  it('ne vérifie pas sur un Wi-Fi sans Internet', async () => {
    network(false);
    await renderHook(() => useOtaUpdates());
    expect(Updates.checkForUpdateAsync).not.toHaveBeenCalled();
  });
});
