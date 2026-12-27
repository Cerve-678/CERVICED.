/**
 * Whether tapping a notification should go straight on to Maps: the
 * on-the-day reminder ("Today at 1:30pm with Ria Nails. Tap for directions.")
 * whose venue address is already out. A push carries `action` in its data; a
 * row in the in-app list has it in `metadata`. The booking screen still checks
 * the address it loaded (hasDirectionsDestination) before opening Maps.
 */
export function opensDirections(n: {
  type?: string | undefined;
  action?: unknown;
  metadata?: Record<string, unknown> | null | undefined;
}): boolean {
  if (n.type !== "booking_reminder") return false;
  return (n.action ?? n.metadata?.["action"]) === "directions";
}
