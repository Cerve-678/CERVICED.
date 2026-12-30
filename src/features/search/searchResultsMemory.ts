// What Search showed last time it opened with nothing typed and no tab or
// area picked, kept for the rest of the session. Search starts from it, so
// opening Search from Home lands with results already there and refreshes
// them quietly, instead of showing "Checking providers" while Home's search
// icon is still growing into the bar (owner, 2026-12-30). Public provider
// and listing cards only: nothing here belongs to the person searching.

export interface DefaultSearchResults<Card, Service> {
  providers: Card[];
  listings: Card[];
  services: Service[];
}

let remembered: DefaultSearchResults<unknown, unknown> | null = null;

export function rememberDefaultSearch<Card, Service>(results: DefaultSearchResults<Card, Service>): void {
  remembered = results;
}

export function recallDefaultSearch<Card, Service>(): DefaultSearchResults<Card, Service> | null {
  return remembered as DefaultSearchResults<Card, Service> | null;
}

export function forgetDefaultSearch(): void {
  remembered = null;
}
