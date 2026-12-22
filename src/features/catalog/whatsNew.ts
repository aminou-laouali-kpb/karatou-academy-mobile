import { useState } from 'react';
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Language } from '@/i18n';
import { mmkvJSONStorage } from '@/lib/persistStorage';

import { moduleContentLanguage } from './localize';
import type { Module } from './types';

/** Un cours reste « Nouveau » pendant deux semaines après sa publication. */
export const NEW_FOR_DAYS = 14;
const DAY = 24 * 60 * 60 * 1000;

function publishedTime(module: Pick<Module, 'publishedAt'>): number | null {
  if (!module.publishedAt) return null;
  const time = Date.parse(module.publishedAt);
  return Number.isNaN(time) ? null : time;
}

/** Vrai si le cours a été publié il y a moins de {@link NEW_FOR_DAYS} jours. */
export function isNewModule(module: Pick<Module, 'publishedAt'>, now: number): boolean {
  const time = publishedTime(module);
  return time !== null && time <= now && now - time < NEW_FOR_DAYS * DAY;
}

/**
 * Bannière « Quoi de neuf » : les cours nouveaux que l'apprenant n'a pas encore vus
 * (publiés après sa dernière fermeture de la bannière), les plus récents d'abord.
 * Ceux écrits (surtout) dans sa langue passent devant ; s'il n'y en a aucun, on montre les autres.
 */
export function whatsNew(
  modules: Module[],
  lang: Language,
  now: number,
  seenAt: string | null,
): Module[] {
  const seen = seenAt ? Date.parse(seenAt) : Number.NaN;
  const fresh = modules
    .filter((m) => isNewModule(m, now))
    .filter((m) => Number.isNaN(seen) || publishedTime(m)! > seen)
    .sort((a, b) => publishedTime(b)! - publishedTime(a)!);
  const mine = fresh.filter((m) => moduleContentLanguage(m, lang) === null);
  return mine.length > 0 ? mine : fresh;
}

/** Instant figé au montage de l'écran (badge « Nouveau », bannière). */
export function useMountTime(): number {
  const [now] = useState(() => Date.now());
  return now;
}

type WhatsNewState = {
  /** Date (ISO) de la dernière fermeture de la bannière. */
  seenAt: string | null;
  dismiss: (now?: Date) => void;
};

export const useWhatsNewStore = create<WhatsNewState>()(
  persist(
    (set) => ({
      seenAt: null,
      dismiss: (now = new Date()) => set({ seenAt: now.toISOString() }),
    }),
    { name: 'whats-new.v1', storage: mmkvJSONStorage, version: 1 },
  ),
);
