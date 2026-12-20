/**
 * Each service's place in the provider's whole menu: the first category's
 * services, then the second's, and so on, in the order the categories sit.
 *
 * This is what's stored as services.sort_order. Nothing else records the
 * order of the categories, so the number has to carry it: reading the
 * services back sorted by sort_order and grouping by category in the order
 * they appear gives back both the category order and the service order.
 * Numbering inside each category instead (0, 1, 2 in every one) left every
 * category's first service at 0, and a reload put the categories in whatever
 * order the database broke that tie, so a drag-reorder never stuck.
 */
export function menuPositions<T>(
  categories: Record<string, readonly T[]>,
): Map<T, number> {
  const positions = new Map<T, number>();
  let next = 0;
  for (const services of Object.values(categories)) {
    for (const svc of services) {
      positions.set(svc, next);
      next += 1;
    }
  }
  return positions;
}
