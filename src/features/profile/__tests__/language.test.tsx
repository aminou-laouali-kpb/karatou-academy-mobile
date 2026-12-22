import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, waitFor } from '@testing-library/react-native';

import { useAuth } from '@/features/auth/store';
import i18n, { setLanguage } from '@/i18n';
import { storage } from '@/lib/storage';

import { useSyncPreferredLanguage } from '../api';

const mockProfile = { preferred_language: 'ha' as string | null };
const mockUpdate = jest.fn();
jest.mock('@/lib/supabase', () => ({
  authStorageKey: 'k',
  supabase: {
    auth: {},
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () => Promise.resolve({ data: { id: 'u1', ...mockProfile }, error: null }),
        }),
      }),
      update: (patch: { preferred_language: string }) => {
        mockUpdate(patch);
        Object.assign(mockProfile, patch);
        return { eq: () => Promise.resolve({ error: null }) };
      },
    }),
  },
}));

const saved = () => storage.getString('app.language');

function Sync() {
  useSyncPreferredLanguage();
  return null;
}

let client: QueryClient;
async function openSignedIn() {
  await render(
    <QueryClientProvider client={client}>
      <Sync />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(client.getQueryData(['profile', 'u1'])).toBeTruthy());
  await act(async () => undefined);
}

beforeEach(async () => {
  // Sans minuteur de nettoyage du cache, qui empêcherait Jest de s'arrêter.
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { gcTime: Infinity } },
  });
  mockUpdate.mockClear();
  mockProfile.preferred_language = 'ha';
  storage.remove('app.language');
  await i18n.changeLanguage('fr');
  useAuth.setState({ status: 'signedIn', session: { user: { id: 'u1' } } as never });
});
afterEach(() => client.clear());

describe('langue du profil', () => {
  it('adopte celle du web quand l’app suivait seulement le téléphone', async () => {
    await openSignedIn();
    await waitFor(() => expect(i18n.language).toBe('ha'));
    expect(saved()).toBe('ha');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('envoie au serveur la langue choisie sur ce téléphone', async () => {
    await setLanguage('en');
    await openSignedIn();
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith({ preferred_language: 'en' }));
    expect(i18n.language).toBe('en');
  });

  it('garde le zarma choisi ici sans jamais l’envoyer', async () => {
    await setLanguage('dje');
    await openSignedIn();
    expect(i18n.language).toBe('dje');
    expect(mockUpdate).not.toHaveBeenCalled();
  });

  it('envoie la langue du téléphone quand le profil n’en a pas', async () => {
    mockProfile.preferred_language = null;
    await openSignedIn();
    await waitFor(() => expect(mockUpdate).toHaveBeenCalledWith({ preferred_language: 'fr' }));
  });
});
