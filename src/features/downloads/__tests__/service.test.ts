import { QueryClient } from '@tanstack/react-query';

import { cachedLessonCount, downloadModule, missingLessons, removeModule } from '../service';
import { useDownloads } from '../store';

/** Base factice : `lesson_content` par leçon ; l2 n'a pas de haoussa (repli français). */
const mockDb: Record<string, Record<string, unknown>> = {
  l1: { fr: mockBody('L1 fr'), en: mockBody('L1 en'), ha: mockBody('L1 ha') },
  l2: { fr: mockBody('L2 fr'), en: mockBody('L2 en') },
};
const mockCalls: string[] = [];
let mockFailOn: string | null = null;

function mockBody(title: string) {
  return { title, objective: 'o', content: [{ title: 's', body: 'texte' }], quiz: [], glossary: [] };
}

jest.mock('@/lib/supabase', () => ({
  supabase: {
    from: () => ({
      select: (path: string) => ({
        eq: (_col: string, id: string) => ({
          maybeSingle: async () => {
            const lang = /->(\w+)/.exec(path)![1]!;
            mockCalls.push(`${id}:${lang}`);
            if (mockFailOn === `${id}:${lang}`) return { data: null, error: new Error('réseau') };
            return { data: { body: mockDb[id]?.[lang] ?? null }, error: null };
          },
        }),
      }),
    }),
  },
}));

const module = {
  slug: 'ia',
  title: 'IA',
  emoji: '🤖',
  lessons: [
    { id: 'l1', title: 'Leçon 1', description: '', duration: '5 min', languages: null, videos: null },
    { id: 'l2', title: 'Leçon 2', description: '', duration: '5 min', languages: null, videos: null },
  ],
};

beforeEach(() => {
  mockCalls.length = 0;
  mockFailOn = null;
});

describe('downloadModule', () => {
  it('met les langues demandées dans le cache, sous les clés du lecteur', async () => {
    const qc = new QueryClient();
    const progress = jest.fn();
    const entry = await downloadModule(qc, module, ['fr', 'en', 'ha'], {
      onProgress: progress,
      now: () => 42,
    });

    expect(entry).toMatchObject({
      slug: 'ia',
      title: 'IA',
      emoji: '🤖',
      lessonIds: ['l1', 'l2'],
      downloadedAt: 42,
    });
    expect(entry.bytes).toBeGreaterThan(0);
    expect(qc.getQueryData(['lesson', 'l1', 'ha'])).toMatchObject({
      bodyLang: 'ha',
      body: { title: 'L1 ha' },
    });
    // Pas de haoussa pour l2 : repli français, comme dans le lecteur.
    expect(qc.getQueryData(['lesson', 'l2', 'ha'])).toMatchObject({
      bodyLang: 'fr',
      body: { title: 'L2 fr' },
    });
    expect(progress).toHaveBeenNthCalledWith(1, { done: 0, total: 6 });
    expect(progress).toHaveBeenLastCalledWith({ done: 6, total: 6 });
    expect(cachedLessonCount(qc, entry)).toBe(2);
    // Gardé tant que le module n'est pas supprimé.
    expect(qc.getQueryCache().find({ queryKey: ['lesson', 'l1', 'fr'] })?.gcTime).toBe(Infinity);
  });

  it('ne télécharge que la langue de l’app, puis garde celle-ci quand on en ajoute une', async () => {
    const qc = new QueryClient();
    const french = await downloadModule(qc, module, ['fr']);
    expect(mockCalls).toEqual(['l1:fr', 'l2:fr']);
    expect(french.langs).toEqual(['fr']);
    expect(cachedLessonCount(qc, french)).toBe(2);

    const both = await downloadModule(qc, module, ['en'], { previous: french });
    expect(both.langs).toEqual(['fr', 'en']);
    expect(both.bytes).toBeGreaterThan(french.bytes);
    expect(cachedLessonCount(qc, both)).toBe(2);
  });

  it('leçon ajoutée au cours depuis : ne prend que ce qui manque, dans les langues déjà là', async () => {
    const qc = new QueryClient();
    const before = await downloadModule(qc, module, ['fr', 'en']);
    const longer = { ...module, lessons: [...module.lessons, { ...module.lessons[0]!, id: 'l3' }] };
    expect(missingLessons(module, before)).toBe(0);
    expect(missingLessons(longer, before)).toBe(1);
    expect(missingLessons(longer, undefined)).toBe(0);

    mockCalls.length = 0;
    const after = await downloadModule(qc, longer, ['fr'], { previous: before });
    expect(new Set(mockCalls.map((call) => call.split(':')[0]))).toEqual(new Set(['l3']));
    expect(after.lessonIds).toEqual(['l1', 'l2', 'l3']);
    expect(after.langs).toEqual(['fr', 'en']);
    expect(cachedLessonCount(qc, after)).toBe(3);
  });

  it('module téléchargé par une version précédente : les trois langues', () => {
    const qc = new QueryClient();
    qc.setQueryData(['lesson', 'l1', 'fr'], {});
    expect(cachedLessonCount(qc, { lessonIds: ['l1'] })).toBe(0);
    qc.setQueryData(['lesson', 'l1', 'en'], {});
    qc.setQueryData(['lesson', 'l1', 'ha'], {});
    expect(cachedLessonCount(qc, { lessonIds: ['l1'] })).toBe(1);
  });

  it('une erreur réseau arrête le téléchargement', async () => {
    mockFailOn = 'l2:en';
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    await expect(downloadModule(qc, module, ['fr', 'en', 'ha'])).rejects.toThrow('réseau');
    expect(mockCalls).not.toContain('l2:ha');
  });

  it('removeModule vide le cache du module', async () => {
    const qc = new QueryClient();
    const entry = await downloadModule(qc, module, ['fr']);
    removeModule(qc, entry);
    expect(qc.getQueryData(['lesson', 'l1', 'fr'])).toBeUndefined();
    expect(cachedLessonCount(qc, entry)).toBe(0);
  });
});

describe('useDownloads', () => {
  it('enregistre, oublie, et garde le réglage Wi-Fi', () => {
    const entry = { slug: 'ia', title: 'IA', emoji: '🤖', lessonIds: ['l1'], bytes: 10, downloadedAt: 1 };
    useDownloads.getState().save(entry);
    expect(useDownloads.getState().modules.ia).toEqual(entry);
    useDownloads.getState().forget('ia');
    expect(useDownloads.getState().modules.ia).toBeUndefined();
    useDownloads.getState().setVideosWifiOnly(true);
    expect(useDownloads.getState().videosWifiOnly).toBe(true);
  });
});
