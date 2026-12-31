import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { router } from 'expo-router';

import { issueTrackCertificate } from '@/features/certificates/api';
import { retrySyncNow } from '@/features/lesson/queue';
import i18n from '@/i18n';

import { TrackCertificateCard } from '../components/TrackCertificateCard';
import type { Track } from '../model';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/network', () => ({ useIsOffline: () => false }));
jest.mock('@/features/auth/store', () => ({
  useAuth: (pick: (s: unknown) => unknown) => pick({ session: { user: { id: 'u1' } } }),
}));
let mockQueue: { userId: string; kind: string }[] = [];
jest.mock('@/features/lesson/queue', () => ({
  offlineQueue: { items: () => mockQueue },
  retrySyncNow: jest.fn(() => Promise.resolve()),
}));
let mockCertificates: { uid: string; moduleSlug: string; status: string }[] | undefined = [];
let mockQueryState: object = {};
const mockRefetch = jest.fn();
jest.mock('@/features/certificates/api', () => ({
  useCertificates: () => ({ data: mockCertificates, refetch: mockRefetch, ...mockQueryState }),
  issueTrackCertificate: jest.fn(),
}));

const step = {
  id: 's',
  position: 1,
  title: 'x',
  module: null,
  state: 'done',
  progress: 1,
  access: 'open',
  stage: null,
} as const;
const track = (done: number): Track => ({
  id: 't1',
  slug: 'marketer',
  emoji: '📣',
  color: '',
  title: 'Marketer',
  subtitle: '',
  description: '',
  goals: [],
  family: null,
  level: null,
  minutes: 0,
  outcomes: [],
  skills: [],
  tools: [],
  project: null,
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
  mockQueryState = {};
  mockQueue = [];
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

  it('envoie d’abord les dernières leçons ; tant qu’elles attendent, il le dit', async () => {
    mockQueue = [{ userId: 'u1', kind: 'lesson_completed' }];
    await render(<TrackCertificateCard track={track(2)} />);
    const claim = () => fireEvent.press(screen.getByRole('button', { name: 'Obtenir mon certificat' }));
    await claim();
    expect(retrySyncNow).toHaveBeenCalledTimes(1);
    expect(screen.getByText(/Tes dernières leçons ne sont pas encore envoyées/)).toBeOnTheScreen();
    expect(issueTrackCertificate).not.toHaveBeenCalled();

    jest.mocked(retrySyncNow).mockImplementationOnce(async () => void (mockQueue = []));
    jest.mocked(issueTrackCertificate).mockResolvedValue({ uid: 'KA-2' } as never);
    await claim();
    await waitFor(() => expect(router.push).toHaveBeenCalled());
    expect(screen.queryByText(/Tes dernières leçons/)).toBeNull();
  });

  it('dit pourquoi la base refuse', async () => {
    jest.mocked(issueTrackCertificate).mockRejectedValue(new Error('track not completed'));
    await render(<TrackCertificateCard track={track(2)} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Obtenir mon certificat' }));
    expect(await screen.findByText('Une erreur est survenue.')).toBeOnTheScreen();
  });

  it('ne propose pas de l’obtenir avant de savoir s’il est déjà délivré', async () => {
    mockCertificates = undefined;
    mockQueryState = { isPending: true };
    const { rerender } = await render(<TrackCertificateCard track={track(2)} />);
    expect(screen.getByLabelText('Chargement…')).toBeOnTheScreen();
    expect(screen.queryByTestId('track-certificate-claim')).toBeNull();
    mockQueryState = { isPending: false, isError: true };
    await rerender(<TrackCertificateCard track={track(2)} />);
    expect(screen.queryByTestId('track-certificate-claim')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Réessayer' }));
    expect(mockRefetch).toHaveBeenCalledTimes(1);
    // Parcours pas fini : rien à attendre, la carte dit seulement ce qu'il reste à faire.
    await rerender(<TrackCertificateCard track={track(1)} />);
    expect(screen.queryByRole('button', { name: 'Réessayer' })).toBeNull();
  });

  it('un certificat expiré se redemande', async () => {
    mockCertificates = [{ uid: 'KA-VIEUX', moduleSlug: 'track:marketer', status: 'expired' }];
    jest.mocked(issueTrackCertificate).mockResolvedValue({ uid: 'KA-NEUF' } as never);
    await render(<TrackCertificateCard track={track(2)} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Obtenir mon certificat' }));
    await waitFor(() =>
      expect(router.push).toHaveBeenCalledWith({
        pathname: '/certificates/[uid]',
        params: { uid: 'KA-NEUF' },
      }),
    );
  });

  it('pas de bouton tant que le parcours n’est pas fini ; « Voir » une fois obtenu', async () => {
    const { rerender } = await render(<TrackCertificateCard track={track(1)} />);
    expect(screen.queryByRole('button', { name: 'Obtenir mon certificat' })).toBeNull();
    mockCertificates = [{ uid: 'KA-2026-TRK-ABC123', moduleSlug: 'track:marketer', status: 'active' }];
    await rerender(<TrackCertificateCard track={track(1)} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Voir mon certificat' }));
    expect(router.push).toHaveBeenCalledWith({
      pathname: '/certificates/[uid]',
      params: { uid: 'KA-2026-TRK-ABC123' },
    });
  });
});
