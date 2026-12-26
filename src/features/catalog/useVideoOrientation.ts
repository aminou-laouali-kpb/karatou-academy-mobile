import * as ScreenOrientation from 'expo-screen-orientation';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';

const { OrientationLock } = ScreenOrientation;
// Refus possible (fenêtre redimensionnable, iOS 27) : la vidéo reste lisible, on n'interrompt rien.
const lock = (value: ScreenOrientation.OrientationLock) =>
  void ScreenOrientation.lockAsync(value).catch(() => undefined);

/**
 * Paysage pendant le plein écran d'une vidéo, portrait partout ailleurs : l'app est
 * verrouillée en portrait (`app.json`). On revient en portrait à la sortie, si le
 * lecteur disparaît, et quand l'app passe en arrière-plan.
 */
export function useVideoOrientation() {
  const landscape = useRef(false);

  const onFullScreenChange = useCallback((fullScreen: boolean) => {
    if (landscape.current === fullScreen) return;
    landscape.current = fullScreen;
    lock(fullScreen ? OrientationLock.LANDSCAPE : OrientationLock.PORTRAIT_UP);
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'background') onFullScreenChange(false);
    });
    return () => {
      sub.remove();
      onFullScreenChange(false);
    };
  }, [onFullScreenChange]);

  return onFullScreenChange;
}
