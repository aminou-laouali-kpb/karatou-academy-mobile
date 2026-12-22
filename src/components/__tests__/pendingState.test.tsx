import { onlineManager } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';

import i18n from '@/i18n';

import { PendingState } from '../PendingState';

const refetch = jest.fn();
const query = { isPending: true, isPaused: false, refetch };

beforeAll(() => i18n.changeLanguage('fr'));
afterEach(() => act(() => onlineManager.setOnline(true)));

describe('Écran sans données', () => {
  it('attente : indicateur de chargement', async () => {
    await render(<PendingState query={query} />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('requête en pause (hors ligne, rien en cache) : le dit au lieu de tourner sans fin', async () => {
    await render(<PendingState query={{ ...query, isPaused: true }} />);
    expect(screen.getByText(/^Hors ligne\. Connecte-toi/)).toBeOnTheScreen();
    expect(screen.queryByLabelText('Chargement…')).toBeNull();
  });

  it('hors ligne : n’attend pas que la requête passe en pause', async () => {
    onlineManager.setOnline(false);
    await render(<PendingState query={query} />);
    expect(screen.getByText(/^Hors ligne\. Connecte-toi/)).toBeOnTheScreen();
  });

  it('erreur : propose de réessayer', async () => {
    await render(<PendingState query={{ ...query, isPending: false }} />);
    expect(screen.getByText('Une erreur est survenue.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
