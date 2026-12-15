import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/store';
import { learnerHomeKey } from '@/features/gamification/api';
import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

import { normalizeReferralCode, parseClaimOutcome, parseMyReferral } from './model';

const referralKey = (userId: string | undefined) => ['referral', userId] as const;

/** Mon code d'invitation (créé par la base au premier appel) et mes filleuls. */
export function useMyReferral() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: referralKey(userId),
    enabled: Boolean(userId),
    staleTime: 5 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('karatou_my_referral');
      if (error) throw error;
      return parseMyReferral(data);
    },
  });
}

/** Le filleul déclare le code reçu ; l'XP éventuel est versé par la base. */
export function useClaimReferral() {
  const client = useQueryClient();
  const userId = useAuth((s) => s.session?.user.id);
  return useMutation({
    mutationFn: async (raw: string) => {
      const { data, error } = await supabase.rpc('karatou_claim_referral', {
        p_code: normalizeReferralCode(raw),
      });
      if (error) throw error;
      return parseClaimOutcome(data);
    },
    onSuccess: (outcome) => {
      track('referral_claimed', { result: outcome });
      if (outcome === 'ok') void client.invalidateQueries({ queryKey: learnerHomeKey(userId) });
    },
  });
}
