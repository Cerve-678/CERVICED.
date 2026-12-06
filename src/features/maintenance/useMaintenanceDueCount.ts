// src/features/maintenance/useMaintenanceDueCount.ts
//
// The "N due" badge on the Profile tab's Beauty Profile row (or "N new" when
// nothing is due but an appointment is waiting for the client's answer). Re-read on every
// focus (the tab screen never unmounts). Counts exactly what the Maintenance
// card counts — countDueItems with the same upcoming-booking coverage — so the
// badge and the card can't disagree. A failed read shows no badge rather than
// a wrong one; it is logged, not surfaced.
//
// Tab switches re-focus this screen constantly, so a successful read is reused
// for REFRESH_MS. Changes made in Beauty Profile still show promptly: coming
// back from that stack is a focus well after the window in normal use, and the
// window is short.

const REFRESH_MS = 60_000;

import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getMaintenanceItems, getUpcomingMaintenanceCoverage } from '../../services/databaseService';
import { dateToYMD } from '../../utils/dateUtils';
import { logger } from '../../utils/logger';
import { countAsks, countDueItems } from './presentation';

export interface MaintenanceBadge {
  /** Reminders that need the client now. */
  due: number;
  /** Appointments waiting for her answer to "remember this?". */
  asks: number;
}

const NO_BADGE: MaintenanceBadge = { due: 0, asks: 0 };

export function useMaintenanceDueCount(enabled: boolean): MaintenanceBadge {
  const [count, setCount] = useState<MaintenanceBadge>(NO_BADGE);
  const lastReadAt = useRef(0);

  useFocusEffect(useCallback(() => {
    if (!enabled) { setCount(NO_BADGE); lastReadAt.current = 0; return; }
    if (Date.now() - lastReadAt.current < REFRESH_MS) return;
    let cancelled = false;
    Promise.all([getMaintenanceItems(), getUpcomingMaintenanceCoverage()])
      .then(([items, coverage]) => {
        if (cancelled) return;
        lastReadAt.current = Date.now();
        setCount({
          due: countDueItems(items, dateToYMD(new Date()), {
            serviceIds: new Set(coverage.serviceIds),
            providerIds: new Set(coverage.providerIds),
          }),
          asks: countAsks(items),
        });
      })
      .catch(err => {
        if (cancelled) return;
        logger.warn('[Maintenance] due badge read failed:', err);
        setCount(NO_BADGE);
      });
    return () => { cancelled = true; };
  }, [enabled]));

  return count;
}
