/** The most items Outline draws as little boxes, and the longest one. */
const MAX_ITEMS = 8;
const MAX_ITEM_LENGTH = 28;

/**
 * One of the provider's own sections read as a short list, for Outline's
 * two-up grid of small boxes ("No makeup", "Arrive on time"): the lines,
 * with any bullet or dash at the start removed, when there are two to eight
 * of them and none is longer than 28 characters. Anything else is writing,
 * not a list, and stays as text (null).
 */
export function shortLineItems(text: string): string[] | null {
  const items = text
    .split('\n')
    .map(line => line.trim().replace(/^[-•*]\s*/, '').trim())
    .filter(Boolean);
  if (items.length < 2 || items.length > MAX_ITEMS) return null;
  return items.every(item => item.length <= MAX_ITEM_LENGTH) ? items : null;
}
