import { useQuery } from '@tanstack/react-query';

import { useAuth } from '@/features/auth/store';
import { supabase } from '@/lib/supabase';

import { parseLeague, parseMembers } from './model';

/** Ligue de la semaine de l'apprenant (classement, zones, compte à rebours). */
export function useLeague() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['league', userId],
    enabled: Boolean(userId),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('karatou_get_league');
      if (error) throw error;
      const league = parseLeague(data);
      if (!league) throw new Error('unexpected league payload');
      return league;
    },
  });
}

/** Organisations actives de l'apprenant (onglet « Mon organisation »). */
export function useMyOrganizations() {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['my-organizations', userId],
    enabled: Boolean(userId),
    staleTime: 10 * 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase
        .from('karatou_org_memberships')
        .select('organization_id, karatou_organizations(name)')
        .eq('user_id', userId!)
        .eq('status', 'active');
      if (error) throw error;
      const seen = new Set<string>();
      return (data ?? [])
        .map((m) => {
          const org = m.karatou_organizations as { name?: string } | { name?: string }[] | null;
          const name = Array.isArray(org) ? org[0]?.name : org?.name;
          return { id: m.organization_id, name: name ?? m.organization_id };
        })
        .filter((o) => (seen.has(o.id) ? false : (seen.add(o.id), true)));
    },
  });
}

/** Classement hebdomadaire des membres d'une organisation. */
export function useOrgLeaderboard(orgId: string | null) {
  const userId = useAuth((s) => s.session?.user.id);
  return useQuery({
    queryKey: ['org-leaderboard', userId, orgId],
    enabled: Boolean(userId && orgId),
    staleTime: 60 * 1000,
    queryFn: async () => {
      const { data, error } = await supabase.rpc('karatou_get_org_leaderboard', { org_id: orgId! });
      if (error) throw error;
      return parseMembers((data as { members?: unknown } | null)?.members);
    },
  });
}
