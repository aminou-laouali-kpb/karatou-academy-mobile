import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { useCallback, useEffect, useRef } from 'react';
import { create } from 'zustand';

import { isLanguage, type Language, type UiLanguage } from '@/i18n';
import { speechChunks } from '@/lesson-engine';

import { AUDIO_TIMEOUT_MS, RECORDED_LANGUAGES } from './recorded';

export type ListenStatus = 'idle' | 'speaking' | 'noVoice' | 'failed';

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

/** iPhone : la leçon s'entend même quand l'interrupteur « silencieux » est mis. */
const allowSilentMode = () => setAudioModeAsync({ playsInSilentMode: true }).catch(() => undefined);

/**
 * Joue les enregistrements l'un après l'autre ; `stop()` coupe et libère le lecteur.
 * `onFail` : un enregistrement est introuvable, ou le réseau ne suit plus (rien n'avance
 * pendant 10 s, au départ ou en cours de lecture).
 */
function playClips(urls: string[], onEnd: () => void, onFail: () => void) {
  let current: AudioPlayer | null = null;
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const release = () => {
    clearTimeout(timer);
    timer = undefined;
    current?.remove();
    current = null;
  };
  const stop = () => {
    stopped = true;
    release();
  };
  const fail = () => {
    if (stopped) return;
    stop();
    onFail();
  };
  const playAt = (i: number) => {
    if (stopped) return;
    release();
    if (i >= urls.length) return onEnd();
    const player = createAudioPlayer({ uri: urls[i] });
    current = player;
    let position = 0;
    timer = setTimeout(fail, AUDIO_TIMEOUT_MS);
    player.addListener('playbackStatusUpdate', (status) => {
      if (current !== player) return;
      if (status.error) return fail();
      if (status.didJustFinish) return playAt(i + 1);
      if (status.currentTime > position) {
        position = status.currentTime;
        clearTimeout(timer);
        timer = undefined;
      } else if (status.isBuffering) {
        timer ??= setTimeout(fail, AUDIO_TIMEOUT_MS);
      }
    });
    player.play();
  };
  void allowSilentMode().then(() => playAt(0));
  return stop;
}

/**
 * Lecture à voix haute de l'étape : les enregistrements s'il y en a (`urls`), sinon la
 * voix du téléphone (`text`). `waiting` : la liste des enregistrements arrive encore ;
 * `unreachable` : elle n'a pas pu être lue (réseau).
 * Arrête tout au démontage (étape suivante, fermeture du lecteur). Avec le mode écoute
 * allumé, lit dès que le contenu change (retour après réponse, solution révélée).
 */
export function useListen({
  text,
  urls,
  waiting = false,
  unreachable = false,
  lang,
}: {
  text: string | null;
  urls: string[] | null;
  waiting?: boolean;
  unreachable?: boolean;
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
      // On s'arrête en le disant. Pas de nouvel essai tout seul : la data est chère,
      // c'est à l'apprenant de rappuyer.
      const fail = () => {
        if (id !== run.current) return;
        silence();
        setOn(false);
        setStatus('failed');
      };
      const sayAloud = async () => {
        if (!value) return;
        const [voices] = await Promise.all([
          Speech.getAvailableVoicesAsync().catch(() => []),
          allowSilentMode(),
        ]);
        if (id !== run.current) return;
        if (!isLanguage(lang) || hasVoiceFor(voices, lang) === false) {
          setOn(false);
          setStatus(unreachable ? 'failed' : 'noVoice');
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
            onError: fail,
          });
        });
      };
      if (!clips) return sayAloud();
      setStatus('speaking');
      // Le téléphone sait lire le français et l'anglais : sa voix prend le relais. Pas
      // celles du haoussa et du zarma, enregistrées justement parce qu'il ne sait pas.
      const phoneCanRead = !RECORDED_LANGUAGES.includes(lang);
      stopClips.current = playClips(clips, idle, () => (phoneCanRead ? void sayAloud() : fail()));
    },
    [lang, setOn, setStatus, silence, unreachable],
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
      // Efface le message d'un essai précédent.
      setStatus('idle');
      setOn(true);
    }
  }, [on, setOn, setStatus, stop]);

  return { on, status, toggle, stop };
}
