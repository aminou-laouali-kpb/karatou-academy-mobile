import { toCatalog, type ModuleRow } from '../localize';
import { isNewModule, useWhatsNewStore, whatsNew } from '../whatsNew';

jest.mock('@/lib/persistStorage', () => ({ mmkvJSONStorage: undefined }));

const NOW = Date.parse('2026-12-07T12:00:00Z');

const row = (slug: string, publishedAt: string | null | undefined, body: 'fr' | 'ha' = 'fr'): ModuleRow => ({
  id: `id-${slug}`,
  slug,
  rubrique_id: null,
  title: `Module ${slug}`,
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
  ...(publishedAt === undefined ? {} : { published_at: publishedAt }),
  karatou_courses: [
    {
      id: `${slug}-1`,
      title: 'Leçon',
      description: '',
      duration: '5 min',
      display_order: 1,
      status: 'published',
      translations: {},
      body_fr: body === 'fr' ? 'x' : null,
      body_en: null,
      body_ha: body === 'ha' ? 'x' : null,
      video_fr: null,
      video_en: null,
      video_ha: null,
    },
  ],
});

const modules = toCatalog(
  [
    row('old', '2026-11-01T10:00:00Z'),
    row('recent', '2026-12-01T10:00:00Z'),
    row('latest', '2026-12-05T10:00:00Z'),
    row('hausa', '2026-12-06T10:00:00Z', 'ha'),
    row('cached', undefined),
    row('future', '2026-12-20T10:00:00Z'),
  ],
  [],
  'fr',
).modules;

describe('Nouveautés', () => {
  it('marque « Nouveau » un cours publié il y a moins de 14 jours', () => {
    const bySlug = Object.fromEntries(modules.map((m) => [m.slug, isNewModule(m, NOW)]));
    expect(bySlug).toEqual({ old: false, recent: true, latest: true, hausa: true, cached: false, future: false });
    expect(isNewModule({ publishedAt: 'pas une date' }, NOW)).toBe(false);
  });

  it('liste d’abord les nouveautés dans la langue de l’apprenant, les plus récentes en tête', () => {
    expect(whatsNew(modules, 'fr', NOW, null).map((m) => m.slug)).toEqual(['latest', 'recent']);
    // En haoussa, seul le cours haoussa est dans la langue.
    expect(whatsNew(modules, 'ha', NOW, null).map((m) => m.slug)).toEqual(['hausa']);
  });

  it('garde un cours dont une petite partie seulement est dans une autre langue', () => {
    const ha = row('mixte', '2026-12-06T10:00:00Z', 'ha');
    const fr = row('fr', '2026-12-05T10:00:00Z', 'fr');
    const lessons = [1, 2, 3].map((n) => ({ ...ha.karatou_courses[0]!, id: `h${n}` }));
    const mixed = { ...ha, karatou_courses: [...lessons, ...fr.karatou_courses] };
    const catalog = toCatalog([mixed, fr], [], 'ha').modules;
    expect(whatsNew(catalog, 'ha', NOW, null).map((m) => m.slug)).toEqual(['mixte']);
  });

  it('montre les autres langues quand rien n’est dans la sienne', () => {
    const onlyHausa = modules.filter((m) => m.slug === 'hausa' || m.slug === 'old');
    expect(whatsNew(onlyHausa, 'fr', NOW, null).map((m) => m.slug)).toEqual(['hausa']);
  });

  it('ne remontre que les cours publiés après la fermeture de la bannière', () => {
    expect(whatsNew(modules, 'fr', NOW, '2026-12-02T00:00:00Z').map((m) => m.slug)).toEqual(['latest']);
    expect(whatsNew(modules, 'fr', NOW, '2026-12-07T00:00:00Z')).toEqual([]);
  });

  it('retient la fermeture', () => {
    useWhatsNewStore.getState().dismiss(new Date(NOW));
    expect(useWhatsNewStore.getState().seenAt).toBe('2026-12-07T12:00:00.000Z');
  });
});
