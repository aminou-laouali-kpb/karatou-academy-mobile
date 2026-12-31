import { act, fireEvent, render, screen } from '@testing-library/react-native';
import * as Updates from 'expo-updates';

import i18n from '@/i18n';

import { UpdateCard } from '../components/UpdateCard';
import { useUpdateOffer } from '../store';

jest.mock('expo-updates', () => ({
  fetchUpdateAsync: jest.fn(() => Promise.resolve({ isNew: true })),
  reloadAsync: jest.fn(() => Promise.resolve()),
}));

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  jest.clearAllMocks();
  useUpdateOffer.setState({ offered: false, status: 'idle' });
});

it('rien tant qu’aucune mise à jour n’attend ; « Plus tard » la retire', async () => {
  await render(<UpdateCard />);
  expect(screen.queryByTestId('update-card')).toBeNull();
  await act(async () => useUpdateOffer.getState().offer());
  expect(screen.getByText(/quelques Mo de tes données mobiles/)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Plus tard' }));
  expect(screen.queryByTestId('update-card')).toBeNull();
  expect(Updates.fetchUpdateAsync).not.toHaveBeenCalled();
});

it('installe sur demande, puis relance l’app', async () => {
  useUpdateOffer.getState().offer();
  await render(<UpdateCard />);
  await fireEvent.press(screen.getByRole('button', { name: 'Installer maintenant' }));
  expect(Updates.fetchUpdateAsync).toHaveBeenCalledTimes(1);
  expect(Updates.reloadAsync).toHaveBeenCalledTimes(1);
});

it('téléchargement raté : le dit et laisse réessayer', async () => {
  jest.mocked(Updates.fetchUpdateAsync).mockRejectedValueOnce(new Error('réseau'));
  useUpdateOffer.getState().offer();
  await render(<UpdateCard />);
  await fireEvent.press(screen.getByRole('button', { name: 'Installer maintenant' }));
  expect(screen.getByText(/n'a pas pu être téléchargée/)).toBeOnTheScreen();
  expect(Updates.reloadAsync).not.toHaveBeenCalled();
  expect(screen.getByRole('button', { name: 'Installer maintenant' })).toBeEnabled();
});
