import { useTranslation } from 'react-i18next';

import type { Track } from './model';

/** « Débutant à intermédiaire · Environ 4 h » ; vide si rien n'est connu. */
export function useTrackFacts(track: Pick<Track, 'level' | 'minutes'>): string {
  const { t } = useTranslation();
  const { level, minutes } = track;
  const duration =
    minutes <= 0
      ? null
      : minutes < 60
        ? t('tracks.aboutMinutes', { minutes })
        : t('tracks.aboutHours', { hours: Math.round(minutes / 60) });
  return [level ? t(`tracks.levels.${level}`) : null, duration].filter(Boolean).join(' · ');
}
