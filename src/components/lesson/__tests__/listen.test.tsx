import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render as rtlRender, screen, waitFor } from '@testing-library/react-native';
import { createAudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';

import { hasVoiceFor, useListenStore } from '@/features/lesson/listen';
import { parseManifest, recordedUrls } from '@/features/lesson/recorded';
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
