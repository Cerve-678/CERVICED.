// src/features/maintenance/useMaintenanceSummary.ts
//
// One cheap read of the client's maintenance for screens outside Beauty
// Profile: the "N due" badge on the Profile tab's Beauty Profile row (or
// "N new" when nothing is due but an appointment is waiting for the client's
// answer), and the reminder pills on Home. Re-read on every focus (the tab
// screens never unmount). Counts exactly what the Maintenance card counts —
// countDueItems with the same upcoming-booking coverage — so the badge, the
// pills and the card can't disagree. A failed read shows nothing rather than
// something wrong; it is logged, not surfaced.
//
// Tab switches re-focus these screens constantly, so a successful read is
// reused for REFRESH_MS. Changes made in Beauty Profile still show promptly:
// coming back from that stack is a focus well after the window in normal use,
// and the window is short.

const REFRESH_MS = 60_000;

import { useCallback, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { getMaintenanceItems, getUpcomingMaintenanceCoverage } from '../../services/databaseService';
import { dateToYMD } from '../../utils/dateUtils';
import { logger } from '../../utils/logger';
import { countAsks, countDueItems, homeMaintenanceItems, type PresentedItem } from './presentation';

export interface MaintenanceSummary {
  /** Reminders that need the client now. */
  due: number;
  /** Appointments waiting for her answer to "remember this?". */
  asks: number;
  /** Home's pills: what needs her first, then what's next (homeMaintenanceItems). */
  upNext: PresentedItem[];
  /** False until the first read has answered (or failed), so Home can wait for it. */
  loaded: boolean;
}

const NOTHING: MaintenanceSummary = { due: 0, asks: 0, upNext: [], loaded: false };

export function useMaintenanceSummary(enabled: boolean): MaintenanceSummary {
  const [summary, setSummary] = useState<MaintenanceSummary>(NOTHING);
  const lastReadAt = useRef(0);

  useFocusEffect(useCallback(() => {
    if (!enabled) { setSummary({ ...NOTHING, loaded: true }); lastReadAt.current = 0; return; }
    if (Date.now() - lastReadAt.current < REFRESH_MS) return;
    let cancelled = false;
    Promise.all([getMaintenanceItems(), getUpcomingMaintenanceCoverage()])
      .then(([items, rawCoverage]) => {
        if (cancelled) return;
        lastReadAt.current = Date.now();
        const today = dateToYMD(new Date());
        const coverage = {
          serviceIds: new Set(rawCoverage.serviceIds),
          providerIds: new Set(rawCoverage.providerIds),
        };
        setSummary({
          due: countDueItems(items, today, coverage),
          asks: countAsks(items),
          upNext: homeMaintenanceItems(items, today, coverage),
          loaded: true,
        });
      })
      .catch(err => {
        if (cancelled) return;
        logger.warn('[Maintenance] summary read failed:', err);
        setSummary({ ...NOTHING, loaded: true });
      });
    return () => { cancelled = true; };
  }, [enabled]));

  // Signed out there is nothing to read: count as loaded straight away.
  return enabled ? summary : { ...summary, loaded: true };
}
