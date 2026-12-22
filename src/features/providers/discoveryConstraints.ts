import type { ServiceSearchResult } from '../../services/databaseService';
import type { discoveryIntent, Point } from './discovery';
import { getDistanceKm } from '../../utils/distance';

type Card = Point & {
  providerId: string;
  isListing: boolean;
  isLinkOnly: boolean;
  name: string;
  location: string;
};
export async function constrainDiscovery<T extends Card>(
  intent: ReturnType<typeof discoveryIntent>,
  cards: T[],
  services: ServiceSearchResult[],
  current: () => boolean,
) {
  let matched = cards;
  let note = '';
  if (intent.station) {
    if (/^(?:train |tube )?station$/i.test(intent.station)) {
      note = 'Add a station name, for example “near Victoria station”.';
    } else {
      const location = require('expo-location') as typeof import('expo-location');
      const point = (await location.geocodeAsync(intent.station + ', UK').catch(() => []))[0];
      if (point) {
        matched = cards.filter(
          (c) =>
            c.latitude != null &&
            c.longitude != null &&
            getDistanceKm(c.latitude, c.longitude, point.latitude, point.longitude) <= 1.61,
        );
        note = 'Within one mile of ' + intent.station;
      } else {
        note = 'Station not located. Showing results without a distance limit.';
      }
    }
  }
  if (intent.hairIncluded) {
    note = [note, 'Check with the provider whether hair is included in the price.'].filter(Boolean).join(' · ');
  }
  if (!intent.date || !current()) return { matched, services, note };
  const { AvailabilityService } = require('../../services/AvailabilityService') as typeof import('../../services/AvailabilityService');
  const eligible = new Set(matched.filter((c) => !c.isListing && !c.isLinkOnly).map((c) => c.providerId));
  const open: ServiceSearchResult[] = [];
  const candidates = services.filter((s) => eligible.has(s.providerId));
  for (let start = 0; start < candidates.length && current(); start += 5) {
    const batch = candidates.slice(start, start + 5);
    const checks = await Promise.all(
      batch.map(async (s) => {
        const slots = await AvailabilityService.getAvailableSlots(
          s.providerSlug,
          intent.date,
          s.durationMinutes ? s.durationMinutes + ' min' : undefined,
          s.serviceId,
        );
        return slots.some((slot) => !slot.isBooked && !slot.isByRequest && !slot.unbookable);
      }),
    );
    open.push(...batch.filter((_, i) => checks[i]));
  }
  const available = new Set(open.map((s) => s.providerId));
  return {
    matched: matched.filter((c) => available.has(c.providerId)),
    services: open,
    note: [
      note,
      candidates.length
        ? 'Open slots on ' + intent.date
        : 'Enter a treatment to check live slots on ' + intent.date,
    ]
      .filter(Boolean)
      .join(' · '),
  };
}
