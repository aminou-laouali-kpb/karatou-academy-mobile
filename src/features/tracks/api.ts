import { type QueryClient, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import { useAuth } from '@/features/auth/store';
import { useCatalog, useProgress } from '@/features/catalog/api';
import { useIsKidsMode } from '@/features/kids/store';
import { isLanguage } from '@/i18n';
import { track as trackEvent } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

import { toTracks, type Track, type TrackRow } from './model';

const DAY = 24 * 60 * 60 * 1000;
const HOUR = DAY / 24;
const NO_ROWS: TrackRow[] = [];
const NO_TRACKS: Track[] = [];

/** Parcours publiés et leurs étapes : petits, revérifiés toutes les heures, gardés hors ligne. */
function useTrackRows() {
  return useQuery({
    queryKey: ['tracks', 1],
    staleTime: HOUR,
    gcTime: 30 * DAY,
    queryFn: async (): Promise<TrackRow[]> => {
      const { data, error } = await supabase
        .from('karatou_tracks')
        .select(
          // « * » plutôt qu'une liste : les colonnes d'offre (is_paid, price_amount…) et la fiche
          // du parcours (family, level, details, stage) arrivent par des migrations du dépôt web ; les nommer avant qu'elles soient appliquées ferait
          // échouer la requête.
          '*, karatou_track_items(*)',
        )
        .eq('status', 'published')
        .order('display_order');
      if (error) throw error;
      return data as unknown as TrackRow[];
    },
  });
}

/**
 * Parcours traduits, croisés avec le catalogue et l'avancement de l'apprenant.
 * Aucun en mode Kids : ce sont des parcours de métier, faits de cours pour adultes.
 */
export function useTracks() {
  const { i18n } = useTranslation();
  const lang = isLanguage(i18n.language) ? i18n.language : 'fr';
  const rows = useTrackRows();
  const catalog = useCatalog();
  const { data: progress } = useProgress();
  const kids = useIsKidsMode();
  const all = useMemo<Track[] | undefined>(
    () =>
      rows.data && catalog.data
        ? toTracks(rows.data ?? NO_ROWS, catalog.data.modules, progress ?? [], lang)
        : undefined,
    [rows.data, catalog.data, progress, lang],
  );
  return {
    data: kids && all ? NO_TRACKS : all,
    isPending: rows.isPending || catalog.isPending,
    // En pause = hors ligne, sans données en cache pour l'une des deux requêtes.
    isPaused: (rows.isPending && rows.isPaused) || (catalog.isPending && catalog.isPaused),
    isError: rows.isError || catalog.isError,
    isRefetching: rows.isRefetching,
    refetch: () => Promise.all([rows.refetch(), catalog.refetch()]),
  };
}

/**
 * Annule un changement optimiste refusé par le serveur. Si rien n'était en cache avant,
 * `setQueryData(undefined)` serait sans effet et le faux succès resterait affiché : on vide.
 */
function rollback(qc: QueryClient, key: readonly unknown[], before: string[] | undefined) {
  if (before) qc.setQueryData(key, before);
  else void qc.resetQueries({ queryKey: key, exact: true });
}

// --- Parcours suivis --------------------------------------------------------------------------

export function useFollowedTracks() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['track-enrollments', userId],
    enabled: Boolean(userId),
    gcTime: 30 * DAY,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase.from('karatou_track_enrollments').select('track_id');
      if (error) throw error;
      return data.map((row) => row.track_id);
    },
    select: (ids) => new Set(ids),
  });
}

export function useFollowTrack() {
  const qc = useQueryClient();
  const userId = useAuth((s) => s.session?.user.id);
  const key = ['track-enrollments', userId];
  return useMutation({
    mutationFn: async ({ trackId, follow }: { trackId: string; follow: boolean }) => {
      if (!userId) throw new Error('not signed in');
      const { error } = follow
        ? await supabase.from('karatou_track_enrollments').upsert({ user_id: userId, track_id: trackId })
        : await supabase.from('karatou_track_enrollments').delete().eq('track_id', trackId);
      if (error) throw error;
    },
    onMutate: async ({ trackId, follow }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<string[]>(key);
      qc.setQueryData<string[]>(key, (ids = []) =>
        follow ? [...new Set([...ids, trackId])] : ids.filter((id) => id !== trackId),
      );
      trackEvent(follow ? 'track_followed' : 'track_unfollowed', { trackId });
      return { before };
    },
    onError: (_error, _vars, context) => rollback(qc, key, context?.before),
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });
}

// --- « Me prévenir » ----------------------------------------------------------------------------

export function useNotifyRequests() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['notify-me', userId],
    enabled: Boolean(userId),
    gcTime: 30 * DAY,
    queryFn: async (): Promise<string[]> => {
      const { data, error } = await supabase
        .from('karatou_course_requests')
        .select('track_item_id')
        .eq('source', 'notify_me');
      if (error) throw error;
      return data.map((row) => row.track_item_id).filter((id): id is string => Boolean(id));
    },
    select: (ids) => new Set(ids),
  });
}

export function useToggleNotify() {
  const qc = useQueryClient();
  const userId = useAuth((s) => s.session?.user.id);
  const { i18n } = useTranslation();
  const key = ['notify-me', userId];
  return useMutation({
    mutationFn: async ({ itemId, on }: { itemId: string; on: boolean }) => {
      if (!userId) throw new Error('not signed in');
      const language = isLanguage(i18n.language) ? i18n.language : 'fr';
      const { error } = on
        ? await supabase
            .from('karatou_course_requests')
            .insert({ user_id: userId, source: 'notify_me', track_item_id: itemId, language })
        : await supabase
            .from('karatou_course_requests')
            .delete()
            .eq('source', 'notify_me')
            .eq('track_item_id', itemId);
      // Déjà demandé (double appui) : ce n'est pas une erreur.
      if (error && error.code !== '23505') throw error;
    },
    onMutate: async ({ itemId, on }) => {
      await qc.cancelQueries({ queryKey: key });
      const before = qc.getQueryData<string[]>(key);
      qc.setQueryData<string[]>(key, (ids = []) =>
        on ? [...new Set([...ids, itemId])] : ids.filter((id) => id !== itemId),
      );
      if (on) trackEvent('track_notify_me', { itemId });
      return { before };
    },
    onError: (_error, _vars, context) => rollback(qc, key, context?.before),
    onSettled: () => void qc.invalidateQueries({ queryKey: key }),
  });
}
