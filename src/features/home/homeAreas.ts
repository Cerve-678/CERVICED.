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
  /** The city it's part of, for Home's "Around <city>" title. A place name, so not translated. */
  city: string;
  latitude: number;
  longitude: number;
  radiusMiles: number;
}

export const HOME_AREAS: readonly HomeArea[] = [
  { key: 'central-london', title: 'CENTRAL LONDON', name: 'Central London', city: 'London', latitude: 51.513, longitude: -0.125, radiusMiles: 2.5 },
  { key: 'east-london', title: 'EAST LONDON', name: 'East London', city: 'London', latitude: 51.545, longitude: 0.02, radiusMiles: 5 },
  { key: 'north-london', title: 'NORTH LONDON', name: 'North London', city: 'London', latitude: 51.59, longitude: -0.11, radiusMiles: 5 },
  { key: 'south-london', title: 'SOUTH LONDON', name: 'South London', city: 'London', latitude: 51.445, longitude: -0.1, radiusMiles: 5.5 },
  { key: 'west-london', title: 'WEST LONDON', name: 'West London', city: 'London', latitude: 51.51, longitude: -0.29, radiusMiles: 5 },
  { key: 'manchester', title: 'MANCHESTER', name: 'Manchester', city: 'Manchester', latitude: 53.48, longitude: -2.24, radiusMiles: 8 },
  { key: 'birmingham', title: 'BIRMINGHAM', name: 'Birmingham', city: 'Birmingham', latitude: 52.48, longitude: -1.89, radiusMiles: 8 },
];

/** London's parts, all shown under Around London. */
export const LONDON_ROW_KEYS: readonly string[] = ['east-london', 'south-london', 'north-london', 'west-london'];
export const DEFAULT_HOME_CITY = 'London';

/**
 * The city Home's Around section is about, and the areas it shows: the
 * client's own city (owner, 2026-12-30: "around london or manchester or where
 * the user is from"). London, with its parts, when they're in London, outside
 * every area, or their place isn't known yet; the area they're in, if it's in
 * London but not one of the parts (Central), comes first.
 */
export function aroundCity(homeArea: HomeArea | null): { city: string; areas: HomeArea[] } {
  if (homeArea && homeArea.city !== DEFAULT_HOME_CITY) return { city: homeArea.city, areas: [homeArea] };
  const parts = HOME_AREAS.filter(area => LONDON_ROW_KEYS.includes(area.key));
  const areas = homeArea && !LONDON_ROW_KEYS.includes(homeArea.key) ? [homeArea, ...parts] : parts;
  return { city: DEFAULT_HOME_CITY, areas };
}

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
