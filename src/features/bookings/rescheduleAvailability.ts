import { AvailabilityService } from '../../services/AvailabilityService';
import { rescheduleCandidateDates, RESCHEDULE_MAX_DATES } from '../../utils/rescheduleWindow';
import type { RescheduleSlotDay } from './suggestedRescheduleSlots';

/**
 * The provider's real open times a client could move a booking to, probed
 * across the reschedule window (see rescheduleCandidateDates for where it
 * starts) through getAvailableSlots: the same buffer-, notice- and
 * booking-window-aware source the new-booking picker and the provider's own
 * reschedule sheet use. Only days with openings come back.
 *
 * Shared by the client's reschedule screen and Becca, so the times Becca
 * suggests are exactly the ones that screen offers.
 */
export async function fetchRealRescheduleDates(
  providerId: string,
  currentDate: string,
  isActive: () => boolean = () => true,
  onDates: (dates: RescheduleSlotDay[]) => void = () => {},
  /** The booking's service, so a time past its latest start isn't offered
   *  only to be refused by the check on submit. */
  serviceId?: string,
  now: Date = new Date(),
): Promise<RescheduleSlotDay[]> {
  const candidateDates = rescheduleCandidateDates(currentDate, now);

  // Probe in small batches and stop once there are enough open dates. The
  // old all-at-once Promise.all fanned a 14-day horizon into dozens of
  // concurrent availability reads even when the first week was wide open.
  const openDates: RescheduleSlotDay[] = [];
  const batchSize = 3;
  for (let offset = 0; offset < candidateDates.length; offset += batchSize) {
    if (!isActive()) return openDates;
    const batch = candidateDates.slice(offset, offset + batchSize);
    const results = await Promise.all(
      batch.map(async date => ({
        date,
        times: await AvailabilityService.getAvailableSlotTimes(providerId, date, undefined, serviceId).catch(() => [] as string[]),
      })),
    );
    if (!isActive()) return openDates;
    for (const result of results) {
      if (result.times.length === 0) continue;
      openDates.push({ date: result.date, times: result.times });
      if (openDates.length >= RESCHEDULE_MAX_DATES) return openDates;
    }
    // Show what's found so far rather than making the client wait for all of it.
    if (openDates.length > 0) onDates([...openDates]);
  }
  return openDates;
}
