import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/store';
import { track } from '@/lib/analytics';
import { classifyStatus } from '@/lib/offlineQueue';
import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

import { isRefusedForGood, parseCertificates } from './model';

export const certificatesKey = (userId: string | undefined) => ['certificates', userId] as const;

/** Mes certificats, du plus récent au plus ancien. */
export function useCertificates() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: certificatesKey(userId),
    enabled: Boolean(userId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from('karatou_certificates')
        .select('id, uid, user_name, module_slug, module_name, issued_at, expires_at, status')
        // La base laisse un administrateur lire les certificats de tout le monde.
        .eq('user_id', userId!)
        .order('issued_at', { ascending: false });
      if (error) throw error;
      return parseCertificates(data);
    },
  });
}

/**
 * Émission à la fin d'un module (RPC idempotente). Appelée depuis la file hors
 * ligne : une erreur passagère fait rejouer la tentative (idempotente elle
 * aussi), donc l'émission finit par passer. `null` : la base refuse pour de bon.
 */
export async function issueCertificate(moduleSlug: string, userId: string) {
  const { data, error, status } = await supabase.rpc('karatou_issue_certificate', {
    input_module_slug: moduleSlug,
  });
  if (error) {
    if (isRefusedForGood(error)) return null;
    throw classifyStatus(status, error);
  }
  const [certificate] = parseCertificates(data);
  track('certificate_issued', { module: moduleSlug });
  await queryClient.invalidateQueries({ queryKey: certificatesKey(userId) });
  return certificate ?? null;
}

/**
 * Certificat de parcours : la base vérifie que toutes les étapes sont publiées et
 * terminées. En ligne seulement (l'apprenant appuie sur un bouton et attend la réponse).
 */
export async function issueTrackCertificate(trackSlug: string, userId: string) {
  const { data, error, status } = await supabase.rpc('karatou_issue_track_certificate', {
    p_track_slug: trackSlug,
  });
  if (error) {
    if (isRefusedForGood(error)) return null;
    throw classifyStatus(status, error);
  }
  const [certificate] = parseCertificates(data);
  track('certificate_issued', { track: trackSlug });
  await queryClient.invalidateQueries({ queryKey: certificatesKey(userId) });
  return certificate ?? null;
}
