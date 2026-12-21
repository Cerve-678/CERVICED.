import { useEffect, useState } from 'react';
import { getListingIdsMatchingMenu } from '../../services/databaseService';
import { logger } from '../../utils/logger';

/**
 * The listings whose service menu matches these phrases (see
 * listingMenuFacets.ts), or null while nothing is asked. While a new choice
 * loads, the last answer stands in, so listings don't blink out and back;
 * before the first answer, and when the read fails, it's an empty set, so a
 * filter that is on never lets every listing through unjudged.
 */
export function useListingMenuMatch(phrases: string[][] | null, label: string): Set<string> | null {
  const key = phrases?.length ? JSON.stringify(phrases) : null;
  const [answer, setAnswer] = useState<{ key: string; ids: Set<string> } | null>(null);
  useEffect(() => {
    if (!key) return;
    let cancelled = false;
    getListingIdsMatchingMenu(JSON.parse(key) as string[][], null)
      .then(ids => { if (!cancelled) setAnswer({ key, ids }); })
      .catch((error: unknown) => {
        logger.error(`[Search] listing ${label} filter failed:`, error);
        if (!cancelled) setAnswer({ key, ids: new Set() });
      });
    return () => { cancelled = true; };
  }, [key, label]);
  if (!key) return null;
  return answer?.ids ?? new Set();
}
