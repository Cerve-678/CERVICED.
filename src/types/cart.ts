// The cart's data shapes, shared by the cart context, the checkout and
// booking services, Becca and the booking sheets. They live here, not in
// contexts/CartContext, so services can use them without importing a React
// context. CartState and CartContextType describe the context itself and stay
// with it.
import type { EmergencyReason } from '../services/AvailabilityService';
import type { ChosenAddOn } from '../features/bookings/addOnTime';
import type { BeforeBookingResult } from '../features/intake-forms/answerRules';

/** A time the provider's own scheduling rules exclude, that they've opted
 *  into being asked for anyway. Captured in the booking sheet when the client
 *  accepts the confirmation, and carried unchanged to checkout — the reasons
 *  are what the confirmation named, and acknowledgedAt is what satisfies
 *  prepare_checkout's server-side ack requirement. */
export interface EmergencyRequest {
  reasons: EmergencyReason[];
  acknowledgedAt: string;
}

export interface CartItem {
  id: string;
  providerName: string;
  providerDisplayName?: string;
  providerSlug?: string;
  /** Supabase providers.id (UUID) — the canonical link used when saving bookings */
  providerId?: string;
  /** Promo code to auto-apply in the cart — set when the item was added via
   *  a promotion's "Book Now" button, so the offer isn't silently dropped. */
  initialPromoCode?: string;
  /** The promo code whose discount is baked into this item's price. Set only
   *  on CartScreen's frozen checkout snapshot, and sent to prepare_checkout,
   *  which re-validates and prices it server-side. */
  appliedPromoCode?: string;
  providerImage: any;
  providerService: string;
  serviceName: string;
  serviceDescription: string;
  price: number;
  duration: string;
  quantity: number;
  selectedOptions?: Record<string, any>;
  serviceId: string;
  instanceId?: string;
  addedAt: string;
  serviceInstanceIndex?: number;
  /** Picked add-ons. `duration` above stays the service's own length; the
   *  appointment's length is durationWithAddOns(duration, addOns)
   *  (features/bookings/addOnTime), which adds each one's extraMinutes. */
  addOns?: ChosenAddOn[];
  /** Date/time picked on the provider profile before adding to cart. Absent
   *  for items added via other entry points (Explore "Book Now", rebook) —
   *  those still need scheduling in the cart. */
  selectedDate?: string;
  selectedTime?: string;
  /** Freeform notes for the provider (special requests, allergies, etc.) —
   *  set on the provider profile or edited later from the cart. */
  notes?: string;
  /** Pay a deposit rather than the full amount. The actual amount is derived
   *  from the provider's live deposit policy at render/checkout time. */
  isDepositOnly?: boolean;
  /** Set when this item was added as part of one MultiBookingSheet submission
   *  that groups several services from the same provider together — a single
   *  client-generated id shared by every item from that one submission's
   *  "grouped" bucket (services NOT pulled into "Schedule Separately"). Absent
   *  for: items added via any other entry point (Explore, rebook, single-service
   *  BookingSheet), AND for items that WERE in a MultiBookingSheet submission but
   *  were marked "Schedule Separately" there (those are singletons, same as a
   *  standalone add). Scoped to one submission, not "same provider in cart" —
   *  two separate MultiBookingSheet visits for the same provider must not merge.
   *  Purely a client-side/local grouping hint: the cart and its review show
   *  these items together. */
  bookingBatchId?: string;
  /** The provider's cancellation/booking policy AS IT READ when this item was
   *  added, frozen so the booking is judged by the terms the client actually
   *  saw. Written onto bookings.policy_snapshot at claim time.
   *
   *  There is deliberately no companion timestamp here. WHEN the client agreed
   *  is recorded server-side by hold_cart_booking_slots() from the database
   *  clock, because a cart-item field could only ever hold a value the client
   *  supplied — which is what let a second checkout attempt carry the first
   *  attempt's time. See
   *  20260827115930_consent_recorded_before_payment.sql. */
  policySnapshot?: Record<string, unknown>;
  /** Set when the picked time is only bookable as a request (see
   *  EmergencyRequest). Absent for every ordinary booking. Cleared and
   *  re-derived whenever the date/time changes — a request reason belongs to
   *  the time it was accepted for, never to the item. */
  emergencyRequest?: EmergencyRequest;
  /** Set when this item pays for a waitlist slot held for the client. Its
   *  date and time can't change, the hold's own clock keeps running, and
   *  checkout sends the hold's booking id so the server reuses that row (see
   *  features/bookings/waitlist.ts). */
  waitlistHold?: WaitlistHoldRef;
  /** The client's answers to the provider's before-booking questions, saved
   *  onto the held booking at checkout before payment. Kept in memory only:
   *  CartContext leaves it out of what it stores on the phone, as it can hold
   *  health answers, so a cart reloaded later asks them again. */
  beforeBooking?: BeforeBookingResult;
}

/** A waitlist hold an item pays for: the on_hold booking and when it ends. */
export interface WaitlistHoldRef {
  bookingId: string;
  expiresAt: string;
}

export interface AddToCartParams {
  providerName: string;
  providerDisplayName?: string | undefined;
  providerSlug?: string | undefined;
  /** Supabase providers.id (UUID) — pass whenever the caller has it loaded */
  providerId?: string | undefined;
  /** Promo code to auto-apply in the cart (see CartItem.initialPromoCode) */
  initialPromoCode?: string | undefined;
  providerImage: any;
  providerService: string;
  service: {
    id: string | number;
    name: string;
    price: number;
    duration: string;
    description: string;
    instanceId?: string | number;
    addOns?: ChosenAddOn[];
  };
  quantity?: number;
  selectedOptions?: Record<string, any>;
  forceNewInstance?: boolean;
  /** Date/time picked on the provider profile before adding to cart. */
  selectedDate?: string | undefined;
  selectedTime?: string | undefined;
  notes?: string | undefined;
  isDepositOnly?: boolean | undefined;
  /** See CartItem.bookingBatchId. */
  bookingBatchId?: string | undefined;
  /** See CartItem.policySnapshot. */
  policySnapshot?: Record<string, unknown> | undefined;
  /** See CartItem.emergencyRequest. */
  emergencyRequest?: EmergencyRequest | undefined;
  /** See CartItem.waitlistHold. */
  waitlistHold?: WaitlistHoldRef | undefined;
  /** See CartItem.beforeBooking. */
  beforeBooking?: BeforeBookingResult | undefined;
}

/** Fields a BookingSheet edit can change on an existing cart item. */
/**
 * Fields the cart can change on an existing item. `bookingBatchId` is
 * included because grouping is mutable from the cart: scheduling several of
 * one provider's services together assigns a shared id, and editing one of
 * them out of that group clears it (passing it explicitly as `undefined`
 * splits the item back into a standalone booking).
 */
export type CartItemUpdates = Partial<
  Pick<CartItem, 'addOns' | 'selectedDate' | 'selectedTime' | 'notes' | 'isDepositOnly' | 'providerId'>
> & {
  /** Explicitly `| undefined` for the same reason as bookingBatchId below:
   *  editing a request-only time back to an ordinary one has to CLEAR this,
   *  and a plain optional prop can't express that under
   *  exactOptionalPropertyTypes. */
  emergencyRequest?: EmergencyRequest | undefined;
  /** Explicitly `| undefined` (not just optional): under
   *  exactOptionalPropertyTypes, clearing the group requires passing the key
   *  with an undefined value, which a plain optional prop would reject. */
  bookingBatchId?: string | undefined;
  /** Answered again in the edit sheet (see CartItem.beforeBooking). */
  beforeBooking?: BeforeBookingResult | undefined;
};

export interface BookingSummary {
  totalProviders: number;
  totalServices: number;
  totalInstances: number;
  providers: Record<string, {
    items: CartItem[];
    serviceGroups: Record<string, {
      serviceName: string;
      instances: CartItem[];
      totalPrice: number;
    }>;
    total: number;
    serviceCount: number;
    instanceCount: number;
  }>;
}
