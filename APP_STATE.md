# CERVICED — App State

**Supersedes `LOGIC.md`, `APP_OVERVIEW.md`, `APP_PROGRESS.md`, `FINAL_STATUS.md`
(all deleted).** `FEATURE_LOGIC.md` and `FUTURE_LOGIC.md` remain separate —
build methodology and roadmap respectively, not current-state docs. For deep
booking-lifecycle detail (availability, checkout, payment, reschedule,
cancellation, file:line references) see `BOOKINGS.md`; for the waitlist system
see `WAITLIST.md`; for Becca see `BECCA_CAPABILITIES.md`.

**This is a living doc, like `MEMORY.md` — update it when a feature's status
changes, not just when someone remembers to.** A status marked ✅ here is a
claim about the code as of the date below; if you touch a feature, correct its
row in the same change rather than leaving it stale for the next person.

*Last verified against code: 2026-08-08 (Beauty Profile & Maintenance rows: 2026-10-10).*

---

## What CERVICED is

CERVICED is a two-sided beauty & wellness marketplace (React Native/Expo +
TypeScript, Supabase backend, UK-based/£ pricing) connecting clients with
independent providers. One Supabase auth account carries two "hats" — client
and provider — toggled via an app-side active-mode flag (`activeMode`), not a
separate login. Screens, navigators, and notification routing differ by hat;
see `hat-separation-architecture` in memory for the rule that `activeMode` is
the only source of truth and `BookingContext` is client-only.

**For clients:** browse providers, search/filter, view provider profiles
(services, portfolio, reviews, availability), add multiple services across
multiple providers to a single cart, book appointments, manage/reschedule/
cancel bookings, bookmark providers, leave reviews, get notifications, and use
Becca (an in-app assistant) for guidance and quick actions.

**For providers:** build a business profile (services, pricing, portfolio,
weekly hours, blocked dates), manage a booking dashboard, run promotions, view
client/clientele history, message clients, see analytics, and configure
automations (auto-accept, buffers, waitlist, reminders, deposits).

### Tech stack (verified)

- **Framework:** Expo (React Native), TypeScript
- **Navigation:** React Navigation (native-stack + tabs), **not** Expo Router
  file-based routing — `APP_OVERVIEW.md` previously claimed Expo Router; the
  app actually uses `src/navigation/RootNavigation.tsx` → `AppNavigator.tsx`
  with hand-written stack/tab navigators, split into
  `src/navigation/client/tabs/` and `src/navigation/provider/tabs/` (see
  reorg note below). This is corrected from both prior docs.
- **State:** React Context (`AuthContext`, `CartContext`, `BookingContext`,
  `ThemeContext`, `RegistrationContext`) + Zustand stores (bookmarks, planner,
  app state)
- **Backend:** Supabase (Postgres + Auth + Storage + Edge Functions +
  Realtime). The database layer is the **only** code allowed to import the
  Supabase client: topic files in `src/services/database/`, re-exported
  through `src/services/databaseService.ts`, which everything else imports.
- **Payments:** Stripe, mid-migration (see Payments section below) —
  `@stripe/stripe-react-native`, `src/services/stripeService.ts`
- **Session storage:** envelope-encrypted (`largeSecureStore.ts`), not
  plaintext AsyncStorage (fixed in the 2026-08-02 security audit)

### Folder structure (current, post-reorg)

```
src/
├── components/        Shared/reusable UI
├── constants/          Static config (theme, provider themes, etc.)
├── contexts/            Auth, Cart, Booking, Theme, Registration
├── data/                 Static/lookup data
├── navigation/
│   ├── client/tabs/       HomeNavigator, ExploreNavigator, CartNavigator, BeccaNavigator, ProfileNavigator
│   └── provider/tabs/     ProviderHomeNavigator, ProviderServicesNavigator, ProviderBeccaNavigator, ProviderAccountNavigator
├── screens/
│   ├── auth/              Welcome, Login, SignUp1–5, ClaimProvider, password reset, etc.
│   ├── client/             Client-only screens
│   ├── provider/           Provider-only screens
│   └── shared/              Used by both hats (NotificationsScreen, BeccaScreen, DevSettingsScreen, etc.)
├── services/             Supabase-backed logic (database/ topic files, behind databaseService.ts)
├── stores/                Zustand stores
├── theme/                  Enterprise theme tokens (mostly unused — see below)
├── types/                  Shared TS types
└── utils/                  Pure helpers
```

This split (client/provider/shared/auth under both `screens/` and
`navigation/`) is the result of a full reorg — see memory
`screen-navigation-reorg.md`. Both prior docs (`LOGIC.md`, `APP_OVERVIEW.md`)
still described the pre-reorg flat structure and pre-reorg nav trees; this doc
reflects the current split.

---

## Current implementation status

Status legend: ✅ Done and verified against code · 🚧 Partial / in progress ·
⚠️ UI only (no real backing) · ❌ Not built.

### Auth & onboarding

| Feature | Status | Where |
|---|---|---|
| Sign-up (**5 steps**, same flow for client/provider, role picked mid-flow) | ✅ | `src/screens/auth/SignUpStep1Screen.tsx`–`SignUpStep5Screen.tsx`. Corrected: `LOGIC.md` described a stale 4-step flow; the actual flow has 5 screens. |
| Login (email/password) | ✅ | `src/screens/auth/LoginScreen.tsx`, `AuthContext` |
| Sign in with Apple / Google | ✅ built, not device-tested | `LoginScreen.tsx`/`WelcomeScreen.tsx` pass Apple's one-time `credential.fullName` to `signInWithAppleIdToken`; Google (#244) goes through `signInWithGoogleIdToken` and its name comes from the session's `full_name`. A first Apple or Google sign-in has no `users` row, so `AuthContext.loadUserProfile` creates one as a client (`createSocialProfileIfMissing`, which never overwrites an existing row). They can browse straight away. Before booking, `features/bookings/BeforeYouBookSheet.tsx` asks for whichever of name, mobile and date of birth is blank; `ProviderProfileScreen`'s Book actions and `CartScreen`'s checkout both check it. Checkout also waits if the account hasn't finished loading. The check is in the app only: no server rule requires a DOB to book. |
| Email verification | ✅ | `src/screens/auth/EmailVerificationScreen.tsx`, edge function `confirm-email` |
| Forgot/reset password | ✅ | `ForgotPasswordScreen`, `ResetPasswordOTPScreen`, `NewPasswordScreen` |
| Session persistence | ✅ | Envelope-encrypted via `largeSecureStore.ts` (not plaintext AsyncStorage — hardened Aug 2026) |
| Provider claim flow | ✅ | `src/screens/auth/ClaimProviderScreen.tsx` → after signup `InfoRegScreen` shows a code to put in the listing's Instagram bio (`request_provider_claim()`, table `provider_claim_requests`). Claims are approved by hand with `review_provider_claim()`, which the app can't call; a Claude session does the checking with the local `/check-claims` command. The email-code claim was retired 2026-10-19 (`20261024100000_listing_claims_checked_by_instagram`): its code was readable by anon. |
| Provider Acuity Scheduling import | ✅ | `src/services/acuityTransferService.ts` — imports services + pricing from an Acuity link (not a generic provider ID), does not import availability hours |
| Age verification (16+) | 🚧 | Enforced in sign-up per `LEGAL-COMPLIANCE-NOTES.md`; that file flags open legal questions around this — not a resolved item |

### Provider setup

| Feature | Status | Where |
|---|---|---|
| Provider profile creation/edit | ✅ | `src/screens/provider/ProviderMyProfileScreen.tsx` |
| My Profile "Today" cards (day summary + swipeable booking cards) | ✅ code, ⚠️ not device-run | `src/features/providers/TodayScheduleCards.tsx`, timing rules in `todaySchedule.ts`. Summary leads the Dashboard until 2pm, booking cards lead from 2pm, summary leads again once the last client is done (cards then show tomorrow); the other card sits under Your work. "Needs a patch test" comes from `services.patch_test_required` — nothing records whether one was done |
| Setup checklist (grouped, 2026-12-02) | ✅ code, ⚠️ not device-run | `features/providers/setupChecklist.ts` (rows, groups, done rules), `SetupChecklistScreen.tsx` (every row), My Profile's setup card (ring, "YOUR SETUP · N required · N suggested left" bar, one line per group). 17 rows in Profile / Payments / Business Details / Business Profile. Required rows are exactly `buildGoLiveSteps`' blocking rows (the server gate, Stripe and deposit now separate rows); the rest are suggestions. Branding, Communications and Scheduling write flat `automation_settings` `brandingSaved`/`commsSaved`/`schedulingSaved` markers; a non-default value also ticks them. Link-only providers keep their own 4-step list |
| Service management | ✅ | Provider profile / services screens |
| Add-ons (universal, one list per provider) | ✅ code, ⚠️ migration `20261105223541` not applied, not device-run | InfoReg services page "Your add-ons" (`features/provider-registration/AddOnLibrarySection` + `AddOnEditorModal`), ticked per service in the service editor (`ServiceAddOnsField`, suggests existing add-ons as you type). Each add-on: one price, optional extra time (0–4 h, added to the appointment's length everywhere a time is found or an end time is written), pause switch, and a rule (every service / categories / picked services) with per-service exceptions. `provider_add_ons` is the source; `service_add_ons` rows are derived by `sync_provider_add_on_links()` so checkout and carts keep their ids. Rules live in `addOnLibrary.ts`, time in `features/bookings/addOnTime.ts` |
| Portfolio photos | ✅ | Upload service, `portfolios/` storage bucket |
| Page intro + rest-of-page reveal (2026-12-09) | ✅ code, ⚠️ not device-run, app only | Branding → Layout. Page Intro (None / Name window / Marquee / Flip-through) plays over the client profile the first time a client opens that page in a run of the app; a tap skips it, Reduce Motion and the web page never play it. Section Reveal (Still / Rise / Sharpen / Unfold / Dealt in / Iris; called "Rest of the Page" until 2026-12-10) plays each section once as it scrolls into view, after the intro clears, and waits for its own data (photos, reviews, hours). Stored as `profile_theme` parts 11 and 12 (no migration). `constants/pageMotion.ts`, `features/providers/page/motion/` (`PageIntroOverlay`, `usePageIntro`, `RevealOnScroll`). Flip-through needs 3+ work photos and gives up after 1.2s if they haven't loaded |
| Weekly hours + blocked dates | ✅ | `src/screens/provider/ProviderScheduleScreen.tsx` → `provider_availability`, `provider_blocked_dates` |
| Auto-accept bookings | ✅ | `ProviderAutomationsScreen.tsx` toggle → `providers.auto_accept_bookings` column, read by DB trigger `handle_new_booking()`. Confirmed still single source of truth — do not add a second toggle. |
| Waitlist automation | ✅ | `ProviderAutomationsScreen.tsx` (`waitlistEnabled`, `autoAcceptWaitlist`) — DB-trigger-owned, see `WAITLIST.md` |
| Promotions | ✅ | `ProviderPromotionsScreen.tsx` |
| Provider automations (reminders, rebook nudge, review requests, check-ins, birthday greeting, daily recap, auto-accept, waitlist) | ✅ | `ProviderAutomationsScreen.tsx`. Buffer time and daily cap live on `SchedulingScreen`, deposits on `PaymentsScreen`, and the cancellation notice window on `PoliciesScreen` only (removed from Automations 2026-11-04). |
| Provider analytics/revenue | ✅ | `ProviderAnalyticsScreen.tsx` — reads bookings/reviews |
| Clientele view / inbox / conversations | ✅ | `ProviderClienteleScreen.tsx`, `ProviderInboxScreen.tsx`, `ProviderConversationScreen.tsx` |
| Address release policy | ✅ | `providers.address_release_policy`, server-enforced via `client_bookings` view, not the app |

### Booking flow (client side) — see `BOOKINGS.md` for full detail

| Feature | Status | Where |
|---|---|---|
| Browse/search/filter providers | ✅ | `HomeScreen`, `SearchScreen`, `ExploreScreen` → `databaseService.getProviders()`, capped at `DEFAULT_PROVIDER_QUERY_LIMIT` (200) |
| Search services, typo-tolerant | ✅ (migrations `20261025120000` + `20261025130000` live, #171) | `SearchScreen` → `searchProvidersAndServices()` → RPC `search_services_ranked`: matching services as full-width cards scattered between the provider rows, two after each row (`searchResultsLayout.ts`; photo via `getServiceCoverImages`, description with the searched words in bold, the provider's availability tag, max 3 per provider; the card and its Book button open that service's booking sheet, the provider strip opens the profile), query rewritten into words live services use (typos "frsnch" → french, "blowdry"/"pony tail" joined or split, half-typed words), names/headings/tags/category words/descriptions matched, synonyms in SQL `search_synonym_map()`. Graded by `supabase/tests/service_search_eval.sql` (`scripts/search-eval.sh` tests an unapplied version): 91/92 on 2026-10-25. Becca's `searchProviders` gets the same matching |
| Service tag suggestions + findability checks | ✅ (#179, no migration) | `src/features/providers/serviceTags.ts` (tag lists, templates, `suggestServiceDetails`, `descriptionProblem`) → both service editors (InfoReg `ServiceModal`, My Services `ServiceEditorSheet`) pre-tick tags read from a typed name; a NEW service needs a real description, 1+ tag and who-it's-for; existing ones aren't blocked. My Services shows a "Help clients find your services" card listing live services missing any of those |
| Directory listings in Search | ✅ (2026-11-24) | Businesses imported from public directories that haven't joined (`providers.is_claimed = false`, `source = 'scraped'`) show in `SearchScreen` after every bookable provider as "Not on CERVICED yet" cards, via `getDirectoryListings()` in `src/services/database/providers.ts`, the one client query exempt from `has_gone_live`. A grey initial stands in for a missing logo (`ListingInitialBadge`). Tapping one opens the read-only listing page in `ProviderProfileScreen` (`UnclaimedProviderView`, data from `getDirectoryListingDetail`, which reads only the columns it shows): link to their own page, Instagram, and claim. Not in Explore (listings have no photos). `is_active = false` takes one down. Rules: `src/features/providers/directoryListings.ts`. Since 2026-11-24 the page follows the viewer's colours and dark mode (a CERVICED colour band at the top, category and what they do as chips) and has the same "Want them on CERVICED? [Nudge]" bar as a link-only provider's page: `record_provider_stat` 'join_nudge' accepts listings (one per client per day), the claim screen tells the owner how many people nudged them (`listing_nudge_count`), and Admin → Nudged businesses lists them for the team to message on Instagram. |
| Provider profile view | ✅ | `ProviderProfileScreen` |
| Explore collections (folders of hearted looks) | ✅ (migration `20261110100000` live; not device-run) | Explore → Favourites shows a row of pastel "jelly" folders (`src/features/explore/collections/`, `useCollectionsStore`). After a heart, a bar offers "Add to a collection"; the photo sheet has a folder button. Tables `explore_collections` / `explore_collection_items` are owner-only, only accept looks that are in `users.saved_portfolio`, and a trigger takes un-hearted looks out of every folder. Pink/blue/green only, 50 folders max |
| Add to cart (multi-provider) | ✅ | `CartContext` — reducer pattern, groups items by provider |
| Cart pricing | ✅ | `CartContext.ts:554` — service fee = `max(subtotal * 0.05, £2)`. Confirmed still exactly this formula. |
| Deposit vs full payment | ✅ | `BookingService.calculateDeposit()` — now driven by a provider-configurable `ProviderDepositPolicy` (type + amount), defaulting to 20% if unset, not a hardcoded 20% as `LOGIC.md` described |
| Date/time scheduling | ✅ | `ModernBeautyCalendar` → `AvailabilityService.getAvailableSlots()`, real provider hours from Supabase, filters booked slots via `get_provider_busy_spans` RPC. Calendar busy-time sync (phone calendar times blocking clients, `provider_calendar_busy_blocks`) was removed 2026-12-02 (migration 20261202120000: rows cleared, the sync RPC stores nothing); the table stays empty so `enforce_booking_bookability` blocks nothing from it. Scheduling & Availability → Calendar Sync is now one "Sync my bookings" button that writes the provider's CERVICED bookings into a calendar on their phone (`bookingCalendarSync.ts`, per phone, nothing sent to the server). |
| Slot intervals, booking window, min notice, buffer time | ✅ | `providers.slot_interval_mins` / `booking_window_days` / `min_booking_notice_hrs` / `buffer_mins` |
| Latest start per service | ✅ (2026-11-10, needs migration `20261110140000`) | `services.latest_start_time`, set in Edit Service (`ServiceEditorSheet`, "Latest start", Any time or 9am–8pm). NULL = any time in working hours. Server gate: `enforce_booking_bookability` (hard stop, no emergency opt-in; provider squeeze-in bypasses); `get_services_open_within` + `get_providers_availability` count only starts at or before it. App mirror: `utils/latestStart.ts` used by `AvailabilityService` (single slots, back-to-back chains, next free day, checkout re-check) and both reschedule pickers. |
| Checkout availability re-check | ✅ | `AvailabilityService.isSlotAvailable()` queries Supabase at checkout |
| Checkout slot hold | ✅ | 5-minute `on_hold` reservation during payment, TTL cron backstop (see memory `cart-checkout-slot-hold`) |
| Booking created in Supabase | ✅ | `prepare_checkout` holds the times; `finalize-payment-intent` (or the Stripe webhook) books them once the payment goes through |
| Booking confirmation notification + email | ✅ | DB-trigger-owned notification + `sendEmail()` fire-and-forget |

### Payments — corrected, this is the most stale part of the old docs

`APP_PROGRESS.md` said payment gateway was "❌ Not started." That is no
longer accurate. The actual state, verified in `src/screens/client/
CartScreen.tsx` and `src/services/stripeService.ts`, is a **deliberate
mid-migration**:

| Component | Status | Where |
|---|---|---|
| Practice card form (raw card fields, no real charge) | ❌ removed 2026-11-26, with the `hold_cart_booking_slots` / `claim_cart_booking_slots` / `release_cart_booking_slots` RPCs behind it (migration `20261126120000`) | — |
| Stripe checkout (`StripePaymentSheet`: card, Apple Pay, Google Pay, PayPal) | ✅ the only checkout, every build, test mode until launch | `src/features/cart/StripePaymentSheet.tsx`, `prepare_checkout`, edge functions `create-payment-intent` / `finalize-payment-intent` |
| `payments` / `earnings` tables | Per `stripe-payment-intent-integration` memory, this landed on main 2026-08-02 and per CLAUDE.md still needs `cerviced-security-review` + `cerviced-legal-flagger` before treating it as launch-ready | — |

**Since 2026-11-26 there is one checkout: real Stripe, in test mode until
the keys switch to live.**

### Post-booking

| Feature | Status | Where |
|---|---|---|
| Client bookings list | ✅ | `BookingsScreen` |
| Reschedule (RPC-only, forgery-hardened) | ✅ | `respond_to_reschedule_request`, `provider_initiate_reschedule` RPCs — see memory `reschedule-request-rls-forgery-fixed` |
| New time outside the provider's hours | ✅ (2026-12-20, migration `20261220170000` live; not device-run, needs the next build) | A provider offering a new time outside their working hours is asked "Offer it anyway?", including for a time overlapping the booking's own, and it is sent through `provider_offer_reschedule_outside_hours`; the client can accept it because `confirm_reschedule_own_booking` lets an offered time past the hours check. Clashes, blocked dates and closed days still refuse. Clients can't ask for a time outside the hours. |
| Provider booking detail/history, accept/decline | ✅ | `ProviderBookingDetailScreen`, `ProviderBookingHistoryScreen` |
| Real-time booking status sync | ✅ | `BookingContext` subscribes to Supabase realtime on `bookings` |
| Leave a review | ✅ | `BookingsScreen` / `BookingDetailScreen` → `submitReview()` / `hasReviewedBooking()`. Optional "Post anonymously" switch (off by default) hides the reviewer from everyone, the provider included; enforced in the DB (`20261108230000_anonymous_reviews.sql`, applied live 2026-11-08): direct table reads skip anonymous rows, and reviews are read through `get_provider_reviews` / `get_my_provider_reviews`, which blank reviewer, booking, service and tip |
| Push notifications | ✅ | `pushNotificationService.ts`, edge function `send-push-notification`. Note: it reads the push *ticket*, not the delivery *receipt*, so failed deliveries are currently silent (memory `push-notification-receipt-blindspot`) |
| Booking status values | ✅ | `BookingStatus` enum: `upcoming` / `in_progress` / `completed` / `cancelled` / `no_show` — always map raw DB status through `mapDbBookingStatus()`, never cast directly |
| Notification types | ✅ | Real DB-backed enum in `src/types/database.ts`, far larger than the 6-item list in old `LOGIC.md`: booking pending/confirmed/declined, reschedule request/response/confirmed/declined, review request/received, promotion, waitlist_slot_available, address_released, and more |

### Beauty Profile & Beauty Maintenance (client hat, built 2026-10-10)

| Feature | Status | Where |
|---|---|---|
| Beauty Profile landing — "Map of you" body map (approved 2026-11-08) | ✅ code, ⚠️ not device-run | `BeautyProfileScreen` (state + single SAVE PROFILE) → `src/features/beauty-profile/` (`BeautyMapLanding`, `BodyFigure` (4 outlines, Portrait + hands default, choice kept per account on the device), `bodyMap.ts` rules, `MyProfileView`, `CategoryEditor`). Maintenance's big card (`src/features/maintenance/NextUpCard`, Book / Done it / Snooze +7 days) sits above the map only while something is due, else a slim strip; also used on the Maintenance screen. "How Maintenance works" (`MaintenanceHowTo`, 4 frames) shows once per account (tour key `client_maintenance_howto`). Health & Safety, Maintenance and Circle strips under the map; Circle opens Your circle. Skin tone never shown. Completeness rules in `beautyProfileStats.ts` unchanged |
| Maintenance list, item menu, add-my-own, setup flow | ✅ code, ⚠️ **migration unapplied** | `src/features/maintenance/`. Pure rules: `src/utils/maintenanceSuggestions.ts` + `src/constants/maintenanceServiceTypes.ts` (mirrored in SQL, parity-tested). Until `supabase/migrations/20261018180000_beauty_maintenance.sql` is applied, the Maintenance card shows "couldn't load / try again" and the Profile badge stays hidden |
| Completed booking → service item | ⚠️ written, unapplied | `on_booking_completed_maintenance` trigger; keeps a client-edited interval and only moves the due date. Provider's `rebookingNudgeWeeks` wins over the default interval |
| Completed booking → asked, not added (2026-12-06) | ✅ code, ⚠️ `20261206120000` unapplied, not device-run | A new booking-made item is written with `pending_since` set: the Maintenance screen shows it under "After your appointments" (`AskCard`: Remember it / Change / Not this one) and it is never due, counted or pushed as due until she says yes. The 09:30 cron pushes opted-in clients once the morning after (`maintenance_due` type, metadata kind `maintenance_ask`) and deletes unanswered asks after 14 days. Items she already has keep moving on as before. The Profile badge reads "N new" when nothing is due but asks are waiting; the Beauty Profile landing has a strip pointing to them |
| Maintenance / aftercare push | ⚠️ written, unapplied | `process_maintenance_reminders()` daily 09:30 + aftercare notice on completion. **Opt-in** (`notification_preferences.maintenanceReminders`, default false) — no row is written while off; the provider rebooking nudge only steps aside for a client who has opted in. Push copy is generic by design (legal-flagger 2026-10-10); detail is in-app only |
| Prep line on the 24h reminder | ⚠️ written, unapplied | `process_client_appointment_reminders()` appends one generic line when `booking_info_packs` exist |
| Provider rebooking nudge dedupe | ⚠️ written, unapplied | `process_rebooking_nudges()` skips when the client has an active maintenance item for that provider + last service |
| Profile tab "For You" section + "N due" badge | ✅ | `UserProfileScreen`, `useMaintenanceDueCount` |

### Client ↔ provider messaging

| Feature | Status | Where |
|---|---|---|
| Next appointment pinned above the thread (both sides) | ✅ code (2026-12-13), not device-run | `ChatBookingStrip` in `src/features/messaging/ChatContextViews.tsx`; `getMyBookingsWithProvider` / `getMyBookingsWithClient` in `database/bookings.ts`; `nextChatBooking` in `features/messaging/chatContext.ts`. The client sees money taken through checkout only; the provider sees patch test and form status |
| Provider's FAQs, Key Information, Aftercare, Custom sections and policy in the client's chat | ✅ code (2026-12-13), not device-run | `ChatInfoRow` → `ProviderInfoSheet`. The policy shown is the one frozen on the client's next booking (#1097) when there is one, else the page's live policy, both via `buildPolicyDisplayRows` |
| Prompt chips answer first | ✅ code (2026-12-13), not device-run | `chatAnswersFor` matches a chip to the provider's own FAQ, Custom section or policy line; `ChatAnswerSheet` shows it with "Ask anyway" |
| Booking and service cards | ✅ code (2026-12-13), not device-run | `provider_messages.kind` + `ref_id`, `send_provider_conversation_card` (checks the booking or service belongs to the chat and writes the text itself) and `get_conversation_cards` (migration `20261213120000_chat_cards.sql`, test `supabase/tests/database/chat_cards.sql`). The same migration made `provider_messages` read-only to signed-in users; every write goes through the SECURITY DEFINER send functions |

### AI (Becca)

| Feature | Status | Where |
|---|---|---|
| Becca assistant | ✅ deterministic capability layer, **no LLM** | `src/services/becca/` — registry + entity resolver + engine. `BECCA_CAPABILITIES.md` is authoritative; both old AI services (`aiChatService.ts`, `enhancedAIChatService.ts`) were deleted 2026-08-04 and never actually called an LLM despite what old `LOGIC.md` implied |
| Chat history persistence | ✅ | `beccaStorageService.ts`, `chat_messages` table |
| Conversation context across turns | ✅ | Landed recently (commit `775d069`) |
| User learning/personalization feeding home feed | ✅ | `userLearningService.ts` |

### Points/loyalty

| Feature | Status | Where |
|---|---|---|
| CERVICED points | ✅ earning only | `client_points_ledger` + triggers (completed booking, first booking, review, profile, birthday booking); `PointsScreen.tsx` reads `get_client_points_balance/history`. Spending points isn't built. |
| Artists' loyalty cards | 🚧 migration + confirmation email live 2026-12-08; app build not out yet (PR #1120) | The artist's own stamp card (My Profile, above her work, or Promotions → Loyalty card when Offers are enabled; `ProviderLoyaltyCardScreen`), two looks (Stamps / her mark) in her Branding colours. Completed bookings stamp themselves; she adds stamps by hand from her client sheet in Clientele (one a day). A full card becomes a reward on the terms the client started on. Clients see their cards in Rewards (Profile → Points), not on her page (taken off it 2026-12-09 at the owner's call). The reward comes off the client's next booking with her by itself (`prepare_checkout`; cart line, website line, receipts, email; never with a promo code on the same service; see `docs/PAYMENTS_AND_LOGIC.md` 2.1). Migration `20261208230000_loyalty_cards`. The artist's day-after check-in (when she switches it on) ends with a line about her card: an offer if the client has none, where they are if they do, or the reward when it's full (migration `20261209100000_check_in_loyalty_line`). Apple Wallet is still to come. |

### Infrastructure

| Feature | Status | Notes |
|---|---|---|
| Supabase auth + RLS | ✅ | Hardened Aug 2026 — `has_gone_live` gating fixed on 10 tables that were previously app-convention-only; see memory `security-audit-2026-08-02-rls-hardening` |
| Bookings/notifications DELETE | ❌ by design | No RLS DELETE policy — client-side delete is a silent no-op; use a SECURITY DEFINER RPC |
| Double-booking prevention | ✅ live | `bookings_no_overlap` constraint, future-only scope; 7 historical conflicts grandfathered (memory `booking-overlap-constraint-undeployed`) |
| Edge functions | ✅ | `becca-ai`, `confirm-email`, `create-payment-intent`, `finalize-payment-intent`, `find-address-by-postcode` (Royal Mail address suggestions for the address picker, via Ideal Postcodes: suggestions free, about 3–4.5p per picked address; off until the `IDEAL_POSTCODES_API_KEY` secret is set, when the picker uses the phone's own search), `send-account-email`, `send-booking-confirmation`, `send-push-notification`, `send-support-request`. All `verify_jwt = true` except `confirm-email`, which is a public link handler by design. The general-purpose `send-email` was **deleted** 2026-08-26 — see "Email & support" below. Every function serves through `_shared/serveWithReporting.ts` and reports failures with `reportError()` (no bare `console.error`; `edgeFunctionErrorReporting.test.ts` checks): the line still goes to the function log, and to Sentry once the `SENTRY_DSN` secret is set, scrubbed of emails, phones, postcodes and push tokens. Until that secret is set and the functions redeployed, failures are in the function log only. |
| Admin dashboard | ✅ admins only | Account settings → **Admin** (`admin_users` only) → `AdminDashboardScreen`: sign-ups, clients, providers and sign-ins against the previous period, a 12-week sign-up chart, providers live/link-only/unclaimed listings, bookings, money through the app, and a Problems list (failed background jobs, failed payouts, unsent confirmation emails, refund requests, open support requests). One read, `admin_dashboard_overview(p_days)`, counts only. Money and Developer tools open from it. App crashes (and edge function failures, once `SENTRY_DSN` is set) are in Sentry, not here. Developer tools have no other entry point, and their reset functions are admin-only on the server (`admin_dev_reset`, migration `20261103110000`) |
| SQL migration tracking | ⚠️ known gap | Most of `supabase/*.sql` has no run/not-run record; a file's existence or absence from `RUN_ALL_MIGRATIONS.sql` is a signal, not proof — see `cerviced-migration-drift` agent before trusting any one file |

### Email & support (rebuilt 2026-08-24)

| Feature | Status | Where |
|---|---|---|
| Support address | ✅ | `support@cerviced.co`. `src/constants/support.ts` is the single source (`SUPPORT_EMAIL`, `supportMailtoUrl()`) — the previous `support@cerviced.app` links pointed at a domain the project does not own |
| Report a Problem | ✅ | `src/screens/shared/ReportProblemScreen.tsx` → `invokeSendSupportRequest` → edge function `send-support-request`. Was ⚠️ UI-only until 2026-08-24: it awaited an 800ms `setTimeout` and then claimed "Report Sent" |
| Support tickets | ✅ | `support_requests` table (migrations `20260824141624`, `...41646`). Service-role writes only; reporters SELECT their own rows. Sequential `ticket_number` shown to the reporter as "#N" |
| Outbound transactional email | ✅ server-owned | Resend, from `noreply@cerviced.co`. `cerviced.co` was **unverified until 2026-08-24**, so every email the app had ever sent failed — invisibly, behind `.catch(() => {})` |
| Booking confirmation email | ✅ DB-owned | Trigger `queue_booking_confirmation_email` on `bookings` → edge function `send-booking-confirmation`. The app is no longer involved. A request (`pending`) gets "Request sent" (amount held, not taken); accepting it sends "Booking confirmed" (`20261125100000`). Both end with the website Booked screen's "Manage your booking" + app benefits box. A request declined or expired gets "Request declined" (no answer counts as declined) with what happened to the money (`20261125110000`); a client withdrawing their own gets nothing |
| Address + reminder emails | ✅ DB-owned | Every client is emailed the address once it's shared and the appointment reminder, alongside the app notifications. Trigger `queue_booking_update_email` on `notifications` (types `address_released`, `booking_reminder`) → edge function `send-booking-update-email`, so the email follows the notification's rules. Never an unreleased address (`booking_released_venue`), none for a mobile provider; only the reminder nearest the appointment is emailed (`20261125150000`). Replies about moving a booking are emailed too, and once the client picks a time they get "Your booking has been rescheduled", a confirmation of the new time; reminders then go out again for the new day (`20261220150000`). A provider's form to fill in is emailed as well (`intake_form_received`), never with its questions; the button opens it on the booking page (`/booking/<id>?k=…&form=1`), where it's answered without the app. Sending answers, there or in the app, needs the consent tick (`submit_intake_form`, `20261220180000`) |
| Welcome emails | ✅ | `invokeSendAccountEmail('client_welcome' \| 'provider_welcome')` → `send-account-email`. The caller names only which welcome; template, recipient and name resolve server-side |
| Email templates | ✅ | `supabase/functions/_shared/emailTemplates.ts`. `src/services/emailService.ts` was **deleted** — nothing renders email on the device any more. Platinum-and-black design since 2026-12-02 (one palette for both hats; CERVICED wordmark on top, black CVD mark at the foot, served from `public/brand/cvd-black.png` — source `assets/cvd-black.png`). Booking emails show one of the provider's portfolio photos; provider welcome/live emails show their logo |
| Signup and password-reset code emails | ⚠️ sent by Supabase Auth | Written in `emailTemplates.ts`, rendered to `supabase/templates/*.html` by `scripts/build-auth-email-templates.ts`, then pasted into the dashboard (Authentication → Emails) by hand. Deploying edge functions does not update them |
| Reporter acknowledgment email | ❌ | The ticket number exists but is only shown in-app; nothing emails the reporter a receipt |
| Screenshot / log attachment | ❌ | `logger.ts` already keeps a ring buffer for Developer tools (Admin → Developer tools); it is not attached to reports |
| Helpdesk tooling | ❌ | Tickets are read by SQL or the Zoho inbox. No assignment, SLA, or search |

**The row is the record; the email is a notification of it.**
`send-support-request` inserts into `support_requests` first and sends second,
writing the outcome back to `notified_at` / `notify_error`. That is deliberate:
a report captured but not delivered must be distinguishable from one that never
arrived — the absence of exactly that property is what hid the Resend outage.

**Identity, hat and business name are read server-side, never from the request
body.** The hat was originally taken from the payload and a provider's report
showed no sign of coming from a provider. In a two-hat app, *which hat* is
account state, so it gets looked up like any other identity claim. The email
shows both the app-reported hat and the DB's own answer, so a disagreement
between them is visible rather than silent.

**`send-email` is self-only.** Until 2026-08-24 it ran with `verify_jwt = false`
and took a caller-supplied `to`/`html` — an open relay on the verified sending
domain, reachable with the public anon key that ships in the app binary. It now
requires a session *and* checks the recipient against addresses already on the
caller's own account (`user.email`, `users.business_email`, `providers.email`).
Note an anon JWT satisfies the gateway, so the function rejects it itself; both
layers are needed. See `PRE-LAUNCH-TODO.md` §12.

**Emails are sent by the server, never by the phone (2026-08-26).** The
booking confirmation is owned by a DB trigger that mirrors
`send_push_on_notification_insert()` — same vault key lookup, same `net.http_post`,
same "skip quietly if the key is missing", because a booking must never fail
over an email. `bookings.confirmation_email_queued_at` is stamped inside the
same transaction as the send request, which is what makes it at-most-once: a
later `UPDATE` cannot re-send. Existing rows were backfilled *before* the
trigger was created, so no historical booking can fire.

**The generic `send-email` function no longer exists.** Locking it down was the
2026-08-24 fix; deleting it is the real one. Once templates moved server-side
it had zero callers, so it was removed from the project entirely rather than
left as a dormant relay. There is deliberately no "send this HTML to that
address" endpoint any more — every email path names an *event*, and the server
picks recipient and wording.

**Known remaining weakness, in priority order** — a multi-service cart writes one
booking row per service, so a three-service checkout sends three confirmation
emails. That matches the old client-side behaviour exactly, so it is not a
regression, but `group_booking_id` is the key to collapse on, the same way
notification dedup already does. Nothing emails the reporter of a support
ticket, and nothing retries a failed send (`confirmation_email_error` records
it; no job acts on it).

### Not yet implemented (carried forward, still accurate)

- Multi-staff/multiple team members per provider (one provider = one schedule)
- Questions asked before booking are built (branch `feat/before-you-book-forms`, migration `20261220200000` **applied live 2026-12-20, merged #1344**): a provider sets a saved form to "Before they book", sets per answer "That's fine / Can't go ahead / Ask another question" (follow-ups two deep), and the client answers in the booking sheet's first step. "Can't go ahead" stops the booking there. The answers are saved onto the held booking by `save_before_booking_answers` straight after `prepare_checkout`, before payment, and are never stored on the phone. Every other form is still sent after booking. Known limit: the multi-service sheet doesn't ask (the cart flags the item and Edit asks). `create-payment-intent` won't start a payment for a held booking missing its answers (see `docs/PAYMENTS_AND_LOGIC.md` 2.1). Checkout's pregnancy tick is skipped only when the provider's pregnancy question can stop the booking
- Spending CERVICED points
- Advisory lock for concurrent-booking races beyond same-start-time (unique index covers same-start-time only)
- Privacy Policy screen (see `LEGAL-COMPLIANCE-NOTES.md`)

---

### Provider achievements

Settings > Achievements (`src/screens/provider/ProviderAchievementsScreen.tsx`), private to the provider. Migration `20261101180000_provider_achievements` is applied.

- `get_my_provider_achievements()` owns every rule: what exists, targets, what counts. The app only formats its rows (`src/features/achievements/achievementPresentation.ts`).
- Earned ones are stored in `provider_achievements` when the screen opens, so they stay earned if a count drops. No push or pop-up when one is earned.
- Bookings count once `completed`. Paid out = transferred booking payouts, tips, and late and no-show fees. Months with bookings = an unbroken run of calendar months. Months on CERVICED count from `claimed_at`, else `created_at`, because no go-live date is recorded.
- Link-only providers only get saves, bell followers, live, portfolio photos and time on CERVICED.
- The Fully Booked group is deliberately absent until the certificate records fully booked events. Add its rows to the function then, and its keys to `achievementPresentation.ts`.

## Core logic flows worth remembering

Condensed from old `LOGIC.md` — kept only what's non-obvious (why something
works the way it does, or a gotcha), not a restatement of what the code
plainly does.

### Auth & hats
Both client and provider are the same Supabase auth account. `activeMode` is
the *only* source of truth for which hat is active — never infer it from the
screen stack or a stored role field. `BookingContext` is client-only; reading
it from a provider screen is a bug, not a shortcut. Shared screens (under
`src/screens/shared/`) need data-level branching by hat, not just label
changes.

### Home feed personalization
Scoring blends category affinity, provider affinity, time-of-day match, and
interaction recency, weighted `0.4/0.3/0.1/0.2`. Interaction weights: VIEW=1,
SEARCH=2, OFFER_VIEW=3, FAVORITE=5, BOOK=10. This part of old `LOGIC.md`
described interactions as AsyncStorage-only with Supabase sync as "future" —
worth re-verifying if you touch `userLearningService.ts`, since that framing
may itself now be stale.

### Booking status & provider identity — known traps
Always map raw DB status strings through `mapDbBookingStatus()`; a raw cast
silently produces an unmatched status. There are still two divergent
provider-name sources (the `users` table and the `providers` table) that have
caused real bugs before (mismatched names between a client's booking card and
the provider's own dashboard) — if you're touching anything that renders a
provider name on a booking, check which source it's reading from. This is
`cerviced-booking-domain`'s lane in depth.

### Notifications are DB-trigger-owned, not app-owned
Status-change notifications and waitlist invites are created by Postgres
triggers (`supabase/booking_flow_fixes.sql` and related), not by app code
calling a notification service after a mutation. Never add an app-side
notification call for something a trigger already fires — that's how the
group-booking notification dedup bug happened (fixed 2026-08-08, keyed on
`group_booking_id` now).

### Release day, fully booked and closing a schedule

Three different things that are easy to merge in your head. All three are
worked out from the clock or live data, so none of them can get stuck.

**Release day** (`automation_settings.scheduleReleaseDay` + `scheduleReleaseTime`
'HH:MM', set in Scheduling & Availability or Edit Profile). A calendar day and a
time, not an event: nothing being booked up triggers it and the provider does
nothing. Before the day at the release time (UK time, 9am if never chosen)
clients can book to the end of this UK month; from then, to the end of next month
(`provider_last_bookable_date`, mirrored in `src/utils/bookingHorizon.ts`). A day
past the month's end means its last day. Within five minutes of that moment
(cron job 150, every five minutes) bell followers get "December has opened up
with X. Get booking now." once a month (`process_follow_schedule_release_nudges`). It checks the month is open, not that
a slot is free, so a provider with every date blocked still triggers it: the
user chose to keep that (2026-11-01). It stays silent while the schedule is
closed by hand.

**Fully booked.** No free slot on any date currently bookable, from one check,
`get_services_open_within`, behind the client profile's Fully Booked and "has
space again". "Has space again" (`process_follow_openings_alerts`) skips
providers with under 7 days left to book and blocked-out diaries with nothing
booked, leaving their state alone, so neither can fake a change from full to open
(`20261102100000_openings_alert_short_horizon.sql`). The provider side (migration
`20261101200000_fully_booked_certificate.sql`): an hourly job,
`process_provider_fully_booked_alerts`, notices two kinds of fill, only during the
day (08:00 to 20:59 UK time). Full needs at least one booking (a blocked-out
diary isn't full) and at least 7 days left to book (a release-day provider just
before next month opens isn't full).
- A whole month: no space from today to a month end at least 4 weeks away. Once
  per calendar month. It sends "You're Fully Booked! November is fully booked",
  pops the certificate (`src/features/providers/FullyBookedCertificate.tsx`) up once
  with confetti the next time they open My Profile, and counts towards the
  Fully Booked achievements: the first, 3 times, and 3 months in a row (that one
  only for providers with a release day).
- A shorter run: a notification only. Again only after a day with space, and at
  most once a week.
Both go under the provider's Fully Booked switch, and tapping opens My Profile.
A closed schedule, a link-only provider and one with nothing set
up never count. When a slot frees up and the provider has the waitlist on,
Auto holds it for the next person (10 minutes, then the next), or with Auto off
the provider offers it from Bookings; otherwise anyone can book it straight
away. With "Close my schedule when fully booked" on as well, a slot freed while
closed goes to the waitlist only. `WAITLIST.md` has that path, which has barely run live.

**Closed by hand** (`provider_schedule_closures`, migration
`20261101190000_close_schedule_by_hand.sql`, UI in
`src/features/providers/CloseScheduleSection.tsx` on the schedule screen). The
provider's choice, at any time, even with free slots:
- Clients can't make a new booking; the server refuses it in
  `enforce_booking_bookability`. The profile says "Not taking bookings". The
  provider can pick an optional reason (holiday, time off, training, fully booked)
  and choose whether clients see it, through `get_provider_closure_reason`. Clients
  never learn until when, and the table stays private.
- With the waitlist off, a provider can have it close by itself when they fill
  up (`automation_settings.autoCloseWhenFull`, in
  `process_provider_fully_booked_alerts`). It only closes at the moment of filling,
  so reopening by hand while still full sticks, and it doesn't tell clients why.
- Existing bookings stay. Closing shows them, and for each the provider picks "I
  can do it", Move or Cancel. Move and Cancel open the booking's own screen, so
  closing adds no second path for refunds or client notifications.
- Still allowed: the provider's own Add Booking and inviting from their waitlist
  by hand, and a client requesting a move (every client move already needs the
  provider's answer).
- Stopped: automatic waitlist invites and "has space again", because a closed
  schedule offers freed slots to nobody. A slot freed while closed is simply
  bookable on reopening; it isn't offered to the waitlist first. Entries stay
  waiting for the next slot.
- Reopens on the first of: the Reopen button; the date they chose; with no date,
  their next release day. A chosen date wins over the release day. With neither,
  only Reopen opens it.

### Address release is server-enforced
Clients read the `client_bookings` view, which masks the full address until
policy-released — the app is not the enforcement point, the database is.
Never send `provider_private_details` or a full street address to a
client-facing query directly.

### Deposits/balances — a deliberate liability boundary
The app never tracks or verifies an off-app balance payment between client
and provider (e.g. confirming a cash deposit's remaining balance was
collected in person). A "mark balance collected" feature existed and was
removed on purpose — see the Terms & Conditions "Deposits & Remaining
Balances" clause. Don't rebuild anything that has the app attest to
off-platform payment status.

The same reasoning removed two provider reminders on 2026-08-21: "Payment
Not Collected" (`balance_reminder`) and "Appointment Not Started"
(`booking_not_started`). Neither could verify what it claimed. See
`docs/vault/Notifications.md`.

### Theme system — two exist, only one is real
`src/theme/tokens.ts` + `useEnterpriseTheme()` exists but almost nothing uses
it. The actual convention, used everywhere, is per-screen `const L = {...}` /
`const D = {...}` palette literals, documented in `DESIGN_SYSTEM.md`. Follow
that pattern for new screens; don't invent a third one.

### iOS Liquid Glass tab bar
`Platform.OS === 'ios'` + version check gates a frosted-glass native tab bar
vs. the standard tab bar on older iOS. The old `FINAL_STATUS.md` documented
this as an open question ("wait for Expo SDK 55+ vs. custom native module vs.
BlurView approximation") from a past migration writeup — that doc is now
deleted as obsolete; if you need the current answer, check
`NativeGlassPillTabBar` in `src/components/` directly rather than assuming
that old writeup's options list is still the live decision space.

### Data persistence layers
Three layers, in order of durability: in-memory (Context/Zustand, cleared on
restart) → AsyncStorage/SecureStore (session, preferences, theme — cleared
only by user action) → Supabase (source of truth for bookings, providers,
payments, chat, reviews). Session token specifically is envelope-encrypted,
not plaintext AsyncStorage.

---

## What changed since the old docs were written (why this file exists)

- Full screens/navigation reorg into `client/`/`provider/`/`shared/`/`auth/`
  (memory `screen-navigation-reorg`) — both old docs still showed pre-reorg
  paths and nav trees.
- Sign-up went from the 4-step flow `LOGIC.md` described to 5 steps
  (`SignUpStep1–5Screen.tsx`).
- Real Stripe PaymentIntent integration landed alongside the mock flow —
  `APP_PROGRESS.md`'s "Payment gateway: Not started" is no longer true; it's
  mid-migration, not absent.
- Becca was rebuilt from scratch as a registry+resolver+engine architecture;
  the old AI chat services referenced in `LOGIC.md` were deleted.
  `BECCA_CAPABILITIES.md` is authoritative now, not this file.
- Deposit percentage moved from a hardcoded 20% to a provider-configurable
  policy.
- Notification types expanded substantially beyond the 6 `LOGIC.md` listed.
- Session storage was hardened from plaintext AsyncStorage to envelope
  encryption.
- RLS `has_gone_live` gating was fixed live across 10 tables that were
  previously enforced only by app convention.
- 2026-08-26: All outbound email moved off the device. Templates live in
  `supabase/functions/_shared/`, the booking confirmation is a DB trigger, and
  `src/services/emailService.ts` plus the `send-email` edge function were both
  deleted.
- 2026-08-24: Support and outbound email rebuilt — see "Email & support"
  above. Three things were found to be untrue rather than merely missing:
  Report a Problem claimed to send and didn't, `send-email` was an open relay
  on the verified sending domain, and `cerviced.co` was never verified in
  Resend so every email the app had ever sent had failed silently. All three
  are fixed and verified live.
- 2026-08-18: "Login" row split out Sign in with Apple as a separate, known
  bug (not folded into a blanket ✅) — first-time Apple sign-in bypasses the
  5-step signup flow entirely via `signInWithIdToken`, creating a `users` row
  with no name/phone/DOB. Confirmed by reading `LoginScreen.tsx`,
  `WelcomeScreen.tsx`, `AuthContext.tsx`, `EmailVerificationScreen.tsx`, and
  `RootNavigation.tsx` directly — not previously documented here.
- 2026-11-02: Sign in with Apple row moved off "known bug": Apple accounts now
  get a `users` row at first sign-in and a Before You Can Book checklist for
  name, mobile and date of birth. This replaces the idea on the unmerged
  `fix/apple-signin-completes-signup` branch of holding them on the signup steps.
  Google sign-in (#244) gets the same row creation and checklist.
