import { toCatalog, type ModuleRow } from '@/features/catalog/localize';
import type { ProgressRow } from '@/features/catalog/types';

import {
  followedTrack,
  nextStep,
  toTracks,
  trackCertificateState,
  tracksForGoal,
  tracksLanguageFirst,
  type TrackRow,
} from '../model';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const moduleRow = (slug: string, lessons: number, status = 'published'): ModuleRow => ({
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
  translations: { ha: { title: `Darasi ${slug}` } },
  karatou_courses: Array.from({ length: lessons }, (_, i) => ({
    id: `${slug}-${i + 1}`,
    title: `Leçon ${i + 1}`,
    description: '',
    duration: '5 min',
    display_order: i + 1,
    status,
    translations: {},
    body_fr: 'x',
    body_en: 'x',
    body_ha: 'x',
    video_fr: null,
    video_en: null,
    video_ha: null,
  })),
});

const modules = (lang: 'fr' | 'ha' = 'fr') =>
  toCatalog([moduleRow('a', 2), moduleRow('b', 1)], [], lang).modules;

const item = (id: string, position: number, moduleId: string | null, title = `Étape ${id}`) => ({
  id,
  position,
  module_id: moduleId,
  planned_title: title,
  planned_translations: { ha: { title: `Mataki ${id}` } },
});

const rows: TrackRow[] = [
  {
    id: 't2',
    slug: 'second',
    emoji: '🌾',
    color: 'from-lime-700 to-lime-500',
    title: 'Agriculteur',
    subtitle: '',
    description: '',
    translations: { ha: { title: 'Manomi' } },
    goals: ['business'],
    display_order: 2,
    karatou_track_items: [item('x', 1, 'id-b')],
  },
  {
    id: 't1',
    slug: 'first',
    emoji: '📣',
    color: 'from-orange-700 to-orange-500',
    title: 'Marketer',
    subtitle: 'Vendre en ligne',
    description: '',
    translations: { en: { title: 'Marketer EN' } },
    goals: ['career'],
    display_order: 1,
    // Ordre volontairement mélangé, et une étape vers un module non publié (absent du catalogue).
    karatou_track_items: [
      item('s3', 3, null, 'Publicité'),
      item('s1', 1, 'id-a'),
      item('s2', 2, 'id-b'),
      item('s4', 4, 'id-ghost'),
    ],
  },
];

const done = (moduleSlug: string, courseId: string): ProgressRow => ({
  moduleSlug,
  courseId,
  completedAt: '2026-12-01T10:00:00Z',
});

describe('parcours', () => {
  it('ordonne parcours et étapes, et marque les cours à venir', () => {
    const [first] = toTracks(rows, modules(), [], 'fr');
    expect(first!.slug).toBe('first');
    expect(first!.steps.map((s) => [s.position, s.state])).toEqual([
      [1, 'todo'],
      [2, 'todo'],
      [3, 'comingSoon'],
      [4, 'comingSoon'],
    ]);
    expect(first!.steps[2]!.title).toBe('Publicité');
    expect([first!.available, first!.done, first!.progress]).toEqual([2, 0, 0]);
  });

  it('suit l’avancement dans chaque module', () => {
    const [first] = toTracks(rows, modules(), [done('a', 'a-1'), done('b', 'b-1')], 'fr');
    expect(first!.steps.slice(0, 2).map((s) => s.state)).toEqual(['inProgress', 'done']);
    expect(first!.done).toBe(1);
    expect(first!.progress).toBeCloseTo(0.75);
    expect(nextStep(first!)?.id).toBe('s1');
  });

  it('traduit titres et étapes, avec repli sur le français', () => {
    const tracks = toTracks(rows, modules('ha'), [], 'ha');
    expect(tracks.map((t) => t.title)).toEqual(['Marketer', 'Manomi']);
    expect(tracks[0]!.steps[0]!.title).toBe('Darasi a');
    expect(tracks[0]!.steps[2]!.title).toBe('Mataki s3');
    expect(toTracks(rows, modules(), [], 'en')[0]!.title).toBe('Marketer EN');
  });

  it('n’a plus d’étape suivante quand tout le disponible est fini', () => {
    const [, second] = toTracks(rows, modules(), [done('b', 'b-1')], 'fr');
    expect(second!.done).toBe(1);
    expect(nextStep(second!)).toBeNull();
  });

  it('propose d’abord les parcours de l’objectif, puis le parcours suivi le plus avancé', () => {
    const tracks = toTracks(rows, modules(), [done('b', 'b-1')], 'fr');
    expect(tracksForGoal(tracks, 'business').map((t) => t.slug)).toEqual(['second', 'first']);
    expect(tracksForGoal(tracks, undefined).map((t) => t.slug)).toEqual(['first', 'second']);
    // « second » est fini : on montre « first », qui a encore une étape.
    expect(followedTrack(tracks, new Set(['t1', 't2']))?.slug).toBe('first');
    expect(followedTrack(tracks, new Set(['t2']))).toBeNull();
    expect(followedTrack(tracks, new Set())).toBeNull();
  });

  it('dit où en est le certificat du parcours', () => {
    const step = { state: 'done' } as never;
    expect(trackCertificateState({ steps: [step, step], available: 2, done: 2 }, false)).toBe('ready');
    expect(trackCertificateState({ steps: [step, step, step], available: 2, done: 2 }, false)).toBe(
      'waiting',
    );
    expect(trackCertificateState({ steps: [step, step], available: 2, done: 1 }, false)).toBe('locked');
    expect(trackCertificateState({ steps: [step], available: 0, done: 0 }, false)).toBe('locked');
    expect(trackCertificateState({ steps: [step, step], available: 2, done: 1 }, true)).toBe('earned');
  });
});

describe('offre du parcours (Gratuit / Premium, affichage seulement)', () => {
  const paid = (extra: Partial<TrackRow>): TrackRow[] => [{ ...rows[1]!, ...extra }];

  it('laisse tout ouvert quand les colonnes d’offre sont absentes ou fausses', () => {
    const [plain] = toTracks(rows, modules(), [], 'fr');
    expect(plain!.isPaid).toBe(false);
    expect(plain!.price).toBeNull();
    expect(plain!.steps.every((s) => s.access === 'open')).toBe(true);
    const [off] = toTracks(paid({ is_paid: false }), modules(), [], 'fr');
    expect(off!.steps.every((s) => s.access === 'open')).toBe(true);
  });

  it('éteinte dans l’app : un parcours payant en base s’affiche comme les autres, sans prix', () => {
    const [track] = toTracks(paid({ is_paid: true, price_amount: 5000 }), modules(), [], 'fr');
    expect(track!.isPaid).toBe(false);
    expect(track!.price).toBeNull();
    expect(track!.steps.every((s) => s.access === 'open')).toBe(true);
  });

  it('offre la première étape disponible et passe la suite en Premium', () => {
    const [track] = toTracks(paid({ is_paid: true, price_amount: 5000 }), modules(), [], 'fr', true);
    expect(track!.steps.map((s) => s.access)).toEqual(['free', 'premium', 'open', 'open']);
    expect(track!.price).toEqual({ amount: 5000, currency: 'XOF' });
  });

  it('offre l’étape qui contient le cours d’essai choisi', () => {
    const [track] = toTracks(
      paid({ is_paid: true, free_preview_course_id: 'b-1' }),
      modules(),
      [],
      'fr',
      true,
    );
    expect(track!.steps.map((s) => s.access)).toEqual(['premium', 'free', 'open', 'open']);
    expect(track!.price).toBeNull();
  });
});

describe('parcours dans la langue de l’app d’abord', () => {
  const FR = 'https://www.youtube.com/embed/x6-rsUQzkHw';
  const HA = 'https://www.youtube.com/embed/wo4LRaOnBtI';
  const withVideos = (slug: string, fr: string, ha: string): ModuleRow => {
    const row = moduleRow(slug, 2);
    // Chaque corps de leçon porte le même objet `video` (une adresse par langue).
    const video = { fr, en: '', ha };
    return {
      ...row,
      karatou_courses: row.karatou_courses.map((c) => ({
        ...c,
        video_fr: video,
        video_en: video,
        video_ha: video,
      })),
    };
  };
  const catalog = (lang: 'fr' | 'ha') =>
    toCatalog(
      [withVideos('hausa', '', HA), withVideos('french', FR, ''), withVideos('text', '', '')],
      [],
      lang,
    ).modules;
  const trackRow = (slug: string, order: number, moduleSlugs: string[]): TrackRow => ({
    ...rows[0]!,
    id: slug,
    slug,
    display_order: order,
    karatou_track_items: moduleSlugs.map((m, i) => item(`${slug}-${i}`, i + 1, `id-${m}`)),
  });
  const trackRows = [
    trackRow('french-only', 1, ['french']),
    trackRow('mixed', 2, ['hausa', 'french']),
    trackRow('hausa', 3, ['hausa', 'text']),
    trackRow('text-only', 4, ['text']),
  ];
  const order = (lang: 'fr' | 'ha') =>
    tracksLanguageFirst(toTracks(trackRows, catalog(lang), [], lang), lang).map((t) => t.slug);

  it('en haoussa : vidéos toutes en haoussa, puis en partie, puis aucune (ordre du catalogue gardé)', () => {
    expect(order('ha')).toEqual(['hausa', 'mixed', 'french-only', 'text-only']);
  });

  it('en français : la même règle, avec les vidéos françaises', () => {
    expect(order('fr')).toEqual(['french-only', 'mixed', 'hausa', 'text-only']);
  });

  it('ne recule jamais un parcours quand un ancien cache ne dit pas quelles vidéos existent', () => {
    const tracks = toTracks(rows, modules('ha'), [], 'ha');
    expect(tracksLanguageFirst(tracks, 'ha').map((t) => t.slug)).toEqual(tracks.map((t) => t.slug));
  });
});

describe('fiche du parcours (migration « parcours v2 »)', () => {
  const details = {
    fr: { outcomes: ['Vendre'], skills: ['Prix'], project: 'Plan de vente' },
    ha: { outcomes: ['Sayarwa'] },
    tools: ['WhatsApp', 3],
  };

  it('sans les nouvelles colonnes, tout reste vide', () => {
    const [track] = toTracks(rows, modules(), [], 'fr');
    expect(track).toMatchObject({
      family: null,
      level: null,
      outcomes: [],
      skills: [],
      tools: [],
      project: null,
    });
    expect(track!.steps.every((s) => s.stage === null)).toBe(true);
  });

  it('lit la fiche dans la langue, avec repli champ par champ sur le français', () => {
    const row = {
      ...rows[0]!,
      family: 'sector',
      level: 'beginner',
      details,
      karatou_track_items: [
        { ...item('x', 1, 'id-a'), stage: 'foundations' },
        { ...item('y', 2, null), stage: 'inconnue' },
      ],
    };
    const [track] = toTracks([row], modules('ha'), [], 'ha');
    expect(track).toMatchObject({
      family: 'sector',
      level: 'beginner',
      minutes: 10,
      outcomes: ['Sayarwa'],
      skills: ['Prix'],
      tools: ['WhatsApp'],
      project: 'Plan de vente',
    });
    expect(track!.steps.map((s) => s.stage)).toEqual(['foundations', null]);
  });
});
