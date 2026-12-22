import { getDistanceKm, KM_PER_MILE } from '../../utils/distance';

/**
 * The areas Home can show a row for: a client gets the one they're in, with
 * the listings on the map inside it (owner, 2026-12-21: "east london
 * providers"). Centres and radii are drawn so London's parts barely overlap;
 * the counts on live that day were South 300, East 232, North 125,
 * Manchester 112, Birmingham 86, West 72 (by their address text).
 */
export interface HomeArea {
  key: string;
  /** Shown in the row's title ("EAST LONDON PROVIDERS"). Place names, so not translated. */
  title: string;
  /** The same place as Search's filter chip reads it. */
  name: string;
  latitude: number;
  longitude: number;
  radiusMiles: number;
}

export const HOME_AREAS: readonly HomeArea[] = [
  { key: 'central-london', title: 'CENTRAL LONDON', name: 'Central London', latitude: 51.513, longitude: -0.125, radiusMiles: 2.5 },
  { key: 'east-london', title: 'EAST LONDON', name: 'East London', latitude: 51.545, longitude: 0.02, radiusMiles: 5 },
  { key: 'north-london', title: 'NORTH LONDON', name: 'North London', latitude: 51.59, longitude: -0.11, radiusMiles: 5 },
  { key: 'south-london', title: 'SOUTH LONDON', name: 'South London', latitude: 51.445, longitude: -0.1, radiusMiles: 5.5 },
  { key: 'west-london', title: 'WEST LONDON', name: 'West London', latitude: 51.51, longitude: -0.29, radiusMiles: 5 },
  { key: 'manchester', title: 'MANCHESTER', name: 'Manchester', latitude: 53.48, longitude: -2.24, radiusMiles: 8 },
  { key: 'birmingham', title: 'BIRMINGHAM', name: 'Birmingham', latitude: 52.48, longitude: -1.89, radiusMiles: 8 },
];

/** The area a Home row's See more hands to Search, by its key. */
export function homeAreaByKey(key: string | undefined): HomeArea | null {
  return key ? HOME_AREAS.find(area => area.key === key) ?? null : null;
}

export function milesBetween(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }): number {
  return getDistanceKm(a.latitude, a.longitude, b.latitude, b.longitude) / KM_PER_MILE;
}

/** The area a client is in: the nearest centre whose radius holds them, or null outside them all. */
export function areaFor(coords: { latitude: number; longitude: number } | null): HomeArea | null {
  if (!coords) return null;
  let best: { area: HomeArea; miles: number } | null = null;
  for (const area of HOME_AREAS) {
    const miles = milesBetween(coords, area);
    if (miles <= area.radiusMiles && (!best || miles < best.miles)) best = { area, miles };
  }
  return best?.area ?? null;
}

/** Whether a point on the map is inside an area. */
export function isInArea(area: HomeArea, point: { latitude: number | null; longitude: number | null }): boolean {
  if (point.latitude == null || point.longitude == null) return false;
  return milesBetween(area, { latitude: point.latitude, longitude: point.longitude }) <= area.radiusMiles;
}

/**
 * Where Home puts the row that sits between Male services and Kids services
 * (owner, 2026-12-22: West London "in between kids and male"). Each of those
 * two sections is in the early slot when it suits the viewer and at the foot
 * of the page when it doesn't, so they can land far apart. The row goes
 * straight after whichever of the two comes first, which keeps it between
 * them in every order:
 * - 'afterEarlyMale': after Male in the early slot (and before Kids if that's early too)
 * - 'afterEarlyKids': after Kids in the early slot, when Male is at the foot
 * - 'beforeEarlyKids': just before Kids in the early slot, when there's no Male section
 * - 'afterLateMale': after Male at the foot (and before Kids there)
 * - 'beforeLateKids': just before Kids at the foot, when there's no Male section
 * - 'early': in the early slot on its own, with neither section on the page
 */
export type BetweenMaleKidsSlot =
  | 'afterEarlyMale' | 'afterEarlyKids' | 'beforeEarlyKids' | 'afterLateMale' | 'beforeLateKids' | 'early';

export function betweenMaleKidsSlot(male: { shown: boolean; early: boolean }, kids: { shown: boolean; early: boolean }): BetweenMaleKidsSlot {
  if (male.shown && male.early) return 'afterEarlyMale';
  if (kids.shown && kids.early) return male.shown ? 'afterEarlyKids' : 'beforeEarlyKids';
  if (male.shown) return 'afterLateMale';
  if (kids.shown) return 'beforeLateKids';
  return 'early';
}
