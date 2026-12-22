import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import type { Session, XpBreakdown } from '@/lesson-engine';
import { mmkvJSONStorage } from '@/lib/persistStorage';

import type { AttemptResult } from './attemptResult';

/** Leçon en cours, reprise après un appel entrant ou un kill de l'app (fiche §6.5). */
export type ActiveLesson = {
  /** `module/cours/langue` */
  key: string;
  session: Session;
};

/** Bilan affiché sur l'écran de fin de leçon (E09). */
export type LessonSummary = {
  moduleSlug: string;
  courseId: string;
  title: string;
  xp: XpBreakdown;
  accuracy: number;
  gradedCount: number;
  durationMs: number;
  firstCompletion: boolean;
  /** `false` : progression jamais lue sur ce téléphone, donc XP impossible à estimer (rejeu ?). */
  xpKnown?: boolean;
  /** Quiz validé (≥ 70 %), ou leçon déjà terminée. Estimation locale. */
  quizPassed: boolean;
  /** Clé d'idempotence de la tentative envoyée par la file hors ligne. */
  attemptId: string;
  /** `false` pour un aperçu (écran dev) : rien n'a été mis dans la file. */
  sent: boolean;
};

/** Leçon que le serveur a refusée pour de bon (contenu modifié, par exemple) : elle est à refaire. */
export type RejectedLesson = {
  /** Clé d'idempotence de la tentative refusée. */
  id: string;
  moduleSlug: string;
  courseId: string;
};

/** Au-delà, les refus les plus anciens sont oubliés. */
export const MAX_REJECTED = 20;

type LessonState = {
  active: ActiveLesson | null;
  /** Réponses aux questions de réflexion, gardées sur le téléphone (v1). */
  reflections: Record<string, string>;
  lastSummary: LessonSummary | null;
  /** Réponse du serveur pour la dernière tentative envoyée (chiffres officiels). */
  lastResult: { attemptId: string; result: AttemptResult } | null;
  /** Leçons refusées par le serveur, de la plus ancienne à la plus récente. */
  rejected: RejectedLesson[];
  setActive: (active: ActiveLesson | null) => void;
  setReflection: (key: string, text: string) => void;
  setLastSummary: (summary: LessonSummary | null) => void;
  setLastResult: (attemptId: string, result: AttemptResult) => void;
  addRejected: (lesson: RejectedLesson) => void;
  /** Leçon refaite et enregistrée. */
  forgetRejected: (lesson: Pick<RejectedLesson, 'moduleSlug' | 'courseId'>) => void;
  /** L'apprenant a lu l'avertissement et ne veut pas refaire ces leçons. */
  dismissRejected: () => void;
  /** Efface tout ce qui appartient à l'apprenant (changement de compte). */
  reset: () => void;
};

const sameLesson = (a: Pick<RejectedLesson, 'moduleSlug' | 'courseId'>, b: typeof a) =>
  a.moduleSlug === b.moduleSlug && a.courseId === b.courseId;

const EMPTY = {
  active: null,
  reflections: {},
  lastSummary: null,
  lastResult: null,
  rejected: [],
} satisfies Partial<LessonState>;

export const lessonKey = (moduleSlug: string, courseId: string, lang: string) =>
  `${moduleSlug}/${courseId}/${lang}`;

export const useLessonStore = create<LessonState>()(
  persist(
    (set) => ({
      ...EMPTY,
      setActive: (active) => set({ active }),
      setReflection: (key, text) => set((state) => ({ reflections: { ...state.reflections, [key]: text } })),
      setLastSummary: (lastSummary) => set({ lastSummary }),
      setLastResult: (attemptId, result) => set({ lastResult: { attemptId, result } }),
      addRejected: (lesson) =>
        set((state) => ({
          rejected: [...state.rejected.filter((r) => !sameLesson(r, lesson)), lesson].slice(-MAX_REJECTED),
        })),
      forgetRejected: (lesson) =>
        set((state) => ({ rejected: state.rejected.filter((r) => !sameLesson(r, lesson)) })),
      dismissRejected: () => set({ rejected: [] }),
      reset: () => set(EMPTY),
    }),
    { name: 'lesson-v1', storage: mmkvJSONStorage },
  ),
);
