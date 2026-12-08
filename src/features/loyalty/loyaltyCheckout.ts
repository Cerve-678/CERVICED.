// Where a client's loyalty reward goes in the cart, worked out exactly as
// prepare_checkout does on the server (20261208170000_loyalty_cards.sql), so
// the cart shows the price the card is charged. The server decides: this is
// only so the numbers agree before Confirm & Pay.
import type { NextLoyaltyReward } from '../../types/loyalty';

export interface LoyaltyCheckoutLine {
  /** The cart item's id. */
  id: string;
  providerId: string | undefined;
  serviceId: string;
  /** The service's own price, before any discount. */
  price: number;
  addOnsTotal: number;
  /** What a promo code takes off this line. A reward never goes on a line
   *  a code already took money off. */
  promoDiscount: number;
}

/** Pounds to whole pence and back, as Postgres round(x, 2) does for a
 *  positive amount (half up). */
function roundPounds(value: number): number {
  return Math.round(value * 100 + 1e-6) / 100;
}

/** What the reward takes off one service: a percentage of service + add-ons
 *  (no more than its cap) or a fixed amount, never more than the service
 *  price. */
export function loyaltyRewardSaving(reward: NextLoyaltyReward, price: number, addOnsTotal: number): number {
  let saving = reward.type === 'percent'
    ? roundPounds(((price + addOnsTotal) * reward.value) / 100)
    : roundPounds(reward.value);
  if (reward.cap !== null) saving = Math.min(saving, reward.cap);
  return Math.max(0, Math.min(saving, price));
}

/** Why the server's total differs from the cart's, when it does: the reward
 *  the server took off isn't the one the cart showed (rewards still loading,
 *  or already on another booking), or something else changed. */
export type PriceChangeReason = 'price' | 'loyaltyAdded' | 'loyaltyMissing';

export function loyaltyPriceChangeReason(shownLoyalty: number, serverLoyalty: number): PriceChangeReason {
  const shown = Math.round(shownLoyalty * 100);
  const server = Math.round(serverLoyalty * 100);
  if (server > shown) return 'loyaltyAdded';
  if (server < shown) return 'loyaltyMissing';
  return 'price';
}

/** £ off each cart line, keyed by item id. One reward per artist, on the
 *  eligible line it takes the most off (the first such line on a tie). */
export function loyaltyDiscountsForCart(
  lines: readonly LoyaltyCheckoutLine[],
  rewardsByProvider: Readonly<Record<string, NextLoyaltyReward>>,
): Record<string, number> {
  const best = new Map<string, { id: string; saving: number }>();
  for (const line of lines) {
    if (!line.providerId || line.promoDiscount > 0) continue;
    const reward = rewardsByProvider[line.providerId];
    if (!reward) continue;
    if (reward.serviceIds.length > 0 && !reward.serviceIds.includes(line.serviceId)) continue;
    const saving = loyaltyRewardSaving(reward, line.price, line.addOnsTotal);
    const current = best.get(line.providerId);
    if (saving > 0 && (!current || saving > current.saving)) best.set(line.providerId, { id: line.id, saving });
  }
  const discounts: Record<string, number> = {};
  for (const { id, saving } of best.values()) discounts[id] = saving;
  return discounts;
}
