// Loyalty cards: an artist's own stamp card, kept by her clients.
// Tables and functions: supabase/migrations/20261208230000_loyalty_cards.sql.

/** How the card looks: numbered circles ticked off, or the artist's initial
 *  (or logo) pressed in like ink. The artist picks one. */
export type LoyaltyCardLook = 'stamps' | 'mark';

/** How stamps go on: by themselves when a booking with her is completed
 *  ('auto'), or only when she adds them ('manual'). The artist picks one. */
export type LoyaltyStamping = 'auto' | 'manual';

/** Percentage off, or pounds off. */
export type LoyaltyRewardType = 'percent' | 'amount';

/** A reward that's ready: the terms of the round that earned it. Checkout
 *  takes it off the client's next booking with the artist by itself. */
export interface NextLoyaltyReward {
  type: LoyaltyRewardType;
  value: number;
  cap: number | null;
  /** Services it can go on. Empty = any of hers. */
  serviceIds: string[];
}

/** The artist's card, as she set it up. */
export interface LoyaltyCardSettings {
  providerId: string;
  look: LoyaltyCardLook;
  visitsRequired: number;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  /** Most a percentage reward can take off, in pounds. Null = no cap. */
  rewardCap: number | null;
  /** Services whose visits count. Empty = all of them. */
  serviceIds: string[];
  stamping: LoyaltyStamping;
  isActive: boolean;
}

/** Where one client is on the artist's card, seen from one of their
 *  bookings with her. */
export interface BookingLoyalty {
  stamping: LoyaltyStamping;
  /** Stamps in the round in progress. 0 for a client with none yet. */
  stamps: number;
  visitsRequired: number;
  /** This visit has a stamp. */
  stamped: boolean;
  /** The booking's service counts on the card. */
  serviceCounts: boolean;
}

/** One client's card with one artist: the round in progress, on the terms
 *  that round started on. */
export interface LoyaltyCardProgress {
  membershipId: string;
  providerId: string;
  providerName: string;
  providerSlug: string | null;
  providerLogoUrl: string | null;
  profileTheme: string | null;
  accentColor: string | null;
  look: LoyaltyCardLook;
  cardActive: boolean;
  visitsRequired: number;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  rewardCap: number | null;
  serviceIds: string[];
  /** Stamps in the round in progress. */
  stamps: number;
  lastStampedOn: string | null;
  lastStampSource: 'booking' | 'manual' | null;
  /** Full rounds not yet given in person or on a booking, oldest first. */
  readyRewardIds: string[];
  /** The oldest of them, which checkout takes off next. */
  nextReward: NextLoyaltyReward | null;
}
