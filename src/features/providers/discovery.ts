import { knownBookingSite } from '../bookings/externalBookings';
import { parseSearchQuery, profileSearchText } from '../../utils/searchQuery';
import { normalizeTerm } from '../../utils/fuzzyMatch';
import { searchPlaces } from '../../data/cityAreas';

export function cleanSearch(raw: string) {
  const value = profileSearchText(raw);
  if (!/^(?:https?:\/\/|www\.)/i.test(value.trim()) && !knownBookingSite(value)) return value;
  if (!/[?#]/.test(value)) return value;
  return value.trim().split(/[?#]/)[0]!.replace(/\/$/, '');
}

export function discoveryIntent(input: string, now = new Date()) {
  const value = cleanSearch(input).trim();
  const link = knownBookingSite(value) && value.includes('/');
  const day = !link && value.match(/\b(today|tomorrow)\b/i)?.[1];
  let date = '';
  if (day) {
    const d = new Date(now);
    if (day.toLowerCase() === 'tomorrow') d.setDate(d.getDate() + 1);
    date = [
      d.getFullYear(),
      String(d.getMonth() + 1).padStart(2, '0'),
      String(d.getDate()).padStart(2, '0'),
    ].join('-');
  }
  let query = day ? value.replace(/\b(?:for )?(today|tomorrow)\b/i, '').trim() : value;
  // A bare number only signals a budget after a recognisable treatment.
  const price = query.match(/^(.+?)\s+(\d{2,3})$/);
  if (
    price &&
    parseSearchQuery(price[1]!).categoryHint &&
    !/\b(by|studio|salon|bar|no)\s*$/i.test(price[1]!)
  ) {
    query = price[1] + ' under £' + price[2];
  }
  const postcode = query.match(/(?:^|\s)([a-z]{1,2}\d\d?[a-z]?)$/i)?.[1];
  if (postcode && !/\bin\s+\S+$/i.test(query) && !/^(?:2|3|4)[abc]$/i.test(postcode)) {
    query = query.slice(0, -postcode.length) + 'in ' + postcode;
  }
  const station = query.match(/\b(?:near|around|close to)\s+(.+?\s+)?(?:train |tube )?station$/i);
  if (station) query = query.slice(0, station.index).trim();
  const parsed = parseSearchQuery(query);
  const text = parsed.serviceText.toLowerCase();
  const terms = link ? [value.replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').replace(/\/$/, '')] : [text, ...parsed.serviceTerms];
  if (/^black hair(?: specialist)?$/.test(text))
    terms.push('afro hair', 'textured hair', 'coily', '4c', '4a', '4b');
  if (/^(?:builder gel|biab)$/.test(text)) terms.push('builder gel', 'biab');
  if (/\b(?:salon|studio|specialist)$/.test(text)) terms.push(text.replace(/\s+\S+$/, ''));
  if (station && !station[1]) terms.push('near station', 'near the station', 'walk from the station');
  if (!text && parsed.locationPhrase) terms.push(parsed.locationPhrase);
  return {
    query,
    date,
    station: station ? station[0].replace(/^(near|around|close to)\s+/i, '') : '',
    terms: [...new Set(terms.map((t) => t.toLowerCase()).filter((t) => t.length >= 2))],
    locations: parsed.locationTerms,
    ceiling: parsed.maxPrice,
    link: !!link,
  };
}

export type SearchBounds = {
  latitude: number;
  longitude: number;
  latitudeDelta: number;
  longitudeDelta: number;
};
export type Point = { latitude: number | null; longitude: number | null };
export function inBounds(card: Point, area: SearchBounds) {
  return (
    card.latitude != null &&
    card.longitude != null &&
    Math.abs(card.latitude - area.latitude) <= area.latitudeDelta / 2 &&
    Math.abs(card.longitude - area.longitude) <= area.longitudeDelta / 2
  );
}

export function placeSuggestions(query: string) {
  const match = /^(.*?\b(?:in|near|around|close to)\s+)?([^,]+)$/i.exec(query.trim());
  if (!match || match[2]!.length < 2 || query.startsWith('@')) return [];
  return searchPlaces(match[2]!, 3).map((place) => ({
    label: place.name,
    query: (match[1] ?? 'in ') + place.name,
  }));
}

export function searchableHistory(value: string) {
  const term = value.trim().toLowerCase();
  if (
    term.length < 2 ||
    term.length > 120 ||
    !normalizeTerm(term) ||
    /https?:|www\.|\d{7}|\S@\S|[/?#]/i.test(term)
  )
    return '';
  return term;
}
