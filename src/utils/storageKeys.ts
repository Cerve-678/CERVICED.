// src/utils/storageKeys.ts
// Single source of truth for every AsyncStorage key used in the app.
// Import STORAGE_KEYS instead of using raw string literals so that key
// names can be changed without grep-hunting the whole codebase.

export const STORAGE_KEYS = {
  /** BookingContext's persisted bookings cache — the one screens actually read from */
  BOOKINGS:           '@bookings',
  /** Zustand booking store persistence key — kept in sync by BookingContext but
   *  has no readers of its own (see stores/useBookingStore.ts) */
  BOOKINGS_STORE_LEGACY: '@cerviced_bookings',
  /** Active mode: 'client' | 'provider' */
  ACTIVE_MODE:        '@active_mode',
  /** The signed-in account's last confirmed profile, encrypted (written via
   *  largeSecureStore, never plain AsyncStorage), so launch can open the app
   *  without waiting on the server. See services/authProfileSnapshot.ts. */
  AUTH_PROFILE_SNAPSHOT: '@cerviced_auth_profile_snapshot',
  /** User theme preference */
  THEME_PREFERENCE:   '@theme_preference',
  /** Bookmarked provider IDs */
  BOOKMARK_IDS:       '@cerviced_bookmarks',
  /** In-progress registration draft (no password) */
  REGISTRATION_DRAFT: '@cerviced_reg_draft',
  /** User learning / personalisation data */
  USER_LEARNING:      '@cerviced_learning',
  /** Cart items — survives app close/kill so an in-progress checkout isn't lost */
  CART_ITEMS:          '@cerviced_cart',
  /** Set once the Welcome screen's full intro animation has played on this device */
  WELCOME_INTRO_SEEN:  '@cerviced_welcome_intro_seen',
  /** Device calendar ids a link-only provider chose for their diary on Home.
   *  Per phone on purpose; the events themselves never leave it. */
  DIARY_CALENDAR_IDS:  '@cerviced_diary_calendar_ids',
  /** The calendar a full provider's CERVICED bookings are added to on this
   *  phone, and the events written there (features/providers/bookingCalendarSync.ts).
   *  Per phone, like the diary calendars. */
  BOOKINGS_CALENDAR:   '@cerviced_bookings_calendar',
  /** Prefix: the view a provider's Home calendar opens in, stored at
   *  `<this>:<userId>` (features/provider-bookings/calendarViewPreference.ts). */
  PROVIDER_CALENDAR_VIEW: '@cerviced_provider_calendar_view',
  /** Explore photos this phone has already shown, so the next visit leads
   *  with new ones (utils/exploreSeen.ts). Device-only. */
  EXPLORE_SEEN:        '@cerviced_explore_seen',
} as const;

export type StorageKey = typeof STORAGE_KEYS[keyof typeof STORAGE_KEYS];

/**
 * Per-user "which version of this coach-mark tour has been shown" cache.
 *
 * These are PREFIXES, not whole keys — each one is suffixed with the user id
 * so two accounts on the same device each get their own first run. Build one
 * with tourSeenKey() rather than re-writing the template literal, and note
 * that DevSettings' "Replay Walkthroughs" purges by exactly these prefixes:
 * a tour whose key isn't listed here silently can't be replayed.
 *
 * The stored value is a VERSION NUMBER now, not `true`. The account's own
 * record in users.seen_tours is the source of truth — this is only a local
 * cache, so a returning user doesn't have to wait on a network round-trip
 * before the first screen can decide whether to spotlight anything. Builds
 * before 2026-08-31 wrote a boolean `true` here; that is read as version 1
 * (see src/services/tourService.ts) so upgrading doesn't replay a tour
 * someone has already sat through.
 */
export const TOUR_SEEN_PREFIXES = {
  /** HomeScreen — the client's first-run tour */
  CLIENT_HOME:    '@client_tour_seen_',
  /** ExploreScreen — armed on the first visit to Explore, once the feed loads */
  CLIENT_EXPLORE: '@client_explore_tour_seen_',
  /** ProviderHomeScreen — the provider's first-run tour */
  PROVIDER_HOME:  '@provider_tour_seen_',
  /** ProviderInfoPackScreen — the Info Packs welcome */
  PROVIDER_INFO_PACKS: '@provider_info_packs_welcome_seen_',
  /** ProviderIntakeFormScreen — the Forms welcome */
  PROVIDER_FORMS: '@provider_forms_welcome_seen_',
  /** Beauty Profile → Maintenance — "How Maintenance works" */
  CLIENT_MAINTENANCE_HOWTO: '@client_maintenance_howto_seen_',
  /** Service editor — the Info Pack / Form tip card, closed or used */
  PROVIDER_SERVICE_PACK_TIP: '@provider_service_pack_tip_seen_',
  /** Policies — the Info Pack / Form tip card, closed or used */
  PROVIDER_POLICIES_PACK_TIP: '@provider_policies_pack_tip_seen_',
  /** BrandingScreen — the walk-through on the first visit to Branding */
  PROVIDER_BRANDING: '@provider_branding_tour_seen_',
  /** Branding → Preview — the walk-through the first time Preview opens */
  PROVIDER_BRANDING_PREVIEW: '@provider_branding_preview_tour_seen_',
  /** ProviderMyProfileScreen — the spotlight tour */
  PROVIDER_MY_PROFILE: '@provider_my_profile_tour_seen_',
} as const;

export type TourSeenPrefix = typeof TOUR_SEEN_PREFIXES[keyof typeof TOUR_SEEN_PREFIXES];

export const tourSeenKey = (prefix: TourSeenPrefix, userId: string): string => `${prefix}${userId}`;

/** The day (YYYY-MM-DD) a link-only provider last closed the "Become a full
 *  member" nudge bar on Home, per account. Only a per-device convenience: an
 *  empty value just means the bar can show again once enough nudges arrive. */
export const joinNudgeBarDismissedKey = (userId: string): string => `@cerviced_join_nudge_bar_dismissed_${userId}`;
