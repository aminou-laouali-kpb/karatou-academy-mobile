import { fireEvent, render, screen } from '@testing-library/react-native';

import InviteScreen from '../../../../app/settings/invite';
import { shareMessage } from '@/features/share/share';
import i18n from '@/i18n';

jest.mock('expo-router', () => ({ router: { back: jest.fn(), canGoBack: () => true } }));
jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) };
});
jest.mock('@/lib/analytics', () => ({ track: jest.fn() }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/persistStorage', () => ({ mmkvJSONStorage: undefined }));
jest.mock('@/lib/network', () => ({ useIsOffline: () => false }));
jest.mock('@/features/share/share', () => ({
  inviteUrl: () => 'https://course.karatou.academy/register',
  shareMessage: jest.fn(() => Promise.resolve('whatsapp')),
}));
let mockCreatedAt = new Date().toISOString();
jest.mock('@/features/auth/store', () => ({
  useAuth: (pick: (s: unknown) => unknown) => pick({ session: { user: { id: 'u1', created_at: mockCreatedAt } } }),
}));
const mockClaim = jest.fn();
let mockOutcome: string | undefined;
jest.mock('@/features/referral/api', () => ({
  useMyReferral: () => ({ data: { code: 'ABC234', invited: 3, rewarded: 1 } }),
  useClaimReferral: () => ({ mutate: mockClaim, data: mockOutcome, isPending: false, isError: false }),
}));

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  mockOutcome = undefined;
  mockCreatedAt = new Date().toISOString();
  jest.clearAllMocks();
});

describe('Écran Inviter un proche', () => {
  it('montre mon code et l’envoie sur WhatsApp avec le lien d’inscription', async () => {
    await render(<InviteScreen />);
    expect(screen.getByText('ABC234')).toBeOnTheScreen();
    expect(screen.getByText(/3 proches inscrits avec ton code · 1 ont fini/)).toBeOnTheScreen();
    await fireEvent.press(screen.getByTestId('referral-share'));
    const message = jest.mocked(shareMessage).mock.calls[0]![0];
    expect(message).toContain('ABC234');
    expect(message).toContain('https://course.karatou.academy/register');
  });

  it('valide un code reçu, nettoyé, à 6 caractères seulement', async () => {
    await render(<InviteScreen />);
    const claim = screen.getByTestId('referral-claim');
    expect(claim).toBeDisabled();
    await fireEvent.changeText(screen.getByTestId('referral-input'), 'xy z-789');
    expect(claim).toBeEnabled();
    await fireEvent.press(claim);
    expect(mockClaim).toHaveBeenCalledWith('XYZ789');
  });

  it('affiche la réponse de la base', async () => {
    mockOutcome = 'self';
    await render(<InviteScreen />);
    expect(screen.getByText('C’est ton propre code : envoie-le plutôt à un proche.')).toBeOnTheScreen();
  });

  it('ne propose plus la saisie après 14 jours', async () => {
    mockCreatedAt = '2026-01-01T00:00:00Z';
    await render(<InviteScreen />);
    expect(screen.queryByTestId('referral-input')).toBeNull();
  });
});
