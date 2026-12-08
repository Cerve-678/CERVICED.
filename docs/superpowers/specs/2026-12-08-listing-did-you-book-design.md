# "Did you book?" on directory listings: design

Approved by the user on 2026-12-08 ("yes that's fine").

## Intent

Search shows about 3,300 "Not on CERVICED yet" listings, and most of them link to
the business's own booking page (Fresha, Acuity and others). CERVICED can't take
these bookings, but it can own what comes before and after them. When a client
comes back from a listing's booking page, ask whether they booked. If they did,
the booking sits in their Bookings tab beside their CERVICED ones.

## Goals

- After a client comes back from a listing's page that opened inside the app,
  offer the existing "Did you book with X?" sheet.
- A saved entry shows on Bookings and on its detail page as a booking made
  elsewhere, and is never shown as "No longer on CERVICED".

## Non-goals and anti-goals

- No booking, payment, deposit or status tracking. The entry is the client's
  own note, as it is for link-only providers today (CLAUDE.md's off-app payment
  rule).
- No new wording. The sheet, card and detail copy are reused as they are.
- Never offer to message a listing: listings have no inbox.

## Approaches

1. **Reuse the link-only sheet and the `client_external_bookings` table (picked).**
   Everything after the save already exists: the Bookings card, the detail page,
   remove, and add to calendar. The work is to let the database accept a listing,
   and to make the card and detail page understand a listing.
2. A separate table or sheet just for listings. Rejected: it would be a second
   version of one feature.
3. Ask only when the client taps a button on the listing ("I booked"), with no
   prompt on return. Rejected: it's easy to miss, and the return prompt is the
   behaviour clients already get on link-only profiles.

## Decided

- **When it's asked:** only when the listing's link opened in the in-app browser
  (`listingLink(...).opensInApp`: booking sites, websites, link pages). Not after
  Instagram, Facebook, WhatsApp or TikTok, which open another app. Signed-in
  clients only.
- **The sheet:** the existing `DidYouBookSheet`. The "What are you having" chips
  are the listing's trade (`listingServiceKind`), plus "Something else".
- **The database:** a migration widens `client_external_bookings_insert_own` so it
  also accepts an active, unclaimed, scraped listing (`is_claimed = false AND
  source = 'scraped' AND is_active = true`). The rule for live link-only
  providers stays as it is.
- **The card and the detail page:** a listing is still a real business, not one
  that has gone. Its link is `website` (link-only providers use
  `external_booking_url`). The detail page hides "Message {provider}" for a
  listing.
- **If the business later claims the listing:** the entry stays on the same
  provider row, so it carries over.

## Left to the builder

- How the card tells a listing apart: the embed already reads the provider row,
  so add `is_claimed, source, website` to `EXTERNAL_BOOKING_SELECT`.
- Whether the providers RLS lets a signed-in client read a listing row through
  the embed. Search already reads listings, so it should, but check.
