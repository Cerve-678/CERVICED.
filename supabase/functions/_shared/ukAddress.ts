// Royal Mail (PAF) addresses from Ideal Postcodes, turned into what the app
// saves: one address line and the exact map point. Pure, so Jest can load it;
// find-address-by-postcode/index.ts does the fetching.

/** One "Find address" hit, as Ideal Postcodes documents it. */
export interface IdealAddressHit {
  id?: unknown;
  suggestion?: unknown;
}

/** The fields of a resolved UK address this app uses. */
export interface IdealAddress {
  line_1?: unknown;
  line_2?: unknown;
  line_3?: unknown;
  post_town?: unknown;
  postcode?: unknown;
  latitude?: unknown;
  longitude?: unknown;
}

export interface UkAddressSuggestion {
  id: string;
  label: string;
}

export interface ResolvedUkAddress {
  address: string;
  /** Null when Royal Mail has no point for it; the app then places the postcode. */
  latitude: number | null;
  longitude: number | null;
}

/** Ideal Postcodes address ids look like "paf_23747771". */
export const ADDRESS_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

const coordinate = (value: unknown): number | null => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;
  if (typeof value !== 'string' || value.trim() === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

// Royal Mail writes post towns in capitals ("LONDON", "SOUTHEND-ON-SEA").
const LOWER_IN_TOWN = new Set(['upon', 'on', 'in', 'the', 'by', 'under', 'next', 'super', 'cum', 'with', 'le', 'de', 'la', 'and']);
export function postTownCase(town: string): string {
  let first = true;
  return town.toLowerCase().replace(/[a-z']+/g, word => {
    const keepLower = !first && LOWER_IN_TOWN.has(word);
    first = false;
    return keepLower ? word : word.charAt(0).toUpperCase() + word.slice(1);
  });
}

export function toSuggestions(hits: unknown): UkAddressSuggestion[] {
  if (!Array.isArray(hits)) return [];
  return hits
    .map((hit: IdealAddressHit) => ({ id: text(hit?.id), label: text(hit?.suggestion) }))
    .filter(hit => ADDRESS_ID_PATTERN.test(hit.id) && hit.label !== '');
}

/**
 * "Flat H, Ruscon Court, 12 Some Road, London, E11 1DS": Royal Mail's own
 * lines, which already carry the flat, building and street in the right order.
 */
export function toResolvedAddress(address: IdealAddress): ResolvedUkAddress | null {
  const postcode = text(address.postcode).toUpperCase();
  const lines = [text(address.line_1), text(address.line_2), text(address.line_3)].filter(Boolean);
  if (!postcode || lines.length === 0) return null;
  const town = postTownCase(text(address.post_town));
  const latitude = coordinate(address.latitude);
  const longitude = coordinate(address.longitude);
  const hasPoint = latitude !== null && longitude !== null;
  return {
    address: [...lines, town, postcode].filter(Boolean).join(', '),
    latitude: hasPoint ? latitude : null,
    longitude: hasPoint ? longitude : null,
  };
}
