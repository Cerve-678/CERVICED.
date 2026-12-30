# Home: occasion panel (short design)

Date: 2026-12-30. Inspo: Uber Eats "Celebrate New Year" panel (owner screenshot).

## Intent
Around an occasion (Valentine's Day, Eid, Carnival…), Home shows one coloured
panel of looks a client can book for it. Owner: "they can book them", not
"just showing providers".

## What the client sees
- One full-width coloured panel, titled with the plain occasion name
  ("Valentine's Day"). No tagline (owner: "just say things like valentines day").
- Inside, cards slide sideways. One card per kind of treatment (Makeup, Nails,
  Lashes, Hair, Skin), titled with the treatment name, with an arrow that opens
  Search for that treatment.
- Each card is a 2×2 grid of looks: a real service photo, price, artist name, and +.
  Tapping the photo or + opens that service's booking sheet (time → pay as usual).
- Looks are drawn fresh each visit; different artists preferred within a card.
- No discount tags (offers are off).

## Rules
- Every occasion that's on shows, each as its own panel, the one whose day comes
  first on top (owner, 2026-12-30: "both … at a time separately"; this replaced
  one at a time).
- No occasion on → no panel.
- Skin (Aesthetics) is on most occasions: it is facials and peels as well as
  injectables (owner, 2026-12-30: "lots of options"). Never on Back to school,
  whose panel reaches under-18s; Back to school has Hair, Nails, Lashes and Brows.
- A card needs at least 2 looks; the panel needs at least 2 cards (1 for an occasion
  with only one treatment), else it hides.
- Only live, active artists (`has_gone_live`, `is_active`), only active services
  with a photo. Unclaimed listings are never in it (they can't be booked).
- Sits straight under Choose a service while an occasion is on (my call: it only
  lives a few weeks, so it leads), outside the random mix.

## 2027 calendar (in app config, `src/config/occasions.ts`)
Valentine's Day 1–14 Feb · Mother's Day 22 Feb–7 Mar · Eid al-Fitr ~7–11 Mar ·
Eid al-Adha ~5–18 May · Prom 1 Jun–5 Jul · Summer holidays 12 Jul–15 Aug ·
Notting Hill Carnival 16–30 Aug · Back to school 31 Aug–6 Sep ·
Diwali 15–29 Oct · Halloween 30–31 Oct · Christmas 1–24 Dec ·
New Year's Eve 26–31 Dec. Each maps to treatment categories and a panel colour.

## Approaches
1. **Calendar in app code (picked).** Smallest; runs itself all year; changes need a build (no OTA in this app).
2. Calendar in a DB table with an Admin editor: same-day changes, ~3× the work.
3. Hand-picked artists per occasion: full control, recurring job, fairness question.

## Constraint found
Live today, services with photos: Hair 4 artists, Makeup 3, Lashes 2, Nails 2,
Aesthetics 1. So "4 different artists per card" can't hold yet: cards repeat
artists when they must, and thin categories drop out by the 2-look rule.
Henna, braids, kids, barbers have no separate category with photos, so they ride
on Hair/Makeup.

## Left to the builder
Exact panel colours per occasion (from the app palette, light + dark), the query
shape (one batched read per visit, limited), card order.
