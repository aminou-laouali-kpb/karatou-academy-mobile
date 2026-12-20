import { parseLessonContent, type LessonContent } from '@/lesson-engine';

import pilot from '../../../content/pilots/zarma/zw1.dje.json';

/**
 * Leçon pilote en zarma (bêta) : la leçon 1 de « Se protéger des arnaques par
 * téléphone », traduite en zarma et lue par une voix Namu AI.
 *
 * La base n'accepte que fr, en et ha : le texte est donc embarqué dans l'app, et rien
 * n'est envoyé au serveur (ni progression ni XP). Les enregistrements sont dans le
 * bucket `lesson-audio`, sous `dje/`, comme ceux du haoussa.
 */
export const ZARMA_PILOT = {
  /** Clé de session à part : ne se mélange pas avec la vraie leçon `zamba-waya/zw1`. */
  moduleSlug: 'pilot-dje',
  /** Même identifiant que la leçon d'origine : c'est aussi le nom de sa liste d'enregistrements. */
  courseId: 'zw1',
  speechLang: 'dje',
} as const;

/** La carte de la leçon pilote n'apparaît que quand l'app est en zarma. */
export const showsZarmaPilot = (uiLanguage: string): boolean => uiLanguage === 'dje';

export const zarmaPilotBody = (): LessonContent | null => parseLessonContent(pilot);
