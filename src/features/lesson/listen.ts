import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef } from 'react';
import { create } from 'zustand';

import { isLanguage, type Language, type UiLanguage } from '@/i18n';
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
export function hasVoiceFor(voices: { language: string }[], lang: UiLanguage): boolean | null {
  // Zarma (bêta) : aucun téléphone n'a de voix, on ne tente jamais la lecture.
  if (!isLanguage(lang)) return false;
  if (voices.length === 0) return null;
  return voices.some((v) => v.language.toLowerCase().replace('_', '-').split('-')[0] === lang);
}

/** Joue les enregistrements l'un après l'autre ; `stop()` coupe et libère le lecteur. */
function playClips(urls: string[], onEnd: () => void) {
  let current: AudioPlayer | null = null;
  let stopped = false;
  const release = () => {
    current?.remove();
    current = null;
  };
  const playAt = (i: number) => {
    if (stopped) return;
    release();
    if (i >= urls.length) return onEnd();
    const player = createAudioPlayer({ uri: urls[i] });
    current = player;
    player.addListener('playbackStatusUpdate', (status) => {
      if (status.didJustFinish) playAt(i + 1);
    });
    player.play();
  };
  void setAudioModeAsync({ playsInSilentMode: true }).finally(() => playAt(0));
  return () => {
    stopped = true;
    release();
  };
}

/**
 * Lecture à voix haute de l'étape : les enregistrements s'il y en a (`urls`), sinon la
 * voix du téléphone (`text`). `waiting` : la liste des enregistrements arrive encore.
 * Arrête tout au démontage (étape suivante, fermeture du lecteur). Avec le mode écoute
 * allumé, lit dès que le contenu change (retour après réponse, solution révélée).
 */
export function useListen({
  text,
  urls,
  waiting = false,
  lang,
}: {
  text: string | null;
  urls: string[] | null;
  waiting?: boolean;
  lang: UiLanguage;
}) {
  const on = useListenStore((s) => s.on);
  const setOn = useListenStore((s) => s.setOn);
  const status = useListenStore((s) => s.status);
  const setStatus = useListenStore((s) => s.setStatus);
  const run = useRef(0);
  const stopClips = useRef<(() => void) | null>(null);

  const silence = useCallback(() => {
    run.current += 1;
    stopClips.current?.();
    stopClips.current = null;
    void Speech.stop();
  }, []);

  const stop = useCallback(() => {
    silence();
    setStatus('idle');
  }, [silence, setStatus]);

  const speak = useCallback(
    async (value: string | null, clips: string[] | null) => {
      silence();
      const id = run.current;
      const idle = () => {
        if (id === run.current) setStatus('idle');
      };
      if (clips) {
        setStatus('speaking');
        stopClips.current = playClips(clips, idle);
        return;
      }
      if (!value) return;
      const voices = await Speech.getAvailableVoicesAsync().catch(() => []);
      if (id !== run.current) return;
      if (!isLanguage(lang) || hasVoiceFor(voices, lang) === false) {
        setOn(false);
        setStatus('noVoice');
        return;
      }
      const language = LOCALE[lang];
      setStatus('speaking');
      const chunks = speechChunks(value);
      chunks.forEach((chunk, i) => {
        const last = i === chunks.length - 1;
        Speech.speak(chunk, {
          language,
          rate: SPEECH_RATE,
          onDone: last ? idle : undefined,
          onStopped: idle,
          onError: idle,
        });
      });
    },
    [lang, setOn, setStatus, silence],
  );

  // Mode écoute : lit l'étape dès qu'elle est prête ou que son contenu change.
  const clipsKey = urls?.join('|') ?? '';
  useEffect(() => {
    if (on && !waiting && (text || clipsKey)) void speak(text, clipsKey ? clipsKey.split('|') : null);
  }, [on, waiting, text, clipsKey, speak]);

  // Étape quittée : on se tait.
  useEffect(
    () => () => {
      silence();
      useListenStore.getState().setStatus('idle');
    },
    [silence],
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
