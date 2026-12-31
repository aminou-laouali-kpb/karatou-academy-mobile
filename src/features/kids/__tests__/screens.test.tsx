import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { Linking } from 'react-native';

import SignInScreen from '../../../../app/(auth)/sign-in';
import SignUpScreen from '../../../../app/(auth)/sign-up';
import QuestionScreen from '../../../../app/(onboarding)/question/[step]';
import ProfileScreen from '../../../../app/(tabs)/profile';
import DeleteAccountScreen from '../../../../app/settings/delete-account';
import SettingsScreen from '../../../../app/settings/index';
import KidsModeScreen from '../../../../app/settings/kids';
import {
  deleteAccount,
  keepGuardianConsent,
  signInWithGoogle,
  signOut,
  signUpWithEmail,
} from '@/features/auth/service';
import { purgeUserQueue } from '@/features/lesson/queue';
import { useOnboarding } from '@/features/onboarding/store';
import i18n from '@/i18n';
import { track } from '@/lib/analytics';
import { LEGAL, SUPPORT_EMAIL } from '@/lib/legal';

import { useGateFailures } from '../gateStore';
import { useKidsMode } from '../store';

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => true },
  useLocalSearchParams: () => ({ step: 'learner' }),
  Redirect: () => null,
  Link: () => null,
}));
let mockProviders: { google: boolean; apple: boolean } | undefined;
jest.mock('@/features/auth/providers', () => ({ useEnabledProviders: () => ({ data: mockProviders }) }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('expo-web-browser', () => ({ openBrowserAsync: jest.fn(() => Promise.resolve()) }));
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
let mockOffline = false;
jest.mock('@/lib/network', () => ({ useIsOffline: () => mockOffline }));
jest.mock('@/components/LanguageSwitcher', () => ({ LanguageSwitcher: () => null }));
jest.mock('@/components/SyncStatus', () => ({ SyncStatus: () => null }));
jest.mock('@/features/auth/store', () => {
  const state = { status: 'signedIn', role: 'learner', session: { user: { id: 'u1' } } };
  return {
    useAuth: Object.assign((pick: (s: unknown) => unknown) => pick(state), { getState: () => state }),
  };
});
jest.mock('@/features/auth/service', () => ({
  isAppleSignInAvailable: jest.fn(() => Promise.resolve(false)),
  signOut: jest.fn(() => Promise.resolve()),
  deleteAccount: jest.fn(() => Promise.resolve({ ok: true })),
  signUpWithEmail: jest.fn(() => Promise.resolve({ ok: true, pendingEmailConfirmation: true })),
  signInWithGoogle: jest.fn(() => Promise.resolve({ ok: true })),
  keepGuardianConsent: jest.fn(() => Promise.resolve()),
}));
jest.mock('@/features/lesson/queue', () => ({ purgeUserQueue: jest.fn() }));
jest.mock('@/features/profile/api', () => ({ useProfile: () => ({ data: { full_name: 'Awa' } }) }));
jest.mock('@/features/gamification/api', () => ({
  useLearnerHome: () => ({ data: undefined }),
  useLeaderboardVisibility: () => ({ data: true }),
  useSetLeaderboardVisibility: () => ({ mutate: jest.fn() }),
}));
jest.mock('@/features/reminders/hooks', () => ({
  useReminderPrefs: () => ({ enabled: true, time: '19:00' }),
}));

const kids = () => useKidsMode.getState().enabled;

/** Un adulte répond à la question affichée. */
async function passGate() {
  const label = screen.getByTestId('kids-gate-input').props.accessibilityLabel as string;
  const [a, b] = label.match(/\d+/g)!.map(Number);
  await fireEvent.changeText(screen.getByTestId('kids-gate-input'), String(a! * b!));
  await fireEvent.press(screen.getByTestId('kids-gate-submit'));
}

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  jest.clearAllMocks();
  useKidsMode.getState().setEnabled(true);
  useGateFailures.getState().reset();
  useOnboarding.getState().reset();
});
afterAll(() => useKidsMode.getState().setEnabled(false));

describe('Réglage du mode Kids', () => {
  it('s’active sans question, et mesure l’activation avant de couper la mesure', async () => {
    useKidsMode.getState().setEnabled(false);
    jest.mocked(track).mockImplementationOnce(() => expect(kids()).toBe(false));
    await render(<KidsModeScreen />);
    await fireEvent.press(screen.getByTestId('kids-enable'));
    expect(track).toHaveBeenCalledWith('kids_mode_enabled', { source: 'settings' });
    expect(kids()).toBe(true);
  });

  it('se quitte après la bonne réponse seulement', async () => {
    await render(<KidsModeScreen />);
    await fireEvent.changeText(screen.getByTestId('kids-gate-input'), '1');
    await fireEvent.press(screen.getByTestId('kids-gate-submit'));
    expect(kids()).toBe(true);
    await passGate();
    expect(kids()).toBe(false);
    expect(router.back).toHaveBeenCalled();
  });
});

describe('Déconnexion', () => {
  it('demande un parent en mode Kids', async () => {
    await render(<ProfileScreen />);
    await fireEvent.press(screen.getByTestId('profile-sign-out'));
    expect(signOut).not.toHaveBeenCalled();
    await passGate();
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(kids()).toBe(true);
  });

  it('reste directe hors mode Kids', async () => {
    useKidsMode.getState().setEnabled(false);
    await render(<ProfileScreen />);
    await fireEvent.press(screen.getByTestId('profile-sign-out'));
    expect(signOut).toHaveBeenCalledTimes(1);
  });
});

describe('Pages légales', () => {
  it.each([
    ['settings-terms', LEGAL.terms],
    ['settings-privacy', LEGAL.privacy],
  ])('%s demande un parent avant d’ouvrir le navigateur', async (testID, url) => {
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId(testID));
    expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
    await passGate();
    expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(url);
  });
});

describe('Nous écrire', () => {
  it('ouvre l’application d’e-mail ; en mode Kids, un parent répond d’abord', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-contact'));
    expect(open).not.toHaveBeenCalled();
    await passGate();
    expect(open).toHaveBeenCalledWith(expect.stringContaining(`mailto:${SUPPORT_EMAIL}?subject=`));
    open.mockRestore();
  });

  it('sans application d’e-mail, donne l’adresse', async () => {
    useKidsMode.getState().setEnabled(false);
    const open = jest.spyOn(Linking, 'openURL').mockRejectedValue(new Error('no handler'));
    await render(<SettingsScreen />);
    await fireEvent.press(screen.getByTestId('settings-contact'));
    expect(await screen.findByText(/Aucune application d'e-mail/)).toHaveTextContent(
      new RegExp(SUPPORT_EMAIL),
    );
    open.mockRestore();
  });
});

describe('inscription d’un enfant', () => {
  const fill = async () => {
    await fireEvent.changeText(screen.getByLabelText('Nom complet'), 'Awa');
    await fireEvent.changeText(screen.getByLabelText('Adresse e-mail'), 'parent@exemple.test');
    await fireEvent.changeText(screen.getByLabelText('Mot de passe'), '12345678');
    await fireEvent.press(screen.getByRole('button', { name: /^Pays/ }));
    // Un des dix premiers pays : la liste n'affiche pas les suivants sous Jest.
    await fireEvent.press(screen.getByRole('radio', { name: 'Bénin' }));
  };

  it('pas de compte sans l’accord d’un parent, qui répond d’abord à sa question', async () => {
    await render(<SignUpScreen />);
    await fill();
    await fireEvent.press(screen.getByTestId('sign-up-submit'));
    expect(screen.getByText('Un parent ou un tuteur doit cocher cette case.')).toBeOnTheScreen();
    expect(signUpWithEmail).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByTestId('parent-consent-box'));
    await passGate();
    expect(screen.getByRole('checkbox')).toBeChecked();
    expect(screen.queryByText('Un parent ou un tuteur doit cocher cette case.')).toBeNull();
    await fireEvent.press(screen.getByTestId('sign-up-submit'));
    expect(signUpWithEmail).toHaveBeenCalledWith(expect.objectContaining({ guardianConsent: true }));
  });

  describe('avec Google', () => {
    const google = () => screen.queryByRole('button', { name: 'Continuer avec Google' });
    beforeEach(() => (mockProviders = { google: true, apple: false }));
    afterEach(() => (mockProviders = undefined));

    it('demande aussi l’accord, et garde sa date', async () => {
      await render(<SignUpScreen />);
      await fireEvent.press(google()!);
      expect(signInWithGoogle).not.toHaveBeenCalled();

      await fireEvent.press(screen.getByTestId('parent-consent-box'));
      await passGate();
      await fireEvent.press(google()!);
      expect(signInWithGoogle).toHaveBeenCalledTimes(1);
      expect(keepGuardianConsent).toHaveBeenCalledTimes(1);
    });

    it('n’est pas proposé à la connexion, où il créerait un compte sans accord', async () => {
      const view = await render(<SignInScreen />);
      expect(google()).toBeNull();
      await view.unmount();

      useKidsMode.getState().setEnabled(false);
      await render(<SignInScreen />);
      await fireEvent.press(google()!);
      expect(signInWithGoogle).toHaveBeenCalledTimes(1);
      expect(keepGuardianConsent).not.toHaveBeenCalled();
    });
  });

  it('un adulte ne voit pas cette case', async () => {
    useKidsMode.getState().setEnabled(false);
    await render(<SignUpScreen />);
    expect(screen.queryByTestId('parent-consent')).toBeNull();
    await fill();
    await fireEvent.press(screen.getByTestId('sign-up-submit'));
    expect(signUpWithEmail).toHaveBeenCalledWith(expect.objectContaining({ guardianConsent: false }));
  });
});

it('à l’inscription aussi, et la saisie est gardée', async () => {
  await render(<SignUpScreen />);
  await fireEvent.changeText(screen.getByLabelText('Adresse e-mail'), 'awa@exemple.test');
  await fireEvent.press(screen.getByTestId('legal-privacy'));
  expect(WebBrowser.openBrowserAsync).not.toHaveBeenCalled();
  await passGate();
  expect(WebBrowser.openBrowserAsync).toHaveBeenCalledWith(LEGAL.privacy);
  expect(screen.getByLabelText('Adresse e-mail').props.value).toBe('awa@exemple.test');
});

describe('Suppression du compte', () => {
  const confirm = async () => {
    await fireEvent.changeText(screen.getByLabelText('Pour confirmer, écris SUPPRIMER'), 'supprimer');
    await fireEvent.press(screen.getByRole('button', { name: 'Supprimer définitivement' }));
  };

  it('l’écran lui-même est protégé en mode Kids', async () => {
    await render(<DeleteAccountScreen />);
    expect(screen.queryByLabelText('Pour confirmer, écris SUPPRIMER')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Supprimer définitivement' })).toBeNull();
    await passGate();
    await confirm();
    expect(deleteAccount).toHaveBeenCalledTimes(1);
  });

  it('hors ligne : le dit et n’envoie rien', async () => {
    useKidsMode.getState().setEnabled(false);
    mockOffline = true;
    await render(<DeleteAccountScreen />);
    await confirm();
    mockOffline = false;
    expect(deleteAccount).not.toHaveBeenCalled();
    expect(screen.getByText(i18n.t('auth.errors.network'))).toBeOnTheScreen();
  });

  it('retire du téléphone la file d’envoi du compte, seulement si la suppression réussit', async () => {
    useKidsMode.getState().setEnabled(false);
    jest.mocked(deleteAccount).mockResolvedValueOnce({ ok: false, error: 'unknown' });
    await render(<DeleteAccountScreen />);
    await confirm();
    expect(purgeUserQueue).not.toHaveBeenCalled();
    await confirm();
    await waitFor(() => expect(purgeUserQueue).toHaveBeenCalledWith('u1'));
  });
});

describe('Onboarding : qui va apprendre ?', () => {
  it('ne coupe jamais le mode Kids, sans bloquer la suite', async () => {
    await render(<QuestionScreen />);
    await fireEvent.press(screen.getByTestId('option-self'));
    expect(screen.getByTestId('kids-stays-on')).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('question-continue'));
    expect(kids()).toBe(true);
    expect(router.push).toHaveBeenCalledWith({ pathname: '/question/[step]', params: { step: 'level' } });
  });

  it('active le mode Kids à la validation, pas sur un appui corrigé', async () => {
    useKidsMode.getState().setEnabled(false);
    await render(<QuestionScreen />);
    await fireEvent.press(screen.getByTestId('option-child'));
    await fireEvent.press(screen.getByTestId('option-self'));
    await fireEvent.press(screen.getByTestId('question-continue'));
    expect(kids()).toBe(false);
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/question/[step]', params: { step: 'goal' } });

    await fireEvent.press(screen.getByTestId('option-child'));
    await fireEvent.press(screen.getByTestId('question-continue'));
    expect(kids()).toBe(true);
    expect(track).toHaveBeenCalledWith('kids_mode_enabled', { source: 'onboarding' });
    expect(router.push).toHaveBeenLastCalledWith({ pathname: '/question/[step]', params: { step: 'level' } });
  });
});
