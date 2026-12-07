import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import * as Speech from 'expo-speech';

import { hasVoiceFor, useListenStore } from '@/features/lesson/listen';
import i18n from '@/i18n';
import type { Step } from '@/lesson-engine';

import { ListenButton } from '../ListenButton';

const speak = Speech.speak as jest.Mock;
const voices = Speech.getAvailableVoicesAsync as jest.Mock;

const explain: Step = { type: 'explain', id: 'e', title: 'Les données', body: 'Une IA apprend.' };
const video: Step = { type: 'video', id: 'v', youtubeId: 'x', videoLang: 'fr' };

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  speak.mockClear();
  voices.mockResolvedValue([]);
  useListenStore.getState().setOn(false);
});

describe('Écouter la leçon', () => {
  it('reconnaît la langue des voix du téléphone', () => {
    expect(hasVoiceFor([], 'ha')).toBeNull();
    expect(hasVoiceFor([{ language: 'fr-FR' }, { language: 'en_US' }], 'en')).toBe(true);
    expect(hasVoiceFor([{ language: 'fr-FR' }], 'ha')).toBe(false);
  });

  it('lit l’étape en français, plus lentement, et reste allumé pour la suite', async () => {
    await render(<ListenButton step={explain} phase="answering" draft={{}} lang="fr" />);
    await fireEvent.press(screen.getByRole('switch', { name: 'Écouter' }));
    await waitFor(() => expect(speak).toHaveBeenCalledTimes(1));
    expect(speak.mock.calls[0][0]).toBe('Les données. Une IA apprend.');
    expect(speak.mock.calls[0][1]).toMatchObject({ language: 'fr-FR', rate: 0.9 });
    expect(useListenStore.getState().on).toBe(true);
    expect(screen.getByRole('switch', { name: "Arrêter l'écoute" })).toBeChecked();
  });

  it('étape suivante : lue d’elle-même tant que l’écoute est allumée', async () => {
    useListenStore.getState().setOn(true);
    await render(<ListenButton step={explain} phase="answering" draft={{}} lang="en" />);
    await waitFor(() => expect(speak).toHaveBeenCalled());
    expect(speak.mock.calls[0][1]).toMatchObject({ language: 'en-US' });
    // Éteindre arrête la voix.
    await fireEvent.press(screen.getByRole('switch'));
    expect(Speech.stop).toHaveBeenCalled();
    expect(useListenStore.getState().on).toBe(false);
  });

  it('sans voix haoussa : le dit et éteint l’écoute', async () => {
    voices.mockResolvedValue([{ language: 'fr-FR' }, { language: 'en-US' }]);
    await render(<ListenButton step={explain} phase="answering" draft={{}} lang="ha" />);
    await fireEvent.press(screen.getByRole('switch'));
    expect(await screen.findByTestId('lesson-listen-novoice')).toHaveTextContent(/pas de voix en/);
    expect(speak).not.toHaveBeenCalled();
    expect(useListenStore.getState().on).toBe(false);
  });

  it('rien à lire (vidéo) : pas de bouton, sauf si l’écoute est déjà allumée', async () => {
    const { unmount } = await render(<ListenButton step={video} phase="answering" draft={{}} lang="fr" />);
    expect(screen.queryByTestId('lesson-listen')).toBeNull();
    await unmount();
    await act(async () => useListenStore.getState().setOn(true));
    await render(<ListenButton step={video} phase="answering" draft={{}} lang="fr" />);
    expect(screen.getByTestId('lesson-listen')).toBeOnTheScreen();
    expect(speak).not.toHaveBeenCalled();
  });
});
