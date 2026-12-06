// Re-rank a list that's already on screen without visibly reshuffling it.
//
// Items already shown keep their place (any that dropped out of `next` are
// removed), and items that are new in `next` are added after them, in the
// order `next` ranks them. The returned objects come from `next`, so fresher
// data for an item still lands. With nothing shown yet, `next` is returned
// as-is.
//
// Home's Recommended rail re-ranks whenever more providers load in the
// background; without this, cards jumped around mid-view a second after
// first paint.
export function keepShownOrder<T extends { id: string }>(shown: T[], next: T[]): T[] {
  if (shown.length === 0) return next;
  const nextById = new Map(next.map(item => [item.id, item]));
  const kept: T[] = [];
  const keptIds = new Set<string>();
  for (const item of shown) {
    const fresh = nextById.get(item.id);
    if (fresh && !keptIds.has(item.id)) {
      kept.push(fresh);
      keptIds.add(item.id);
    }
  }
  const added = next.filter(item => !keptIds.has(item.id));
  return [...kept, ...added];
}

// Like keepShownOrder, for when `next` is only part of the list (the first
// page of a longer one): items in `next` get their fresh data in place, items
// not in it are kept for now (the rest of the list may still have them), and
// new items are added after. Home uses it when the first page lands over the
// list it opened with from last visit, then settles the whole list with
// keepShownOrder once every page is in.
export function updateShownInPlace<T extends { id: string }>(shown: T[], next: T[]): T[] {
  if (shown.length === 0) return next;
  const nextById = new Map(next.map(item => [item.id, item]));
  const shownIds = new Set(shown.map(item => item.id));
  const updated = shown.map(item => nextById.get(item.id) ?? item);
  return [...updated, ...next.filter(item => !shownIds.has(item.id))];
}
