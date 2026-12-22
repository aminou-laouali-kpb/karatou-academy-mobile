import { knowsLessonVideos } from '../api';
import {
  availableLevels,
  filterCatalog,
  languageFirst,
  moduleProgressState,
  moduleVideos,
  type CatalogFilters,
} from '../filters';
import { hasVideoIn, lessonVideoLanguage, toCatalog, type CourseRow, type ModuleRow } from '../localize';
import { continueTarget } from '../path';
import type { ProgressRow } from '../types';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));

const url = (id: string) => `https://www.youtube.com/embed/${id}`;
const FR = url('frfrfrfrfr1');
const HA = url('hahahahaha1');
const EN = url('enenenenen1');

type Video = Partial<Record<'fr' | 'en' | 'ha', string>> | null;

/** Leçon avec ses trois corps et le même objet `video` sous chacun (comme en base). */
const course = (id: string, order: number, video: Video, extra: Partial<CourseRow> = {}): CourseRow => ({
  id,
  title: `Leçon ${id}`,
  description: '',
  duration: '5 min',
  display_order: order,
  status: 'published',
  translations: {},
  body_fr: 'Titre',
  body_en: 'Title',
  body_ha: 'Take',
  video_fr: video,
  video_en: video,
  video_ha: video,
  ...extra,
});

const moduleRow = (
  slug: string,
  order: number,
  courses: CourseRow[],
  extra: Partial<ModuleRow> = {},
): ModuleRow => ({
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
  display_order: order,
  intro_video: {},
  translations: {},
  karatou_courses: courses,
  ...extra,
});

const one = (courses: CourseRow[]) => toCatalog([moduleRow('m', 1, courses)], [], 'fr').modules[0]!;

describe('vidéos d’une leçon', () => {
  it('lit la vidéo jouée sous chaque corps', () => {
    const lesson = one([course('a', 1, { fr: FR, en: '', ha: HA })]).lessons[0]!;
    // Pas de vidéo anglaise : rien n'est joué sous le texte anglais (jamais la française).
    expect(lesson.videos).toEqual({ fr: 'fr', ha: 'ha' });
    expect(hasVideoIn(lesson, 'ha')).toBe(true);
    expect(hasVideoIn(lesson, 'en')).toBe(false);
    expect(lessonVideoLanguage(lesson, 'ha')).toBe('ha');
    expect(lessonVideoLanguage(lesson, 'en')).toBeNull();
  });

  it('ne compte pas une copie de la vidéo française comme une version haoussa', () => {
    const lesson = one([course('a', 1, { fr: FR, ha: FR })]).lessons[0]!;
    expect(lesson.videos).toEqual({ fr: 'fr' });
    expect(hasVideoIn(lesson, 'ha')).toBe(false);
  });

  it('reconnaît une leçon sans vidéo', () => {
    const lessons = one([course('a', 1, { fr: '', en: '', ha: '' }), course('b', 2, null)]).lessons;
    expect(lessons.map((l) => l.videos)).toEqual([{}, {}]);
    expect(lessonVideoLanguage(lessons[0]!, 'fr')).toBeNull();
  });

  it('ne sait pas avec un ancien cache', () => {
    const old = course('a', 1, null, { video_fr: undefined, video_en: undefined, video_ha: undefined });
    const lesson = one([old]).lessons[0]!;
    expect(lesson.videos).toBeNull();
    expect(lessonVideoLanguage(lesson, 'fr')).toBeNull();
  });

  it('ignore une vidéo dont le corps n’existe pas dans la langue', () => {
    // Sans corps haoussa, le lecteur ouvre le corps français et sa vidéo française.
    const lesson = one([course('a', 1, { fr: FR, ha: HA }, { body_ha: null })]).lessons[0]!;
    expect(lesson.videos).toEqual({ fr: 'fr' });
    expect(lessonVideoLanguage(lesson, 'ha')).toBe('fr');
  });
});

describe('vidéos d’un module', () => {
  it('est dans la langue quand toutes ses vidéos y existent', () => {
    const both = one([course('a', 1, { fr: FR, ha: HA }), course('b', 2, { fr: FR, ha: HA })]);
    expect(moduleVideos(both, 'ha')).toEqual({ status: 'own', total: 2, inLanguage: 2, otherLanguage: null });
    expect(moduleVideos(both, 'fr').status).toBe('own');
    // Ni l'une ni l'autre en anglais : on annonce le français (égalité avec le haoussa).
    expect(moduleVideos(both, 'en')).toEqual({ status: 'other', total: 2, inLanguage: 0, otherLanguage: 'fr' });
  });

  it('une leçon sans vidéo ne retire pas le module de la langue', () => {
    const mixed = one([course('a', 1, { fr: FR }), course('b', 2, null)]);
    expect(moduleVideos(mixed, 'fr')).toEqual({ status: 'own', total: 1, inLanguage: 1, otherLanguage: null });
  });

  it('signale un module en partie traduit', () => {
    const partial = one([
      course('a', 1, { fr: FR, ha: HA }),
      course('b', 2, { fr: FR }),
      course('c', 3, { fr: FR }),
    ]);
    expect(moduleVideos(partial, 'ha')).toEqual({ status: 'other', total: 3, inLanguage: 1, otherLanguage: 'fr' });
  });

  it('distingue le module sans vidéo et l’ancien cache', () => {
    expect(moduleVideos(one([course('a', 1, null)]), 'fr').status).toBe('none');
    const old = course('a', 1, null, { video_fr: undefined, video_en: undefined, video_ha: undefined });
    expect(moduleVideos(one([old]), 'fr').status).toBe('unknown');
  });
});

describe('filtres de la liste des cours', () => {
  const rows = [
    moduleRow('fr-seul', 1, [course('d1', 1, { fr: FR }), course('d2', 2, { fr: FR })], {
      rubrique_id: 'r1',
    }),
    moduleRow('fr-ha', 2, [course('a1', 1, { fr: FR, ha: HA }), course('a2', 2, { fr: FR, ha: HA })]),
    moduleRow('texte', 3, [course('c1', 1, null)], { level: 'Intermédiaire' }),
    moduleRow('ha-seul', 4, [course('b1', 1, { ha: HA })], {
      translations: { ha: { level: 'Mai farawa' } },
    }),
  ];
  const modules = (lang: 'fr' | 'en' | 'ha' = 'fr') => toCatalog(rows, [], lang).modules;
  const none: CatalogFilters = { rubriqueId: null, videoLanguage: null, level: null, progress: null };
  const slugs = (list: { slug: string }[]) => list.map((m) => m.slug);
  const done = (moduleSlug: string, courseId: string): ProgressRow => ({
    moduleSlug,
    courseId,
    completedAt: '2026-12-01T10:00:00Z',
  });

  it('montre d’abord les cours dont les vidéos sont dans la langue', () => {
    const ha = filterCatalog(modules('ha'), [], { ...none, videoLanguage: 'ha' });
    expect(slugs(ha.main)).toEqual(['fr-ha', 'ha-seul']);
    expect(slugs(ha.otherLanguages)).toEqual(['fr-seul']);
    expect(slugs(ha.noVideo)).toEqual(['texte']);

    const fr = filterCatalog(modules(), [], { ...none, videoLanguage: 'fr' });
    expect(slugs(fr.main)).toEqual(['fr-seul', 'fr-ha']);
    expect(slugs(fr.otherLanguages)).toEqual(['ha-seul']);
  });

  it('range tout ailleurs quand aucun cours n’a de vidéo dans la langue', () => {
    const en = filterCatalog(modules('en'), [], { ...none, videoLanguage: 'en' });
    expect(en.main).toEqual([]);
    expect(slugs(en.otherLanguages)).toEqual(['fr-seul', 'fr-ha', 'ha-seul']);
    expect(slugs(en.noVideo)).toEqual(['texte']);
  });

  it('ne trie pas par langue sans filtre de langue', () => {
    const all = filterCatalog(modules(), [], none);
    expect(slugs(all.main)).toEqual(['fr-seul', 'fr-ha', 'texte', 'ha-seul']);
    expect(all.otherLanguages).toEqual([]);
    expect(all.noVideo).toEqual([]);
  });

  it('n’écarte rien quand on ne sait pas quelles vidéos existent (ancien cache)', () => {
    const old = course('o1', 1, null, { video_fr: undefined, video_en: undefined, video_ha: undefined });
    const catalog = toCatalog([moduleRow('ancien', 1, [old])], [], 'ha').modules;
    expect(slugs(filterCatalog(catalog, [], { ...none, videoLanguage: 'ha' }).main)).toEqual(['ancien']);
  });

  it('filtre par rubrique et par niveau, quelle que soit la langue affichée', () => {
    expect(slugs(filterCatalog(modules(), [], { ...none, rubriqueId: 'r1' }).main)).toEqual(['fr-seul']);
    expect(slugs(filterCatalog(modules(), [], { ...none, level: 'intermediate' }).main)).toEqual(['texte']);
    // Le libellé haoussa (« Mai farawa ») ne change pas le niveau du module.
    expect(slugs(filterCatalog(modules('ha'), [], { ...none, level: 'beginner' }).main)).toEqual([
      'fr-seul',
      'fr-ha',
      'ha-seul',
    ]);
    expect(availableLevels(modules('ha'))).toEqual(['beginner', 'intermediate']);
  });

  it('filtre par avancement', () => {
    const progress = [done('fr-seul', 'd1'), done('texte', 'c1')];
    const state = (slug: string) => moduleProgressState(modules().find((m) => m.slug === slug)!, progress);
    expect([state('fr-seul'), state('texte'), state('fr-ha')]).toEqual(['inProgress', 'done', 'notStarted']);
    const by = (value: CatalogFilters['progress']) =>
      slugs(filterCatalog(modules(), progress, { ...none, progress: value }).main);
    expect(by('inProgress')).toEqual(['fr-seul']);
    expect(by('done')).toEqual(['texte']);
    expect(by('notStarted')).toEqual(['fr-ha', 'ha-seul']);
  });

  it('combine les filtres', () => {
    const result = filterCatalog(modules('ha'), [], { ...none, videoLanguage: 'ha', level: 'intermediate' });
    expect(result.main).toEqual([]);
    expect(slugs(result.noVideo)).toEqual(['texte']);
  });

  it('propose d’abord un cours dans la langue de l’apprenant', () => {
    expect(slugs(languageFirst(modules('ha'), 'ha'))).toEqual(['fr-ha', 'ha-seul', 'texte', 'fr-seul']);
    expect(slugs(languageFirst(modules(), 'fr'))).toEqual(['fr-seul', 'fr-ha', 'texte', 'ha-seul']);
    // Accueil : un nouvel apprenant haoussa commence par un cours en haoussa…
    expect(continueTarget(languageFirst(modules('ha'), 'ha'), [])?.lesson.id).toBe('a1');
    // … mais un module déjà commencé reste prioritaire, même dans une autre langue.
    const started = [done('fr-seul', 'd1')];
    expect(continueTarget(languageFirst(modules('ha'), 'ha'), started)?.lesson.id).toBe('d2');
  });
});

describe('langue du texte avant la vidéo', () => {
  const fr = { body_en: null, body_ha: null };
  const ha = { body_fr: null, body_en: null };

  it('propose un cours écrit en haoussa sans vidéo avant un cours écrit en français', () => {
    const { modules } = toCatalog(
      [
        moduleRow('texte-fr', 1, [course('a', 1, null, fr)]),
        moduleRow('texte-ha', 2, [course('b', 1, null, ha)]),
        // Une seule leçon en français sur trois : la pastille dit « en partie », il reste devant.
        moduleRow('surtout-ha', 3, [
          course('c', 1, { ha: HA }, ha),
          course('d', 2, { ha: HA }, ha),
          course('e', 3, null, fr),
        ]),
      ],
      [],
      'ha',
    );
    expect(languageFirst(modules, 'ha').map((m) => m.slug)).toEqual(['surtout-ha', 'texte-ha', 'texte-fr']);
  });
});

describe('cache du catalogue', () => {
  it('reconnaît un catalogue mis en cache avant l’ajout des vidéos', () => {
    const old = course('o1', 1, null, { video_fr: undefined, video_en: undefined, video_ha: undefined });
    expect(knowsLessonVideos({ modules: [moduleRow('m', 1, [old])] })).toBe(false);
    expect(knowsLessonVideos({ modules: [moduleRow('m', 1, [course('a', 1, { fr: EN })])] })).toBe(true);
    expect(knowsLessonVideos({ modules: [] })).toBe(true);
    expect(knowsLessonVideos(undefined)).toBe(true);
  });
});
