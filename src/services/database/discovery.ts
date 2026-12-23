import { supabase } from '../../lib/supabase';
import { getListingIdsMatchingMenu, PUBLIC_PROVIDER_SUMMARY_SELECT } from './providers';
import type { Database } from '../../types/supabase';
import type { PublicProviderSummary } from '../../types/database';
import type { discoveryIntent } from '../../features/providers/discovery';
import { logger } from '../../utils/logger';

export type DiscoveryHit = Database['public']['Functions']['search_discovery']['Returns'][number];
type Summary = PublicProviderSummary & { instagram?: string | null };
export async function discoverBusinesses(intent: ReturnType<typeof discoveryIntent>, category?: string) {
  const hits = new Map<string, DiscoveryHit>();
  const providers: Summary[] = [];
  if (intent.terms.length) {
    try {
      const { data, error } = await supabase.rpc('search_discovery', {
        p_terms: intent.terms,
        p_locations: intent.locations,
        p_category: category ?? null,
        p_ceiling: intent.ceiling,
      });
      if (error) throw error;
      for (const row of data ?? []) hits.set(row.provider_id, row);
      if (hits.size) {
        const { data: profiles, error: readError } = await supabase
          .from('providers')
          .select(`${PUBLIC_PROVIDER_SUMMARY_SELECT}, instagram`)
          .eq('is_active', true)
          .eq('has_gone_live', true)
          .in('id', [...hits.keys()]);
        if (readError) throw readError;
        providers.push(...((profiles ?? []) as Summary[]));
      }
    } catch (e) {
      // Older deployments can still use the existing provider/menu lookups.
      logger.warn('[Search] index unavailable', e);
    }
  }
  return { hits, providers };
}

export async function recordDiscoveryAction(
  term: string,
  action: { provider_id: string } | { revised_to: string },
) {
  const { error } = await supabase.from('discovery_actions').insert({ term, ...action });
  if (error) throw error;
}

// One lookup supplies both menu membership and the count used in Recommended.
// Older databases still support membership, but have no quantity evidence.
export async function searchMenuMatches(phrases: string[][], ceiling: number | null) {
  const counts = new Map<string, number>();
  if (phrases.length) {
    try {
      const { data, error } = await supabase.rpc('search_service_counts', {
        p_phrases: phrases, p_ceiling: ceiling,
      });
      if (error) throw error;
      if (data && typeof data === 'object' && !Array.isArray(data)) {
        for (const [id, count] of Object.entries(data)) {
          if (typeof count === 'number' && count > 0) counts.set(id, count);
        }
        return { counts, ids: new Set(counts.keys()) };
      }
    } catch (error) {
      logger.warn('[Search] service counts unavailable', error);
    }
  }
  const ids = phrases.length || ceiling
    ? await getListingIdsMatchingMenu(phrases, ceiling ? { min: 0, max: ceiling } : null)
      .catch(error => {
        logger.error('[Search] directory menu search failed:', error);
        return new Set<string>();
      })
    : new Set<string>();
  return { counts, ids };
}
