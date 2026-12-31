import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useState } from 'react';

import type { Module } from '@/features/catalog/types';
import { flushQueryCache } from '@/lib/queryClient';

import { downloadedLangs, type DownloadLang } from './logic';
import { downloadModule, missingLessons, removeModule, type DownloadProgress } from './service';
import { useDownloads } from './store';

export type DownloadState =
  | { status: 'idle' }
  | { status: 'downloading'; progress: DownloadProgress }
  | { status: 'done' }
  | { status: 'error' };

/**
 * Téléchargement d'un module à la demande (jamais automatique : économie de data), dans
 * les langues `langs`. Le module est « téléchargé » quand il l'est dans toutes ces langues,
 * avec toutes ses leçons ; `missing` compte celles ajoutées au cours depuis.
 */
export function useModuleDownload(
  module: Pick<Module, 'slug' | 'title' | 'emoji' | 'lessons'> | undefined,
  langs: readonly DownloadLang[],
) {
  const queryClient = useQueryClient();
  const saved = useDownloads((s) => (module ? s.modules[module.slug] : undefined));
  const save = useDownloads((s) => s.save);
  const [state, setState] = useState<DownloadState>({ status: 'idle' });

  const start = useCallback(async () => {
    if (!module || state.status === 'downloading') return;
    setState({ status: 'downloading', progress: { done: 0, total: module.lessons.length * langs.length } });
    try {
      const entry = await downloadModule(queryClient, module, langs, {
        previous: useDownloads.getState().modules[module.slug],
        onProgress: (progress) => setState({ status: 'downloading', progress }),
      });
      // Les leçons d'abord : le module n'est marqué téléchargé qu'une fois sur le téléphone.
      flushQueryCache();
      save(entry);
      setState({ status: 'done' });
    } catch {
      setState({ status: 'error' });
    }
  }, [langs, module, queryClient, save, state.status]);

  const missing = missingLessons(module, saved);
  const inPlace =
    saved !== undefined && missing === 0 && langs.every((lang) => downloadedLangs(saved).includes(lang));
  const current: DownloadState =
    state.status === 'downloading' || state.status === 'error'
      ? state
      : { status: inPlace ? 'done' : 'idle' };
  return { state: current, saved, missing, start };
}

/** Supprime un module téléchargé (cache + liste). */
export function useRemoveDownload() {
  const queryClient = useQueryClient();
  const forget = useDownloads((s) => s.forget);
  return useCallback(
    (slug: string) => {
      const entry = useDownloads.getState().modules[slug];
      if (entry) removeModule(queryClient, entry);
      forget(slug);
    },
    [forget, queryClient],
  );
}
