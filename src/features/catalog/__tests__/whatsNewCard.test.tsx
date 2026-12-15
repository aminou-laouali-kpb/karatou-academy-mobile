import { fireEvent, render, screen } from '@testing-library/react-native';
import { router } from 'expo-router';

import i18n from '@/i18n';

import { WhatsNewCard } from '../components/WhatsNewCard';
import { toCatalog, type ModuleRow } from '../localize';
import { useWhatsNewStore } from '../whatsNew';

jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('@/lib/persistStorage', () => ({ mmkvJSONStorage: undefined }));
jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const NOW = Date.parse('2026-12-07T12:00:00Z');
const row = (slug: string, published: string): ModuleRow => ({
  id: `id-${slug}`,
  slug,
  rubrique_id: null,
  title: `Cours ${slug}`,
  subtitle: '',
  description: '',
  emoji: '📱',
  color: 'from-blue-800 to-blue-600',
  duration: '30 min',
  level: 'Débutant',
  is_free: true,
  display_order: 1,
  intro_video: {},
  translations: {},
  published_at: published,
  karatou_courses: [
    {
      id: `${slug}-1`,
      title: 'Leçon',
      description: '',
      duration: '5 min',
      display_order: 1,
      status: 'published',
      translations: {},
      body_fr: 'x',
      body_en: null,
      body_ha: null,
      video_fr: null,
      video_en: null,
      video_ha: null,
    },
  ],
});
const mockCatalog = toCatalog([row('a', '2026-12-05T10:00:00Z'), row('b', '2026-12-06T10:00:00Z')], [], 'fr');
jest.mock('../api', () => ({ useCatalog: () => ({ data: mockCatalog }) }));

beforeAll(() => i18n.changeLanguage('fr'));
beforeEach(() => useWhatsNewStore.setState({ seenAt: null }));

describe('Bannière « Quoi de neuf »', () => {
  it('liste les nouveaux cours et ouvre celui qu’on touche', async () => {
    await render(<WhatsNewCard now={NOW} />);
    expect(screen.getByText('2 nouveaux cours depuis ta dernière visite.')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'Nouveau, Cours b' }));
    expect(router.push).toHaveBeenCalledWith({ pathname: '/module/[slug]', params: { slug: 'b' } });
  });

  it('disparaît quand on la ferme', async () => {
    await render(<WhatsNewCard now={NOW} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Masquer les nouveautés' }));
    expect(screen.queryByTestId('whats-new')).toBeNull();
  });
});
