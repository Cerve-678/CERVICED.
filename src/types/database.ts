// Hand-written, app-facing row types for CERVICED.
//
// The database's own types are GENERATED in ./supabase.ts (`npm run gen:types`)
// and the Supabase client is typed with them, so every query is checked
// against the live schema. The types here sit on top: they narrow free-text
// columns to the unions the CHECK constraints allow (BookingStatus,
// ServiceCategory, NotificationType…) and some treat defaulted columns as
// never null. Where one disagrees with the table, the database layer narrows
// it once, with a comment. Prefer `Tables<'name'>` from ./supabase for new
// code that doesn't need the narrowing.
import type { ServiceTypeKey } from '../constants/serviceTypes';

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json }
  | Json[];

// ── Enums ────────────────────────────────────────────────

export type UserRole = "user" | "provider";

/**
 * Where a provider works, and therefore whose address the appointment happens
 * at. This is the DB enum (`users_business_type_check`, and the matching
 * constraint on `providers.business_type`) and the ONE declaration of it —
 * every other module imports this rather than restating the union, so adding
 * a fifth type is a single edit here plus the option table in
 * `src/features/business-details/options.ts` that TypeScript will then force
 * you to complete.
 *
 * - salon / studio: the client travels to commercial premises.
 * - home_based:     the client travels to the provider's home.
 * - mobile:         the PROVIDER travels; the venue is the client's address.
 *
 * Nullable everywhere it appears: a provider row can predate the field or
 * simply not have answered yet, and "unknown" is not the same as any of the
 * four (see appointmentVenue in features/business-details/options.ts).
 */
export type BusinessType = "salon" | "studio" | "home_based" | "mobile";

export type ServiceCategory =
  | "HAIR"
  | "NAILS"
  | "LASHES"
  | "BROWS"
  | "MUA"
  | "AESTHETICS"
  | "MALE"
  | "KIDS"
  | "OTHER";

export type BookingStatus =
  | "pending"
  | "confirmed"
  | "in_progress"
  | "completed"
  | "cancelled"
  | "no_show"
  | "provider_no_show";

export type PaymentType = "full" | "deposit";

export type PaymentStatus =
  | "pending"
  | "deposit_paid"
  | "fully_paid"
  | "refunded"
  | "partially_refunded"
  | "refund_pending"
  | "failed";

export type NotificationType =
  | "booking_pending"
  | "booking_confirmed"
  | "booking_declined"
  | "booking_cancelled"
  | "booking_reminder"
  | "booking_in_progress"
  | "no_show"
  | "provider_no_show"
  | "payment_success"
  /** A checkout whose card was approved but which didn't book: cancelled before it
   *  was taken, or refunded because the time had gone (record_checkout_outcome). */
  | "payment_not_completed"
  | "cancellation_settled"
  | "fee_charged"
  | "fee_disputed"
  | "fee_dispute_resolved"
  | "fee_payment_requested"
  | "fee_paid_by_client"
  | "tip_received"
  | "fee_payment_lapsed"
  /** Provider owes money a take-back couldn't recover, and when some is taken from a payout. */
  | "payout_debt_recorded"
  | "payout_debt_recovered"
  | "refund_requested"
  | "refund_request_updated"
  /** Money went back to the client, from any refund on a booking or a late/no-show fee
   *  (notify_client_of_refund / notify_client_of_fee_refund triggers). */
  | "payment_refunded"
  /** A payout to the provider (or their own bank payout) failed; they may need to fix their account. */
  | "payout_failed"
  /** One-off notice that Terms people already accepted have changed (send_terms_updated_notice). */
  | "terms_updated"
  /** Sent once per hat when someone joins (send_welcome_notification). A plain notice. */
  | "welcome"
  | "new_provider"
  | "reschedule_request"
  | "reschedule_provider_response"
  | "reschedule_confirmed"
  | "reschedule_declined"
  /** Nobody answered in time — distinct from _declined, which means somebody
   *  decided. Inserted only by process_expire_stale_reschedule_requests(). */
  | "reschedule_expired"
  | "cancel_window_closing"
  | "review_request"
  | "review_received"
  | "promotion"
  | "provider_message"
  | "intake_form_reminder"
  | "waitlist_slot_available"
  | "new_message"
  | "announcement" // provider broadcast to clients (client-facing)
  | "intake_form_received" // provider sent client a form to fill (client-facing)
  | "intake_form_completed" // client sent a filled form back (provider-facing)
  | "info_pack_received" // provider sent client prep/aftercare info (client-facing)
  | "address_released" // booking address is now visible to the client
  | "birthday_greeting" // provider's automated birthday message (client-facing)
  | "post_appt_check_in" // provider's automated post-appointment check-in (client-facing)
  | "rebooking_nudge" // "it's been a while" nudge to rebook (client-facing)
  | "daily_recap" // provider's automated today's-schedule summary (provider-facing)
  | "schedule_fully_booked" // every slot the provider has opened is booked; opens their certificate (provider-facing)
  | "pending_booking_reminder" // booking still pending at T-24h, nudging the provider to confirm/decline (provider-facing)
  | "points_earned" // client earned loyalty points (client-facing)
  | "loyalty_stamp" // a stamp on an artist's loyalty card, or the card filling (client-facing)
  /** Beauty Maintenance: something the client tracks is due. Generic copy;
   *  metadata.maintenance_item_id says which item. Opt-in only. */
  | "maintenance_due"
  /** Beauty Maintenance: the completed booking's provider wrote aftercare
   *  notes. Generic copy; the notes are shown in-app, quoted and credited. */
  | "aftercare_available"
  /** Provider: a daily count of the people who saved them. Never names. */
  | "provider_saved"
  /** Client: someone asked to follow their private account. metadata.follower_id says who. */
  | "follow_request"
  /** Provider: a client joined their waitlist. metadata.waitlist_id says which entry. */
  | "waitlist_joined"
  /** Provider: on Manual release and hasn't sent their address
   *  for a booking yet. metadata.stage is '3d', '1d' or '4h' before it. */
  | "address_release_reminder"
  /** Client: the home-based provider still hasn't sent their address an hour
   *  after their last reminder. Opens the chat with that provider. */
  | "address_not_sent";

export type NotificationPriority = "high" | "medium" | "low";

export type RescheduleStatus =
  | "pending"
  | "provider_responded"
  | "confirmed"
  | "rejected"
  | "cancelled";

export type EventTaskStatus = "pending" | "booked" | "completed";

export type TransactionStatus = "pending" | "succeeded" | "failed" | "refunded";

export type TransactionType =
  | "full"
  | "deposit"
  | "remaining"
  | "tip"
  | "refund";

// ── Hero photo framing ───────────────────────────────────

/** How a portfolio photo sits in a page style's hero
 *  (`portfolio_items.hero_frame`). `zoom` multiplies the size at which the
 *  photo just covers its slot (1 to 3). `x`/`y` move it as a fraction of how far
 *  it can move in that slot (-1 to 1, 0 centred), so one frame shows the same
 *  part of the photo in every style's slot, whatever its shape. */
export interface HeroPhotoFrame {
  zoom: number;
  x: number;
  y: number;
}

// ── Logo framing ─────────────────────────────────────────

/** How the logo sits in one Home card: `zoom` multiplies the size at which
 *  the logo just fills the card (1 = fills it, as with no framing; below 1
 *  shows more of it, down to the whole logo); `x`/`y` move the logo's centre
 *  from the card's centre, as a fraction of the card's width/height. */
export interface LogoCardFrame {
  zoom: number;
  x: number;
  y: number;
}

/** The provider's per-shape logo framing (`providers.logo_framing`).
 *  `imageRatio` is the logo image's width ÷ height, which the frames are
 *  relative to. A missing shape means "fill and centre", the default. */
export interface LogoFraming {
  imageRatio: number;
  small?: LogoCardFrame;
  large?: LogoCardFrame;
  /** The round profile logo, wherever the app draws the logo as a circle. */
  circle?: LogoCardFrame;
}

/** The shapes a logo is framed for: the two Home cards and the circle. */
export type LogoCardSlot = 'small' | 'large' | 'circle';

// ── Table Row Types ──────────────────────────────────────

export interface DbUser {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  dob: string | null;
  // The client hat's own storage (migration 20260823105742). Do NOT re-derive
  // this from `dob` — that inference is exactly what dropped a provider's client
  // hat when the client->provider upgrade never collected a date of birth.
  has_client_profile: boolean;
  // Client's saved default address for mobile bookings. Owner-readable only
  // (every SELECT policy on `users` is auth.uid() = id) — providers see the
  // per-booking snapshot in bookings.client_address, which the address-release
  // policy governs, never this.
  client_address: string | null;
  // The coarse half the client CHOOSES (migration 20260827162000): "Camden,
  // London". Stamped onto bookings.client_area at checkout, where — unlike
  // client_address — a mobile provider may read it before accepting.
  client_area: string | null;
  // Coach-mark walkthroughs this ACCOUNT has been shown, as {tour_key: version}
  // (migration 20260831124409). Written only by the mark_tour_seen RPC, which
  // merges one key at a time and never lets a version move backwards — read it
  // through seenVersionFor() in src/utils/coachMarkTours.ts rather than
  // indexing it raw, since an older build may have left a malformed entry.
  seen_tours: Record<string, number>;
  role: UserRole;
  login_method: string | null;
  business_name: string | null;
  business_email: string | null;
  avatar_url: string | null;
  push_token: string | null;
  service_interests: string[] | null;
  gender: "female" | "male" | "non-binary" | "prefer-not-to-say" | null;
  has_kids: boolean | null;
  birth_year: number | null;
  // Provider-signup-only fields — staged here until a `providers` row
  // exists, then prefilled across by InfoRegScreen's first-save flow
  // (see getUserSignupPrefillInfo).
  team_size: "solo" | "small_team" | "large_team" | null;
  accessibility_notes: string | null;
  languages_spoken: string[] | null;
  specialties: string[] | null;
  price_range: "budget" | "mid" | "premium" | "luxury" | null;
  price_bands: string[];
  preferred_contact_methods: string[] | null;
  preferred_payment_methods: string[] | null;
  created_at: string;
  updated_at: string;
  deletion_requested_at: string | null;
}

export type ProviderBookingMode = "cerviced" | "external";

export interface DbProvider {
  id: string;
  // Nullable for unclaimed/scraped rows (see is_claimed below) — a provider
  // has no owning auth user until claimed. providers_claim_state_check
  // enforces is_claimed=true <=> user_id NOT NULL at the DB level.
  user_id: string | null;
  slug: string;
  display_name: string;
  /** The HEADLINE/primary type — kept as the single value every existing
   *  reader (snapshots, portfolio stamping, legacy filters) already uses.
   *  Always equals service_categories[0]; the DB trigger
   *  trg_sync_provider_service_categories keeps that true rather than
   *  leaving it to each writer to remember. */
  service_category: ServiceCategory;
  /** EVERY macro type this provider offers, locked at sign-up from what they
   *  ticked on SignUpStep4. Category filters match ANY entry, and the profile
   *  shows a service-type switch once there's more than one. Never empty —
   *  providers_service_categories_check enforces at least one. */
  service_categories: ServiceCategory[];
  custom_service_type: string | null;
  location_text: string | null;
  /** Public "How to get there" for the profile — stations, parking,
   *  landmarks. Never door codes: those are provider_private_details
   *  .how_to_get_there, released with the address. */
  public_directions: string | null;
  /** The provider's own profile sections (Key Information, FAQs, Aftercare,
   *  Disclaimer, Custom sections) from Policies & Info. Public. Read through
   *  normalizeOwnSections in features/providers/ownSections.ts. */
  profile_sections: Record<string, unknown> | null;
  latitude: number | null;
  longitude: number | null;
  about_text: string | null;
  slots_text: string | null;
  logo_url: string | null;
  /** Per-card framing for the small and large Home cards. Null = every card
   *  fills and centres the logo. */
  logo_framing: LogoFraming | null;
  /** Branding → A photo of you: an optional photo of the provider themselves. */
  portrait_url?: string | null;
  /** Branding → A cut-out of you (Glaze): a see-through PNG of the provider. */
  cutout_url?: string | null;
  gradient: string[] | null;
  accent_color: string | null;
  background_image_url: string | null;
  /** Branding → Layout: the provider's own order of their page sections
   *  (features/providers/page/sectionOrder.ts). NULL follows the page style. */
  section_order?: string[] | null;
  /** Branding → Layout: the provider's own names for their page sections
   *  (features/providers/page/sectionTitles.ts). NULL keeps the style's headings. */
  section_titles?: Record<string, string> | null;
  /** Preview → Options: portfolio ids picked for each photo spot below the
   *  top (features/providers/page/pagePhotoPicks.ts). NULL fills them as usual. */
  page_photo_picks?: Record<string, string[]> | null;
  profile_theme: string | null; // preset key from src/constants/providerThemes.ts ('app', 'blush', …)
  brand_font: string | null; // key from src/constants/providerFonts.ts; null = Prata
  phone: string | null;
  email: string | null;
  instagram: string | null;
  website: string | null;
  tiktok: string | null;
  preferred_contact_methods: string[] | null;
  whatsapp_number: string | null;
  // The provider's own booking page (Fresha, Treatwell, Acuity, etc.). Only
  // used for booking when booking_mode is 'external' — a CERVICED-mode
  // provider can have one filled in and still takes bookings in-app.
  external_booking_url: string | null;
  /** Who takes this provider's bookings. 'external' = a link-only provider:
   *  their Book button opens external_booking_url, and the price list,
   *  ratings and CERVICED's booking flow don't apply. Never infer this from
   *  external_booking_url being filled in — read this column. The DB requires
   *  a link whenever this is 'external' and refuses bookings rows for them. */
  booking_mode: ProviderBookingMode;
  rating: number;
  review_count: number;
  years_experience: number | null;
  is_active: boolean;
  is_featured: boolean;
  is_verified: boolean;
  has_gone_live: boolean;
  // Stripe Connect (Express) payout account, added
  // 20260929050150_stripe_connect_account_columns. All four are synced FROM
  // Stripe by the stripe-webhook edge function and are server-only — a client
  // write to any of them is rejected by enforce_provider_stripe_columns_server_only,
  // so never write them from the app. `stripe_charges_enabled` (KYC complete,
  // i.e. the account can actually be paid) is the one the go-live gate reads:
  // once STRIPE_CONNECT_PAYOUTS_ENABLED is on and the gate migration is applied,
  // a provider can't be live until this is true. See the auto-memory
  // stripe-connect-payouts-build-handoff.
  stripe_account_id: string | null;
  stripe_charges_enabled: boolean;
  stripe_payouts_enabled: boolean;
  stripe_details_submitted: boolean;
  // Stamped once, the moment the provider first publishes their profile
  // (InfoRegScreen's !isEditMode path) — never overwritten by later edits.
  // Null for providers who published before this column existed.
  terms_accepted_at: string | null;
  booking_policies: {
    cancelNotice?: string;
    cancelPenalty?: string;
    cancelCustomFee?: string;
    cancelNote?: string;
    rescheduleNotice?: string;
    maxReschedules?: string;
    rescheduleWithin?: string;
    rescheduleNote?: string;
    /** 'full_only' | 'client_choice' | 'deposit_required' — the provider's
     *  three-way deposit choice, edited on PaymentsScreen. Read it through
     *  resolveDepositMode() in src/utils/depositPolicy.ts, never directly:
     *  rows saved before 2026-08-20 only carry the boolean pair below. */
    depositMode?: string;
    depositRequired?: boolean;
    depositType?: string;
    depositAmount?: string;
    depositNote?: string;
    noShowAction?: string;
    noShowNote?: string;
    /** Client must pay the deposit — no "pay in full" choice at checkout.
     *  Legacy: this and depositRequired were written in lockstep, which is
     *  why depositMode exists. Still written for older client builds. */
    depositOnly?: boolean;
    /** Free-text disclosure only — this app has no refund-processing infra
     *  and never calculates/enforces a refund automatically. */
    refundPolicyNote?: string;
    /** Minutes past the booked start time before "No Show" can be marked. */
    noShowGraceMinutes?: string;
    /** Stamped onto every new booking, shown to clients in booking details. */
    bookingInstructions?: string;
    /** Written policies shown on the profile; neither affects booking or payment. */
    travelPolicy?: string;
    /** Kept whenever the client cancels, even in good time. Frozen per booking. */
    depositNonRefundable?: boolean;
    emergencyBookingPolicy?: string;
    /** Optional photo of a fuller policy document, shown to clients via a
     *  pop-up on their profile view (see ProviderProfileScreen). */
    policyImageUrl?: string;
    /** Waitlist candidate-selection strategy — see InfoRegScreen's
     *  ProviderPolicies.waitlistSelectionMethod for the full explanation. */
    waitlistSelectionMethod?: string;
  } | null;
  business_type: BusinessType | null;
  // full_address is deliberately NOT here. It moved to provider_private_details
  // (owner-only RLS) because `providers` is readable by every authenticated user
  // and RLS cannot hide a single column — so keeping it here leaked every
  // provider's home address to clients via `.select('*')` on browse. See
  // supabase/restrict_provider_full_address.sql. Read via
  // getMyProviderFullAddress(), write via setMyProviderFullAddress().
  address_release_policy:
    | "always"
    | "on_confirmation"
    | "day_before"
    | "two_days_before"
    | "three_days_before"
    | "five_days_before"
    | "week_before"
    | "manual"
    | null;
  online_consultations_available: boolean;
  consultation_required_new_clients: boolean;
  style_tags: string[] | null;
  occasion_tags: string[] | null;
  expertise_tags: string[] | null;
  technique_tags: string[] | null;
  inclusive_flags: string[] | null;
  price_tier: "budget" | "mid" | "premium" | "luxury" | null;
  price_bands: string[];
  team_size: "solo" | "small_team" | "large_team" | null;
  accessibility_notes: string | null;
  languages_spoken: string[] | null;
  // Service-coverage cities (src/constants/ukCities.ts) — drives the client
  // Search "City" filter. Distinct from location_text, which is a single
  // geocodable business-address string, not a coverage list.
  service_locations: string[] | null;
  preferred_payment_methods: string[] | null;
  // ── Practice details ────────────────────────────────────────────────────
  // Added by supabase/provider_practice_details_columns.sql, which promoted
  // these out of device-local AsyncStorage ('@provider_extras') so they
  // survive reinstall and can actually reach clients.
  //
  // patch_test_policy is health-adjacent — clients need it BEFORE booking.
  // is_insured_self_declared / dbs_checked_self_declared are provider
  // SELF-ATTESTATIONS that Cerviced does not verify; never render them to a
  // client as a platform-verified credential.
  patch_test_policy:
    | "always"
    | "new_clients"
    | "optional"
    | "not_needed"
    | null;
  qualifications: string | null;
  is_insured_self_declared: boolean;
  dbs_checked_self_declared: boolean;
  clientele: string[] | null;
  // Provider-level hair types catered to (HAIR_TYPES vocabulary — Straight,
  // Wavy, Curly, Coily, 4A, 4B, 4C). NULL/empty = caters to all. This is what
  // the client Search "Hair Type" filter matches on; services.hair_types_
  // suitable below is the narrower per-service refinement.
  hair_types_catered: string[] | null;
  // Provider-level skin tones worked with (SKIN_TONES vocabulary), asked in
  // About You's I Work With card. NULL/empty = not stated — unlike hair types,
  // never read as "all". services.skin_tones_suitable is the per-service one.
  skin_tones_catered: string[] | null;
  availability_windows: string[] | null;
  accepts_new_clients: "yes" | "waitlist" | "no" | null;
  walk_ins_welcome: boolean;
  group_bookings_available: boolean;
  products_used: string | null;
  vegan_cruelty_free: boolean;
  auto_accept_bookings: boolean;
  max_bookings_per_day: number;
  booking_window_days: number;
  slot_interval_mins: number;
  buffer_mins: number;
  min_booking_notice_hrs: number;
  /** Emergency-request opt-ins — each lets a CLIENT ask for a time one of the
   *  four scheduling rules above would otherwise reject outright. All default
   *  false; an accepted request always lands pending, never auto-confirmed.
   *  See supabase/migrations/20260821143821_emergency_booking_requests.sql. */
  allow_out_of_hours_requests: boolean;
  allow_blocked_date_requests: boolean;
  allow_short_notice_requests: boolean;
  allow_beyond_window_requests: boolean;
  /** How far before opening / after closing a client may be OFFERED an
   *  out-of-hours request slot, measured from that day's own hours. NULL =
   *  any time, and is the default — a provider who never touches this is
   *  asked for whatever the client needs. A display preference only: the
   *  bookability trigger doesn't enforce it, because the provider approves
   *  or declines every request regardless. */
  request_window_before_mins: number | null;
  request_window_after_mins: number | null;
  cancellation_notice_hours: number;
  /** Mirror of the provider's Automations screen settings — readable by
   *  client screens and pg_cron jobs (auth user_metadata is not). */
  automation_settings: {
    rebookingNudgeWeeks?: string; // 'never' | '2' | '4' | ...
    autoReviewRequest?: boolean;
    postApptCheckIn?: boolean;
    birthdayGreeting?: boolean;
    waitlistEnabled?: boolean;
    /** Close the schedule when it fills. Only acted on with waitlistEnabled false. */
    autoCloseWhenFull?: boolean;
    autoAcceptWaitlist?: boolean;
    depositRequiredNew?: boolean;
    /** Daily 07:00 provider recap push. Read by
     *  process_provider_daily_recap() (pg_cron job `provider-daily-recap`),
     *  which gates on
     *  COALESCE((automation_settings->>'newBookingRecap')::BOOLEAN, TRUE).
     *  Because that COALESCE defaults to TRUE, a MISSING key means "send" —
     *  so this must always be written, not omitted when false. */
    newBookingRecap?: boolean;
    /** Day of month (1-31) this provider releases/redoes their schedule.
     *  Read by process_follow_schedule_release_nudges() (provider_follow_
     *  notify_cron.sql) to notify provider_follows rows with
     *  notify_enabled = TRUE on that day each month. Unset = never fires. */
    scheduleReleaseDay?: number;
    /** 'HH:MM', UK time, when the release day opens next month. Unset = 9am.
     *  Read by provider_last_bookable_date() and the release-nudge cron. */
    scheduleReleaseTime?: string;
    /** "Has saved this screen at least once" markers for the setup checklist
     *  (features/providers/setupChecklist.ts). The DB fills in defaults for
     *  these screens' own columns, so nothing else records whether the
     *  provider ever chose them. Flat keys on purpose:
     *  merge_provider_automation_settings merges shallowly, so a nested
     *  object would overwrite its siblings. */
    brandingSaved?: boolean;
    commsSaved?: boolean;
    schedulingSaved?: boolean;
  } | null;
  // Claimable-profile fields (supabase/claimable_provider_profiles.sql).
  // is_claimed=false rows are imported placeholders with no owner yet —
  // see searchUnclaimedProviders/getUnclaimedProviderDetail in
  // databaseService.ts, the claim flow in ClaimProviderScreen.tsx, and
  // provider_claim_requests (20261024100000) for how a claim is approved.
  is_claimed: boolean;
  source: "self_signup" | "scraped" | null;
  created_at: string;
  updated_at: string;
}

export interface DbProviderSpecialty {
  id: string;
  provider_id: string;
  specialty: string;
}

export interface DbService {
  id: string;
  provider_id: string;
  /** Which of the provider's service_categories this service belongs to —
   *  the macro type (LASHES/BROWS/...), sitting one level ABOVE the
   *  provider's own free-text category_name grouping.
   *
   *  Nullable on purpose: a stale app build that predates this column is a
   *  caller no app-side fix reaches, so an insert omitting it must not fail.
   *  trg_default_service_category stamps the provider's headline type
   *  instead, which is exactly what every service meant before the column
   *  existed. Readers should fall back the same way. */
  service_category: ServiceCategory | null;
  category_name: string;
  // Shown to clients under the category tab once selected — same value
  // stored redundantly on every service row sharing that category_name,
  // mirroring how category_name itself isn't a normalized entity either.
  category_description: string | null;
  name: string;
  description: string | null;
  price: number;
  price_max: number | null;
  duration_minutes: number;
  // NULL = no override. before defaults to 0; after inherits providers.buffer_mins.
  buffer_before_mins: number | null;
  buffer_after_mins: number | null;
  /** Latest time of day this service can start, 'HH:MM:SS' as Postgres
   *  returns a time. NULL = any time within working hours. Enforced by
   *  enforce_booking_bookability; AvailabilityService mirrors it. Optional
   *  because only the owner's own catalogue reads select it. */
  latest_start_time?: string | null;
  is_active: boolean;
  /** Put back for the provider after it was lost; still needs a price and
   *  time, and is hidden until then. Only the owner's catalogue reads select
   *  it. */
  needs_attention?: boolean;
  sort_order: number;
  created_at: string;
  // Discoverability tags — feed search, Becca, and user learning
  tags: string[] | null;
  technique_tags: string[] | null;
  outcome_tags: string[] | null;
  occasion_tags: string[] | null;
  trend_names: string[] | null;
  // Safety & suitability
  is_pregnancy_safe: boolean;
  patch_test_required: boolean;
  min_age: number | null;
  contraindications: string[] | null;
  // Hair types this service suits (HAIR_TYPES vocabulary — Straight, Wavy,
  // Curly, Coily, 4A, 4B, 4C). NULL/empty = suits all hair types.
  hair_types_suitable: string[] | null;
  skin_tones_suitable?: string[] | null;
  // Who this specific service is for: any mix of women, men and kids, or
  // everyone alone (services_audiences_check). NULL = not stated, read as
  // "everyone" — same convention as hair_types_suitable's "suits all" case.
  // The older single-answer `audience` column is still there for app builds
  // already on phones, kept in step by the services_sync_audiences trigger;
  // nothing here reads or writes it.
  audiences: ("women" | "men" | "kids" | "everyone")[] | null;
  // Context
  aftercare_notes: string | null;
  // Limited by services_service_type_check; the list is in constants/serviceTypes.
  service_type: ServiceTypeKey | null;
  // Only populated by queries that explicitly join service_add_ons (e.g.
  // getMyProviderServices) — most service reads leave it undefined.
  add_ons?: DbServiceAddOn[];
}

export interface DbServiceImage {
  id: string;
  service_id: string;
  url: string;
  sort_order: number;
  /**
   * width/height of the image at `url`, measured at upload time.
   * NULL for rows created before this column existed (and for any upload
   * whose measurement failed) — callers must treat null as "unknown" and
   * measure the file themselves rather than substituting a default, since a
   * guessed ratio is what makes a landscape photo render in a portrait box.
   */
  aspect_ratio: number | null;
  /** Whether this photo crops to fill its box or letterboxes to fit whole —
   *  the provider's choice, not the app's. Column default is 'cover'. */
  fit: 'cover' | 'contain';
}

/** One service's copy of a provider add-on. Since universal add-ons
 *  (20261105223541) these rows are DERIVED from provider_add_ons by
 *  sync_provider_add_on_links(): never write them directly. Their ids are
 *  what carts, checkout and booking_add_ons reference. */
export interface DbServiceAddOn {
  id: string;
  service_id: string;
  name: string;
  price: number;
  description: string | null;
  is_active: boolean;
  /** Minutes this add-on adds to the appointment. 0 = no extra time. */
  extra_minutes: number;
  provider_add_on_id: string | null;
}

/** Which services a provider add-on goes on. 'services' = only the ones
 *  ticked by hand (included_service_ids). */
export type ProviderAddOnAppliesTo = 'all' | 'categories' | 'services';

/** An add-on as the provider made it, once, for all their services. Read by
 *  its owner only; saved through replace_provider_add_ons(). */
export interface DbProviderAddOn {
  id: string;
  provider_id: string;
  name: string;
  price: number;
  description: string | null;
  extra_minutes: number;
  /** false = paused: hidden from clients on every service. */
  is_active: boolean;
  applies_to: ProviderAddOnAppliesTo;
  /** services.category_name values, for applies_to = 'categories'. */
  category_names: string[];
  /** Ticked on these services even though the rule doesn't cover them. */
  included_service_ids: string[];
  /** Unticked on these services even though the rule covers them. */
  excluded_service_ids: string[];
  sort_order: number;
}

export interface DbProviderAvailability {
  id: string;
  provider_id: string;
  day_of_week: number; // 0=Sun, 6=Sat
  open_time: string; // 'HH:MM:SS'
  close_time: string;
  is_closed: boolean;
}

export interface DbProviderBlockedDate {
  id: string;
  provider_id: string;
  blocked_date: string; // 'YYYY-MM-DD'
  reason: string | null;
}

/** A bookable period in a provider's recurring weekly schedule. */
export interface DbProviderAvailabilityWindow {
  id: string;
  provider_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  created_at: string;
  updated_at: string;
}

/** A one-off closure or replacement working period for a calendar date. */
export interface DbProviderAvailabilityOverride {
  id: string;
  provider_id: string;
  availability_date: string;
  is_closed: boolean;
  start_time: string | null;
  end_time: string | null;
  reason: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbPortfolioItem {
  id: string;
  provider_id: string;
  service_id: string | null;
  image_url: string;
  caption: string | null;
  category: string | null;
  tags: string[] | null;
  price: number | null;
  aspect_ratio: number;
  is_featured: boolean;
  /** false: added for the top of their page only, kept out of their portfolio,
   *  Explore and Search (Branding → Your Photos). Defaults true. */
  in_portfolio?: boolean;
  /** The hero slot (1–4) it fills, in the order the provider picked it; null when not picked. */
  hero_order?: number | null;
  /** How it sits in the hero; null = centred, unzoomed. */
  hero_frame: HeroPhotoFrame | null;
  created_at: string;
  // Enriched discovery tags — personalised Explore feed
  vibe_tags: string[] | null;
  occasion_tags: string[] | null;
  trend_names: string[] | null;
  hair_type_shown: string | null;
  skin_tone_shown: "fair" | "light" | "medium" | "tan" | "deep" | "rich" | null;
}

/** booking_venue_details: the provider's private venue for one booking.
 *  Readable only by that booking's provider (RLS); clients get it through
 *  client_bookings once released. */
export interface DbBookingVenue {
  address: string | null;
  directions: string | null;
  coordinates: { lat: number; lng: number } | null;
}

export interface DbBooking {
  id: string;
  user_id: string;
  provider_id: string;
  service_id: string | null;
  status: BookingStatus;
  booking_date: string; // 'YYYY-MM-DD'
  booking_time: string; // 'HH:MM:SS'
  end_time: string | null;
  /** 'YYYY-MM-DDTHH:MM:SS', padded with the booking's own buffers by the
   *  compute_booking_effective_range trigger. bookings_no_overlap compares
   *  these, not the raw times. Optional: only `select('*')` reads carry it. */
  effective_start?: string | null;
  effective_end?: string | null;
  notes: string | null;
  booking_instructions: string | null;
  payment_type: PaymentType;
  base_price: number;
  add_ons_total: number;
  service_charge: number;
  deposit_amount: number;
  amount_paid: number;
  remaining_balance: number;
  payment_status: PaymentStatus;
  payment_method: string | null;
  /** The card that paid: Stripe brand and last four digits (never the full number). */
  card_brand?: string | null;
  card_last4?: string | null;
  payment_intent_id: string | null;
  is_group_booking: boolean;
  group_booking_id: string | null;
  group_booking_count: number;
  /** Unique short code shown to humans, e.g. 4B2X9K7M (displayed as
   *  CRV-4B2X9K7M). Generated by a BEFORE INSERT trigger and covered by a
   *  UNIQUE index, so it is never merely probably unique the way the old
   *  8-character id truncation was. Optional on the TS side only because a
   *  row read before migration 20260827153834 will not carry one. */
  booking_ref?: string | null;
  provider_name_snapshot: string;
  service_name_snapshot: string;
  service_category_snapshot: string | null;
  provider_logo_snapshot: string | null;
  /** Set on an on_hold row: a cart checkout's 5 minutes, or a waitlist
   *  hold's 15. Optional because client_bookings never returns on_hold rows. */
  hold_expires_at?: string | null;
  /** The waitlist entry a hold (and the booking it becomes) came from. */
  waitlist_entry_id?: string | null;
  // The provider's private venue is NOT on the bookings table (migration
  // 20261108180000): it lives in booking_venue_details, which clients can't
  // read. These three are client_bookings VIEW columns, null until the
  // address is released. A provider's own read embeds booking_venue_details
  // instead; mapDbBookingToConfirmed reads whichever is present.
  provider_address_snapshot?: string | null;
  /** Private venue access instructions, release-gated with the address. */
  provider_directions_snapshot?: string | null;
  provider_coordinates?: { lat: number; lng: number } | null;
  /** Provider-side embed of the booking's venue. To-one, but read defensively
   *  as either shape, like booking_client_addresses. */
  booking_venue_details?: DbBookingVenue | DbBookingVenue[] | null;
  provider_phone_snapshot: string | null;
  customer_name: string | null;
  customer_email: string | null;
  customer_phone: string | null;
  confirmed_at: string | null;
  address_released_at: string | null;
  // WRITE-ONLY FUNNEL since 20260827161000 — always NULL at rest. Read the
  // address off the client_bookings view or the booking_client_addresses
  // embed, never off this column.
  client_address: string | null;
  // Coarse area, ungated: the provider reads it the moment the request lands.
  // Either a chosen area ("Camden, London") or a postcode district derived
  // from the address ("SE15"). See 20260827161000 / 20260827162000.
  client_area?: string | null;
  // Read live off the joined providers row by the client_bookings view, not
  // snapshotted onto the booking — it decides whose address is the
  // appointment's location (see isMobileBooking). Absent when a booking is
  // read straight from `bookings` rather than the view.
  provider_business_type?: BusinessType | null;
  // No-show dispute bookkeeping (migration 20260827154500). Optional because
  // every booking read is a select('*'), so these are simply absent until
  // that migration is applied — and null on any booking never marked.
  no_show_marked_at?: string | null;
  no_show_disputed_at?: string | null;
  refunded_amount?: number | null;
  policy_retained_amount?: number | null;
  /** £ a promo code took off; base_price is stored after it (20261113100000). */
  promo_discount?: number | null;
  /** £ an artist's loyalty reward took off; base_price is stored after it,
   *  and the booking's loyalty_reward_id says which reward (20261208230000). */
  loyalty_discount?: number | null;
  /** Start of the appointment the client moved away from while already
   *  inside its cancellation window (migration 20261101130000). */
  late_reschedule_from?: string | null;
  /** client_bookings only: booked after that rule went live, so it applies. */
  late_reschedule_rule_applies?: boolean | null;
  /** client_bookings only: booked after the five-day refund-request limit
   *  went live (migration 20261113190000), so it applies. */
  refund_request_window_applies?: boolean | null;
  cancelled_by?: 'client' | 'provider' | 'system' | null;
  /** A request declined by the provider or expired unanswered — see
   *  20261110200000_booking_request_declined_at.sql. */
  declined_at?: string | null;
  no_show_dispute_reason?: string | null;
  no_show_counted_at?: string | null;
  // Client intent — feeds search personalisation and Becca context
  occasion_type:
    | "wedding"
    | "prom"
    | "photoshoot"
    | "date-night"
    | "birthday"
    | "festival"
    | "everyday"
    | "other"
    | null;
  style_request: string | null;
  reference_image_url: string | null;
  // When the client agreed to the provider's cancellation/booking policy at
  // checkout (BookingSheet/MultiBookingSheet), and a frozen copy of that
  // policy as it stood then — never rewritten by later provider edits. Null
  // for bookings made before this column existed, or via CartScreen (a
  // separate, deferred Cerviced-wide terms checkbox, not a provider policy).
  policy_accepted_at: string | null;
  policy_snapshot: Record<string, unknown> | null;
  /** The client asked for a time this provider's own scheduling rules
   *  exclude — outside their hours, on a blocked date, at short notice, or
   *  beyond their booking window — under one of the providers.allow_*_requests
   *  opt-ins. Never auto-confirmed, whatever auto_accept_bookings says. See
   *  supabase/migrations/20260821143821_emergency_booking_requests.sql. */
  is_emergency_request: boolean;
  /** When the client accepted that confirmation, having been pointed at the
   *  provider's policy. Required server-side whenever the flag above is set. */
  emergency_ack_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbBookingAddOn {
  id: string;
  booking_id: string;
  add_on_id: string | null;
  name_snapshot: string;
  price_snapshot: number;
}

export interface DbBookingRescheduleRequest {
  id: string;
  booking_id: string;
  requested_by: "user" | "provider";
  original_date: string;
  original_time: string;
  requested_dates: string[] | null;
  // Index-aligned with requested_dates (element i is the time requested
  // alongside requested_dates[i], NULL where no time was supplied). Added by
  // fix_reschedule_requested_dates_type_mismatch.sql — requested_dates is
  // DATE[] server-side and cannot carry a time-of-day itself.
  requested_times?: string[] | null;
  provider_available_slots: { date: string; times: string[] }[] | null;
  status: RescheduleStatus;
  reschedule_count: number;
  // Optional decline reason — set by reject_reschedule_request (provider
  // decline) and surfaced to the client via the trigger-owned notification.
  response_note?: string | null;
  cancel_if_declined?: boolean;
  // Set on every sibling row a provider_initiate_group_reschedule() call
  // wrote together — see supabase/fix_group_booking_reschedule.sql. Absent
  // (null) for an ordinary single-booking reschedule request.
  group_reschedule_batch_id?: string | null;
  created_at: string;
  updated_at: string;
}

export interface DbReview {
  id: string;
  booking_id: string | null;
  user_id: string;
  provider_id: string;
  service_id: string | null;
  rating: number;
  comment: string | null;
  tip_amount: number | null;
  created_at: string;
  /** The client chose to review anonymously. The database then hides who
   *  wrote it from everyone but the client themself, the provider included:
   *  see supabase/migrations/20261108230000_anonymous_reviews.sql. */
  is_anonymous: boolean;
}

export interface DbNotification {
  id: string;
  user_id: string;
  type: NotificationType;
  title: string;
  message: string;
  priority: NotificationPriority;
  is_read: boolean;
  is_actionable: boolean;
  booking_id: string | null;
  provider_id: string | null;
  metadata: Json;
  created_at: string;
  recipient_role: "provider" | "client";
}

export interface DbBookmark {
  id: string;
  user_id: string;
  provider_id: string;
  created_at: string;
}

export interface DbPromotion {
  id: string;
  provider_id: string;
  title: string;
  description: string | null;
  discount_text: string | null;
  discount_percent: number | null;
  discount_amount: number | null;
  service_category: string | null;
  service_ids: string[] | null;
  promo_code: string | null;
  valid_from: string;
  valid_until: string;
  is_active: boolean;
  image_url: string | null;
  scheduled_notify_at: string | null;
  notify_sent_at: string | null;
  created_at: string;
}

/** Promotion fields safe and necessary on a browsing client's profile. */
export type ClientPromotion = Omit<
  DbPromotion,
  "scheduled_notify_at" | "notify_sent_at"
>;

export interface ClienteleMember {
  user_id: string;
  customer_name: string;
  customer_email: string;
  booking_count: number;
  last_booking_date: string;
  total_spent: number;
}

export interface PublicPromotionWithProvider extends ClientPromotion {
  providers?: {
    display_name: string | null;
    logo_url: string | null;
    logo_framing?: LogoFraming | null;
    slug: string | null;
  } | null;
}

/** @deprecated Client-facing code should use PublicPromotionWithProvider. */
export type DbPromotionWithProvider = PublicPromotionWithProvider;

export interface DbEventPlan {
  id: string;
  user_id: string;
  name: string;
  event_date: string;
  goal_portfolio_item_id: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface DbEventTask {
  id: string;
  event_plan_id: string;
  portfolio_item_id: string | null;
  provider_id: string | null;
  service_id: string | null;
  provider_name: string | null;
  service_name: string | null;
  category: string | null;
  scheduled_date: string | null;
  status: EventTaskStatus;
  sort_order: number;
}

export interface DbEventChecklistItem {
  id: string;
  event_plan_id: string;
  text: string;
  category: string | null;
  is_completed: boolean;
  sort_order: number;
}

export interface DbPaymentMethod {
  id: string;
  user_id: string;
  stripe_payment_method_id: string;
  card_brand: string | null;
  last_four: string | null;
  exp_month: number | null;
  exp_year: number | null;
  is_default: boolean;
  created_at: string;
}

export interface DbTransaction {
  id: string;
  booking_id: string;
  user_id: string;
  provider_id: string;
  stripe_payment_intent_id: string | null;
  amount: number;
  currency: string;
  status: TransactionStatus;
  type: TransactionType;
  created_at: string;
}

// ── Joined / enriched types used by the app ─────────────

/**
 * Public, client-facing provider profile payload.
 *
 * Keep this as an explicit projection rather than extending DbProvider. The
 * providers table also contains operational/provider-only columns, and a
 * `.select('*')` here would silently expose every future column to browsing
 * clients. The query in getProviderBySlug must stay in lock-step with this
 * allow-list.
 */
export type ProviderWithServices = Pick<
  DbProvider,
  | "id"
  | "slug"
  | "display_name"
  | "service_category"
  | "service_categories"
  | "custom_service_type"
  | "location_text"
  | "public_directions"
  | "profile_sections"
  | "about_text"
  | "logo_url"
  | "logo_framing"
  | "portrait_url"
  | "cutout_url"
  | "gradient"
  | "accent_color"
  | "background_image_url"
  | "profile_theme"
  | "section_order"
  | "section_titles"
  | "page_photo_picks"
  | "brand_font"
  | "phone"
  | "email"
  | "instagram"
  | "website"
  | "tiktok"
  | "preferred_contact_methods"
  | "whatsapp_number"
  | "external_booking_url"
  | "booking_mode"
  | "stripe_payouts_enabled"
  | "rating"
  | "years_experience"
  | "is_verified"
  | "booking_policies"
  | "business_type"
  | "online_consultations_available"
  | "cancellation_notice_hours"
  | "accessibility_notes"
  | "languages_spoken"
  | "qualifications"
  | "is_insured_self_declared"
  | "dbs_checked_self_declared"
  | "team_size"
  | "walk_ins_welcome"
  | "group_bookings_available"
  | "vegan_cruelty_free"
  | "products_used"
  | "clientele"
  | "skin_tones_catered"
  | "hair_types_catered"
  | "preferred_payment_methods"
> & {
  /** Only the automation flags needed by the public profile UI. */
  automation_settings: Pick<
    NonNullable<DbProvider["automation_settings"]>,
    "scheduleReleaseDay" | "scheduleReleaseTime" | "waitlistEnabled"
  > | null;
  services: (Pick<
    DbService,
    | "id"
    | "service_category"
    | "category_name"
    | "category_description"
    | "name"
    | "description"
    | "price"
    | "duration_minutes"
    | "is_active"
    | "sort_order"
    | "is_pregnancy_safe"
    | "patch_test_required"
    | "min_age"
    | "contraindications"
    | "aftercare_notes"
    | "skin_tones_suitable"
    | "service_type"
  > & {
    images: Pick<
      DbServiceImage,
      "id" | "url" | "sort_order" | "aspect_ratio"
    >[];
    add_ons: Pick<
      DbServiceAddOn,
      "id" | "name" | "price" | "description" | "is_active" | "extra_minutes"
    >[];
  })[];
  specialties: Pick<DbProviderSpecialty, "specialty">[];
};

/** Public provider card/search payload shared by Home, Search and Becca. */
export type PublicProviderSummary = Pick<
  DbProvider,
  | 'id'
  | 'slug'
  | 'display_name'
  | 'service_category'
  | 'logo_url'
  | 'logo_framing'
  | 'location_text'
  | 'service_locations'
  | 'latitude'
  | 'longitude'
  | 'rating'
  | 'review_count'
  | 'price_tier'
  | 'price_bands'
  | 'business_type'
  | 'walk_ins_welcome'
  | 'group_bookings_available'
  | 'vegan_cruelty_free'
  | 'is_featured'
  | 'created_at'
  | 'booking_mode'
>;

/** A client's own record of a booking they made on a link-only provider's
 *  booking page ("Did you book?"). CERVICED doesn't handle the booking itself;
 *  only the client can read or remove the row, and it can't be edited. */
export interface DbClientExternalBooking {
  id: string;
  client_id: string;
  provider_id: string;
  /** YYYY-MM-DD, the client's UK local date. */
  booking_date: string;
  /** HH:MM:SS as Postgres returns a `time`. */
  start_time: string;
  service_label: string;
  created_at: string;
}

/** One day of a provider's own profile counters (UK date). Days with no
 *  activity have no row. */
export interface DbProviderDailyStat {
  day: string;
  profile_views: number;
  book_taps: number;
  search_appearances: number;
  instagram_taps: number;
  /** Clients who asked this link-only provider to take bookings on CERVICED. */
  join_nudges: number;
}

export type ProviderStatKind =
  | 'profile_view'
  | 'book_tap'
  | 'search_appearance'
  | 'instagram_tap'
  | 'join_nudge';

/** Portfolio item with provider info — used by ExploreScreen */
export interface PortfolioItemWithProvider extends DbPortfolioItem {
  provider: Pick<
    DbProvider,
    | "id"
    | "slug"
    | "display_name"
    | "service_category"
    | "logo_url"
    | "logo_framing"
    | "rating"
    | "review_count"
  >;
}

/** Service with photo(s) and provider info — powers ExploreScreen's mixed discovery feed */
export interface DiscoverServiceWithProvider {
  id: string;
  provider_id: string;
  name: string;
  description: string | null;
  price: number;
  /** This SERVICE's own category — distinct from provider.service_category
   *  (the provider's headline type), since a multi-category provider's
   *  services can each belong to a different one. */
  service_category: string;
  service_images: Pick<DbServiceImage, "url" | "sort_order" | "aspect_ratio" | "fit">[];
  provider: Pick<
    DbProvider,
    | "id"
    | "slug"
    | "display_name"
    | "service_category"
    | "logo_url"
    | "logo_framing"
    | "rating"
    | "review_count"
  >;
}

/** Booking with add-ons — used by BookingsScreen and ProviderHomeScreen */
export interface BookingWithAddOns extends DbBooking {
  add_ons: DbBookingAddOn[];
  /** Live provider logo — only present when the query joins it; snapshot is frozen at booking time and may be null for older rows. */
  provider?: { logo_url: string | null } | null;
}

/** Review with user name — used by ProviderProfileScreen */
/**
 * A review as the provider it is about sees it. On an anonymous review the
 * database blanks everything that leads back to the client: who wrote it, and
 * the booking, service and tip that would name them.
 */
export interface ReviewWithUser
  extends Omit<DbReview, "user_id" | "booking_id" | "service_id" | "tip_amount"> {
  user_id: string | null;
  booking_id: string | null;
  service_id: string | null;
  tip_amount: number | null;
  /** Empty name and null avatar on an anonymous review. */
  user: Pick<DbUser, "name" | "avatar_url">;
}

/** Public review payload: deliberately excludes booking and payment linkage,
 *  and the reviewer entirely on an anonymous review. */
export interface PublicReviewWithUser
  extends Pick<
    DbReview,
    "id" | "provider_id" | "rating" | "comment" | "created_at" | "is_anonymous"
  > {
  /** null on an anonymous review. */
  user_id: string | null;
  /** Empty name and null avatar on an anonymous review. */
  user: Pick<DbUser, "name" | "avatar_url">;
}

/** Notification with optional booking/provider data */
export interface NotificationWithContext extends DbNotification {
  booking?: Pick<
    DbBooking,
    "booking_date" | "booking_time" | "service_name_snapshot"
  > | null;
  provider?: Pick<DbProvider, "slug" | "display_name" | "logo_url"> | null;
}
