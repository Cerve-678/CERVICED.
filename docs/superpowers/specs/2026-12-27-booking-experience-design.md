# Booking as an experience — design

2026-12-27. Owner's ask: make booking on CERVICED feel looked after, so a
client already knows what they need at each step and never has to ask the
provider something the app could have told them.

## What gets built (owner's list)

1. **Previously booked** tag on the provider's service cards.
2. **Patch test needed** in the booking's existing To do list.
3. **Day-before reminder** adds the money left to pay on the day.
4. **On the day** a message that takes the client straight to Maps for
   directions (or says the provider is coming to them).

Non-goals: loyalty nudges, after-appointment changes, provider-side changes,
web booking site. Anti-goal: anything that asks, records or confirms whether
an on-the-day balance was paid (CLAUDE.md liability boundary). The app only
states the amount.

## Approaches (provider page)

- A. Strip above the Book button: same on every style, but separate from the
  menu.
- **B. A "Previously booked" tag on the service card itself** (owner's pick,
  after seeing A mocked up): the menu is drawn by ~40 service layouts in
  `features/providers/page/ProviderPageServices.tsx`, so one shared tag
  component is placed in each layout, coloured from that page's own palette.
- C. Inside the booking sheet only: too late, the client has already started.

## 1. Previously booked (provider page)

- A small **PREVIOUSLY BOOKED** tag on the service card of each treatment the
  client had at their **last completed visit** with this provider (all
  services of that most recent appointment day). Not full history.
- Matched by service id. Tapping the service books it exactly as today; no
  separate Book again.
- Only in the app, for a signed-in client viewing someone else's page. Never
  on the web page, never in a provider's own preview or Branding preview.
- Data: `pastBookings` from `BookingContext`, filtered by provider id; no new
  query. Passed down to `ProviderPageServices` as a set of service ids.
- One tag component; every service layout renders it beside/under the name,
  in the page's palette (text and line colours from `providerPagePalette`).

## 2. Patch test in the existing To do (booking detail)

No new section. The booking's existing **TO DO** list (forms, info packs)
gains one row, before the appointment only:

> **Patch test needed** — {Provider} asks for a patch test before this
> treatment. Message {Provider} to arrange one if you haven't had it.

Shown when the service has `patch_test_required` and the provider's
`patch_test_policy` is `always`, or `new_clients` with no earlier completed
booking with them. Tap opens the chat with the provider. The money left to
pay stays in Payment status ("Due at appointment") and the policies stay in
their own section: both are already on this screen.

Patch test needs one new database-layer read (service flag + provider policy +
whether this is a first visit) in the bookings topic file. Health-adjacent:
goes past `cerviced-legal-flagger` before merge.

## 3. Day-before reminder

`process_client_appointment_reminders`, 24h message only, appends when the
booking has money left to pay:

> £25.00 to pay {Provider} at your appointment.

Redefined from the live function with an md5 guard (MIGRATION_OWNER.md).

## 4. On the day

New job, every 15 minutes, `booking_reminder` with
`metadata.reminder_timing = 'day_of'` (no new notification type; existing
routing, styling and the email skip for non-24h reminders carry over — the
emailer must be checked to skip it). Sent once per booking, about 2 hours
before start, never before 07:00 London; respects `users.reminder_enabled`;
confirmed bookings only.

Title **Appointment today**. Message:

| Case | Message | Tap |
|---|---|---|
| At the provider's place, address sent | Today at 2pm with {Provider}. Tap for directions. | opens Maps directly to the address (`directionsUrlFor`) |
| At the provider's place, address not sent yet | Today at 2pm with {Provider}. The address will be on your booking once {Provider} sends it. | opens the booking |
| Home visit | {Provider} is coming to you at 2pm today. | opens the booking |

The tap handler (`services/notificationTapHandler.ts`) reads
`metadata.action = 'directions'` and opens Maps from the booking's released
address, falling back to the booking if the address isn't there at tap time.
Inline "Get directions" in the Notifications list for the same row.

## Constraints

- All new strings through `i18n` keys; UK English; no pronouns for providers.
- Migration numbered above live `max(version)` and any held PR migration
  (`20261224160000` is held); lock in `supabase/MIGRATION_OWNER.md`.
- SQL test under `supabase/tests/database/` for the day-of selection and the
  balance line.
- `tsc`, `npm test`, `npm run lint` (0 errors); security + legal review.

## Left to the builder

Exact placement of the tag in each of the ~40 service layouts.

Mockups the owner approved: https://claude.ai/artifact/PVMmX5jXFPZGbuPH1ASY37
