import { useQuery } from '@tanstack/react-query';

import type { UiLanguage } from '@/i18n';
import { audioKey } from '@/lesson-engine';
import { env } from '@/lib/env';

/**
 * Leçons enregistrées d'avance (voix de synthèse soignée), pour les langues que les
 * téléphones ne savent pas lire : le haoussa d'abord, puis la leçon pilote en zarma
 * (voix Namu AI). Fichiers publics du bucket Supabase `lesson-audio`, produits par
 * `scripts/lesson-audio/generate.ts` :
 *
 *   <langue>/courses/<courseId>.json   liste des blocs enregistrés de la leçon
 *   <langue>/clips/<audioKey>.mp3      un bloc (MP3 mono 32 kbit/s, ~240 Ko/min)
 */
export const RECORDED_LANGUAGES: readonly UiLanguage[] = ['ha', 'dje'];
export const AUDIO_BUCKET = 'lesson-audio';
/** Attente au plus de la liste ou d'un enregistrement : au-delà, on le dit au lieu de rester muet. */
export const AUDIO_TIMEOUT_MS = 10_000;

export const manifestPath = (lang: UiLanguage, courseId: string) => `${lang}/courses/${courseId}.json`;
export const clipPath = (lang: UiLanguage, key: string) => `${lang}/clips/${key}.mp3`;
export const audioUrl = (path: string) => `${env.supabaseUrl}/storage/v1/object/public/${AUDIO_BUCKET}/${path}`;

/** Blocs enregistrés d'une leçon : nom du bloc → taille en octets. */
export type AudioManifest = Record<string, number>;

export function parseManifest(value: unknown): AudioManifest | null {
  if (!value || typeof value !== 'object') return null;
  const clips = (value as { clips?: unknown }).clips;
  if (!clips || typeof clips !== 'object' || Array.isArray(clips)) return null;
  const out: AudioManifest = {};
  for (const [key, bytes] of Object.entries(clips)) {
    if (typeof bytes === 'number' && bytes > 0) out[key] = bytes;
  }
  return out;
}

/**
 * Adresses des enregistrements à jouer pour ces blocs, ou `null` s'il en manque un
 * (texte modifié depuis l'enregistrement, leçon pas encore enregistrée) : on lit alors
 * avec la voix du téléphone.
 */
export function recordedUrls(blocks: string[], lang: UiLanguage, manifest: AudioManifest | null): string[] | null {
  if (!manifest || blocks.length === 0) return null;
  const keys = blocks.map(audioKey);
  if (!keys.every((k) => manifest[k])) return null;
  return keys.map((k) => audioUrl(clipPath(lang, k)));
}

async function fetchManifest(lang: UiLanguage, courseId: string): Promise<AudioManifest | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AUDIO_TIMEOUT_MS);
  try {
    const res = await fetch(audioUrl(manifestPath(lang, courseId)), { signal: controller.signal });
    // 400/404 : pas d'enregistrement pour cette leçon.
    if (!res.ok) return null;
    return parseManifest(await res.json());
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Liste des enregistrements de la leçon, demandée seulement quand l'apprenant allume
 * l'écoute (quelques centaines d'octets), et gardée une semaine.
 */
export function useAudioManifest(courseId: string | undefined, lang: UiLanguage, enabled: boolean) {
  const wanted = enabled && !!courseId && RECORDED_LANGUAGES.includes(lang) && !!env.supabaseUrl;
  return useQuery({
    queryKey: ['lesson-audio', lang, courseId],
    queryFn: () => fetchManifest(lang, courseId!),
    enabled: wanted,
    staleTime: 7 * 24 * 60 * 60 * 1000,
    // Pas de nouvel essai tout seul : l'apprenant rappuie sur « Écouter ».
    retry: false,
  });
}
