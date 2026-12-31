import { useCatalog } from '@/features/catalog/api';
import { useTracks } from '@/features/tracks/api';

import { isTrackCertificate, trackCertificateKey, type Certificate } from './model';

/**
 * Titre d'un certificat dans la langue de l'app, pris dans le catalogue ou les parcours. La
 * base ne garde que le titre français : il sert de repli (cours dépublié, catalogue pas lu).
 */
export function useCertificateTitle() {
  const catalog = useCatalog();
  const tracks = useTracks();
  return (c: Pick<Certificate, 'moduleSlug' | 'moduleName'>): string => {
    const title = isTrackCertificate(c)
      ? tracks.data?.find((track) => trackCertificateKey(track.slug) === c.moduleSlug)?.title
      : catalog.data?.modules.find((module) => module.slug === c.moduleSlug)?.title;
    return title || c.moduleName;
  };
}
