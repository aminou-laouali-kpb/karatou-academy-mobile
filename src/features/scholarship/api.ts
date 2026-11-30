import { useMutation, useQueryClient } from '@tanstack/react-query';

import { track } from '@/lib/analytics';
import { supabase } from '@/lib/supabase';

import { isSuccess, normalizeCode, parseRedeemResult } from './model';

/** Saisie d'un code de bourse (E18). Le serveur limite les essais ratés. */
export function useRedeemScholarship() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async (raw: string) => {
      const code = normalizeCode(raw);
      const { data, error } = await supabase.rpc('karatou_redeem_scholarship', { input_code: code });
      if (error) throw error;
      return parseRedeemResult(data, code);
    },
    onSuccess: (result) => {
      track('scholarship_redeemed', { result: result.outcome });
      // Une bourse ouvre l'accès au catalogue et à l'onglet Organisation.
      if (isSuccess(result.outcome)) void client.invalidateQueries();
    },
  });
}
