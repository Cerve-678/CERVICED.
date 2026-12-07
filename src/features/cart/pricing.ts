import type { CartItem } from '../../types/cart';
import type { ProviderDepositPolicy } from '../../services/databaseService';
import { BookingService, DEPOSIT_PERCENTAGE, type DepositPolicy } from '../../services/bookingService';
import { calculatePlatformFee, toPence } from './platformFee';

/** Full service price before discounts or deposit policy. */
export function getCartItemFullPrice(item: Pick<CartItem, 'price' | 'addOns'>): number {
  const basePrice = Number(item.price) || 0;
  const addOnsTotal = (item.addOns ?? []).reduce(
    (total, addOn) => total + (Number(addOn?.price) || 0),
    0,
  );
  return basePrice + addOnsTotal;
}

export function getCartAddOnsSummary(item: Pick<CartItem, 'addOns'>) {
  const addOns = (item.addOns ?? []).filter(addOn => addOn?.name);
  if (addOns.length === 0) return null;

  return {
    count: addOns.length,
    total: addOns.reduce((sum, addOn) => sum + (Number(addOn?.price) || 0), 0),
    names: addOns.map(addOn => addOn.name).join(', '),
  };
}

/** ProviderDepositPolicy (as fetched into CartScreen's providerDepositPolicies)
 *  → the {type, amount} shape BookingService.calculateDeposit expects.
 *  undefined when nothing was fetched for this provider — callers decide their
 *  own fallback (BookingService.calculateDeposit defaults to
 *  DEPOSIT_PERCENTAGE). */
export function toDepositPolicy(policy: ProviderDepositPolicy | undefined): DepositPolicy | undefined {
  return policy ? { type: policy.depositType, amount: policy.depositAmount } : undefined;
}

/** Same conversion, with the legacy 20% fallback baked in — for display math
 *  that needs a concrete arg right now (BookingService.calculateDeposit takes
 *  DepositPolicy | number, never undefined). Centralises what used to be three
 *  independently drifting copies in CartScreen (effectiveTotal,
 *  effectiveTotalNoPromo, effectiveCartItems). */
export function resolveDepositPolicyArg(
  providerDepositPolicies: Record<string, ProviderDepositPolicy>,
  providerKey: string,
): DepositPolicy | number {
  return toDepositPolicy(providerDepositPolicies[providerKey]) ?? DEPOSIT_PERCENTAGE;
}

/** The deposit due now for several bookings paid together, and what's left
 *  to pay at the appointments. prepare_checkout works a deposit out per
 *  booking (each service's price plus its add-ons), so this does too: a
 *  percentage rounded on the total can land a penny off the sum of the
 *  per-booking roundings, and a fixed deposit is charged once per booking,
 *  not once for the group. */
export function depositForBookings(
  bookingPrices: readonly number[],
  policy: DepositPolicy | number,
): { deposit: number; remaining: number } {
  let depositPence = 0;
  let totalPence = 0;
  for (const price of bookingPrices) {
    totalPence += toPence(price);
    depositPence += toPence(BookingService.calculateDeposit(price, policy));
  }
  return { deposit: depositPence / 100, remaining: (totalPence - depositPence) / 100 };
}

/** The total the client was shown, when the server priced the checkout
 *  differently (the provider changed a price after it went in the cart), so
 *  the payment sheet can say so. null when they agree to the penny. */
export function priceChangedFrom(shownTotal: number, serverTotal: number): number | null {
  return Math.round(shownTotal * 100) === Math.round(serverTotal * 100) ? null : shownTotal;
}

/** One priced line of a checkout: what the card is charged for this item
 *  (its deposit, for a deposit service) and whether that's a deposit. */
export interface EffectiveCartItem {
  item: CartItem;
  effectivePrice: number;
  isDeposit: boolean;
}

/** The parts of the Cart's per-item booking details that pricing reads. */
export interface CheckoutPricingBooking {
  isDepositOnly?: boolean;
  /** This provider's deposit policy, stamped in when the snapshot was taken. */
  depositPolicy?: DepositPolicy;
}

// Prices a FROZEN checkout snapshot (never live cart state — see
// paymentSheetCartItems in CartScreen). Each booking's own depositPolicy,
// resolved and stamped in at snapshot time, is what's used — never a fresh
// lookup into live providerDepositPolicies, which can resolve to a different
// value while a screen built from this is still on-screen post-snapshot.
export function pricedCheckoutItems(
  items: CartItem[],
  bookings: Record<string, CheckoutPricingBooking>,
): EffectiveCartItem[] {
  return items.map(item => {
    const booking = bookings[item.id];
    const full = getCartItemFullPrice(item);
    const isDeposit = !!booking?.isDepositOnly;
    const effectivePrice = isDeposit
      ? BookingService.calculateDeposit(full, booking?.depositPolicy)
      : full;
    return { item, effectivePrice, isDeposit };
  });
}

// Subtotal/fee/total from a pricedCheckoutItems() result. The single source
// both the Cart review screen's Totals block AND paymentTotal (what the
// payment sheet and success modal show) derive from, so they can't
// independently drift from each other — see CartScreen's handleCheckout
// setPaymentTotal call and its frozenCheckoutTotals memo.
export function checkoutTotalsFrom(priced: EffectiveCartItem[]): { subtotal: number; fee: number; total: number } {
  // effectivePrice is what the card is charged for each item (the deposit for
  // a deposit service), which is exactly what the fee is based on.
  const subtotal = priced.reduce((sum, { effectivePrice }) => sum + effectivePrice, 0);
  const fee = calculatePlatformFee(subtotal);
  return { subtotal, fee, total: subtotal + fee };
}
