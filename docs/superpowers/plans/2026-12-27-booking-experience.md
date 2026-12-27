# Booking experience Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Previously booked tags on a provider's service cards, a Patch test row in the booking's To do, the amount left to pay in the day-before reminder, and an on-the-day message that opens Maps.

**Architecture:** App side reads what it already has (`pastBookings`, the booking row) plus one new database-layer read for patch-test facts. Server side is one migration: the live day-before reminder gains a balance sentence, and a new 15-minute cron writes a `booking_reminder` with `metadata.reminder_timing = 'day_of'`. The tap handler opens the booking with `openDirections`, and the booking opens Maps once the server-gated address is loaded.

**Tech Stack:** React Native/Expo + TypeScript, Supabase (Postgres, pg_cron), jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-27-booking-experience-design.md`. Mockups: https://claude.ai/artifact/PVMmX5jXFPZGbuPH1ASY37

## Global Constraints

- Supabase only from `src/services/database/*`, re-exported via `databaseService`; throws on error; no `any`.
- Client-facing provider queries filter `has_gone_live = true`.
- Never ask, record or confirm whether an on-the-day balance was paid. State the amount only.
- All new user-facing strings through `i18n` (`en` catalog + every other catalog the parity test requires). UK English, no provider pronouns.
- Exact copy (owner-approved):
  - Tag: `PREVIOUSLY BOOKED`
  - To do row: title `Patch test needed`, body `{provider} asks for a patch test before this treatment. Message {provider} to arrange one if you haven't had it.`
  - Day-before sentence appended: ` £{amount} to pay {provider} at your appointment.`
  - Day-of title: `Appointment today`. Messages: `Today at {time} with {provider}. Tap for directions.` / `Today at {time} with {provider}. The address will be on your booking once {provider} sends it.` / `{provider} is coming to you at {time} today.`
- Migration: number above live `max(version)` (20261224150000) and held `20261224160000`; take the lock in `supabase/MIGRATION_OWNER.md`; redefine from live with an md5 guard.
- Done = `npx tsc --noEmit`, `npm test` (check no other jest is running first; `--maxWorkers=2`), `npm run lint` 0 errors, security + legal review.

## Review Focus

1. A client whose last visit had two services on the same day: both carry the tag; an earlier visit's services do not.
2. A cancelled or no-show booking is the most recent: it is not a "visit"; the tag comes from the last **completed** one.
3. Provider viewing their own page or the Branding preview: no tag ever.
4. Day-of job for a booking made 30 minutes before start: one message, not one per run.
5. Fully paid booking (`remaining_balance = 0`) or refunded: no money sentence.

---

### Task 1: Last-visit service ids

**Files:**
- Create: `src/features/bookings/previouslyBooked.ts`
- Test: `src/tests/previouslyBooked.test.ts`

**Interfaces:**
- Produces: `lastVisitServiceIds(bookings: ConfirmedBooking[], providerId: string): ReadonlySet<string>`

- [ ] **Step 1: Write failing tests** — `returns services of the latest completed date only`, `ignores cancelled and no-show`, `other providers ignored`, `empty when none`.
- [ ] **Step 2: Run** `npx jest src/tests/previouslyBooked.test.ts` → FAIL.
- [ ] **Step 3: Implement** — filter `status === COMPLETED && providerId === id && serviceId`; take max `bookingDate`; return the serviceIds on that date.
- [ ] **Step 4: Run** → PASS. **Step 5: Commit.**

### Task 2: The tag on every service layout

**Files:**
- Create: `src/features/providers/page/PreviouslyBookedTag.tsx`
- Modify: `src/features/providers/page/ProviderPageServices.tsx` (prop + placement in each layout), `src/screens/client/ProviderProfileScreen.tsx` (`serviceBlockProps`)
- Test: `src/tests/previouslyBookedTag.test.tsx`

**Interfaces:**
- Consumes: `lastVisitServiceIds` (Task 1)
- Produces: `ProviderPageServicesProps.previouslyBookedServiceIds?: ReadonlySet<string>`; `<PreviouslyBookedTag palette={ProviderPagePalette} />`

- [ ] **Step 1: Failing test** — render `ProviderPageServices` for the classic layout and two others with a set containing one service's `dbId`: exactly one `PREVIOUSLY BOOKED`; without the prop: none.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** — small caps pill in BakbakOne 10, text in the page's text/accent colour, tint behind; placed by the name in every `serviceLayout` branch (and `ServiceDeck`, `LetterBoard`, `PinnedBarServices` if they draw names). Screen passes `useMemo(() => lastVisitServiceIds(pastBookings, provider.id))` only when `!asOwnPreview && !isOwnProvider && user`.
- [ ] **Step 4: Run** → PASS; `npx tsc --noEmit`. **Step 5: Commit.**

### Task 3: Patch test row in To do

**Files:**
- Create: `src/features/bookings/patchTestNeed.ts`
- Modify: `src/services/database/bookings.ts` (+ re-export), `src/screens/client/BookingDetailScreen.tsx`, i18n catalogs
- Test: `src/tests/patchTestNeed.test.ts`

**Interfaces:**
- Produces: `getPatchTestFacts(args: { serviceId: string; providerId: string; bookingDate: string }): Promise<PatchTestFacts>`, `PatchTestFacts = { serviceRequiresPatchTest: boolean; providerPolicy: 'always' | 'new_clients' | 'optional' | 'not_needed' | null; hasEarlierCompletedVisit: boolean }`, `patchTestNeeded(f: PatchTestFacts): boolean`

- [ ] **Step 1: Failing tests** — `always + required → true`, `new_clients + earlier visit → false`, `new_clients + first visit → true`, `not required → false`, `optional/not_needed/null → false`.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** — three reads in `Promise.all` (service flag; provider policy with `has_gone_live = true`; `count` of this user's completed bookings with the provider before `bookingDate`). Row sits in the existing To do list after forms/info packs, before the appointment only; tap → same chat route as the screen's Message button.
- [ ] **Step 4: Run** → PASS. **Step 5: Commit.**

### Task 4: Migration — day-before balance line + day-of job

**Files:**
- Create: `supabase/migrations/2026122712xxxx_appointment_today_and_balance_line.sql`, `supabase/tests/database/appointment_today.sql`
- Modify: `supabase/MIGRATION_OWNER.md`

**Interfaces:**
- Produces: notification rows `type='booking_reminder'`, `metadata = {reminder_timing:'day_of', action:'directions'|'booking'}`

- [ ] **Step 1: SQL test** — seed a deposit booking today +2h: one `day_of` row with the directions message; run twice → still one; home-visit booking → coming-to-you message; unreleased manual address → "once … sends it"; 24h reminder for a booking with `remaining_balance 25` ends with ` £25.00 to pay … at your appointment.`, fully paid one doesn't.
- [ ] **Step 2: Write the migration** — md5-guarded redefinition of live `process_client_appointment_reminders` (append the balance sentence to the `'24h'` branch when `remaining_balance > 0 AND payment_status <> 'refunded'`); new `process_client_day_of_reminders()` SECURITY DEFINER (revoked from public/anon/authenticated): confirmed, `reminder_enabled`, start between now and now+2h, London time ≥ 07:00, no existing `day_of` row; home visit = provider venue type `client` else `client_address` non-empty; released = `is_address_released(...)` and venue address present; cron `client-day-of-reminders` `*/15 * * * *`.
- [ ] **Step 3: Apply live** (lock → apply → verify version, function, cron → release lock). **Step 4: Commit.**

### Task 5: Tap → Maps

**Files:**
- Modify: `src/services/notificationTapHandler.ts`, `src/screens/client/BookingDetailScreen.tsx`, `src/screens/shared/NotificationsScreen.tsx`, client navigation param types
- Test: `src/tests/notificationTapDayOf.test.ts`

**Interfaces:**
- Produces: `BookingDetail` route param `openDirections?: boolean`

- [ ] **Step 1: Failing test** — tap data `{type:'booking_reminder', booking_id, metadata:{reminder_timing:'day_of', action:'directions'}}` navigates to `BookingDetail` with `openDirections: true`; other reminders don't.
- [ ] **Step 2: Run** → FAIL.
- [ ] **Step 3: Implement** — BookingDetail calls its existing `openInMaps` once after the booking loads when the param is set and `hasDirectionsDestination` is true; otherwise just shows the booking. Notifications list tap does the same.
- [ ] **Step 4: Run** → PASS. **Step 5: Commit.**

### Task 6: Verify and hand over

- [ ] `npx tsc --noEmit`, `npm test`, `npm run lint` all green.
- [ ] Security review + legal flagger (patch test, money line); fix findings.
- [ ] Update `docs/PAYMENTS_AND_LOGIC.md` only if money logic changed (it doesn't: display only) — note that in the PR.
- [ ] Push, open PR, update auto-memory.
