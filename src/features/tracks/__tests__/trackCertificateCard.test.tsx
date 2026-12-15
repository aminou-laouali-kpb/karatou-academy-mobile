import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { issueTrackCertificate } from '@/features/certificates/api';
import i18n from '@/i18n';

import { TrackCertificateCard } from '../components/TrackCertificateCard';
import type { Track } from '../model';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/network', () => ({ useIsOffline: () => false }));
jest.mock('@/features/auth/store', () => ({
  useAuth: (pick: (s: unknown) => unknown) => pick({ session: { user: { id: 'u1' } } }),
}));
let mockCertificates: { uid: string; moduleSlug: string; status: string }[] = [];
jest.mock('@/features/certificates/api', () => ({
  useCertificates: () => ({ data: mockCertificates }),
  issueTrackCertificate: jest.fn(),
}));

const step = { id: 's', position: 1, title: 'x', module: null, state: 'done', progress: 1, access: 'open' } as const;
const track = (done: number): Track => ({
  id: 't1',
  slug: 'marketer',
  emoji: '📣',
  color: '',
  title: 'Marketer',
  subtitle: '',
  description: '',
  goals: [],
  steps: [step, step],
  available: 2,
  done,
  progress: done / 2,
  isPaid: false,
  price: null,
});

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => {
  mockCertificates = [];
  jest.clearAllMocks();
});

describe('Certificat du parcours', () => {
  it('se demande à la base quand tout est fini, puis s’ouvre', async () => {
    jest.mocked(issueTrackCertificate).mockResolvedValue({ uid: 'KA-2026-TRK-ABC123' } as never);
    await render(<TrackCertificateCard track={track(2)} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Obtenir mon certificat' }));
    expect(issueTrackCertificate).toHaveBeenCalledWith('marketer', 'u1');
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({
        pathname: '/certificates/[uid]',
        params: { uid: 'KA-2026-TRK-ABC123' },
      }),
    );
  });

  it('dit pourquoi la base refuse', async () => {
    jest.mocked(issueTrackCertificate).mockRejectedValue(new Error('track not completed'));
    await render(<TrackCertificateCard track={track(2)} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Obtenir mon certificat' }));
    expect(await screen.findByText('Une erreur est survenue.')).toBeOnTheScreen();
  });

  it('pas de bouton tant que le parcours n’est pas fini ; « Voir » une fois obtenu', async () => {
    const { rerender } = await render(<TrackCertificateCard track={track(1)} />);
    expect(screen.queryByRole('button', { name: 'Obtenir mon certificat' })).toBeNull();
    mockCertificates = [{ uid: 'KA-2026-TRK-ABC123', moduleSlug: 'track:marketer', status: 'active' }];
    await rerender(<TrackCertificateCard track={track(1)} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Voir mon certificat' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/certificates/[uid]', params: { uid: 'KA-2026-TRK-ABC123' } });
  });
});
