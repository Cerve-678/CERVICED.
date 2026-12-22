import type { DirectoryListingRow } from '../../services/databaseService';
import { normalizeTerm, tokenize, isTypoOf, typoDistance } from '../../utils/fuzzyMatch';
import { directoryLocations, nameMatchTier, parseSearchQuery, treatmentTerms } from '../../utils/searchQuery';
import { listingSpecialities, listingMenuPhrases } from './directoryListings';

// Require every word in one field. A short fragment may match literally,
// but only longer words can be corrected to a nearby spelling.
export function businessMatch(value: string, query: string): number {
  const tier = nameMatchTier(value, query);
  if (tier) return 3 + tier;
  const words = tokenize(query);
  const flat = words.join('');
  if (flat.length < 4 || flat.length > 64) return 0;
  const target = tokenize(value);
  if (isTypoOf(flat, target.join(''))) return 3;
  if (words.every(w => target.some(t => t.startsWith(w)))) return 2;
  // Many listings are one joined word, so "simmi hair" has to be found
  // inside "hairbysimmi".
  const joined = target.join('');
  if (words.length > 1 && words.every(w => w.length >= 3 && joined.includes(w))) return 2;
  return words.every(w => target.some(t => isTypoOf(w, t))) ? 1 : 0;
}

export function directoryIntent(query: string) {
  const parsed = parseSearchQuery(query);
  const handle = parsed.serviceText.startsWith('@');
  const terms = parsed.serviceTerms.filter(t => normalizeTerm(t)).flatMap(treatmentTerms);
  const phrases = handle ? [] : listingMenuPhrases(terms.filter(t => normalizeTerm(t).length >= 3 || /^[234][abc]$/i.test(t)));
  // Hair alone is no evidence of braiding, nor nails of acrylics.
  const specific = terms.length > parsed.serviceTerms.length
    || terms.some(term => /\b(?:braid|acrylic|knotless|retwist|install|repair|overlay|4c)\b/i.test(term));
  return { parsed, terms, phrases, handle, specific, locations: directoryLocations(parsed).map(normalizeTerm).filter(Boolean) };
}

// The index can match a postcode stored separately from the public address.
// Reject conflicting districts in the address, but keep index-only evidence.
export function directoryLocationMatches(location: string, locations: string[], indexed = false) {
  if (!locations.length) return true;
  if (indexed && locations.length === 1 && /^[a-z]{1,2}\d\d?[a-z]?$/.test(locations[0]!)
    && !/\b[a-z]{1,2}\d\d?[a-z]?\b/.test(location)) return true;
  const padded = ' ' + location + ' ';
  return locations.some(place => padded.includes(' ' + place + ' '));
}

export function matchDirectory(
  rows: DirectoryListingRow[], intent: ReturnType<typeof directoryIntent>, menuIds: Set<string>, category?: string,
) {
  const { parsed, terms, locations, handle } = intent;
  if (parsed.serviceTerms.length && !terms.length) return [];
  return rows.flatMap(row => {
    const location = normalizeTerm(row.location_text ?? '');
    if (!directoryLocationMatches(location, locations)) return [];
    const menu = menuIds.has(row.id);
    if (parsed.maxPrice && !menu) return [];
    const name = Math.max(
      businessMatch(row.display_name, parsed.serviceText),
      row.instagram ? businessMatch(row.instagram, parsed.serviceText) : 0,
    );
    const treatment = !handle && terms.some(term => businessMatch(row.custom_service_type ?? '', term));
    const alternative = terms.length > 1 && terms.some(term =>
      businessMatch(row.display_name, term) || businessMatch(row.instagram ?? '', term));
    const broad = !intent.specific && !handle && !category && parsed.categoryHint === row.service_category;
    const area = !handle && terms.some(term => location.includes(normalizeTerm(term)));
    if (terms.length && !name && !alternative && !menu && !treatment && !broad && !area) return [];
    // Keep literal names first, then likely name corrections and menu evidence.
    const relevance = name >= 4 ? name * 100 : name ? 50 + name : menu ? 40 : treatment || alternative ? 30 : area ? 20 : 0;
    const matchedSpeciality = treatment
      ? listingSpecialities(row.custom_service_type).find(item => terms.some(term => businessMatch(item, term) >= 2))
      : undefined;
    return [{ row, relevance, matchedSpeciality }];
  });
}

// Letters of a UK keyboard by row, for telling a slip of the finger ("simmo"
// for simmi) from a different letter altogether.
const KEY_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
const KEYS = new Map(KEY_ROWS.flatMap((row, y) => [...row].map((key, x) => [key, { x: x + y / 2, y }] as const)));

function letterSlip(typed: string, meant: string): number {
  const a = KEYS.get(typed);
  const b = KEYS.get(meant);
  return a && b && Math.abs(a.y - b.y) <= 1 && Math.abs(a.x - b.x) <= 1 ? 0.5 : 1;
}

// Words that sit around a business's own name, often run onto it:
// "hairbysimmi" is hair, by, simmi. They are never the part being looked for.
const AROUND_A_NAME = /hair|nails?|lash(?:es|ed)?|brows?|beauty|braids?|studios?|salon|makeup|mua|aesthetics?|skin|spa|glam|styles?|stylist|artistry|by|the|and|with|uk|london|ldn|bar/g;

function nameParts(value: string): string[] {
  const words = tokenize(value);
  return [...new Set([
    words.join(''),
    ...words,
    ...words.flatMap(word => word.replace(AROUND_A_NAME, ' ').split(' ')),
  ])].filter(part => part.length >= 4);
}

const sharesThreeLetters = (a: string, b: string): boolean =>
  Array.from({ length: Math.max(0, a.length - 2) }, (_, i) => a.slice(i, i + 3)).some(run => b.includes(run));

type NearNameCard = { display_name: string; instagram?: string | null; location_text?: string | null };

/**
 * The businesses a misspelt name most likely means ("himmo" → hairbysimmi),
 * closest first. Looser than businessMatch: the first letter can be wrong and
 * the name can sit inside a joined one. So these are only ever offered as
 * suggestions, never shown as results, and only when nothing has the name as
 * typed. A trade word ("nailz") is close to hundreds of names, so it has none.
 */
export function nearBusinessNames(query: string, cards: NearNameCard[]): string[] {
  const { parsed, locations } = directoryIntent(query);
  const typed = tokenize(parsed.serviceText).join('');
  if (typed.length < 4 || typed.length > 30 || parsed.categoryHint) return [];
  const allowed = typed.length === 4 ? 1 : typed.length <= 8 ? 1.5 : 2.5;
  const found: { name: string; slips: number }[] = [];
  for (const card of cards) {
    if (locations.length) {
      const location = normalizeTerm(card.location_text ?? '');
      if (!directoryLocationMatches(location, locations)) continue;
    }
    let slips = Infinity;
    for (const part of new Set([...nameParts(card.display_name), ...nameParts(card.instagram ?? '')])) {
      if (Math.abs(part.length - typed.length) > 2 || !sharesThreeLetters(typed, part)) continue;
      slips = Math.min(slips, typoDistance(typed, part, letterSlip));
    }
    if (slips <= allowed) found.push({ name: card.display_name, slips });
  }
  return [...new Set(found.sort((a, b) => a.slips - b.slips).map(item => item.name))].slice(0, 3);
}

type SuggestionCard = { name: string; listingInstagram?: string | null };

export function searchSuggestions(query: string, cards: SuggestionCard[], services: { name: string }[], nearNames: string[] = []) {
  const { serviceText, locationPhrase, maxPrice } = parseSearchQuery(query);
  if (normalizeTerm(serviceText).length < 2) return [];
  const names = new Set<string>();
  const add = (label: string) => {
    if (names.size < 5 && label.toLowerCase() !== serviceText.toLowerCase() && businessMatch(label, serviceText)) names.add(label);
  };
  for (const card of cards.slice(0, 40)) {
    add(card.name);
    if (card.listingInstagram) add('@' + card.listingInstagram.replace(/^@/, ''));
    if (names.size >= 3) break;
  }
  for (const service of services.slice(0, 10)) add(service.name);
  if (!names.size) nearNames.forEach(name => names.add(name));
  return [...names].map(label => ({
    label,
    query: label + (locationPhrase ? ' in ' + locationPhrase : '') + (maxPrice ? ' under £' + maxPrice : ''),
  }));
}
