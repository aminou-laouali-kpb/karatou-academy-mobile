import { router } from 'expo-router';
import { useState } from 'react';

import { useAuth } from '@/features/auth/store';
import { offlineQueue, retrySyncNow } from '@/features/lesson/queue';

import { useCertificates } from './api';
import type { Certificate } from './model';

/** `syncFirst` : des leçons attendent encore d'être envoyées, la base ne peut pas délivrer. */
export type ClaimError = 'syncFirst' | 'failed';

const hasUnsentLessons = (userId: string) =>
  offlineQueue.items().some((item) => item.userId === userId && item.kind === 'lesson_completed');

/**
 * Ouvre un certificat (de module ou de parcours), en le demandant d'abord à la base s'il
 * n'est pas encore délivré. La base ne compte que ce qu'elle a reçu : les leçons encore sur
 * le téléphone partent avant la demande.
 *
 * `moduleSlug` : la clé du certificat en base (`track:<slug>` pour un parcours).
 */
export function useCertificateClaim(
  moduleSlug: string,
  issue: (userId: string) => Promise<Certificate | null>,
) {
  const userId = useAuth((s) => s.session?.user.id);
  const certificates = useCertificates();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<ClaimError | null>(null);
  // Un certificat expiré se redemande : la base en émet un nouveau si les leçons sont toujours finies.
  const existing = certificates.data?.find((c) => c.moduleSlug === moduleSlug && c.status === 'active');

  const open = (uid: string) => router.push({ pathname: '/certificates/[uid]', params: { uid } });
  const claim = async () => {
    if (existing) return open(existing.uid);
    if (!userId) return;
    setBusy(true);
    setError(null);
    try {
      if (hasUnsentLessons(userId)) await retrySyncNow();
      if (hasUnsentLessons(userId)) return setError('syncFirst');
      const certificate = await issue(userId);
      if (certificate) open(certificate.uid);
      else setError('failed');
    } catch {
      setError('failed');
    } finally {
      setBusy(false);
    }
  };

  return { certificates, existing, busy, error, claim };
}
