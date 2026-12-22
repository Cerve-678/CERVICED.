import { knownBookingSite } from '../bookings/externalBookings';
import { directoryLocations, parseSearchQuery, profileSearchText, treatmentTerms } from '../../utils/searchQuery';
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
  const hairIncluded = !link && /\b(?:and |with |who |that )?(?:includes? hair|hair included)\b/i.test(query);
  if (hairIncluded) query = query.replace(/\b(?:and |with |who |that )?(?:includes? hair|hair included)\b/i, '').trim();
  // A bare number only signals a budget after a recognisable treatment.
  const price = query.match(/^(.+?)\s+(\d{2,3})$/);
  if (
    price &&
    parseSearchQuery(price[1]!).categoryHint &&
    !/\b(by|studio|salon|bar|no)\s*$/i.test(price[1]!)
  ) {
    query = price[1] + ' under £' + price[2];
  }
  const station = query.match(/\b(?:near|around|close to)\s+(.+?\s+)?(?:train |tube )?station$/i);
  if (station) query = query.slice(0, station.index).trim();
  const parsed = parseSearchQuery(query);
  const text = parsed.serviceText.toLowerCase();
  const terms = link ? [value.replace(/^(?:https?:\/\/)?(?:www\.)?/i, '').replace(/\/$/, '')] : [text, ...parsed.serviceTerms.flatMap(treatmentTerms)];
  if (/^black hair(?: specialist)?$/.test(text))
    terms.push('afro hair', 'textured hair', 'coily', '4c', '4a', '4b');
  if (/\b(?:salon|studio|specialist)$/.test(text)) terms.push(text.replace(/\s+\S+$/, ''));
  if (station && !station[1]) terms.push('near station', 'near the station', 'walk from the station');
  if (!text && parsed.locationPhrase) terms.push(parsed.locationPhrase);
  return {
    query,
    date,
    hairIncluded,
    station: station ? station[0].replace(/^(near|around|close to)\s+/i, '') : '',
    terms: [...new Set(terms.map((t) => t.toLowerCase()).filter((t) => t.length >= 2))],
    locations: directoryLocations(parsed),
    ceiling: parsed.maxPrice,
    link: !!link,
  };
}

export type Point = { latitude: number | null; longitude: number | null };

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

/** Visible retries keep the budget unless the label explicitly drops it. */
export function discoveryAlternatives(input: string) {
  const intent = discoveryIntent(input);
  if (intent.link) return [];
  const parsed = parseSearchQuery(intent.query);
  const { serviceText, categoryHint, locationPhrase, maxPrice } = parsed;
  const place = locationPhrase ? ' in ' + locationPhrase : '';
  const budget = maxPrice ? ' under £' + maxPrice : '';
  const choices = new Set<string>();
  if (serviceText && !serviceText.startsWith('@')) {
    const related = treatmentTerms(serviceText).find(t => t.toLowerCase() !== serviceText.toLowerCase()
      && !/^(?:braid|acrylic)$/i.test(t));
    if (related) choices.add(related + place + budget);
  }
  if (serviceText && place) {
    const city = parsed.locationTerms[parsed.locationTerms.length - 1];
    if (city && !intent.locations.includes(city)) choices.add(serviceText + ' in ' + city + budget);
    choices.add(serviceText + budget);
  }
  if (maxPrice && serviceText) choices.add(serviceText + place);
  if (categoryHint && !serviceText.startsWith('@')) {
    choices.add((categoryHint === 'MUA' ? 'makeup' : categoryHint.toLowerCase()) + place + budget);
  }
  if (intent.date) choices.add(intent.query);
  return [...choices].filter(q => q && q.toLowerCase() !== input.trim().toLowerCase());
}
