import { useNetInfo } from '@react-native-community/netinfo';
import { renderHook, waitFor } from '@testing-library/react-native';
import * as Updates from 'expo-updates';
import { AppState } from 'react-native';

import { useOtaUpdates } from '../hooks';
import { rememberMobileCheck, useUpdateOffer } from '../store';

jest.mock('expo-updates', () => ({
  isEnabled: true,
  checkForUpdateAsync: jest.fn(),
  fetchUpdateAsync: jest.fn(),
}));

const network = (isInternetReachable: boolean | null, type = 'wifi') =>
  jest.mocked(useNetInfo).mockReturnValue({ type, isConnected: true, isInternetReachable } as never);

const globals = globalThis as { __DEV__?: boolean };

describe('useOtaUpdates', () => {
  beforeEach(() => {
    globals.__DEV__ = false;
    AppState.currentState = 'active';
    jest.mocked(Updates.checkForUpdateAsync).mockReset();
    jest.mocked(Updates.fetchUpdateAsync).mockReset();
    rememberMobileCheck(null);
    useUpdateOffer.setState({ offered: false, status: 'idle' });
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

  it('en données mobiles : propose la mise à jour sans la télécharger, puis attend le lendemain', async () => {
    jest.mocked(Updates.checkForUpdateAsync).mockResolvedValue({ isAvailable: true } as never);
    network(true, 'cellular');
    const first = await renderHook(() => useOtaUpdates());
    await waitFor(() => expect(useUpdateOffer.getState().offered).toBe(true));
    expect(Updates.fetchUpdateAsync).not.toHaveBeenCalled();

    // App relancée le même jour : la date de vérification est gardée sur le téléphone.
    await first.unmount();
    await renderHook(() => useOtaUpdates());
    expect(Updates.checkForUpdateAsync).toHaveBeenCalledTimes(1);
  });

  it('une mise à jour prise ensuite en Wi-Fi n’est plus proposée', async () => {
    useUpdateOffer.getState().offer();
    jest.mocked(Updates.checkForUpdateAsync).mockResolvedValue({ isAvailable: true } as never);
    jest.mocked(Updates.fetchUpdateAsync).mockResolvedValue({ isNew: true } as never);
    network(true);
    await renderHook(() => useOtaUpdates());
    await waitFor(() => expect(useUpdateOffer.getState().offered).toBe(false));
  });

  it('ne vérifie pas sur un Wi-Fi sans Internet', async () => {
    network(false);
    await renderHook(() => useOtaUpdates());
    expect(Updates.checkForUpdateAsync).not.toHaveBeenCalled();
  });
});
