import dje from '../locales/dje.json';
import en from '../locales/en.json';
import fr from '../locales/fr.json';
import ha from '../locales/ha.json';

type Tree = { [key: string]: string | Tree };

/** Liste « a.b.c » de toutes les clés feuilles. */
function flatten(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return typeof value === 'string' ? [path] : flatten(value, path);
  });
}

/** Placeholders {{x}} d'une chaîne, triés. */
function placeholders(value: string) {
  return (value.match(/\{\{\s*\w+\s*\}\}/g) ?? []).map((p) => p.replace(/\s/g, '')).sort();
}

function get(tree: Tree, path: string): string {
  return path
    .split('.')
    .reduce<Tree | string>((node, k) => (node as Tree)[k] as Tree | string, tree) as string;
}

const locales = { fr, en, ha } as Record<string, Tree>;
const reference = flatten(fr as Tree).sort();

describe('parité des traductions (CLAUDE.md, règle 4)', () => {
  it.each(['en', 'ha'])('%s a exactement les mêmes clés que fr', (lang) => {
    expect(flatten(locales[lang]!).sort()).toEqual(reference);
  });

  it.each(['fr', 'en', 'ha'])('%s n’a aucune chaîne vide', (lang) => {
    const empty = flatten(locales[lang]!).filter((k) => get(locales[lang]!, k).trim() === '');
    expect(empty).toEqual([]);
  });

  it.each(['en', 'ha'])('%s garde les mêmes placeholders que fr', (lang) => {
    const mismatched = reference.filter(
      (k) => placeholders(get(locales[lang]!, k)).join() !== placeholders(get(fr as Tree, k)).join(),
    );
    expect(mismatched).toEqual([]);
  });
});

/** Mots identiques d'une langue à l'autre, vérifiés un par un. */
const SAME_WORD = [
  ...['fr', 'en', 'ha', 'dje'].map((l) => `language.${l}`),
  'languageName.ha',
  'languageName.dje',
  'welcome.title',
  'onboarding.dailyGoal.intense',
  'profile.stats.badges',
  'catalog.rubriques.agriculture',
  'lesson.minutes',
  'lesson.question',
  'lessonComplete.minutes',
  'badges.title',
  'scholarship.label',
  'tracks.offer.premium',
];

it('aucun texte oublié : une même phrase dans deux langues n’est pas une traduction', () => {
  const words = (value: string) => value.replace(/\{\{.*?\}\}/g, '').match(/\p{L}{3,}/u);
  const copied = reference.filter((k) => {
    if (k.startsWith('dev.') || SAME_WORD.includes(k)) return false;
    const [a, b, c] = ['fr', 'en', 'ha'].map((lang) => get(locales[lang]!, k)) as [string, string, string];
    return words(a) && (a === b || a === c || b === c);
  });
  expect(copied).toEqual([]);
});

/**
 * Le zarma est en bêta : traduction partielle, le reste retombe en français.
 * Il ne doit contenir que des clés qui existent en français, sans chaîne vide
 * et avec les mêmes placeholders.
 */
describe('zarma (bêta, traduction partielle)', () => {
  const keys = flatten(dje as Tree);

  it('n’a que des clés connues du français', () => {
    expect(keys.filter((k) => !reference.includes(k))).toEqual([]);
  });

  it('n’a aucune chaîne vide', () => {
    expect(keys.filter((k) => get(dje as Tree, k).trim() === '')).toEqual([]);
  });

  it('garde les mêmes placeholders que fr', () => {
    const mismatched = keys.filter(
      (k) => placeholders(get(dje as Tree, k)).join() !== placeholders(get(fr as Tree, k)).join(),
    );
    expect(mismatched).toEqual([]);
  });

  // Choisir le zarma sur l'accueil ne doit pas ramener au français avant le premier cours.
  it.each(['welcome', 'language', 'common', 'tabs', 'onboarding', 'home', 'lesson'])(
    'couvre le chemin principal : %s',
    (section) => {
      const missing = reference.filter(
        (k) => k.startsWith(`${section}.`) && !k.startsWith('welcome.dev') && !keys.includes(k),
      );
      expect(missing).toEqual([]);
    },
  );
});
