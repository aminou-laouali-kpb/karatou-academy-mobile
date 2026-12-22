import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react-native';
import { createAudioPlayer, setAudioModeAsync } from 'expo-audio';
import * as Speech from 'expo-speech';

import { hasVoiceFor, useListen, useListenStore } from '@/features/lesson/listen';
import { AUDIO_TIMEOUT_MS, parseManifest, recordedUrls } from '@/features/lesson/recorded';
import i18n from '@/i18n';
import { audioKey, type Step } from '@/lesson-engine';
import { env } from '@/lib/env';

import { ListenButton } from '../ListenButton';

const render = (ui: React.ReactElement) =>
  rtlRender(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      {ui}
    </QueryClientProvider>,
  );

const speak = Speech.speak as jest.Mock;
const player = createAudioPlayer as jest.Mock;
const fetchMock = jest.fn();
globalThis.fetch = fetchMock as unknown as typeof fetch;
(env as { supabaseUrl: string }).supabaseUrl = 'https://exemple.supabase.co';
const voices = Speech.getAvailableVoicesAsync as jest.Mock;

const explain: Step = { type: 'explain', id: 'e', title: 'Les données', body: 'Une IA apprend.' };
const video: Step = { type: 'video', id: 'v', youtubeId: 'x', videoLang: 'fr' };

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  speak.mockClear();
  player.mockClear();
  fetchMock.mockReset().mockResolvedValue({ ok: false, json: async () => null });
  voices.mockResolvedValue([]);
  useListenStore.getState().setOn(false);
});

describe('Écouter la leçon', () => {
  it('reconnaît la langue des voix du téléphone', () => {
    expect(hasVoiceFor([], 'ha')).toBeNull();
    expect(hasVoiceFor([{ language: 'fr-FR' }, { language: 'en_US' }], 'en')).toBe(true);
    expect(hasVoiceFor([{ language: 'fr-FR' }], 'ha')).toBe(false);
    // Zarma (bêta) : jamais de voix du téléphone, même quand la liste est vide.
    expect(hasVoiceFor([], 'dje')).toBe(false);
  });

  it('lit l’étape en français, plus lentement, et reste allumé pour la suite', async () => {
    await render(<ListenButton step={explain} phase="answering" lang="fr" />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Écouter' }));
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(1));
    expect(speak.mock.calls[0][0]).toBe('Les données. Une IA apprend.');
    expect(speak.mock.calls[0][1]).toMatchObject({ language: 'fr-FR', rate: 0.9 });
    expect(useListenStore.getState().on).toBe(true);
    expect(screen.getByRole('switch', { name: "Arrêter l'écoute" })).toBeChecked();
  });

  it('étape suivante : lue d’elle-même tant que l’écoute est allumée', async () => {
    useListenStore.getState().setOn(true);
    await render(<ListenButton step={explain} phase="answering" lang="en" />);
    await waitFor(() => expect(speak).toHaveBeenCalled());
    expect(speak.mock.calls[0][1]).toMatchObject({ language: 'en-US' });
    // Éteindre arrête la voix.
    await fireEvent.press(screen.getByRole('switch'));
    expect(Speech.stop).toHaveBeenCalled();
    expect(useListenStore.getState().on).toBe(false);
  });

  it('sans voix haoussa : le dit et éteint l’écoute', async () => {
    voices.mockResolvedValue([{ language: 'fr-FR' }, { language: 'en-US' }]);
    await render(<ListenButton step={explain} phase="answering" lang="ha" />);
    await fireEvent.press(screen.getByRole('switch'));
    expect(await screen.findByTestId('lesson-listen-novoice')).toHaveTextContent(/pas de voix en/);
    expect(speak).not.toHaveBeenCalled();
    expect(useListenStore.getState().on).toBe(false);
  });

  it('rien à lire (vidéo) : pas de bouton, sauf si l’écoute est déjà allumée', async () => {
    const { unmount } = await render(<ListenButton step={video} phase="answering" lang="fr" />);
    expect(screen.queryByTestId('lesson-listen')).toBeNull();
    await unmount();
    await act(async () => useListenStore.getState().setOn(true));
    await render(<ListenButton step={video} phase="answering" lang="fr" />);
    expect(screen.getByTestId('lesson-listen')).toBeOnTheScreen();
    expect(speak).not.toHaveBeenCalled();
  });

  it('liste des enregistrements : lue avec prudence, complète ou rien', () => {
    expect(parseManifest(null)).toBeNull();
    expect(parseManifest({ clips: [] })).toBeNull();
    expect(parseManifest({ clips: { a: 10, b: 0, c: 'x' } })).toEqual({ a: 10 });
    const manifest = { [audioKey('Un.')]: 10, [audioKey('Deux.')]: 20 };
    expect(recordedUrls(['Un.', 'Deux.'], 'ha', manifest)).toEqual([
      `https://exemple.supabase.co/storage/v1/object/public/lesson-audio/ha/clips/${audioKey('Un.')}.mp3`,
      `https://exemple.supabase.co/storage/v1/object/public/lesson-audio/ha/clips/${audioKey('Deux.')}.mp3`,
    ]);
    // Un bloc absent (texte modifié depuis) : voix du téléphone pour toute l'étape.
    expect(recordedUrls(['Un.', 'Trois.'], 'ha', manifest)).toBeNull();
    expect(recordedUrls([], 'ha', manifest)).toBeNull();
    expect(recordedUrls(['Un.'], 'ha', null)).toBeNull();
  });

  it('haoussa enregistré : joue l’enregistrement, sans demander de voix au téléphone', async () => {
    const block = 'Les données. Une IA apprend.';
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ version: 1, clips: { [audioKey(block)]: 1234 } }) });
    voices.mockResolvedValue([{ language: 'fr-FR' }]);
    await render(<ListenButton step={explain} phase="answering" lang="ha" courseId="c1" />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(player).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://exemple.supabase.co/storage/v1/object/public/lesson-audio/ha/courses/c1.json',
    );
    expect(player.mock.calls[0][0]).toEqual({ uri: expect.stringContaining(`/ha/clips/${audioKey(block)}.mp3`) });
    expect(speak).not.toHaveBeenCalled();
    expect(screen.queryByTestId('lesson-listen-novoice')).toBeNull();
  });

  it('zarma pilote enregistré : joue la voix Namu rangée sous dje/', async () => {
    const block = 'Les données. Une IA apprend.';
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ version: 1, clips: { [audioKey(block)]: 1234 } }) });
    await render(<ListenButton step={explain} phase="answering" lang="dje" courseId="zw1" />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(player).toHaveBeenCalledTimes(1));
    expect(fetchMock.mock.calls[0][0]).toBe(
      'https://exemple.supabase.co/storage/v1/object/public/lesson-audio/dje/courses/zw1.json',
    );
    expect(player.mock.calls[0][0]).toEqual({ uri: expect.stringContaining(`/dje/clips/${audioKey(block)}.mp3`) });
    expect(speak).not.toHaveBeenCalled();
  });

  it('zarma sans enregistrement : le téléphone ne lit jamais le zarma avec une autre voix', async () => {
    await render(<ListenButton step={explain} phase="answering" lang="dje" courseId="zw1" />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(screen.getByTestId('lesson-listen-novoice')).toBeTruthy());
    expect(speak).not.toHaveBeenCalled();
    expect(player).not.toHaveBeenCalled();
  });

  it('pas d’enregistrement ni de liste à demander en français', async () => {
    await render(<ListenButton step={explain} phase="answering" lang="fr" courseId="c1" />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(speak).toHaveBeenCalled());
    expect(fetchMock).not.toHaveBeenCalled();
    expect(player).not.toHaveBeenCalled();
  });
});

describe('Écouter : jamais de silence sans explication', () => {
  const block = 'Les données. Une IA apprend.';
  type Status = Partial<{ error: string; isBuffering: boolean; currentTime: number; didJustFinish: boolean }>;
  type FakePlayer = { emit: (status: Status) => void; remove: jest.Mock };
  /** Lecteurs créés, du premier au dernier. */
  let players: FakePlayer[];

  beforeEach(() => {
    jest.useFakeTimers();
    players = [];
    player.mockImplementation(() => {
      const fake: FakePlayer = { emit: () => {}, remove: jest.fn() };
      players.push(fake);
      return {
        addListener: (_: string, listener: (status: Status) => void) => {
          fake.emit = listener;
        },
        play: jest.fn(),
        remove: fake.remove,
      };
    });
    fetchMock.mockResolvedValue({ ok: true, json: async () => ({ version: 1, clips: { [audioKey(block)]: 1234 } }) });
  });
  afterEach(() => jest.useRealTimers());

  const listen = async (lang: 'ha' | 'dje' = 'ha') => {
    const result = await render(<ListenButton step={explain} phase="answering" lang={lang} courseId="c1" />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(players).toHaveLength(1));
    return result;
  };
  const wait = (ms: number) => act(async () => jest.advanceTimersByTime(ms));
  const expectFailed = () => {
    expect(screen.getByTestId('lesson-listen-failed')).toHaveTextContent(/pas pu être lu/);
    expect(useListenStore.getState().on).toBe(false);
    expect(players[0]!.remove).toHaveBeenCalled();
    expect(speak).not.toHaveBeenCalled();
  };

  it('enregistrement introuvable : s’arrête et le dit, sans nouvel essai', async () => {
    await listen('dje');
    await act(async () => players[0]!.emit({ error: '404' }));
    expectFailed();
    await wait(60_000);
    expect(players).toHaveLength(1);
    // Un nouvel appui relance la lecture et efface le message.
    await fireEvent.press(screen.getByRole('switch'));
    expect(screen.queryByTestId('lesson-listen-failed')).toBeNull();
    await waitFor(() => expect(players).toHaveLength(2));
  });

  it('rien ne se charge en 10 s : s’arrête et le dit', async () => {
    await listen();
    await wait(AUDIO_TIMEOUT_MS - 1);
    expect(screen.queryByTestId('lesson-listen-failed')).toBeNull();
    await wait(1);
    expectFailed();
  });

  it('réseau coupé en pleine lecture : s’arrête ; une lecture qui avance n’est jamais coupée', async () => {
    await listen();
    await act(async () => players[0]!.emit({ currentTime: 1 }));
    await wait(3 * AUDIO_TIMEOUT_MS);
    expect(useListenStore.getState().status).toBe('speaking');
    await act(async () => players[0]!.emit({ currentTime: 1, isBuffering: true }));
    await wait(AUDIO_TIMEOUT_MS / 2);
    await act(async () => players[0]!.emit({ currentTime: 2 }));
    await wait(AUDIO_TIMEOUT_MS);
    expect(useListenStore.getState().status).toBe('speaking');
    await act(async () => players[0]!.emit({ currentTime: 2, isBuffering: true }));
    await wait(AUDIO_TIMEOUT_MS);
    expectFailed();
  });

  it('étape quittée : aucun message en retard', async () => {
    const { unmount } = await listen();
    await unmount();
    await wait(AUDIO_TIMEOUT_MS);
    expect(useListenStore.getState()).toMatchObject({ on: true, status: 'idle' });
  });

  it('liste des enregistrements injoignable : dit que c’est le réseau, pas une voix manquante', async () => {
    fetchMock.mockRejectedValue(new TypeError('Network request failed'));
    await render(<ListenButton step={explain} phase="answering" lang="dje" courseId="c1" />);
    await fireEvent.press(screen.getByRole('switch'));
    expect(await screen.findByTestId('lesson-listen-failed')).toBeOnTheScreen();
    expect(screen.queryByTestId('lesson-listen-novoice')).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('français, anglais : la voix du téléphone prend le relais d’un enregistrement qui échoue', async () => {
    function Probe() {
      useListen({ text: block, urls: ['https://exemple.supabase.co/a.mp3'], lang: 'fr' });
      return null;
    }
    useListenStore.getState().setOn(true);
    await render(<Probe />);
    await waitFor(() => expect(players).toHaveLength(1));
    await act(async () => players[0]!.emit({ error: 'réseau' }));
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(1));
    expect(speak.mock.calls[0][0]).toBe(block);
    expect(useListenStore.getState()).toMatchObject({ on: true, status: 'speaking' });
  });

  it('voix du téléphone en échec : le dit aussi', async () => {
    await render(<ListenButton step={explain} phase="answering" lang="fr" />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(speak).toHaveBeenCalled());
    await act(async () => speak.mock.calls[0][1].onError(new Error('moteur')));
    expect(screen.getByTestId('lesson-listen-failed')).toBeOnTheScreen();
    expect(useListenStore.getState().on).toBe(false);
  });
});

describe('Écouter : son et données', () => {
  it('iPhone en silencieux : le son est autorisé avant que la voix ne parle', async () => {
    const audioMode = setAudioModeAsync as jest.Mock;
    audioMode.mockClear();
    await render(<ListenButton step={explain} phase="answering" lang="fr" />);
    await fireEvent.press(screen.getByRole('switch'));
    await waitFor(() => expect(speak).toHaveBeenCalled());
    expect(audioMode).toHaveBeenCalledWith({ playsInSilentMode: true });
    expect(audioMode.mock.invocationCallOrder[0]!).toBeLessThan(speak.mock.invocationCallOrder[0]!);
  });

  it('n’annonce « aucune donnée » que pour la voix du téléphone', async () => {
    const hint = () => screen.getByTestId('lesson-listen').props.accessibilityHint as string;
    const { unmount } = await render(<ListenButton step={explain} phase="answering" lang="fr" />);
    expect(hint()).toContain('Aucune donnée');
    await unmount();
    await render(<ListenButton step={explain} phase="answering" lang="ha" courseId="c1" />);
    expect(hint()).toContain('250 Ko par minute');
    expect(hint()).not.toContain('Aucune donnée');
  });
});
