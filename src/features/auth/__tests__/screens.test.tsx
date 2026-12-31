import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';

import CheckEmailScreen from '../../../../app/(auth)/check-email';
import ForgotPasswordScreen from '../../../../app/(auth)/forgot-password';
import SignInScreen from '../../../../app/(auth)/sign-in';
import SignUpScreen from '../../../../app/(auth)/sign-up';
import ResetPasswordScreen from '../../../../app/reset-password';
import i18n from '@/i18n';
import { storage } from '@/lib/storage';

import { exchangeCode, keepGuardianConsent, RESEND_COOLDOWN_MS, signUpWithEmail } from '../service';
import { useAuth } from '../store';

const mockAuth = {
  resend: jest.fn(),
  signUp: jest.fn(),
  signInWithPassword: jest.fn(),
  exchangeCodeForSession: jest.fn(),
  getSession: jest.fn(),
  resetPasswordForEmail: jest.fn(),
  updateUser: jest.fn(),
};
jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'k',
  supabase: {
    auth: new Proxy({}, { get: (_, name: keyof typeof mockAuth) => mockAuth[name] }),
  },
}));
jest.mock('expo-router', () => ({
  Link: ({ children }: { children: React.ReactNode }) => children,
  router: { push: jest.fn(), replace: jest.fn(), canGoBack: () => true, back: jest.fn() },
  useLocalSearchParams: jest.fn(() => ({})),
}));
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('expo-notifications', () => ({ AndroidImportance: { DEFAULT: 3 } }));
jest.mock('expo-apple-authentication', () => ({ isAvailableAsync: () => Promise.resolve(false) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('../providers', () => ({ useEnabledProviders: () => ({ data: undefined }) }));

const signUp = (email: string) =>
  signUpWithEmail({ fullName: 'Awa', email, password: '12345678', country: 'NE' });

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  jest.clearAllMocks();
  jest.mocked(useLocalSearchParams).mockReturnValue({});
  useAuth.setState({ status: 'signedOut', session: null, recovering: false });
  mockAuth.resend.mockResolvedValue({ error: null });
  mockAuth.signUp.mockResolvedValue({ data: { user: { identities: [{}] }, session: null }, error: null });
});

describe('renvoi de l’e-mail de confirmation', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('attend une minute après l’inscription, puis renvoie et repart pour une minute', async () => {
    await signUp('awa@example.com');
    jest.mocked(useLocalSearchParams).mockReturnValue({ email: 'awa@example.com' });
    await render(<CheckEmailScreen />);

    const button = () => screen.getByTestId('resend-confirmation');
    expect(button()).toBeDisabled();
    expect(screen.getByText("Renvoyer l'e-mail dans 60 s")).toBeOnTheScreen();

    await act(() => jest.advanceTimersByTimeAsync(RESEND_COOLDOWN_MS));
    expect(button()).toBeEnabled();

    await fireEvent.press(button());
    expect(mockAuth.resend).toHaveBeenCalledWith({
      type: 'signup',
      email: 'awa@example.com',
      options: { emailRedirectTo: 'karatou://auth/callback' },
    });
    expect(screen.getByText(/E-mail renvoyé à awa@example.com/)).toBeOnTheScreen();
    expect(button()).toBeDisabled();
  });

  it('montre l’erreur et laisse réessayer', async () => {
    mockAuth.resend.mockResolvedValue({ error: { name: 'AuthRetryableFetchError', message: 'x' } });
    jest.mocked(useLocalSearchParams).mockReturnValue({ email: 'issa@example.com' });
    await render(<CheckEmailScreen />);
    await fireEvent.press(screen.getByTestId('resend-confirmation'));
    expect(screen.getByText(/Pas de connexion/)).toBeOnTheScreen();
    expect(screen.getByTestId('resend-confirmation')).toBeEnabled();
  });

  it('est proposé à la connexion quand l’adresse n’est pas confirmée', async () => {
    mockAuth.signInWithPassword.mockResolvedValue({ error: { code: 'email_not_confirmed' } });
    await render(<SignInScreen />);
    expect(screen.queryByTestId('resend-confirmation')).toBeNull();
    await fireEvent.changeText(screen.getByTestId('sign-in-email'), 'fati@example.com');
    await fireEvent.changeText(screen.getByTestId('sign-in-password'), '12345678');
    await fireEvent.press(screen.getByTestId('sign-in-submit'));
    await fireEvent.press(screen.getByTestId('resend-confirmation'));
    expect(mockAuth.resend).toHaveBeenCalledWith(expect.objectContaining({ email: 'fati@example.com' }));
  });
});

describe('inscription', () => {
  it('donne accès aux conditions et à la confidentialité avant de créer un compte', async () => {
    await render(<SignUpScreen />);
    await fireEvent.press(screen.getByRole('link', { name: "Conditions d'utilisation" }));
    await fireEvent.press(screen.getByRole('link', { name: 'Politique de confidentialité' }));
    expect(jest.mocked(WebBrowser.openBrowserAsync).mock.calls).toEqual([
      ['https://verify.karatou.academy/terms'],
      ['https://verify.karatou.academy/privacy'],
    ]);
  });

  it('garde la langue affichée pour le nouveau compte, pas pour un compte déjà existant', async () => {
    storage.remove('app.language');
    await signUp('awa@example.com');
    expect(storage.getString('app.language')).toBe('fr');

    const oauth = (created_at: string, last_sign_in_at: string) =>
      mockAuth.exchangeCodeForSession.mockResolvedValue({
        data: { user: { created_at, last_sign_in_at } },
        error: null,
      });
    storage.remove('app.language');
    oauth('2026-01-01T10:00:00Z', '2026-06-01T10:00:00Z');
    await exchangeCode('c1');
    expect(storage.getString('app.language')).toBeUndefined();
    oauth('2026-06-01T10:00:00.120Z', '2026-06-01T10:00:00.480Z');
    await exchangeCode('c2');
    expect(storage.getString('app.language')).toBe('fr');
  });
});

it('garde la date du premier accord d’un parent, sans la réécrire ensuite', async () => {
  const session = (user_metadata: object) =>
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: { user_metadata } } } });
  session({});
  await keepGuardianConsent();
  expect(mockAuth.updateUser).toHaveBeenCalledWith({ data: { guardian_consent_at: expect.any(String) } });

  session({ guardian_consent_at: '2027-01-02T10:00:00Z' });
  await keepGuardianConsent();
  expect(mockAuth.updateUser).toHaveBeenCalledTimes(1);
});

describe('lien de réinitialisation', () => {
  const signIn = () => useAuth.setState({ status: 'signedIn' });

  it('sans code, laisse un apprenant connecté dans l’app', async () => {
    signIn();
    await render(<ResetPasswordScreen />);
    expect(useAuth.getState().recovering).toBe(false);
    expect(screen.queryByText('Confirme le mot de passe')).toBeNull();
    expect(screen.getByText(/Ton mot de passe n'a pas changé/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText("Aller à l'accueil"));
    expect(router.replace).toHaveBeenCalledWith('/home');
  });

  it('avec un code, propose le formulaire et permet d’annuler', async () => {
    jest.mocked(useLocalSearchParams).mockReturnValue({ code: 'abc' });
    mockAuth.exchangeCodeForSession.mockImplementation(() => {
      signIn();
      return Promise.resolve({ data: { user: { created_at: '' } }, error: null });
    });
    await render(<ResetPasswordScreen />);
    expect(useAuth.getState().recovering).toBe(true);
    expect(screen.getByText('Confirme le mot de passe')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('reset-cancel'));
    expect(useAuth.getState().recovering).toBe(false);
    expect(router.replace).toHaveBeenCalledWith('/home');
  });

  it('lien périmé ouvert par un apprenant connecté : pas de formulaire', async () => {
    signIn();
    jest.mocked(useLocalSearchParams).mockReturnValue({ code: 'vieux' });
    mockAuth.exchangeCodeForSession.mockResolvedValue({ data: {}, error: { code: 'flow_state_not_found' } });
    mockAuth.getSession.mockResolvedValue({ data: { session: { user: { id: 'u1' } } } });
    await render(<ResetPasswordScreen />);
    expect(await screen.findByText(/Ton mot de passe n'a pas changé/)).toBeOnTheScreen();
    expect(screen.queryByText('Confirme le mot de passe')).toBeNull();
    // Retour de connexion (Google) reçu deux fois : là, une session ouverte suffit.
    await expect(exchangeCode('vieux')).resolves.toEqual({ ok: true });
  });

  it('e-mail lu sur un autre appareil : donne l’adresse du site', async () => {
    mockAuth.resetPasswordForEmail.mockResolvedValue({ error: null });
    await render(<ForgotPasswordScreen />);
    await fireEvent.changeText(screen.getByLabelText('Adresse e-mail'), 'awa@example.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Envoyer le lien' }));
    expect(await screen.findByText(/course\.karatou\.academy\/forgot-password/)).toBeOnTheScreen();
  });

  it('pas connecté et sans code : redemande un lien', async () => {
    await render(<ResetPasswordScreen />);
    expect(screen.getByText(/Ce lien a expiré/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByText('Envoyer le lien'));
    expect(router.replace).toHaveBeenCalledWith('/forgot-password');
  });
});
