import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef } from 'react';
import { create } from 'zustand';

import type { Language } from '@/i18n';
import { speechChunks } from '@/lesson-engine';

export type ListenStatus = 'idle' | 'speaking' | 'noVoice';

/** Débit un peu plus lent que la normale : on apprend, on n'écoute pas la radio. */
export const SPEECH_RATE = 0.9;

/** Codes de langue passés à la voix du téléphone. */
const LOCALE: Record<Language, string> = { fr: 'fr-FR', en: 'en-US', ha: 'ha-NG' };

/**
 * Mode écoute : une fois allumé, chaque étape est lue à son ouverture, jusqu'à ce que
 * l'apprenant l'éteigne. Non persisté : il s'éteint en quittant l'app.
 */
type ListenState = {
  on: boolean;
  status: ListenStatus;
  setOn: (on: boolean) => void;
  setStatus: (status: ListenStatus) => void;
};
export const useListenStore = create<ListenState>()((set) => ({
  on: false,
  status: 'idle',
  setOn: (on) => set({ on }),
  setStatus: (status) => set({ status }),
}));

/**
 * Le téléphone a-t-il une voix dans cette langue ? `null` quand il ne sait pas dire
 * (liste vide sur certains Android) : on tente alors la lecture.
 */
export function hasVoiceFor(voices: { language: string }[], lang: Language): boolean | null {
  if (voices.length === 0) return null;
  return voices.some((v) => v.language.toLowerCase().replace('_', '-').split('-')[0] === lang);
}

/**
 * Lecture à voix haute du texte de l'étape. Arrête tout au démontage (étape suivante,
 * fermeture du lecteur). Avec le mode écoute allumé, lit dès que le texte change.
 */
export function useListen(text: string | null, lang: Language) {
  const on = useListenStore((s) => s.on);
  const setOn = useListenStore((s) => s.setOn);
  const status = useListenStore((s) => s.status);
  const setStatus = useListenStore((s) => s.setStatus);
  const run = useRef(0);

  const stop = useCallback(() => {
    run.current += 1;
    void Speech.stop();
    setStatus('idle');
  }, [setStatus]);

  const speak = useCallback(
    async (value: string) => {
      const id = ++run.current;
      await Speech.stop();
      const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
      if (id !== run.current) return;
      if (hasVoiceFor(voices, lang) === false) {
        setOn(false);
        setStatus('noVoice');
        return;
      }
      setStatus('speaking');
      const idle = () => {
        if (id === run.current) setStatus('idle');
      };
      const chunks = speechChunks(value);
      chunks.forEach((chunk, i) => {
        const last = i === chunks.length - 1;
        Speech.speak(chunk, {
          language: LOCALE[lang],
          rate: SPEECH_RATE,
          onDone: last ? idle : undefined,
          onStopped: idle,
          onError: idle,
        });
      });
    },
    [lang, setOn, setStatus],
  );

  // Mode écoute : lit le texte de l'étape dès qu'il est prêt ou qu'il change (retour, solution).
  useEffect(() => {
    if (on && text) void speak(text);
  }, [on, text, speak]);

  // Étape quittée : on se tait.
  useEffect(
    () => () => {
      run.current += 1;
      void Speech.stop();
      useListenStore.getState().setStatus('idle');
    },
    [],
  );

  const toggle = useCallback(() => {
    if (on) {
      setOn(false);
      stop();
    } else {
      setOn(true);
    }
  }, [on, setOn, stop]);

  return { on, status, toggle, stop };
}
