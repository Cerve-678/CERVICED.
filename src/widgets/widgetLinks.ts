/** Where a widget tap should land, read from the URL the widget opened. */
export type WidgetLink =
  | { kind: "upcoming" }
  | { kind: "reminders" }
  | { kind: "today"; bookingId: string | null; date: string | null };

/**
 * cerviced://widget/upcoming, cerviced://widget/reminders,
 * cerviced://widget/today and cerviced://widget/today/<bookingId>/<YYYY-MM-DD>.
 * Anything else isn't a widget link.
 */
export function parseWidgetLink(url: string): WidgetLink | null {
  const match = /^cerviced:\/\/widget\/([a-z]+)(?:\/([^/?#]+)\/(\d{4}-\d{2}-\d{2}))?\/?$/.exec(url);
  if (!match) return null;
  const [, kind, id, date] = match;
  if (kind === "upcoming" || kind === "reminders") return id ? null : { kind };
  if (kind === "today") {
    return { kind, bookingId: id ? decodeURIComponent(id) : null, date: date ?? null };
  }
  return null;
}
