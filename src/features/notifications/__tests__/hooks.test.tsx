/** Enregistrement du téléphone pour les notifications « nouveau cours ». */
import { act, renderHook, waitFor } from '@testing-library/react-native';

import { useAuth } from '@/features/auth/store';
import { useKidsMode } from '@/features/kids/store';
import { useReminderSettings } from '@/features/reminders/store';
import i18n from '@/i18n';

import { usePushRegistration } from '../hooks';
import { getPushToken, registerPushToken, rememberPushToken } from '../push';

jest.mock('../push', () => ({
  getPushToken: jest.fn(),
  registerPushToken: jest.fn(),
  rememberPushToken: jest.fn(),
}));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/sentry', () => ({ Sentry: { captureException: jest.fn() } }));

const signIn = (id: string) => useAuth.setState({ status: 'signedIn', session: { user: { id } } as never });

beforeEach(async () => {
  jest.clearAllMocks();
  jest.mocked(getPushToken).mockResolvedValue('jeton');
  jest.mocked(registerPushToken).mockResolvedValue(undefined);
  await i18n.changeLanguage('fr');
  useReminderSettings.setState({ permission: 'granted', newCourses: true });
  signIn('u1');
});
afterAll(() => i18n.changeLanguage('fr'));

it('enregistre une fois le téléphone du compte connecté', async () => {
  const { rerender } = await renderHook(() => usePushRegistration());
  await waitFor(() => expect(rememberPushToken).toHaveBeenCalledWith('jeton'));
  await rerender(undefined);
  expect(registerPushToken).toHaveBeenCalledTimes(1);
  expect(registerPushToken).toHaveBeenCalledWith('jeton', 'fr', true);
});

it('ne demande rien sans permission, ni déconnecté', async () => {
  useReminderSettings.setState({ permission: 'undetermined' });
  await renderHook(() => usePushRegistration());
  useReminderSettings.setState({ permission: 'granted' });
  useAuth.setState({ status: 'signedOut', session: null });
  await renderHook(() => usePushRegistration());
  expect(getPushToken).not.toHaveBeenCalled();
});

it('en zarma, le serveur reçoit le français', async () => {
  await i18n.changeLanguage('dje');
  await renderHook(() => usePushRegistration());
  await waitFor(() => expect(registerPushToken).toHaveBeenCalledWith('jeton', 'fr', true));
});

it('en mode Kids, ne demande pas les nouveaux cours, puis les redemande à la sortie', async () => {
  useKidsMode.getState().setEnabled(true);
  await renderHook(() => usePushRegistration());
  await waitFor(() => expect(registerPushToken).toHaveBeenLastCalledWith('jeton', 'fr', false));
  await act(async () => useKidsMode.getState().setEnabled(false));
  await waitFor(() => expect(registerPushToken).toHaveBeenLastCalledWith('jeton', 'fr', true));
  // Le choix de l'apprenant n'a pas bougé.
  expect(useReminderSettings.getState().newCourses).toBe(true);
});

it('sans jeton (Android sans Firebase), n’enregistre rien', async () => {
  jest.mocked(getPushToken).mockResolvedValue(null);
  await renderHook(() => usePushRegistration());
  await waitFor(() => expect(getPushToken).toHaveBeenCalled());
  expect(registerPushToken).not.toHaveBeenCalled();
});
