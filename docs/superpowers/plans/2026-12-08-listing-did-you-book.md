# "Did you book?" on directory listings: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When a client comes back from a listing's booking page, ask "Did you book?" and save the answer to their Bookings, reusing the link-only provider flow.

**Architecture:** Reuse `DidYouBookSheet` and `client_external_bookings`. A migration lets the insert rule accept an active, unclaimed listing. The row mapper treats a listing as a visible provider whose link is `website`. The detail page hides Message for a listing.

**Tech Stack:** React Native/Expo, TypeScript, Supabase (Postgres RLS), Jest (jest-expo).

**Spec:** `docs/superpowers/specs/2026-12-08-listing-did-you-book-design.md`

## Global Constraints

- No new user-facing wording. Reuse the existing `discover.profile.*` and `clientBooking.external.*` strings.
- Supabase is called only from `src/services/database/*`. Screens import from `databaseService`.
- No payment, deposit or status is stored. The entry is the client's own note.
- Work in the worktree `~/Developer/CERVICED-listing-dyb` on branch `feat/listing-did-you-book`. Commit with the pathspec form (`git commit -m "..." <paths>`).
- Number the migration above live `max(version)` in `supabase_migrations.schema_migrations`, checked at apply time. Take the lock in `supabase/MIGRATION_OWNER.md` first. **Apply only after the user says yes.**

## Review Focus

1. A listing that is claimed but not live yet: its entry shows "No longer on CERVICED" (accepted). Pinned in Task 2.
2. A listing that is deactivated (`is_active = false`): the entry stays, with the provider null. Pinned in Task 2.
3. A signed-out viewer, or someone in the provider hat: never asked. Pinned in Task 3.
4. A listing whose link is Instagram, Facebook, WhatsApp or TikTok (opens another app): never asked. Pinned in Task 3.
5. The insert rule must still refuse a live provider who isn't link-only, and another client's id. Pinned in Task 1's rolled-back check.

---

### Task 1: The database accepts a listing entry

**Files:**
- Create: `supabase/migrations/<version>_external_bookings_accept_listings.sql`
- Modify: `supabase/MIGRATION_OWNER.md` (take the lock, then record it as applied)

- [ ] **Step 1:** Read live `max(version)` and the current `client_external_bookings_insert_own` definition (`pg_policies`). Set the OWNER line.
- [ ] **Step 2:** Write the migration: `DROP POLICY` + `CREATE POLICY client_external_bookings_insert_own` with the same checks as live, except the provider `EXISTS` becomes:
  `p.id = provider_id AND p.is_active = true AND ((p.booking_mode = 'external' AND p.has_gone_live = true) OR (p.is_claimed = false AND p.source = 'scraped'))`.
  Add a comment noting that the listing branch mirrors `getDirectoryListings`' scope.
- [ ] **Step 3: Rolled-back check on live.** In `BEGIN … ROLLBACK`, run the migration, then `SET LOCAL ROLE authenticated` with `request.jwt.claims` set to a real client's id, and insert:
  (a) for an active listing, which must succeed;
  (b) for a live provider in `booking_mode = 'cerviced'`, which must fail with an RLS error;
  (c) with another user's `client_id`, which must fail.
  Confirm that live `max(version)` is unchanged afterwards.
- [ ] **Step 4:** Commit the file. **Stop and ask the user** before applying. Once they agree, apply it in one transaction with its `schema_migrations` row, record it in `MIGRATION_OWNER.md` and release the lock.

### Task 2: The mapper shows a listing as a real business

**Files:**
- Modify: `src/services/database/bookings.ts` (`EXTERNAL_BOOKING_SELECT`, `ClientExternalBookingWithProvider`, `mapExternalBookingRow`, which gets exported)
- Test: `src/tests/externalBookingListingRow.test.ts` (mock `../lib/supabase` the way `src/tests/serviceOpenWithin.test.ts` does)

**Interfaces:**
- Produces: `ClientExternalBookingWithProvider['provider']` gains `is_listing: boolean`. For a listing, `external_booking_url` holds the listing's `website`.
- Produces: `export function mapExternalBookingRow(row: unknown): ClientExternalBookingWithProvider`

- [ ] **Step 1: Failing tests.**
  - `live link-only provider keeps its booking url and is not a listing`: `has_gone_live: true, is_active: true, is_claimed: true, source: 'manual'` gives `provider.is_listing === false` and the original `external_booking_url`.
  - `active unclaimed listing is shown with its website as the link`: `has_gone_live: false, is_active: true, is_claimed: false, source: 'scraped', website: 'https://example.as.me/', external_booking_url: null` gives `provider.is_listing === true` and `provider.external_booking_url === 'https://example.as.me/'`.
  - `inactive listing has no provider`: as above with `is_active: false` gives `provider === null`.
  - `claimed listing not live yet has no provider`: `is_claimed: true, has_gone_live: false` gives `provider === null`.
- [ ] **Step 2:** Run `npx jest src/tests/externalBookingListingRow.test.ts`. Expected: FAIL (`mapExternalBookingRow` isn't exported).
- [ ] **Step 3:** Implement. Add `is_claimed, source, website` to the select's provider embed. A provider is visible when it's `live` (as now) or a listing (`is_active && !is_claimed && source === 'scraped'`). Update the type's doc comment.
- [ ] **Step 4:** Run the test (PASS) and `npx tsc --noEmit`. Callers of `external_booking_url` (the card, the detail page) need no change.
- [ ] **Step 5:** Commit.

### Task 3: The listing page asks when the client is back

**Files:**
- Modify: `src/features/providers/directoryListings.ts`
- Modify: `src/screens/client/ProviderProfileScreen.tsx` (`UnclaimedProviderView` at about line 864, and its call site at about line 3557)
- Test: `src/tests/listingDidYouBook.test.ts`

**Interfaces:**
- Produces: `export function listingAsksDidYouBook(link: ListingLink | null, viewerCanSave: boolean): boolean`, which is true only when `link?.opensInApp === true && viewerCanSave`.
- Produces: `export function listingDidYouBookServices(customServiceType: string | null | undefined, category: string): string[]`, which returns `[listingServiceKind(...) ?? listingCategoryLabel(category)]`.
- Consumes: `addMyExternalBooking` from `databaseService`; `openExternalBookingPage` and `waitUntilBackFromBrowser` from `features/providers/externalBookingLink`.

- [ ] **Step 1: Failing tests.**
  - `asks after a booking site`: `listingLink('https://fresha.com/a/x')` with `true` gives true.
  - `never asks after Instagram`: `listingLink('https://facebook.com/x')` and `listingLink('https://wa.me/447...')` give false.
  - `never asks a viewer who can't save`: a booking link with `false` gives false.
  - `services offer the listing's trade`: `listingDidYouBookServices(null, 'LASHES')` gives `[listingCategoryLabel('LASHES')]`; `listingDidYouBookServices('Russian volume', 'LASHES')` gives `['Russian volume']`.
- [ ] **Step 2:** Run it. Expected: FAIL (not exported).
- [ ] **Step 3:** Implement the two helpers.
- [ ] **Step 4: Wire the page.** The call site passes `viewerCanSave={viewerChecked && !!currentUserId && !viewingOtherAsProvider}`. In `UnclaimedProviderView`:
  - `openLink`: when `listingAsksDidYouBook(link, viewerCanSave)`, run `openExternalBookingPage(url).then(waitUntilBackFromBrowser)`, then after `setTimeout(…, 400)` bump a sheet key and show the sheet (the same reason as the main screen: iOS drops a modal presented while another closes).
  - Render `DidYouBookSheet` with the listing's name, `logoUrl`, `services={listingDidYouBookServices(...)}`, `accentColor={P.accent}`, and tokens from `P`.
  - `onSubmit`: `addMyExternalBooking({ providerId: provider.id, ...result })`. On failure, show `Alert.alert(tr('discover.profile.addExternalFailed'), toUserMessage(...))` and rethrow. On success, close the sheet, give success haptics, and after 400ms show `Alert.alert(tr('discover.profile.externalAddedTitle'), tr('discover.profile.externalAdded'), [Done, View bookings])`. View bookings goes through `navigationRef` to the client Bookings tab, the same way the claim button navigates.
- [ ] **Step 5:** Run the tests (PASS) and `npx tsc --noEmit`, then commit.

### Task 4: The detail page doesn't offer Message for a listing

**Files:**
- Modify: `src/features/bookings/externalBookings.ts`, `src/screens/client/ExternalBookingDetailScreen.tsx` (the Message button at about line 239)
- Test: `src/tests/externalBookings.test.ts` (add a describe)

**Interfaces:**
- Produces: `export function externalBookingCanMessage(provider: ClientExternalBookingWithProvider['provider']): boolean`, which is `!!provider && !provider.is_listing`.

- [ ] **Step 1: Failing tests:** null gives false, a listing gives false, a live provider gives true.
- [ ] **Step 2:** Run it. Expected: FAIL.
- [ ] **Step 3:** Implement it, and gate the Message button with it.
- [ ] **Step 4:** Run the tests (PASS) and commit.

### Task 5: Done gate

- [ ] `npx tsc --noEmit`, `npm test` and `npm run lint` (0 errors).
- [ ] `cerviced-security-review` on the migration and the mapper. `cerviced-legal-flagger` on asking "Did you book?" on a listing whose notice says it isn't bookable in the app (LEGAL-COMPLIANCE-NOTES §29).
- [ ] Golden path in the simulator if possible: open a listing with a Fresha or Acuity link, close the page, see the sheet, add the booking, see it on Bookings, open the detail page (no Message button).
- [ ] Push and open a PR. Update memory.
