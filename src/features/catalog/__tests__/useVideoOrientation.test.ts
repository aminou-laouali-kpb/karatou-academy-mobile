import { act, renderHook } from '@testing-library/react-native';
import * as ScreenOrientation from 'expo-screen-orientation';
import { AppState } from 'react-native';

import { useVideoOrientation } from '../useVideoOrientation';

jest.mock('expo-screen-orientation', () => ({
  OrientationLock: { PORTRAIT_UP: 3, LANDSCAPE: 5 },
  lockAsync: jest.fn(() => Promise.resolve()),
}));
const lock = jest.mocked(ScreenOrientation.lockAsync);
const { LANDSCAPE, PORTRAIT_UP } = ScreenOrientation.OrientationLock;

beforeEach(() => jest.clearAllMocks());

it('paysage en plein écran, portrait à la sortie, rien sinon', async () => {
  const { result, unmount } = await renderHook(() => useVideoOrientation());
  await act(async () => result.current(true));
  await act(async () => result.current(false));
  expect(lock.mock.calls).toEqual([[LANDSCAPE], [PORTRAIT_UP]]);
  await unmount();
  expect(lock).toHaveBeenCalledTimes(2);
});

it('revient en portrait si le lecteur disparaît ou si l’app passe en arrière-plan', async () => {
  const listen = jest.spyOn(AppState, 'addEventListener');
  const { result, unmount } = await renderHook(() => useVideoOrientation());
  await act(async () => result.current(true));
  await act(async () => listen.mock.calls[0]![1]('background'));
  expect(lock).toHaveBeenLastCalledWith(PORTRAIT_UP);
  await act(async () => result.current(true));
  await unmount();
  expect(lock).toHaveBeenLastCalledWith(PORTRAIT_UP);
});
