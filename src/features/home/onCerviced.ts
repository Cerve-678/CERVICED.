// "On CERVICED" on Home (owner, 2026-12-30): artists a client can book in the
// app, as opposed to the "Not on CERVICED yet" listings most other rows show.
// Every live artist is in the running, in a new order each visit.
//
// The pool is Home's live providers (getProviders, which only returns
// has_gone_live artists). Their pages land one after another, so picks
// already on screen stay put and later arrivals only fill spare places.

import { seededRandom } from './homeMix';

/** How many artists the row shows. */
export const ON_CERVICED_SIZE = 15;

/** Where one id falls in this visit's order: the same seed and id, the same place. */
function rankOf(id: string, seed: number): number {
  let hash = seed >>> 0;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 2654435761) >>> 0;
  return seededRandom(hash)();
}

/**
 * Up to `size` artists for the row. `previous` is what the row showed a
 * moment ago in this visit: those stay in their places while they're still
 * live, and only the spare places take newcomers, in this visit's order.
 */
export function pickOnCerviced<T extends { id: string }>(
  pool: readonly T[],
  seed: number,
  previous: readonly string[] = [],
  size: number = ON_CERVICED_SIZE,
): T[] {
  const byId = new Map(pool.map(item => [item.id, item]));
  const kept = previous.filter(id => byId.has(id)).slice(0, size);
  const taken = new Set(kept);
  const fill = pool
    .filter(item => !taken.has(item.id))
    .map(item => ({ item, rank: rankOf(item.id, seed) }))
    .sort((a, b) => a.rank - b.rank)
    .slice(0, size - kept.length)
    .map(entry => entry.item);
  return [...kept.map(id => byId.get(id)!), ...fill];
}
