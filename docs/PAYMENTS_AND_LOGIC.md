# CERVICED Payments & Payouts Handbook

The single description of how money moves through CERVICED: what clients pay,
what providers receive, when, and what happens when something goes wrong.

| | |
|---|---|
| **Who this is for** | Everyone who handles money questions: support, operations, finance, engineering |
| **Status as of** | 1 November 2026, checked against the live database and the code on `main` |
| **Stripe mode** | **LIVE since 29 November 2026.** Live secret key and webhook secrets set in Supabase; app and website builds carry the live publishable key (#851). Test-mode Stripe data was cleared (`20261129120000`): providers set up Stripe again in live mode, and a provider can't be paid for, so can't be checked out, until they do |
| **Owner** | The founder, until a payments owner is hired |
| **Rule** | Any change to money logic updates this file **in the same pull request**. A PR that changes fees, holds, payouts, refunds, disputes, deposits, tips or debts without updating this handbook isn't done |

Not legal advice. Anything marked **Legal flag** needs a solicitor before real
money moves.

### How to read this

| You are… | Read |
|---|---|
| New to CERVICED, any role | Part 1 (15 minutes) |
| In support or operations | Parts 1, 2 and 4 |
| An engineer changing money code | All of it, especially Parts 3 and 5 |
| Deciding what to fix next | Part 6 |

### Contents

1. [The basics](#part-1--the-basics)
2. [How each money flow works](#part-2--how-each-money-flow-works)
3. [Rules that never break](#part-3--rules-that-never-break)
4. [Operations runbooks](#part-4--operations-runbooks)
5. [Engineering reference](#part-5--engineering-reference)
6. [Known gaps, risks and launch blockers](#part-6--known-gaps-risks-and-launch-blockers)
7. [Decision log](#part-7--decision-log)

---

## Part 1 — The basics

### 1.1 What CERVICED is, in money terms

CERVICED is a marketplace. A client books and pays a beauty or wellness
provider through the app. **CERVICED takes the client's payment, holds the
provider's share for a short time, then sends it to the provider.** CERVICED
earns a small platform fee, which the client pays on top of the price.

All money goes through **Stripe**:

- Clients pay with a card, Apple Pay, Google Pay or PayPal.
- Each provider has their own **Stripe account** (a "connected account"),
  which they set up from the app. CERVICED sends their share into it.
- Stripe then pays the provider's bank on Stripe's own schedule.

CERVICED never sees or stores card numbers.

### 1.2 Who pays whom

| Who | Pays | Receives |
|---|---|---|
| Client | The service price (or a deposit) **plus** CERVICED's platform fee | Refunds, when they're owed |
| Provider | Nothing to CERVICED. Stripe's card fee comes out of late/no-show fees only | The service price (or deposit), late/no-show fees, the whole of every tip |
| CERVICED | Stripe's processing costs on bookings and tips, and any losses it can't recover | The platform fee |

The provider never pays the platform fee and never sees it.

### 1.3 The platform fee

There's one fee per checkout: **5% of what the card is charged, plus 40p, at
least £1.99 and at most £24.99.**

"What the card is charged" means the in-app amount before the fee: the full
price for a service paid in full, and the **deposit** for a deposit service.
What the client later pays the provider in person never counts.

| Booking | Charged in the app | Fee | Client pays |
|---|---|---|---|
| £25 brow lamination | £25 | £1.99 (the minimum) | £26.99 |
| £50 gel nails | £50 | £2.90 | £52.90 |
| £150 colour and cut | £150 | £7.90 | £157.90 |
| £400 bridal, paid in full | £400 | £20.40 | £420.40 |
| £400 bridal, £80 deposit | £80 | £4.40 | £84.40 (+ £320 in person) |
| £800 bridal party | £800 | £24.99 (the maximum) | £824.99 |

- **Several bookings in one checkout:** one fee on the total charged, shared
  across every booking (section 1.3.1).
- **Why this shape:** Stripe's card fee (~1.5% + 20p), PayPal through Stripe
  (~3.1% + 40p, not returned on refunds) and the payout to the provider's bank
  (~0.25% + 10p) all grow with the amount, so a flat fee lost money on larger
  bookings. The fee always covers those costs on card, and on PayPal up to the
  £600 PayPal limit (section 2.1).
- The UK bans charging more for a payment method (PayPal included), so the
  fee is the same whichever way the client pays.
- CERVICED takes **no cut** of late/no-show fees or tips.

**Status:** live since 1 November 2026 (migration
`20261101150000_platform_fee_percentage`, `create-payment-intent` v21). The app
needs a new build to show it: older builds' cart screens still show the old
£1.99 / £3.99 / £5.99 before payment, though the payment sheet always shows
the amount actually charged. **Legal flag:** Terms §10 names no amount (the fee is shown before
paying), says the fee is added "to each booking" though it's now one fee per
checkout shared across bookings, and §6 lists PayPal without the £600 limit.
Whether any of that needs rewording is for the user and a solicitor
(LEGAL-COMPLIANCE-NOTES §22), not settled here.

### 1.3.1 How the fee is split across bookings

A client pays **one fee per checkout**, worked out on everything charged in
that checkout. The fee is then shared between the bookings by how much each
one is charged. That share is stored on the booking as `service_charge`, and
refunds, payouts and receipts all read it.

**Example: three providers, £30 + £45 + £60, all paid in full.** £135 is
charged, so the fee is 5% of £135 + 40p = **£7.15**.

| Booking | Share of the fee | Client pays for this booking |
|---|---|---|
| £30 | £1.59 | £31.59 |
| £45 | £2.38 | £47.38 |
| £60 | £3.18 | £63.18 |
| **Total** | **£7.15** | **£142.15** |

**Example: a deposit in the same cart.** A £120 service paid in full, plus a
£300 service with a £60 deposit. £180 is charged, so the fee is **£9.40**: £6.27
on the £120 booking and £3.13 on the deposit booking. The card is charged
£189.40. The remaining £240 is paid to the provider in person and never counts.

**The rules:**

- Each share is rounded to the penny. The last booking takes whatever is left,
  so the shares always add up to the fee exactly. Bookings are taken in order
  of booking id, so which booking takes a stray penny isn't meaningful.
- A share is never negative, and a booking charged nothing gets no share.
- The server's split is the one that counts
  (`apply_checkout_platform_fee`). The app mirrors the same rules
  (`splitPlatformFeePence`).

**Why it's split:** each booking has its own refund and its own payout. If the
£45 provider declines, the client gets back £47.38 for that booking, including
its £2.38 share, and the other two bookings carry on with theirs. The provider
is paid their price or deposit, with the share taken off what the client paid,
so the fee never comes out of their money.

### 1.3.2 Where the fee shows up

| Where | Who sees it | What it shows |
|---|---|---|
| Cart review screen | Client | The **whole** fee as one line, "Platform Fee £7.15", worked out by the app |
| Payment sheet | Client | The total to pay, £142.15, read from the server, so it's always the amount charged |
| Website checkout (www.cerviced.co) | Client | "Booking" (or "Deposit") and "Platform fee" lines, then what's due now. Both come from the server's checkout (`checkout_batches.amount_due` and `platform_fee`), so they add up to the amount charged. Before 7 December 2026 the website showed only the total |
| Bank or card statement | Client | **One** payment of £142.15, however many bookings it covers |
| Booking details, receipt and confirmation email | Client | **That booking's share only**, as "Cerviced platform fee" (or "Platform Fee" on booking details), then Paid and Due at Appointment. There's one for each booking |
| Provider invoice, booking details and payouts | Provider | Never. Only the provider's own money |

**A receipt paid in full** (the £45 booking above):

```
Service                     £45.00
Cerviced platform fee        £2.38
Total                       £47.38
Paid                        £47.38
Due at Appointment           £0.00
```

**A deposit receipt** (the £300 booking above):

```
Service                            £300.00
Cerviced platform fee                £3.13
Total                              £303.13
Deposit paid                        £60.00
Paid (incl. fee)                    £63.13
Due at Appointment                 £240.00
```

Once a deposit has been paid, the receipt also lists it as **Deposit paid**,
under Total with the payment, and Paid reads **Paid (incl. fee)** so the two
figures don't look like they disagree. The deposit is part of the service
price, never a line above Total, so Total doesn't change. Nothing shows before
the deposit is paid, or on a booking paid in full.

Every receipt (in the app, on booking details, and in the confirmation email)
ends with the same two figures: **Paid**, what left the card with the fee
included, so it matches the bank statement; and **Due at Appointment**, what's
still to pay. They always add up to Total. Each booking has its own receipt, so a checkout covering several bookings has
several receipts whose Paid figures add up to the one bank payment.

The client's receipt (booking details and the PDF) names what paid: **Visa
•••• 4242**, **Apple Pay · Visa •••• 4242** for a wallet, or **PayPal**.
`settleCheckout` records the method with the card's brand and last four digits
(`bookings.card_brand`, `card_last4`; never the full number) when a checkout is
finalised. Bookings paid before 30 November 2026 show only the method (Card,
Apple Pay), as nothing recorded their card. The provider's
invoice shows the method only, never the client's card digits.

### 1.4 The life of one booking's money (worked example)

Amy books a £60 gel manicure with Jo and pays in full. Jo's bank payout
schedule is the default, monthly on the 1st.

| When | What happens | Money |
|---|---|---|
| Checkout | Amy's slot is held for 5 minutes while she pays | — |
| Amy pays | Her card is authorised, then captured | Amy pays **£63.40** (£60 + £3.40 fee) |
| Booking confirmed | A **held payout** is created for Jo | CERVICED holds £60 |
| The appointment ends, Tue 3pm | The hold clock starts | — |
| Wed 3pm (+24h) | The payout job sends Jo's share to her Stripe account | Jo receives **£60** in Stripe |
| The next 1st of the month (once the money has cleared, about 3 working days after Amy paid) | Stripe pays Jo's bank | £60 in Jo's bank |
| — | CERVICED keeps the fee | CERVICED earns **£3.40**, and pays Stripe's costs out of it (about £1.40 on a UK card, card fee plus payout) |

If anything changes before Wed 3pm (a cancellation, a refund request, a
reschedule), CERVICED still holds the money, so it's easy to put right. After
that, putting it right means taking money back from Jo (section 2.8).

### 1.5 Words you'll hear

| Word | Meaning |
|---|---|
| **Checkout batch** | One checkout. It can contain several bookings with several providers |
| **Hold (slot)** | A time slot reserved for 5 minutes while the client pays |
| **Authorise / capture** | Authorise = the bank reserves the money on the card. Capture = the money is actually taken. CERVICED captures straight after authorising, except a request's payment, which stays authorised (held) until its provider accepts (section 2.1.1) |
| **Held payout** | The provider's share, waiting at CERVICED until its release time |
| **Release / transfer** | CERVICED sending a held payout to the provider's Stripe account |
| **Bank payout** | Stripe sending money from the provider's Stripe account to their bank. Stripe does this, not CERVICED |
| **Release hold** | How long CERVICED holds the provider's share after an appointment before releasing it to their Stripe balance: always 24 hours |
| **Bank payout schedule** | How often Stripe pays the provider's Stripe balance into their bank: daily, weekly (a weekday they pick) or monthly (the 1st, 15th or last day). The provider chooses; everyone starts on monthly, the 1st |
| **Refund** | Money going back to the client |
| **Reversal / take-back** | Money taken back from a provider who has already been paid |
| **Shortfall / debt** | Money a provider owes CERVICED because a take-back couldn't be done in full |
| **Late / no-show fee** | A fixed £ charge a provider can make if the client is late or doesn't turn up |
| **Chargeback / bank dispute** | The client's bank forcibly takes a payment back |
| **Refund request** | A client asking for money back through the app |
| **Off-app payment** | Money paid directly between client and provider outside the app. CERVICED never tracks it |

---

## Part 2 — How each money flow works

### 2.1 Taking a booking payment (checkout)

1. **Reserve and price.** The server checks the basket, holds each slot for
   5 minutes and records the checkout. The server never trusts a price sent
   by the app: every amount is recalculated from the database.
   **A price changed since the service went in the cart is charged at the
   new price, and the client is told first.** When the server's total
   differs from what the summary showed, the payment sheet says "The price
   has changed since you added this to your cart. You'll pay £new, not
   £old." It lists the services without their old prices. The Pay button
   always shows the server's amount. (App part from 26 November, next build.)
   Add-ons are priced from `service_add_ons`, the per-service copies of the
   provider's own add-on list (`provider_add_ons`, since 5 November; one
   price per add-on, the same on every service). An add-on's extra time
   lengthens the booking's end time but never changes its price. **Not live
   until migration `20261105223541_universal_add_ons` is applied.**
   **The policy is frozen here too.** Each booking stores the provider's
   live booking policy (`bookings.policy_snapshot`, read by the server, never
   copied from the app) and the moment the client ticked the Confirm & Pay
   box (`policy_accepted_at`). Cancellation refunds use that frozen copy. If
   the app's copy of the policy, the one the cart showed, differs from the
   live one on any money term (cancel window, penalty or fee, deposit
   settings, late/no-show fee) or on the provider's written terms, checkout
   is refused and names the provider and service, so nobody is charged under
   terms they never saw. An older build or a Quick Book item sends no copy,
   so nothing is compared; the live policy is still what gets frozen. The
   cancel window is frozen from `providers.cancellation_notice_hours` when
   set, which the app's copy doesn't carry, so a change to that column alone
   isn't caught (Part 6). *Live since 13 November (`20261113090000`); the app part needs a new
   build. Until then no card-paid booking had either (0 of 94 on 13 November), so their
   refunds use the provider's current policy; they are not backfilled.*
   **Promo codes are priced here too.** A provider's promo code applied in
   the cart is sent with each item and re-checked by the server (the
   provider's own code, active, in date in UK time). The discount is a
   percentage of the service and its add-ons, or a fixed amount, capped at
   the service price, and nothing for a service or category outside the
   code's scope. **The provider pays for it:** the booking's price
   (`base_price`) is stored after the discount (`promo_discount` and
   `promotion_id` record which code and how much), so the fee is worked out
   on the discounted price and the payout, deposit, late/no-show caps and
   refunds all follow what was actually charged. With a fixed deposit the
   discount comes off the balance paid at the appointment, not the card
   charge. An ended or invalid code is refused by name; the cart drops ended
   codes before Confirm & Pay. A checkout that comes to £0 after a code is
   refused (Stripe can't take £0); the provider can add that booking
   themselves. Promotions can't be saved below 0% or above 100%, or with a
   negative amount. Receipts (the client's booking screen and PDF, the
   provider's invoice and the confirmation email) list the service at its
   full price and the code as its own "Promo discount" line, with the total
   unchanged. That needs `client_bookings.promo_discount` (migration
   `20261126150000_client_bookings_promo_discount`), a new app build for the
   screen and PDF, and `send-booking-confirmation` deployed for the email.
   *Live since 13 November. Until
   migration
   `20261113100000_promo_code_charged_at_checkout` the code never reached the
   server, so the card was charged full price while the cart showed the
   discount. The app needs a new build to send the code.*
   **Loyalty card rewards are priced here too, by themselves.** An artist can
   give out her own loyalty card (Promotions → Loyalty card): a number of
   visits (4 to 10), then a reward of a percentage off (with an optional £
   cap) or a fixed £ off. When a client's card with her is full, the server
   takes the reward off the client's next booking with her without being
   asked: no code, nothing sent by the app. Per artist in the basket it
   takes the oldest ready reward and puts it on the eligible service it
   takes the most off (the first one, on a tie): a percentage of the
   service and its add-ons, no more than the reward's cap, or the fixed
   amount, and never more than the service price. It never goes on a
   service a promo code already took money off (the two don't stack; the
   reward waits for the next booking). **The artist pays for it**, exactly
   like a promo code: `base_price` is stored after it, `loyalty_discount`
   and `loyalty_reward_id` record how much and which reward, and the fee,
   deposit, payout, late/no-show caps and refunds follow what was charged.
   The server also adds "Loyalty card reward: −£X" to the booking's notes so
   the artist sees why the price is lower, and `checkout_batches.loyalty_discount`
   tells the cart and the website what came off. The reward row is locked
   during checkout, so two checkouts can't both use it. A reward counts as
   used while a booking carrying it is held for payment (until the hold lets
   go), a request, confirmed, under way, completed or a client no-show; a
   booking cancelled for any reason, or marked as the artist's no-show,
   gives the reward back for the next booking, whatever was refunded. A
   reward that would leave nothing to pay is refused plainly (Stripe can't
   take £0) and kept; the artist can add that booking herself and mark the
   reward given. If the next visit happens outside the app, the artist gives
   the reward in person and taps **Mark reward given** on the client's
   sheet, which only records that she gave it (section 2.9). Receipts and
   the confirmation email list the service at full price and the reward as
   its own "Loyalty card" line. *Migration
   `20261208230000_loyalty_cards` applied live 2026-12-08; the code is on
   branch `feat/loyalty-card` (PR #1120). `send-booking-confirmation`
   (reads `bookings.loyalty_discount`) deployed as v48 the same night. Still
   to go out: the app build. Until the build ships no artist can set up a card,
   so no reward can come off a booking.*
2. **Add the fee** from section 1.3.
3. **Check the provider can be paid.** If any provider in the basket hasn't
   finished setting up their Stripe account, checkout is refused.
4. **Pay.** Payment methods offered:
   - Card, Apple Pay and Google Pay: always.
   - PayPal: only when no late/no-show fees apply, because a fee needs a saved
     card to charge later, **and the checkout total (fee included) is £600 or
     less**, because above that PayPal's cost is more than the capped fee
     (`PAYPAL_MAX_CHECKOUT_PENCE` in `create-payment-intent`; the app hides
     the button by the same limit). PayPal is in **test mode** and needs a new
     app build. Real PayPal money also needs Stripe's marketplace approval.
     **Legal flag:** limiting a payment method by amount is not a surcharge,
     but confirm it with the solicitor along with the fee.
5. **Late/no-show fee agreement.** If the provider has these fees, the client
   must tick to agree before paying. The agreement is stored (section 2.5)
   and the card is saved for a possible later charge.
6. **Capture and confirm.** The payment is captured and the bookings become
   `pending` (waiting for the provider to accept) or `confirmed`. The payment
   method (card, Apple, Google or PayPal) is stored for the receipt.
7. **Create the held payout**, one per paid booking (section 2.2).

If the card is declined, the client stays on the payment sheet and can try
again. Closing the sheet cancels the unfinished payment, and the slot holds
expire.

**How the client finds out how it ended:**

| What happened | On screen | Notification |
|---|---|---|
| Declined, or the bank check failed | An error on the payment sheet | None: they're looking at it |
| Paid and booked | The success screen | `payment_success`, "Payment received" |
| Card approved, but the time had gone before it was captured | "Payment didn't go through" | `payment_not_completed`: cancelled, not charged |
| Taken, but the time had gone | "Booking not completed" | `payment_not_completed`: refunded in full |
| The app can't get an answer (timeout, busy database, app closed) | "Confirming your payment…" for about 30 seconds, then "Still confirming your payment" | Whichever of the above it turns out to be |

Three things can finish a checkout once the card is approved, all through
`settleCheckout`: the app, the signed Stripe webhook, and the
`reconcile-checkouts` job every 5 minutes, which picks up any checkout started
3 or more minutes ago with a payment on it and still open. A checkout that was
never paid is marked `abandoned` once its hold is over, and nothing is sent. A
checkout whose payment Stripe has no record of (for example one made on the
Stripe account the app used before 29 September) is also marked `abandoned`,
and support is emailed the checkout and payment ids, instead of being asked
about every 5 minutes for good. The
notices come from the database, so they reach the client whichever of the three
finished it.

Leaving the Cart (another tab, a tapped notification) cancels a checkout that
hasn't been paid, so its held times go back straight away. Since 22 November it
doesn't once the payment has been handed to Stripe: the card may already be
approved, so the checkout is left to finish as above, and the success screen
only shows if the client is still on the Cart (the notification tells them
otherwise). Before, leaving during "Confirming your payment…" released the
card they had just approved and dropped the booking.

If that payment then fails (the card is declined, or Apple Pay or Google Pay
won't start), nothing has been authorised, so since 23 November the app cancels
the payment and the checkout straight away and tells the client "Payment didn't
go through" over whatever screen they're on. Before, the decline only reached
the closed payment sheet, the checkout stayed held, and the database counts the
client's own hold as busy, so paying again was refused with "That time is no
longer available" until the hold ran out (about 5 minutes). A client who comes
back to the Cart while that payment is still going through can't start another
checkout until it ends ("Your last payment is still going through"), and a
payment that was left behind never touches a newer checkout.

If the app is closed before the failure arrives, nothing on the phone is left to
cancel it. Since 25 November two things cover that. Before a new checkout is
prepared, the Cart cancels the client's own earlier checkouts that a payment was
started for and that hold the same slot (same provider, day and start time)
(`getMyEarlierCheckoutPayments`, `releaseEarlierPayments`), through
`finalize-payment-intent`'s cancel, which asks Stripe first and refuses (409) if
the card was approved. On a 409 the client sees "Your last payment is still going
through" instead of paying twice. (`prepare_checkout` already cleared an earlier
checkout that never reached Stripe; it can't ask Stripe, so it left these.) And
when `reconcile-checkouts` cancels an unpaid checkout once its hold is over, it
records `declined` rather than `abandoned` if the bank had refused an attempt
(`last_payment_error`, no approved charge), and `record_checkout_outcome` sends
the client "Payment didn't go through": "Your payment of £X didn't go through, so
you haven't been charged and nothing was booked. You can try again whenever
you're ready." (migration `20261125140000`). A checkout walked away from without
a refused attempt stays `abandoned` and silent. Like `abandoned`, `declined` is
replaced if money turns out to have moved after all (the client then gets that
outcome's notice too). Matching the exact start time keeps this off a payment
the same client is making for a different time on another phone or the website.

For the very same slot, nothing on the phone can tell an attempt left behind on
a closed app from one still open on another phone or the website, so the Cart
asks first: "You're already paying for this time" — "You started paying for this
time a few minutes ago, on this phone or another one. If you pay here, we'll stop
that payment. You won't be charged twice." with Not now / Pay here. Only "Pay
here" cancels it; closing the question any other way keeps it (`useAppDialog`'s
`showConfirm` takes an `onClose` for this).

A decline the client has already seen isn't notified again. When the payment
sheet shows a refused attempt it calls `finalize-payment-intent` with
`decline_seen`, which (after the usual ownership checks) stamps that refusal's
key (`declineKey`: the failed charge, or card and reason for a failed bank check)
into the PaymentIntent's `metadata.decline_seen`. `reconcile-checkouts` records
`declined`, and so notifies, only for a refusal not stamped, so a later attempt
that fails after the app closed is still told. Each new attempt also clears the
stamp (`create-payment-intent`, which every attempt goes through, removes
`decline_seen` when it reuses the payment), and the sheet waits for its last
stamp to reach the server before starting the next attempt, so even a second
failure identical to the first (a failed bank check leaves no charge to tell
them apart) is told. An older app build doesn't stamp, so it can still repeat
the notice.

*Partly live: migration `20261102210000` was applied on 3 November, so "Payment
received" sends now. `reconcile-checkouts`, `finalize-payment-intent` and
`stripe-webhook` still need deploying, and until then the "didn't go through" and
"refunded" notices don't send and the 5-minute job has nothing to call. The
"Confirming your payment…" screen needs a new app build.*

**Waitlist slots** are paid for through this same checkout. When a slot
opens and the provider has **Auto** on, the next client in line gets it held
for 10 minutes (an `on_hold` booking); with Auto off the provider is told and
offers it from Bookings (since 18 November, `20261118150000`). "Confirm & pay" on the slot's waitlist ticket
puts that slot in the cart at its fixed time and opens the Cart, like any
booking (the user's call, 24 November, undoing the same day's pay-on-ticket
sheet). `prepare_checkout` reuses the held row (`waitlist_hold_id`), prices it from the
database like any item, and the checkout can't outlast the hold: the 10
minutes keep running while the client pays. Nothing is booked until
`finalize_checkout` captures the payment. If the time runs out or the client
passes, the hold row is deleted (never a cancelled booking), they come off that
waitlist, and the slot goes to the next person (provider's Auto setting on) or
opens to everyone and back to the provider to offer (off). A schedule closed
because it filled lets only the waitlist have a freed slot. A
provider offering a time by hand also creates a 10-minute hold, never an unpaid
booking. *Live since 16 November (`20261113210000`); the app part needs a new
build. Before that the old path booked waitlist slots with £0 paid, though none
ever was.*

**Questions asked before booking.** When the provider asks questions before
booking a service ("Are you pregnant?"), the client answers them in the booking
sheet before any hold. Straight after `prepare_checkout` holds the time, the
app and the website call `save_before_booking_answers`, which re-reads the
provider's live questions, refuses an answer that means the treatment can't go
ahead or a question left unanswered, needs the consent tick, and writes the
answers onto the held booking. If it refuses, the app lets the hold go
(`cancel_checkout`) and nothing is charged. Payment can't start before it,
because the payment sheet only opens after it. `create-payment-intent` checks
it too: a held booking whose provider asks questions before booking needs saved
answers to every form that covers it, or the payment isn't started
(`before_booking_answers_required`, 409), so going around the app can't skip
them. Answers on a hold that lapses unpaid are deleted with it (owner,
2026-12-20). *Migration `20261220200000` applied live 2026-12-20; app side
merged in #1344; the payment check is on `feat/before-you-book-owner-calls`.*

**Booking on the website (cerviced.co/@handle).** A client without the app
books through the same server path: one service per checkout, signed in with an
email code (a real CERVICED account), the same single policies tick
(`buildCheckoutIntentItem`, shared with the Cart, so both send
`prepare_checkout` the same request), the same 5-minute hold, the same
late/no-show and late cancellation ticks (`accept_checkout_fees`, recorded with
platform `web`), then `create-payment-intent` and `finalize-payment-intent`.
The card is typed into Stripe's own Payment Element (Stripe.js), so card
details never reach CERVICED's code. Card, Apple Pay and Google Pay only: the
web form asks Stripe for card alone, so PayPal isn't offered there even when
the payment would allow it. No saved cards on the web. While the card is being
confirmed the page can't be closed from its own buttons, and once it's approved
the checkout is never cancelled from the page; the server settles it like an
app checkout. Code: `src/web/WebPaymentStep.tsx`. *On a branch (PR 3 of the web
booking work), and switched off on cerviced.co (`WEB_BOOKING_ENABLED` is
development-only) until Stripe goes live (Part 6 #1).*

**Deposits:** if a service takes a deposit, the client pays the deposit plus
the fee in the app. **The remaining balance is paid to the provider off-app,
and CERVICED never records, collects or confirms it** (section 2.9).

**How a deposit is worked out:** `prepare_checkout` sets each booking's
deposit as a percentage of its price (service minus any promo, plus add-ons),
rounded to the penny with **half a penny rounding up**, or as the fixed amount.
Either way it's never more than the price. Example: 25% of £34.30 is £8.575,
so £8.58 is charged and £25.72 is left to pay in person. The app shows the same
figure: `calculateDepositPence` in `bookingService.ts` works in whole pence the
way the platform fee does (`features/cart/platformFee.ts`). Until 6 December
2026 the app worked in floating-point pounds, which rounded some half pennies
down (it showed £8.57), so checkout reported a price change the client hadn't
made. Tests: `src/tests/depositRounding.test.ts`.

Several services booked together are still one deposit **per booking**: the
multi-service booking sheet adds up each service's own deposit
(`depositForBookings` in `features/cart/pricing.ts`), so a fixed £10 deposit on
three services shows £30 due now, as checkout charges it. Until 7 December 2026
the sheet worked one deposit out on the group's total and showed £10 (and a
percentage could land a penny off). Tests: `src/tests/depositForBookings.test.ts`.

### 2.1.1 Requests: the card is held, not charged

*Built on `feat/request-card-hold` (owner's decision, 14 November). Not live
until migration `20261116100000` is applied, `settle-held-payment` and
`request-card-hold` are deployed (new), `create-payment-intent`,
`finalize-payment-intent`, `stripe-webhook`, `reconcile-checkouts`,
`refund-payment` and `apply-cancellation-refund` are redeployed, and an app
build ships.*

**Every request has its own card hold** (a provider without auto-accept, or an
emergency out-of-hours request, that costs something). The client's bank shows
a pending hold, not a payment. Each hold is charged the moment **that**
provider accepts, whatever the other bookings in the basket are doing.

| What happens to the request | Money |
|---|---|
| The provider accepts | The hold is taken straight away. The client gets "Booking confirmed" and "Payment received", and the provider's payout is created then, released after the appointment as usual |
| The provider declines, or doesn't answer by the deadline (24 hours, or 1 hour before the start if sooner) | The hold is released; nothing is taken and the booking reads **Not charged**. The client is told "You won't be charged" |
| The client withdraws it before it's answered | **Never charged**, whatever the provider's policy: they never committed to it |
| Accepted, then cancelled | A normal paid booking: the provider's policy applies (full refund in good time, late rules, non-refundable deposit). The provider cancelling refunds in full |

**Instant bookings in the same basket** are charged at checkout exactly as
before. One payment sheet, confirmed once:

| Basket | What the sheet's payment is | Other requests |
|---|---|---|
| No requests | The whole checkout, charged | — |
| Instant bookings + requests | The instant bookings, charged at once | Each request held separately, right after |
| Requests only | The first request's own hold (not charged) | Each other request held separately, right after |

**PayPal** is offered only when the basket has no requests: a request's hold
is placed on a card (card, Apple Pay or Google Pay). The card is saved to the
client's Stripe Customer at checkout so the other holds can be placed on it
(`setup_future_usage = on_session`, or `off_session` when the checkout also
has late/no-show fees).

**Bank checks.** A bank may want an extra check (a code, a tap in its app)
before allowing a hold. The success screen shows "Your bank wants to confirm
the hold for the … request". Confirmed, the request goes to the provider as
normal. Until then it is reserved but not sent; after **30 minutes** (owner's
decision) it is cancelled, the slot is freed and nothing is held. A hold the
bank refuses outright is dropped the same way, and the client is told the
request wasn't sent.

**Mechanics.** `create-payment-intent` calls `plan_checkout_holds` once,
before the sheet's payment exists. It writes one `request_card_holds` row per
request and fixes `checkout_batches.sheet_amount_pence`, so a provider turning
auto-accept on mid-checkout can't change what the sheet was for.
`settleCheckout` then:

- captures the sheet's payment as before, unless it is a request's hold
  (`on_sheet`), which it leaves uncaptured;
- runs `finalize_checkout`, which books the instant bookings and the
  on-sheet request (`payment_status = 'authorised'`), and leaves every other
  request `on_hold` for 35 minutes;
- places the other holds (`placeRequestHolds`: PaymentIntent, manual capture,
  confirmed server-side with `use_stripe_sdk`). `request_hold_placed` books
  each approved one with the same notices and `payment_status = 'authorised'`,
  or records `needs_action` (30-minute deadline) or drops it.

No provider payout exists while a booking is `authorised`. When a held
request is answered, `on_held_request_answered` posts to
`settle-held-payment`. `begin_request_hold_settlement` decides capture,
release or wait under a row lock and records the decision, so a retry repeats
the same Stripe call (idempotency keys `request_hold_capture_<hold>` /
`request_hold_release_<hold>`). `complete_request_hold_settlement` marks the
booking `fully_paid`/`deposit_paid` (which creates its payout through
`create_held_payout_on_finalize`) or `not_charged`. A booking cancelled in the
seconds while its capture is sent to Stripe is refunded through the normal
path (`refund_booking_async`). Only the server can set or clear
`authorised`/`not_charged` (`guard_held_payment_status`).

The `settle-request-card-holds` cron (every 5 minutes) places holds a dropped
call missed, lapses bank checks past their deadline, and settles answered
requests. The app reports a confirmed bank check through `request-card-hold`;
the webhook (`payment_intent.amount_capturable_updated`) covers an app closed
mid-check. Requests are answered within 24 hours, well inside a card
authorisation's 7 days. If a hold has somehow gone when a provider accepts,
support is emailed once and the hold stays `settling` for a person to resolve.

### 2.2 Paying the provider (payouts)

**What the provider gets:** what the client paid, minus CERVICED's fee, minus
any refunds, minus any money the provider owes (section 2.8).

**When:**

```
appointment ends ─► + 24 hours (the same for every provider)
                 ─► the payout job sends it to their Stripe balance (runs every 15 minutes)
                 ─► Stripe pays their bank on their bank payout schedule
                    (daily / weekly / monthly), once the money has cleared
```

- **The release hold is always 24 hours**, set by the database when the
  payout is created (`create_held_payout_on_finalize`).
- **The bank payout schedule** is chosen by the provider in *Payments &
  payouts → Settings*: daily, weekly on a weekday, or monthly on the
  1st, 15th or last day. Stripe holds it, not CERVICED: `create-connect-account`
  sets it on their connected account through Stripe's Balance Settings API and
  reads it back from there, so a change made in Stripe's own dashboard shows
  too. Everyone starts on **monthly, the 1st** (decided 10 November): a new
  account gets it when it's created, and an existing one the first time the
  provider opens Payments (`providers.stripe_payout_schedule_set_at` records
  that it was done, so a provider's own choice is never overwritten).
- **Money only goes to the bank once it has cleared** at Stripe, about 3
  working days after the client paid (a new account's first payout takes
  about 7 days). A schedule can't make it sooner.
- **The dates on "Your paydays"** (My Profile) are CERVICED's estimate. They
  skip weekends and the England and Wales bank holidays in
  `src/constants/ukBankHolidays.ts` (listed to the end of 2029), move a payday
  on a closed day to the next working day, and hold a provider Stripe has never
  paid until 7 days after their first money reaches Stripe. Stripe can take up
  to 14 days on a first payout.
- **While money waits in the provider's Stripe balance** for the next bank
  payout, a refund or chargeback can still take it back from there
  (section 2.3).
- Until 10 November the provider chose the release hold instead (24 hours,
  3, 7, 14 or 30 days). Payouts created then keep the release date they were
  given.
- **If the booking is moved**, the payout moves with it by the same amount of
  time, earlier or later (live since 29 October).

**The payout job** (`release-payouts`, every 15 minutes) checks each due
payout before sending it:

| Check | If it fails |
|---|---|
| Is a refund request open on this booking? | Wait, and try again on the next run |
| Is the booking still confirmed or completed? | Cancel the payout. Nothing is sent. One exception: a booking the client reported as a provider no-show is paid once Cerviced has declined that "The provider didn't turn up" refund request (the provider did turn up). The booking keeps its no-show status, so the client gets no review prompt, points or reminders |
| Was the payment fully refunded? | Skip it |
| Is the payment disputed at the bank? | Only this booking's part matters (section 2.7): not part of the dispute, pay it; part of an open dispute, or waiting for an admin to pick, wait; CERVICED won, pay it; CERVICED lost, cancel the payout |
| Does every refund on the charge match CERVICED's refund ledger? | Skip it (an unexplained refund needs a person) |
| Does the provider owe money? | Take that out first (section 2.8). If it uses the whole payout, nothing is sent and the payout is marked paid |

Then it sends the rest to the provider's Stripe account. Each payout can only
ever be sent once, even if the job runs twice.

**If sending fails:**

| | |
|---|---|
| Automatic retries | About 1, 2 and 4 days after each failure (4 tries in total) |
| Support | Emailed at **support@cerviced.co** every time, with the reason and the next step |
| Provider | Told once, on the first failure, **only if** their Stripe account is the problem ("We couldn't send your £X… finish setting it up") |
| After the 4th failure | Marked **failed**. A person must retry it from the admin Money screen |
| If CERVICED can't tell whether Stripe sent it (for example, a timeout) | Marked **failed** at once, with no retry. A person must check Stripe first |
| If Stripe errors while the job is checking the payment, before sending | A failed try like any other: retried about 1, 2 and 4 days later, support emailed each time, never the provider. The rest of the payouts in that run still go out |

Each failure is classified as one of three causes:

- CERVICED's Stripe balance was too low. This fixes itself as client payments
  settle.
- The provider's account can't receive money. Only the provider can fix this.
- Something else.

**A bank payout failed** (Stripe → the provider's bank): this is between the
provider and Stripe. Stripe keeps the money and pays it again once the bank
details are fixed. The app is built to tell the provider and support, but
only if Stripe sends CERVICED events from providers' accounts, which **isn't
confirmed** (Part 6).

**What the provider sees** (*Payments & payouts*): one card with four tabs,
Overview, Bookings, Payouts and Settings. A held payout is called
**Processing** (an "i" beside the word explains the 24-hour hold), and one
sent to their Stripe balance is **Sent for payday**. Tapping a booking payment
opens its timeline: booked and paid, the appointment, any tip or charged late / no-show fee, processing
until `release_after`, any refund request or bank dispute, then sent for
payday and paid to the bank on their schedule. The timeline can't say which
bank payout a booking went out in, because CERVICED doesn't match Stripe
payouts to bookings. Providers never see CERVICED's fee, the client's
fee-inclusive total or CERVICED's revenue. The **non-refundable deposit**
switch sits in Settings → Deposits, beside the deposit itself (moved from
Policies on 17 Nov). A link-only provider still sets it in Policies, as a line
on their profile only.

### 2.3 Cancellations and refunds

Every refund goes back to the original payment method: card, Apple/Google
Pay or PayPal.

| Situation | Who starts it | What the client gets back | What the provider keeps | CERVICED's fee |
|---|---|---|---|---|
| Provider declines or cancels a paid booking. They can decline a request at any time, but can cancel a confirmed booking only before it starts (UK time). Once it has started, is in progress or is marked as their no-show, they use **Issue a refund** instead, which doesn't rewrite what happened. Live since 13 Nov (`20261113110000`) | Provider | Everything, automatically | Nothing | Refunded |
| Provider doesn't accept within 24 hours, or by an hour before the start time if that's sooner (until the start time, for a request made less than an hour ahead). Live since 2026-11-05 (`20261105090833`). Since 13 Nov (`20261113130000`) the provider can't accept after that time either, even before the 5-minute job has run. | Automatic (every 5 min) | Everything, automatically, or for a request made since card holds (section 2.1.1) the hold released and nothing taken | Nothing | Refunded |
| Client cancels **before** the provider's cancellation window. Cancelling **after the start time** is a late cancel, not an early one (the rows below apply): the database half (`20261113120000`) live since 13 Nov, the money half (`isLateClientCancel` in `apply-cancellation-refund` and `booking-fee`) live since 22 Nov (`apply-cancellation-refund` v20, `booking-fee` v14). A request withdrawn before the provider accepts takes nothing either way (its card was only held, section 2.1.1) | Client | Everything | Nothing | Refunded |
| Client cancels and the booking's frozen policy has a **non-refundable deposit**, with no bigger late penalty | Client | Everything except the deposit | The deposit (at most half the service price if they paid in full) | Refunded |
| Same, but cancelled late under a penalty worth more than the deposit | Client | As the penalty rows below | The penalty, never less than the deposit | Kept |
| Client cancels **inside** the window; the provider's policy is "no charge" | Client | Everything | Nothing | Refunded |
| Client cancels inside the window, **paid only a deposit**; the policy is keep the deposit | Client | Nothing (the fee and deposit are all they paid) | The whole deposit | Kept |
| Client cancels inside the window, **paid only a deposit**; the policy is **half the price** | Client | Nothing. The provider may also charge the client's saved card the rest up to half the price (section 2.5.1) | The whole deposit, plus that charge if the provider makes it | Kept |
| Client cancels inside the window, **paid in full**; the policy is **keep the deposit** | Client | Everything except the kept amount and the fee | The deposit's amount, at most half the service price | Kept |
| Client cancels inside the window, **paid in full**; the policy is **half the price** | Client | The other half | Half the service price (an odd penny goes to the client) | Kept |
| Client cancels inside the window, **paid in full**; the policy is **custom** (no longer offered since 13 Nov; only bookings made 2–13 Nov can say it) | Client | Everything except the kept amount and the fee | The £ amount the provider set, at most half the service price | Kept |
| Client cancels inside the window, **paid only a deposit**; the policy is **custom** (same) | Client | Whatever is left of the deposit | The £ amount the provider set, at most the deposit and at most half the service price | Kept |
| Provider gives a **full** refund (any reason) | Provider | Everything not yet refunded | Nothing | Refunded |
| Provider gives a **partial** refund | Provider | The amount they choose, from their share | The rest | Kept |
| CERVICED approves a refund request | Admin | Same as the provider's full/partial rules | — | As above |
| Off-app payment | — | Not CERVICED's business. The client is told it's between them and the provider | — | — |

- A booking can be refunded more than once. For example, the policy kept a
  deposit, and later the provider gives it back. The provider's refund sheet
  shows what has already gone back and what's left, and after a full refund it
  only shows the summary.
- **A full refund of an upcoming booking cancels it too, unless the provider
  unticks "Cancel appointment too"** on the refund sheet (from the booking
  detail or Payments → Booking payments). It cancels only that one service:
  multi-service booking is off, so each service of an older group booking is
  cancelled on its own (the whole group would cancel together once it's back).
  Unticked, the appointment stays booked with nothing left to pay. A refund
  followed by a cancel never refunds twice: the cancel's automatic full refund
  counts every refund Stripe already made and finds nothing left
  (`refund-payment` returns `already_refunded`). A partial refund then a
  cancel gives back the rest.
- **A partial refund of everything the provider still holds is a full
  refund**: the client gets back everything they paid, fee included. The one
  exception is after a late cancellation the policy settled, where giving back
  the kept amount stays partial and CERVICED keeps its fee. (The app decides
  this, `previewProviderRefund`; older builds still send it as partial.)
- **The client is told about every refund** (`payment_refunded`, trigger
  `after_refund_notify_client` on `booking_refunds`), unless a late-cancel
  notice or a refund-request update already gave them the amount. *Live since
  3 November (migration `20261102200000`).*
- Settling a cancellation never takes more than the client originally paid.
  The only charges on top are the fees in 2.5 and 2.5.1, which the client
  agreed to at checkout and the provider charges by pressing a button.
- **The most a provider can get on a late cancellation** is measured against
  half the service price (plus add-ons), never against what was paid in the
  app. Paid in full: at most half is kept and the rest refunded. Paid only a
  deposit: the whole deposit is kept, and under **Half the price** the
  provider may also charge the saved card the rest up to half (2.5.1; nothing
  more if the deposit is already half or more). Under **Deposit kept** it's
  the deposit alone. Policies and bookings saved as "Full charge" now count
  as half, including bookings already made. Client Terms §12, §13 and §16 and
  Provider Terms §8 say so.
- **Cancellation window:** set by the provider (none, or 12, 24, 48 or 72
  hours before the appointment), from Policies or Automations; both now set
  the same window (`providers.cancellation_notice_hours`, from the next
  build). Before that, Policies only changed the written policy and the
  column's default of 24 hours applied. Each booking keeps the window in
  force when it was made (`bookings.cancel_notice_hours`, set by a database
  trigger and never changed after, a reschedule included), so a change
  applies to new bookings only. Bookings older than that column were filled
  with the window in force when it was added; a row without one falls back to
  the provider's current window. Migration `20261103040000`, applied 3 November; `apply-cancellation-refund` v13 reads it.
  The written choice (`booking_policies.cancelNotice`, the copy frozen into a
  booking's policy and shown on the client's booking page) always says the
  window applied: a database trigger rewrites it from the column whenever
  either changes, never the other way round. Three providers whose two copies
  disagreed were brought in line, with no change to any window applied.
  Link-only providers are left alone: their notice is only their own text.
  *Migration `20261113180000_cancel_notice_one_value`, on branch
  `fix/cancel-notice-one-value`.*
- **Rescheduling doesn't reset the window.** If the client *asks* to
  reschedule once the window has already started, and the move goes ahead,
  the booking is marked (`bookings.late_reschedule_from`). Cancelling it
  later counts as a late cancel, however far off the new date is, as if they
  had cancelled on the original date. The client is warned before they ask,
  the cancel sheet warns again, and both settlement notices say why. A
  reschedule asked for in good time, or one the provider started, never marks
  the booking, and a later move the provider proposes clears the mark. Only
  bookings made after the rule went live are covered
  (`late_reschedule_rule_starts_at()`, fixed when the migration ran). Client
  Terms §13 says so. *Live since 1 November (migration `20261101130000`,
  `apply-cancellation-refund` v8). The warnings need the next app build.*
- **A provider's reschedule offer stops at the start.** A provider can offer
  new times "cancel if declined": if the client declines, the booking is
  cancelled and fully refunded. Once the appointment has started (UK time) a
  provider can't send or answer with new times, and a client can't decline a
  cancel-if-declined offer sent just before the start, because that would
  cancel and fully refund a booking already under way, which a provider cancel
  isn't allowed to do either. Both sides are told to message the other to sort
  it out. *On branch `fix/no-reschedule-offer-after-start` (migration
  `20261113170000_no_reschedule_offer_after_start`); the app wording needs the
  next build, the server refusal works on any build.*
- When a late cancellation keeps money, both sides are told: the provider
  ("You kept the £20 deposit…") and the client ("£40 refunded…").
- **PayPal:** the same rules apply. Stripe allows PayPal refunds up to 180
  days after payment.

**Worked example.** Amy pays £63.40 for a £60 service whose deposit is set at
£20, then cancels 3 hours before. Jo's policy is a 24-hour window, keep the
deposit. Jo keeps £20 (sent straight away), CERVICED keeps £3.40, and Amy
gets £40 back.

**The fee on a cancellation works like Uber's:** the client gets it back when
the provider cancels or declines, or when the client cancels early or the
policy is "no charge"; CERVICED keeps it on a late cancellation that keeps
money, or a no-show. Stripe and PayPal keep their processing fee on every
refund, so a refunded booking costs CERVICED that processing fee (about £0.99
by card or £2.04 by PayPal on a £50 booking).

**A refund that never went out is sent again.** A provider cancel or
decline, an expired request, a declined new time or a client's own cancel
each sends its refund straight away. If that call fails, the booking is
cancelled with the money still taken. `process_unsent_refunds` (every 10
minutes) finds those 10 minutes on and sends each again: 5 tries 30 minutes
apart, then once a day, within 30 days. A client's own cancel goes back
through the frozen policy; a provider cancel, expired request or declined new
time is a full refund; any other automatic cancel is only listed for a person.
Both count what Stripe already refunded, so nothing is refunded twice, and a
refund Stripe rejected counts as still owed. Anything still owed an hour on is
in support's daily email ("Refunds that never went out").

**Where the provider's money comes from in a refund:**

- If the payout is still held, it's simply lowered or cancelled.
- If the provider has already been paid, the transfer is reversed (taken back
  from their Stripe balance). If the balance can't cover it, the rest becomes
  a debt (section 2.8).

### 2.4 Refund requests (client → provider → CERVICED)

These cover "I want my money back" situations that aren't a simple
cancellation.

```
Client asks  ──►  WITH PROVIDER  ──► provider refunds ───────────────► REFUNDED
(6 fixed reasons)      │   (3 days)
                       ├─► provider passes it to CERVICED, with a note ──► UNDER REVIEW
                       └─► no reply after 3 days (automatic) ────────────► UNDER REVIEW
                                                                            │
                                           admin approves (refund) ◄────────┤──► REFUNDED
                                           admin declines (note to client) ◄┘──► DECLINED
```

- **The reasons a client can pick:** the provider cancelled; the provider
  didn't turn up; the service wasn't what I booked; I was charged the wrong
  amount; I cancelled within their policy; something else. They can add their
  own message, which stays in the app.
- Requests are only for bookings paid through the app, with one open request
  per booking.
- **Reporting that the provider didn't turn up opens one.** On the day,
  after the start time, the client's booking screen has "Provider didn't turn
  up?" in place of Cancel. Reporting it marks the booking `provider_no_show`
  (so the provider isn't paid) and, for a booking paid in the app, opens a
  request with that reason in the same call, unless one is already open. It
  then follows the usual 3 days. *Live since 26 November (migration
  `20261126170000_provider_no_show_opens_refund_request`); the button
  change ships with the next app build.*
- **A client can ask until the end of the fifth UK day after the day of the
  appointment** (appointment on the 10th, last day the 15th). After that
  `request_booking_refund()` refuses, and the app's ⋯ sheet says when it
  closed (complaints stay in the ⋯ menu as usual). **Only bookings made from
  13 Nov 2026 23:05 UTC**, when migration `20261113190000` was applied
  (`refund_request_window_starts_at()`;
  `client_bookings.refund_request_window_applies`); older bookings have no
  limit. The same five days cover every reason, a wrong charge included.
  Complaints have no limit. A request already open carries on as normal, and
  a provider can still refund at any time. Live since 13 November.
- **While a request is open, the provider's payout for that booking is
  held.** The provider is told so in the notification, the email, on the
  booking and on Payments.
- The provider can't decline a request. They either refund it or pass it on
  with a note saying why.
- Any refund on the booking automatically closes the request as refunded.
- CERVICED can only decline a request the provider has passed on, and must
  write the reason the client will see.
- **The provider has 3 days** from when the client asked. After 2 days they
  get a "one day left" reminder (`refund_requested`, always pushed). At 3
  days the request goes to CERVICED by itself, marked
  `passed_automatically`, and both sides are told why. The hourly job is
  `refund-request-deadlines` → `process_refund_request_deadlines()`. The
  first notice, the email, the booking's timeline and both sets of Terms say
  so (decided 31 October). *Live since 1 November (migration `20261101130100`,
  `send-support-request` v15). The timeline wording needs the next app build.*
- An automatically passed request has no provider note. Treat it in R3 like
  any other, and contact the provider for their side if it matters.

### 2.5 Late and no-show fees

A provider can set two fixed £ fees in their policy: **late arrival** (after
their grace period) and **no-show**. Each is capped at **50% of the service
price**.

On the Policies screen, the late fee and grace period sit in the Late section.
The no-show charge comes from the no-show action **Half the price** (since
13 November; it replaced Custom, a typed £ fee, and saved Custom fees became
Half). On a deposit-only booking it's half of (service price + add-ons)
minus the deposit, frozen on the booking at checkout, like the late
cancellation fee in 2.5.1; the deposit itself is kept because a no-show gets
no refund. A client who paid in full has nothing more to pay. Bookings made
before then keep the £ fee they were booked with The one grace period still
stops a no-show being marked until it has passed.

| Rule | Detail |
|---|---|
| Agreement | The client ticks to agree at checkout. CERVICED stores a record of who agreed, when, which wording version (checked by fingerprint), the amounts per provider and the app version. Records are kept **six years**, even after the account is deleted |
| Amount | Frozen onto the booking when it's made. The app can never send a different figure |
| When | Once per booking, from the start of the appointment until **24 hours after it ends** |
| Once per visit | One late **or** no-show fee per **visit**, not per service (user decision 2026-11-13; live in `booking-fee` v14 since 22 November). A visit is the services a client paid for in one checkout with the same provider on the same day, so three back-to-back services can be charged one fee, on whichever booking the provider picks (each booking's own frozen amount, still capped at half its price). `group_booking_id` isn't used: the app sets it, and card checkouts don't always carry it. Two taps on two services at once: each fee row is written first, and one that then sees another fee in the visit is removed before Stripe is called, so at most one goes ahead (both can be refused, and the provider taps again). A refunded fee still counts as the visit's fee. The late cancellation fee (2.5.1) stays per booking. The booking page and Payments still offer the button on the other services of a charged visit; the server refuses with a plain reason |
| No-show | Only after the provider marks the booking a no-show, and only after their grace period |
| Late | Only on a booking that went ahead |
| How it's paid | Charged to the card saved at checkout. Card payments only |
| The provider receives | The fee **minus Stripe's actual card fee**, held 24 hours, then sent, less any money they owe (section 2.8) |
| CERVICED | Takes nothing |
| Saved card | The client can't remove it until 24 hours after the appointment |
| Where the provider charges it | **Two places, same server checks** (since 19 November; reaches providers with the next app build). (1) **The booking page**: only a button per fee on the booking's policy (late, no-show, and a late cancellation fee while it can be charged), greyed out until it can be charged (late fee from the start time; no-show fee once the client is marked a no-show), live until 24 hours after the appointment, then gone. Once charged, the button stays greyed out saying what happened ("Late fee charged · £10.00"). It never opens Payments. (2) **Payments & payouts → that booking's payment**: the Booking payment sheet is where a fee is charged, refunded or a dispute answered. There's no separate fees list or fee sheet any more. A booking payment with a fee still to charge says so on its row ("Can charge a late arrival fee"). Overview has no count of them (removed 26 November). A charged fee shows as "+ £x fee" on the row and as a line in the sheet, added to the total unless it was refunded or taken back (a bank dispute shows on that line) |

**If the card is declined** (or the bank wants the client to approve the
payment):

1. The fee becomes a **payment request** to the client, in the app and by
   email, open for **7 days**. Paying in the app and paying on the emailed
   Stripe page pay the same invoice, so it can't be paid twice.
2. If the card was **declined** (rather than needing approval) and the client
   agreed to the newer wording (`2026-10-19-retries`), the card is tried
   again automatically about **1, 3 and 6 days** in.
3. After 7 days unpaid, the request lapses and the provider is told. The
   provider can also cancel a request early.

**If charging stops part-way** (the function times out or crashes after the
fee row is made), the row is left at "processing". That would block every
other fee on the visit and, if Stripe had already taken the money, leave it
unrecorded (the webhook only accepts a payment already bound to the row).
`release-payouts` checks any such row 15 minutes on, and Stripe decides:
- **Taken:** it's recorded and paid out as normal, and the client gets the
  "fee charged" notice they missed.
- **Still going through:** it waits for the next run.
- **Not taken:** any payment still open is cancelled, the row is marked
  failed, and the provider is told nothing was taken and they can charge it
  again.

Live since 26 November (migration
`20261126160000_release_payouts_settles_stuck_fees`, `release-payouts` v26).

**If the client disagrees with a fee:** they dispute it **with the
provider**, who refunds it or keeps it. CERVICED doesn't judge fee disputes.
The fee's payout is paused while a dispute is open.

**Legal flag:** the Terms §6 wording and the checkout tick box were written as
directed, not by a lawyer. A fee must read as a genuine estimate of loss, not
a penalty (LEGAL-COMPLIANCE-NOTES §17).

### 2.5.1 Late cancellation fee (deposit only, half-price policy)

On the Policies screen a late cancellation can be **No penalty**, **Deposit
kept** or **Half the price** (the Custom £ amount was removed on 13 November;
saved Custom policies became Half). When a client who paid **only a deposit**
cancels inside the notice period under Half, the deposit is kept as before,
and the provider may also charge the rest up to half the price.

| Rule | Detail |
|---|---|
| Amount | Half of (service price + add-ons) minus the deposit, rounded down to the penny, frozen on the booking when it's made (`bookings.late_cancel_fee_pence`). None if the deposit is already half or more, if the client paid in full, or if there's no notice period. Example: £100 with a £20 deposit → £30 |
| Agreement | Its own tick box at checkout, separate from the late and no-show fees (wording `2026-11-13-late-cancel`). The record keeps the amount per provider. Older app builds can't agree to it, so they can't check out with such a booking |
| Who charges | The provider, from the cancelled booking's page ("Charge late-cancel fee"). Nothing is charged automatically; if they don't press it, nothing more is taken |
| When | Any time after the late cancel until **24 hours after the appointment would have ended** |
| Only if | The provider had accepted the booking, the client then cancelled it themselves inside the notice period (or after moving it once the window had started), paid only a deposit, and the booking's frozen policy is Half. A withdrawn request is never charged |
| Notices | The client's cancel sheet says "Late cancellation: you'll lose your £X deposit and may be charged up to £Y more." After the cancel, both sides are told the charge is available |
| Everything else | As the late and no-show fees above: same card, declines, payment requests, retries, disputes, payout minus Stripe's card fee, nothing to CERVICED, card can't be removed until the window closes |
| Which booking | Every fee (late, no-show or late cancellation) is charged only on a booking that its checkout actually made (`checkout_batch_items`). A booking row a provider added themselves can't borrow a client's payment and agreement |

### 2.6 Tips

| Rule | Detail |
|---|---|
| When | After a **completed** appointment, until **48 hours** after it ends (UK time). After that the app shows "Tip closed" and the server refuses. One tip per booking |
| Amount | £1 to £500 |
| How | Card only, through the app |
| The provider | Must have a working Stripe account; otherwise tipping isn't offered |
| The provider receives | The **whole tip**, held 24 hours (the same as a booking payout), then sent to their Stripe balance, which pays their bank on their bank payout schedule |
| CERVICED | Takes nothing, and **pays Stripe's card fee** on the tip (about 1.5% + 20p on a UK card). The fee is recorded in `booking_tips.stripe_fee_pence` for CERVICED's books |
| Refunds | **Non-refundable.** The client Terms and the tip sheet say so, and no refund path touches `booking_tips` |
| Tip notice | The database writes a `tip_received` notification (trigger `on_booking_tip_succeeded`, live). Merged in PR #163; the app shows it from the next build |
| Where the provider sees it | Payments → Booking payments, inside that booking's card, with its own amount and status, because it's paid out separately and can't be refunded. It isn't added into the booking's figure. A tip whose booking is outside the latest 50 payments stays in its own list below. Display only: no money moves differently |

- **Changing the amount** before paying updates or replaces the open payment,
  so an old payment sheet can never charge the old amount.
- The app says "paid" only once the tip is recorded; until then it says
  "processing" and the Stripe webhook finishes it.
- The payout never waits on Stripe's fee: the provider's amount is the tip
  itself, so it's held from the moment the tip is recorded.

**Gaps:** a client can still dispute a tip with their bank. A chargeback
after the payout lands on CERVICED and isn't taken back from the provider. A
disputed tip still on hold is skipped rather than marked reversed.

### 2.7 Chargebacks (bank disputes)

A chargeback is a client asking their bank to force a payment back.

**Live since 16 November 2026.** Migrations `20261115090000` (disputes per
booking) and `20261116120000` (what the provider sees) are applied, and
`stripe-webhook`, `release-payouts` and `assign-bank-dispute` are deployed.
Still to do: the app build that adds the admin *Money → Disputes* tab and the
provider's dispute lines, and a test-mode dispute to confirm Stripe still
pays the other providers while a dispute is open on their payment.

#### Why the bank deals with CERVICED, not the provider

The bank only deals with the business that charged the card, and in the app
that is CERVICED:

- The client pays once at checkout. That one card payment goes into
  **CERVICED's** Stripe account, and CERVICED then sends each provider their
  share as a separate transfer (Stripe "separate charges and transfers").
  This is what lets one basket cover several providers.
- So the client's statement shows CERVICED, the bank opens the dispute
  against CERVICED, and Stripe takes the money from **CERVICED's** balance.
  The bank never sees the provider.
- Providers have Stripe **Express** accounts, attached to CERVICED's. Stripe
  holds CERVICED responsible if a provider's balance can't cover money taken
  back.

CERVICED therefore can't step out of a dispute, but it stays a pass-through:
the bank decides who wins, and the provider whose booking it was carries the
cost (decided 17 October, unchanged).

**Considered and not chosen (16 November):** charging the card on each
provider's own Stripe account instead ("direct charges"), so the bank deals
with the provider. It would turn one basket into one card charge per
provider (and possibly one bank check each), need saved cards copied to each
provider, need full Standard Stripe accounts for providers (Express would
still leave CERVICED liable), and mean rebuilding checkout, refunds, fees,
tips and payouts. The owner kept the current set-up.

#### What happens, step by step

1. **The dispute arrives.** Stripe takes the disputed amount from CERVICED's
   balance and tells CERVICED.
2. **CERVICED works out which booking(s) it is about.** CERVICED knows
   exactly how the payment was split between providers, but the bank says
   only *which payment* and *how much*, never which booking. So the disputed
   amount is matched against that split, using what each booking cost the
   client (its price or deposit plus its share of the service fee), first
   after any refunds and then before them:

   | The disputed amount | Means | What happens |
   |---|---|---|
   | The payment paid one booking | That booking | Take back from that provider |
   | Equals exactly one booking, or one set of bookings | Those bookings | Take back from those providers only. The rest are paid as normal |
   | Equals every booking on the payment | The whole payment | Take back from every provider on it |
   | Anything else, or two sets that both fit (two £50 bookings and £50 disputed; or a part of a booking, such as £30 of a £50 one) | Can't tell | **Nothing is taken back yet.** Every unpaid payout on the payment waits, support is emailed, and an admin picks the booking(s) in *Money → Disputes*. Then it goes as above |
   | No booking on it was paid in the app | Nothing to take | Nothing happens |

   **Considered and not chosen (16 November):** splitting an unclear dispute
   automatically between the providers by their share, instead of an admin
   picking. The owner kept the admin pick.
3. **Taking back.** It works as for a refund: CERVICED reverses what the
   provider was paid for that booking, and anything their Stripe balance
   can't cover becomes a debt (section 2.8). Each payout is taken back once
   only, even if Stripe repeats the event or an admin presses twice. An
   admin's pick is saved before any money moves, so a second admin can't pick
   differently. If taking back doesn't finish, the dispute stays on
   *Money → Disputes* marked "didn't finish" until it's pressed again.
4. **A payout not yet sent waits for the outcome.** If CERVICED wins, it is
   paid as normal. If CERVICED loses, it is cancelled, because the money went
   back to the client.
5. **If CERVICED wins, the provider is paid back automatically**: what was
   reversed from their Stripe balance for that dispute comes back as a
   separate transfer, tagged with the dispute. Two things are not automatic,
   so support is emailed to do them by hand: cancelling a part that became a
   debt (and paying back anything already taken from later payouts), and
   paying back a late/no-show fee's payout taken back for the dispute.
6. **Won before anyone picked the booking:** nothing was taken and nothing is
   owed, so every payout on the payment carries on.
7. **If CERVICED loses:** the money stays with the client. Nothing is paid
   back.

A late/no-show fee has a payment of its own, so a dispute on one only ever
concerns that provider. Stripe can send a dispute's events out of order, so
each step reads the dispute's current state from Stripe; a "closed" that
arrives first records the dispute and applies the outcome in one go.

**Not automated:** responding to the bank with evidence is done by hand in
the Stripe Dashboard (runbook R6). Stripe's own dispute fee is **not** passed
on to the provider; CERVICED pays it.

#### What the provider sees

On Payments → booking payments and fees, read through
`provider_bank_dispute_states()`. It returns only the provider's own bookings,
and never the dispute's amount, reason or Stripe ids.

| Situation | Line shown |
|---|---|
| Dispute open, payout not sent yet | On hold · bank dispute |
| Dispute open, payout already taken back | Taken back · bank dispute open |
| Payment disputed, CERVICED still matching it to a booking | On hold · bank dispute on this payment |
| CERVICED won and money was returned | Paid back · dispute won |
| CERVICED won and nothing had been taken | The normal line (Processing / Sent for payday) |
| The client's bank won | Taken back · bank dispute lost, or Not paid · bank dispute lost |
| A late/no-show fee won back (support pays it by hand) | Dispute won · being paid back |

#### What the Terms say, and the owner's choices

Provider Terms §9, "Bank disputes", describes all of the above to providers:
the bank decides, CERVICED works out which booking a dispute concerns and may
hold every payout on that payment until it has, a lost dispute is not paid,
a won one is paid and anything taken back is returned "within a reasonable
time", CERVICED pays the dispute fee, and a provider who disagrees can ask
support to review. Owner's choices on 16 November: promise the payback, with
"within a reasonable time" (1A + 1B); explain how the booking is chosen and
that other payouts may wait (2A); no 15-day notice of the change while the
provider base is still being built. Not lawyer-reviewed: see
`LEGAL-COMPLIANCE-NOTES.md` §28.

#### Known gaps

- A payout being sent at the exact moment a dispute arrives can still go out
  without being taken back (this was already possible before).
- The admin list shows at most 50 open disputes.
- A wrong admin pick can only be corrected by hand; the system refuses a
  second, different answer.
- Debt cancellation and fee paybacks after a win are done by hand from a
  support email.

### 2.8 When a provider owes money (debts)

**How it happens.** Jo was paid £40. Later the client is refunded, or their
bank charges back. CERVICED reverses Jo's £40 transfer, but most of it has
already gone to Jo's bank: only £10 is left in her Stripe account. CERVICED
takes the £10. **Jo now owes £30.**

**What happens next** (decided 29 October: tell them, then take it):

1. Jo is told straight away: *"£30.00 will come out of your next
   payments"*, with which booking and why, and her total if she owes more.
2. Her next payouts pay it off, oldest debt first. That includes **booking
   payouts, late/no-show fee payouts and cancellation payouts**. A payout
   smaller than the debt goes to it entirely. A bigger one pays it off and
   the rest is sent.
3. Each time, she's told: *"£15.00 went towards what you owe… The other
   £35.00 has been sent to your Stripe account. You still owe £15.00"*, or
   *"That's everything paid off"*.
4. If a payout fails to send, the amount it would have paid off goes back on
   the debt. A debt is never forgiven by money the provider didn't receive.

These notices always reach the provider's phone; the Payment Updates switch
can't mute them. There's no "pay it back now" button. Tips are **not** used
to pay off debts.

**If the provider never earns again** on the app, the debt is never recovered
automatically. It shows on the admin Money screen and in the daily email
until someone deals with it (runbook R5).

### 2.8.1 Deleting an account while money is moving

An account (or just its provider or client profile) can't be deleted while
money on it is still moving. `account_deletion_blockers` lists what's left,
on the side being deleted:

- bookings that haven't ended, of any date
- payouts held or failed, including the provider's payout on a client's own
  booking (deleting the booking would erase it)
- debts not yet settled
- late/no-show fees, or their payouts, still in flight
- tips not yet paid out, or being paid
- refunds still processing, or still owed after a cancellation
- open refund requests

The app names what's left in plain words, worded for whoever is deleting
("there's a payout still on its way to you", or for a client "a refund still
owed to you"). The account's rows are locked during the check, so nothing new
can start between the check and the delete. **Known limit:** a provider who
owes a debt has no future payouts to clear it, so their deletion waits until
someone settles it by hand, and nothing alerts support yet (Part 6). A whole account waiting out its 30 days is checked again when the
30 days are up: if anything started moving meanwhile, it waits, and the job
tries again the next day. Each account is deleted on its own, so one that
fails can't undo the others.

Once nothing is moving, the account's settled money records (payouts,
refunds, fees, tips) are deleted with its bookings, as before. Keeping them,
anonymised, is a separate decision (Part 6).

### 2.9 Money CERVICED deliberately doesn't track

CERVICED never collects, stores, verifies or confirms money paid between a
client and a provider outside the app. The main example is **a deposit's
remaining balance**. This is a deliberate liability boundary (Terms,
"Deposits & Remaining Balances"). Never build a feature that records such
payments, and never tell a client or provider that CERVICED knows whether one
was made.

An artist's **Mark reward given** (loyalty cards, section 2.1) is not an
exception: it records only that she gave her own reward in person, which
starts the client's next card. It records no payment and says nothing about
what was paid for that visit.

---

## Part 3 — Rules that never break

These are enforced by the database or the server, not by people. If you find
one broken, it's a top-severity bug: stop and escalate.

| # | Rule | Enforced by |
|---|---|---|
| 1 | The app never decides an amount. Every price, fee, refund and payout is recalculated on the server | Server functions; the app sends only ids |
| 2 | A provider's payout is never more than what the client paid minus CERVICED's fee | Database check |
| 3 | Each booking has at most one payout, and each payout is sent at most once, even if a job runs twice | Unique keys + Stripe idempotency keys |
| 4 | Nothing is paid out for a cancelled or fully refunded booking, or while a bank dispute about it is open or unmatched (section 2.7) | Re-checked at release |
| 5 | Nothing is paid out while a refund request is open | Re-checked at release |
| 6 | Every payout is held at least 24 hours after the appointment ends | Database check + allowed values |
| 7 | Money taken back from a provider is never lost or taken twice. What Stripe won't reverse becomes a recorded debt, and a deduction is given back if its payout fails | Debt ledger + idempotent take-back |
| 8 | A refund can't cancel a fee payout that's in the middle of being sent | Release claim: the refund is refused for a minute, then retried |
| 9 | A client is never charged more than they paid when cancelling | Cancellation settlement maths |
| 10 | A late/no-show fee is never charged without a stored agreement covering that provider | `booking-fee` checks the consent record |
| 11 | Card data never touches CERVICED | Stripe's own card fields; only brand, last 4 and expiry are read from Stripe |
| 12 | Only the server can move money. App users can't call any payout, debt or refund function directly | Function permissions (service role only) |
| 13 | Off-app payments are never tracked | Product rule (section 2.9) |
| 14 | A waitlist slot is never booked without the client paying for it | `claim_waitlist_hold` was dropped; a hold only becomes a booking in `finalize_checkout` (20261113210000) |

---

## Part 4 — Operations runbooks

### 4.0 Daily routine

1. **Check the money summary email** at support@cerviced.co, sent at 08:00
   UTC (08:00 UK time in winter, 09:00 in summer). It's only sent when
   something needs attention: payouts that failed or are being retried,
   unpaid provider debts, and open refund requests.
2. **Check the admin Money screen** in the app: the **Admin** row in account
   settings (admins only) opens the admin dashboard, and **Money** under
   Tools opens three lists: failed payouts, money owed and refund requests.
   The dashboard's Problems list counts failed payouts and refund requests
   passed to CERVICED, and the Money row carries a badge with both.
3. **Check support@ for live alerts.** Every failed payout sends one
   immediately.

**Who is an admin:** anyone with a row in the `admin_users` table. There's no
in-app way to add one; an engineer adds them in SQL (runbook R10). **There
is one admin (the founder), added 2026-10-30.** Support staff need their own
rows before they can use the Money screen. Every admin action (retry, approve, decline) is permanently logged in
`admin_actions` and can't be edited or deleted.

### R1. A payout failed

1. Read the alert. It says the provider, amount, booking, reason, try number
   and next step.
2. Act on the reason:
   - **"The app's Stripe balance was too low to send it":** nothing to do. It
     retries automatically as client payments settle. If it keeps failing,
     check the Stripe balance and when funds become available.
   - **"The provider's Stripe account can't receive money yet":** the
     provider has been told. If it reaches the last try, contact them and ask
     them to finish setting up in *Payments & payouts*.
   - **"Stripe refused the transfer":** look up the transfer attempt in
     Stripe and find the real reason.
   - **"We couldn't tell whether Stripe sent it":** **don't retry yet.** In
     the Stripe Dashboard, look under Connect → the provider → Transfers for
     a transfer whose metadata has `payout_id` = the payout id (older ones are
     also in the group `payout_<payout id>`). If it exists, the provider was
     paid: escalate to engineering to record it. If not, retry.
3. To retry: admin Money screen → the payout → **Try payment again now**. It
   goes out on the next 15-minute run.

### R2. A provider asks "where's my money?"

1. Find the booking. When did the appointment end, and what's their payout
   timing?
2. On their Payments screen, "Eligible for release from <date>" is when
   CERVICED sends it. It reaches their bank a few working days later, on
   Stripe's schedule.
3. If it's past the release date and still not sent, check in this order:
   1. Is a refund request open? It holds the payout, so ask them to resolve
      it.
   2. Did a payout attempt fail? Go to R1.
   3. Do they owe money? Part of it may have paid off a debt; they'll have
      had a notice.
   4. Is the booking cancelled or fully refunded? Then nothing is owed.
4. If it was sent but isn't in their bank, it's in their Stripe account.
   Point them to their Stripe Express dashboard, or to Stripe support if a
   bank payout failed.

### R3. A refund request was passed to CERVICED

1. Admin Money screen → refund requests → the request. Read the client's
   reason and message, and the provider's note. If there's no note, the
   provider didn't reply within 3 days and it came to CERVICED by itself.
2. Decide **within 5 working days** of it arriving: client Terms §15 and
   every "with Cerviced" notice promise that. If it's unclear, contact both
   sides first, and tell the client if you need longer.
3. **Approve:** choose a full refund (returns CERVICED's fee too) or a
   partial amount (from the provider's share; CERVICED keeps its fee).
4. **Decline:** write the note the client will see. Be factual and polite;
   it's final in the app.
5. Either way, the provider's held payout (whatever is left of it) is
   released on the next run.

**There's no written refund policy for these decisions yet** (Part 6, item
8). Until there is, take any case you're unsure about to the founder rather
than deciding it alone. **Legal flag:** consumer-rights law may override a
provider's own policy, so the policy needs a solicitor's input.

### R4. A client says they were charged the wrong amount

1. Open the booking. Compare the service price, the fee and what Stripe says
   was captured.
2. The fee follows section 1.3: 5% of what was charged in the app + 40p,
   between £1.99 and £24.99, and a deposit counts as the deposit, not the
   full price. A checkout prepared before the change used the old tiers.
   Most "wrong amount" reports turn out to be the fee or the deposit.
3. If it's genuinely wrong, the provider (or an admin, through a refund
   request) refunds the difference as a partial refund. Escalate to
   engineering: the server should never charge a wrong amount (Part 3,
   rule 1).

### R5. A provider owes money

1. Admin Money screen → money owed shows the provider and the amount.
2. Usually there's nothing to do. It comes out of their next payouts
   automatically, and they've been told.
3. If they haven't earned anything for a while, contact them. There's no
   in-app way for them to pay it back yet. Agree how it'll be settled, keep a
   record, and escalate to engineering to mark it settled in the ledger.
4. If it's large or the provider has left, treat it as a loss and decide on
   recovery outside the app.

### R6. A chargeback (bank dispute) arrives

1. Stripe emails the account owner, and the dispute appears in the Stripe
   Dashboard. If the amount matched a booking, that provider's share has
   already been taken back automatically, and nobody else's (section 2.7).
2. **If support got a "needs you to pick the booking" email**, open *Money →
   Disputes* in the app. Pick the booking(s) the client is disputing: the
   reason in Stripe, and any message from the client's bank, usually names
   the service. Until you do, nothing is taken back and every unpaid payout on
   that payment waits.
3. In the Stripe Dashboard, respond **before the deadline Stripe shows**,
   with evidence: the booking details and confirmation, any messages, the
   cancellation/fee policy and the client's agreement to it, and proof the
   service happened.
4. If CERVICED wins, the provider is paid back automatically. If part of it
   had become a debt, support is emailed: cancel what's left of that debt
   and pay back anything already taken from their later payouts
   (engineering).
5. If CERVICED loses, there's nothing more to do. Their unpaid payout for
   that booking is cancelled, and a provider debt may now exist (R5).

### R7. A client disputes a late/no-show fee

Tell them it's handled by the provider: they dispute it from the booking, and
the provider refunds it or keeps it. CERVICED doesn't decide fee disputes. If
the client goes to their bank instead, it becomes a chargeback (R6).

### R8. A provider's bank payout failed (Stripe → bank)

The money is safe in their Stripe account. They need to fix their bank
details in their Stripe Express dashboard, and Stripe then pays it again.
There's nothing to do in CERVICED.

### R9. A provider can't take bookings: "not set up for payments"

Checkout refuses providers whose Stripe account can't receive payouts. Ask
them to open *Payments & payouts* and finish Stripe setup (identity and bank
details). Opening that screen refreshes their status.

### R10. Add or remove an admin (engineering)

```sql
-- add (their user id from auth.users)
insert into public.admin_users (user_id) values ('<user uuid>');
-- remove
delete from public.admin_users where user_id = '<user uuid>';
```

Keep the list short and review it monthly.

### Escalate to engineering immediately if

- Any rule in Part 3 looks broken.
- A payout failed with "couldn't tell whether Stripe sent it".
- There's money in Stripe that the app doesn't explain, such as an unknown
  refund or a transfer with no payout behind it.
- A chargeback was won and the provider needs paying back.
- A client or provider is shown an amount that disagrees with Stripe.

---

## Part 5 — Engineering reference

### 5.1 Architecture

- **Stripe Connect, "separate charges and transfers".** The client's payment
  is a PaymentIntent on **CERVICED's** Stripe account (`capture_method:
  manual`, captured in `finalize-payment-intent`). Provider shares are moved
  later with **Transfers** (`source_transaction` = the charge) to the
  provider's connected account.
- **Connected accounts:** Express-dashboard recipient accounts, country GB,
  created with Accounts v2 (`_shared/createConnectedAccount.ts`).
  `providers.stripe_payouts_enabled` gates checkout and tips.
- **Money is server-owned.** Every money action is a Supabase Edge Function
  or a `SECURITY DEFINER` database function. The app reaches them only
  through the database layer, `src/services/databaseService.ts` and the
  topic files it re-exports from `src/services/database/` (CLAUDE.md).
- **Idempotency everywhere.** Booking payout transfers use the
  `payout_transfer_<id>` key (`cancelpay_transfer_<id>` when a client
  cancellation settles it) and carry `payout_id` in their metadata, which is
  how the job finds a transfer it already sent
  (`_shared/payoutTransfer.ts`). They name **no transfer group**: one charge
  often pays several bookings, Stripe stamps the charge with the first
  transfer's group, and it then refuses any other group from that charge.
  Fee and tip transfers each have their own charge, so they keep
  `fee_payout_<id>` / `tip_payout_<id>` keys and transfer groups. Refunds
  and reversals are keyed on their source. Debts are unique on `source_key`.

### 5.2 Components

**Edge functions**

| Function | Called by | What it does |
|---|---|---|
| `create-payment-intent` | App (checkout) | Re-prices the batch, checks providers are payout-ready, enforces fee consent, creates the PaymentIntent |
| `finalize-payment-intent` | App | Captures; moves bookings `on_hold` → `pending`/`confirmed`; records the payment method. Places each request's card hold; a request's own hold on the sheet isn't captured (section 2.1.1) |
| `settle-held-payment` | DB trigger and cron (service role only) | Takes or releases a request's card hold once it's answered; the sweep also places missed holds and lapses bank checks (section 2.1.1) |
| `request-card-hold` | App (success screen) | Hands the app a hold's bank check and records the result (section 2.1.1) |
| `stripe-webhook` | Stripe (signature-checked, no JWT) | Payment success, refunds, account status, transfers and reversals, disputes (matched to bookings by `_shared/bankDispute.ts` / `disputePlan.ts`), bank payout failures |
| `assign-bank-dispute` | App (admins only) | An admin's pick of which booking(s) a dispute is about: takes back from those providers, then records it (`assign_bank_dispute`) |
| `reconcile-checkouts` | Cron, via `process_stale_checkouts()` (service role only) | Finishes checkouts a payment was started for but nobody settled; cancels payments never completed once the hold is over (and tells the client if the bank had declined one) |
| `release-payouts` | Cron, via `process_due_payouts()` (service role only) | Releases booking, fee and tip payouts; retries; fee pay-request retries and lapses; fee charges stuck at "processing"; support alerts |
| `refund-payment` | Provider, admin, or the server (`refund_booking_async`) | Full and partial refunds; reconciles the payout |
| `apply-cancellation-refund` | App, after a client cancels | Applies the frozen cancellation policy and settles the provider directly |
| `booking-fee` | Provider app | Charges, refunds and cancels late/no-show fees; records a client paying a fee request |
| `booking-tip` | Client app | Starts and records a tip |
| `client-saved-cards` | Client app | Lists, adds and removes saved cards (blocks removal inside a fee window) |
| `create-connect-account` | Provider app | Creates the connected account and onboarding links; refreshes status; reads and sets the bank payout schedule (Stripe Balance Settings), giving the monthly default once |
| `stripe-connect-return` | Stripe onboarding redirect | Returns the provider to the app |
| `money-daily-summary` | Cron (service role only) | The 08:00 UTC email to support@ |
| `send-support-request` | App | Refund request emails, including the payout-on-hold notice |

**Scheduled jobs (pg_cron)**

| Job | Schedule (UTC) | What it does |
|---|---|---|
| `release-due-payouts` | Every 15 min | `process_due_payouts()` → `release-payouts`, only when something is due |
| `expire-cart-holds` | Every minute | Frees unpaid 5-minute slot holds |
| `reconcile-checkouts` | Every 5 min | `process_stale_checkouts()`: marks unpaid checkouts abandoned, and calls `reconcile-checkouts` only when a checkout with a payment on it is still open 3 minutes after it started |
| `expire-stale-pending-bookings` | Every 30 min | Cancels unaccepted bookings (after 24h, or once past the start time) and fully refunds them, or leaves a held one to `settle-request-card-holds` |
| `settle-request-card-holds` | Every 5 min | `process_request_card_holds()`: calls `settle-held-payment` only when a hold needs placing, a bank check has lapsed, or a request has an answer to act on |
| `auto-complete-bookings` | Every 30 min | Marks finished bookings completed (by the booking's UK end time since 13 Nov, `20261113140000`; it was an hour late in summer before), which makes tipping available |
| `money-daily-summary` | 08:00 daily | Triggers the summary email when anything needs attention |
| `refund-request-deadlines` | Hourly at :25 | `process_refund_request_deadlines()`: reminds the provider at 2 days, passes the request to CERVICED at 3 |

**Key database functions and triggers**

| Name | Kind | What it does |
|---|---|---|
| `prepare_checkout` | RPC | Validates the basket and places 5-minute holds. A waitlist item (`waitlist_hold_id`) reuses its held row and caps the checkout at the hold's own end |
| `offer_waitlist_slot`, `invite_next_waitlist_entry`, `end_waitlist_hold`, `expire_waitlist_holds` | Functions / cron (every minute) | Offer a 10-minute waitlist hold; end one that wasn't paid for and offer it on or hand it back to the provider |
| `record_checkout_outcome` | RPC (service role) | Records how a checkout ended without bookings, once (a real outcome can replace `abandoned`), and tells the client unless nothing was taken |
| `notify_client_payment_received` | Trigger on `checkout_batches` | "Payment received" when a checkout is finalised |
| `apply_checkout_platform_fee` / `calculate_platform_fee` | Trigger / function | The fee in section 1.3 |
| `create_held_payout_on_finalize` | Trigger on `bookings` | Creates the held payout: `amount_paid − service_charge`, released at appointment end + hold days |
| `after_booking_move_held_payout` → `move_held_payout_with_booking` | Trigger on `bookings` | Shifts a held, unclaimed payout when the date or time changes |
| `apply_provider_shortfalls` / `apply_fee_payout_shortfalls` | RPC (service role) | Claim the payout and deduct debts, using the shared `take_provider_shortfalls` |
| `release_provider_shortfalls` / `release_fee_payout_shortfalls` | RPC (service role) | Give deductions back when nothing was sent |
| `after_shortfall_notify_provider`, `after_payout_sent_notify_debt_recovered`, `after_fee_payout_sent_notify_debt_recovered` | Triggers | The two debt notices |
| `request_booking_refund`, `pass_refund_request_to_cerviced`, `close_refund_request_on_refund` | RPCs / trigger | The refund request flow |
| `admin_retry_payout`, `admin_decline_refund_request`, `admin_money_overview`, `admin_bank_disputes`, `is_cerviced_admin` | RPCs (admins) | The admin Money screen |
| `provider_bank_dispute_states` | RPC (providers, own bookings only) | Where a bank dispute on each of the provider's bookings and fees stands, for their payout list (section 2.7). No amount, reason or Stripe ids |
| `record_bank_dispute`, `assign_bank_dispute`, `close_bank_dispute` | RPCs (service role) | Record a dispute with its bookings in one go; record an admin's pick; record the bank's outcome. The last two lock the dispute before any money moves |
| `money_needing_attention`, `process_money_daily_summary` | Functions | The daily email's data, and its trigger |
| `refund_booking_async` | Function | A server-initiated full refund (provider cancel, expiry) |
| `provider_cancel_own_booking` | RPC | A provider declining or cancelling; fires the full refund |

**Stripe webhook events handled:**

- `payment_intent.succeeded` and `payment_intent.amount_capturable_updated`
  (bookings, fee payments, tips)
- `refund.created` and `refund.updated`
- `account.updated`
- `transfer.created`, `transfer.updated` and `transfer.reversed`
- `charge.dispute.created`, `charge.dispute.updated` and
  `charge.dispute.closed`
- `payout.failed`

Every other event is acknowledged and ignored. A handler error returns 500,
so Stripe retries.

### 5.3 Data model and states

| Table | Holds | Statuses |
|---|---|---|
| `checkout_batches` | One checkout: amount due, platform fee, `sheet_amount_pence` (what the payment sheet's payment is for, once requests are held separately), `outcome` (`not_charged`, `refunded` or `abandoned` when it ended without bookings) | `prepared` → `finalised` / `expired` / `cancelled` |
| `request_card_holds` | One card hold per request in a checkout: amount, its PaymentIntent, `on_sheet`, bank-check deadline (section 2.1.1). Server-only | `planned` → (`needs_action`) → `authorised` → `settling` → `captured` / `released`; never placed: `dropped` |
| `bookings` (money columns) | `base_price`, `add_ons_total`, `deposit_amount`, `service_charge` (its share of the fee), `amount_paid`, `remaining_balance`, `payment_type` (`full`/`deposit`), `payment_intent_id`, `payment_method`, `refunded_amount`, `stripe_refund_id`, `late_reschedule_from` (moved inside the cancellation window; cleared by a later provider-proposed move) | `payment_status`: `pending`, `deposit_paid`, `fully_paid`, `refund_pending`, `partially_refunded`, `refunded`, `failed`, `authorised` (a request's payment held on the card), `not_charged` (the hold released) |
| `provider_payouts` | One per paid booking: `gross_amount`, `platform_fee`, `payout_amount`, `deducted_pence`, `release_after`, `release_claimed_at`, `attempt_count`, `failure_cause` | `held` → `transferred` / `cancelled` / `reversed` / `failed` |
| `booking_refunds` | A ledger of every refund (pence, and whether it has been applied to the payout) | — |
| `refund_requests` | Client requests; `passed_automatically` (no reply in 3 days), `provider_reminded_at` | `with_provider` → `under_review` → `refunded` / `declined` (a decline needs a note) |
| `booking_fee_charges` | Late/no-show fees: `kind`, `amount_pence`, `stripe_fee_pence`, `payout_pence`, `deducted_pence`, `release_claimed_at`, dispute fields, pay-request fields | `status`: `processing`, `awaiting_client`, `succeeded`, `failed`, `refunded`. `payout_status`: `pending`, `held`, `transferred`, `cancelled`, `reversed`, `failed` |
| `fee_consent_records` / `fee_terms_versions` | Fee agreements, and the exact wording versions | — |
| `booking_tips` | Tips (£1–£500) | `pending`, `succeeded`, `failed`, `refunded`; payouts work like fee payouts |
| `provider_shortfalls` | Debts: `amount_pence`, `recovered_pence`, `source` (`refund`, `cancellation`, `fee_refund`, `bank_dispute`) | Open while `recovered_pence < amount_pence`; `settled_at` is set when paid off |
| `provider_shortfall_recoveries` | Each deduction: the debt plus exactly one of `payout_id` / `fee_charge_id` | — |
| `payment_disputes` | One per bank dispute: amount, reason, Stripe's status, how its bookings were chosen (`attribution`: `single_booking`, `amount`, `whole_charge`, `needs_admin`, `admin`) | `outcome` `won`/`lost` once closed |
| `payment_dispute_bookings` | The bookings a dispute covers: `role` `disputed` (money taken back) or `frozen` (waiting for an admin), `taken_back_at`, and what was paid back after a win | — |
| `client_stripe_customers` | Client ↔ Stripe Customer (service role only) | — |
| `admin_users` / `admin_actions` | Admins, and an append-only log of their actions (`retry_payout`, `approve_refund`, `decline_refund_request`, `create_account`, `assign_bank_dispute`) | — |

### 5.4 Money notifications

| Type | To | When |
|---|---|---|
| `payment_success` | Client | Payment taken. On Stripe checkouts, from the trigger on `checkout_batches` |
| `payment_not_completed` | Client | The card was approved but the checkout didn't book: cancelled before it was taken, or refunded |
| `cancellation_settled` | Both | A late cancellation kept money |
| `payment_refunded` | Client | Any refund on a booking, whoever made it, unless `cancellation_settled` or `refund_request_updated` already gave the amount (live since 3 November, migration `20261102200000`) |
| `refund_requested` / `refund_request_updated` | Provider / both | A refund request was opened, or has a day left (provider) / moved on, including to CERVICED after 3 days with no reply (both) |
| `fee_charged`, `fee_disputed`, `fee_dispute_resolved` | Client / provider | The late/no-show fee lifecycle |
| `fee_payment_requested`, `fee_paid_by_client`, `fee_payment_lapsed` | Client / provider | The card couldn't pay a fee |
| `payout_failed` | Provider | The first failed transfer caused by their Stripe account |
| `payout_debt_recorded`, `payout_debt_recovered` | Provider | A debt was recorded / paid down. **Always pushed**; the provider can't mute it |

Adding a notification type touches four places, including the database CHECK
constraint (auto-memory `new-notification-type-is-four-places`). Rebuild that
constraint **from the live list**, never from a copied one.

### 5.5 Configuration

| Setting | Where | Value now |
|---|---|---|
| `STRIPE_SECRET_KEY` | Edge Function secrets | **Test** key |
| `STRIPE_WEBHOOK_SECRET` | Edge Function secrets | The platform endpoint's secret |
| `STRIPE_CONNECT_WEBHOOK_SECRET` | Edge Function secrets | Set 1 November: signs the "Connected accounts" webhook destination (`account.updated`, `payout.failed`) |
| `RESEND_API_KEY` | Edge Function secrets | Sends email (alerts, summaries, receipts) |
| `service_role_key` | Supabase Vault | Lets cron call the functions |
| `STRIPE_CONNECT_PAYOUTS_ENABLED` | `src/constants/featureFlags.ts` | `true` (build-time) |
| Support address | `_shared/supportAlert.ts` | support@cerviced.co |

### 5.6 Changing money logic safely

1. **Branch** off `main`, one unit of work per branch (CLAUDE.md).
2. **Write the change and update this handbook** in the same PR.
3. **Test:** run `npx tsc --noEmit` and `npm test`. Put pure money maths in
   `supabase/functions/_shared/*Plan.ts`-style files so jest can test it.
4. **Review:** run the security review agent on anything that moves money,
   and the legal flagger on anything clients or providers read about money.
5. **Migrations:** check `supabase/MIGRATION_OWNER.md`. Number your
   migration above the live `max(version)` **and** above any unapplied
   migration in an open PR. Apply after review, verify with read-only
   queries, and record it in `MIGRATION_OWNER.md`.
6. **Deploy** edge functions from `main` after merging, and only after
   comparing the live version with `main`. Deploying an older branch can
   silently remove someone else's live change.
7. **Test in Stripe test mode** (`docs/STRIPE_TESTING.md`) through every path
   you touched.

---

## Part 6 — Known gaps, risks and launch blockers

Ranked, most important first.

| # | Gap | Impact | Next step |
|---|---|---|---|
| 1 | **Stripe is in test mode.** No real money has moved | Launch blocker | Switch one project to live keys (PRE-LAUNCH-TODO §24), after the items below |
| 2 | **Only one admin** (the owner, added 31 October) | If they're away, nobody can retry payouts or answer refund requests | Add a second admin before launch (runbook R10) |
| 3 | **Legal flag:** the provider Terms on cerviced.co still describe a "payout period" the provider chooses (how long CERVICED holds their share). Since 10 November CERVICED always holds 24 hours and the provider chooses their Stripe bank schedule instead; nobody has reworded the Terms | The Terms don't match what happens | The user decides the wording, then a solicitor checks it (LEGAL-COMPLIANCE-NOTES) |
| 4 | **Legal flag:** the late-cancel charge (the whole deposit, or up to half the price) now also follows a late reschedule, and the 3-day and 5-working-day refund promises are new. None of this has been lawyer-reviewed | The charge could be challenged as unfair under consumer law | Ask a solicitor before live money (LEGAL-COMPLIANCE-NOTES) |
| 5 | **Chargeback responses are manual.** A won dispute pays the provider back automatically, except a part that became a debt | A missed deadline loses money; a debt from a won dispute needs cancelling by hand | Runbook R6 |
| 6 | **A provider can only pay back a debt from future earnings** | Debts from providers who stop working are never recovered | Decided 29 October; revisit if losses appear |
| 7 | **Tip chargebacks land on CERVICED** | Small losses | Decide whether to take a lost tip dispute back from the provider |
| 8 | No written refund policy for admins deciding requests | Inconsistent decisions | Write one (Legal flag) |
| 9 | `users.stripe_customer_id` and its two guard triggers are unused | Dead schema | Drop them in a migration |
| 10 | Fee agreement records are kept six years, but nothing deletes them afterwards | Data retention | Add a purge job before 2032 |
| 11 | Edge functions aren't type-checked with Deno in CI | Type errors in money code can reach review | Add `deno check` to CI |
| 12 | **The cancel window can disagree with the written policy.** `cancel_notice_hours()` uses `providers.cancellation_notice_hours` first and the policy's `cancelNotice` only when the column is empty. On 13 November four live providers had them disagree (Nails Studio and Uniquely Aesthetics 24h vs 48h written, Daminkfinesse 48h vs 24h, CuratedByCilva 24h vs 12h) | A client can be judged by a window different from the one they were shown | Find which editor writes only one of them, then make one the source |
| 13 | **Full membership promises free months nobody is billed after.** Link-only pros who become full members see "2 months free" (`src/constants/fullMembership.ts`); the £25.99 monthly price was taken off every screen on 6 November while pricing is finalised, and no billing exists. `providers.full_member_since` records the switch and `full_member_free_from` the day they went live again, which is when the free months start (decided 2 November) | Providers will expect the free months honoured from that date | Build billing from those columns, with the Terms change (LEGAL-COMPLIANCE-NOTES §16 item 4) |
| 14 | **Waitlist checkout has never run end to end.** No waitlist offer has ever been sent in production, and the new pay-at-confirm path hasn't been tried in Stripe test mode | A broken step would only show as nobody being offered a slot | Rehearse it in test mode after the migration (hold, pay, decline, time running out, Auto-fill on and off) |
| 15 | **Website booking is on (29 November 2026) without an end-to-end live rehearsal.** A card request was tested in dev on 25 November; Apple Pay on the web needs cerviced.co added under Payment method domains in LIVE mode. The legal gaps in LEGAL-COMPLIANCE-NOTES §30 are open: the owner chose to switch it on before resolving them | A broken step shows only to real visitors | Book a small real payment on the site and refund it; add the live Apple Pay domain; take §30 to a solicitor |

---

## Part 7 — Decision log

Why things are the way they are. Add a row whenever a money decision is made.

| Date (2026) | Decision | Why |
|---|---|---|
| 29 Sep | Stripe Connect with separate charges and transfers, and Express accounts | CERVICED holds the funds and controls payout timing |
| 29 Sep | Full refunds return CERVICED's fee; partial refunds keep it | Keeping the fee on a full refund was judged likely unlawful in the UK |
| 14 Nov | Every request has its own card hold, taken the moment its provider accepts; instant bookings in the same basket are charged at checkout; a withdrawn request is never charged; PayPal only without requests; 30 minutes to confirm a bank check (replaces the unapplied 12 November one-hold-per-checkout design) | A declined request no longer waits 5–10 working days for a refund of money that should never have left, and no request waits on another's answer |
| 3 Oct | Client cancellations follow the provider's frozen policy: no charge, keep the deposit, or keep the full price (changed 1 November) | Predictable for both sides; a client is never charged more than they paid |
| 12–13 Oct | Late/no-show fees: in-app, 50% cap, 24-hour window, no CERVICED cut | Protects providers without CERVICED profiting from penalties |
| 13 Oct | Fee disputes go to the provider, not CERVICED | CERVICED doesn't judge fees |
| 18 Oct | Providers choose payout timing: 24 hours, or 3, 7, 14 or 30 days | Provider control; the 24-hour minimum protects against early refunds |
| 18 Oct | A payout is held while a refund request is open | A refund can then come out of money CERVICED still has |
| 18 Oct | A provider who can't cover a reversal owes it from future payouts | Keeps the books whole without charging the provider directly |
| 19 Oct | Fee agreement records are kept six years, including after account deletion | Evidence for disputes and claims |
| 13 Nov | Promo codes are funded by the provider and the fee is charged on the discounted price | It is the provider's promotion; the cart already showed the fee on the discounted total |
| 13 Nov | Card checkouts freeze the provider's live policy and refuse when it differs from what the cart showed | Refunds were using the provider's current policy for every card booking; binding a client to terms changed after they added the service would be unfair |
| 19 Oct | A fee the card can't pay becomes a 7-day payment request, with up to 3 automatic retries on declines | A fair chance to pay before it lapses |
| 19 Oct | A saved card can't be removed until 24 hours after its appointment | It may be needed for a fee |
| 21 Oct | Failed payouts are retried after about 1, 2 and 4 days, then wait for a person | Most failures are temporary |
| 21 Oct | Tips are real money. The provider gets 100%, CERVICED pays the card fee, tipping closes 48 hours after the appointment, tips are non-refundable | A tip is a gift to the provider; CERVICED shouldn't profit from it or shrink it |
| 22 Oct | A moved booking moves its payout, earlier or later | Never pay before the work is done |
| 25 Oct | Asking to reschedule once the cancellation window has started keeps the late-cancel rule on the booking. Only the client's own request counts; a provider-started move never does | Closes a loophole without punishing anyone who reschedules in good time |
| 31 Oct | The reschedule rule covers only bookings made after it went live, and a later move the provider proposes clears it | Older bookings were agreed under the old Terms; a date the provider chose is a fresh start |
| 29 Oct | Provider debts: tell them, then take it from future payouts, including fee payouts. No pay-back button | Simple, transparent, and uses what's already built |
| 31 Oct | A provider has 3 days to answer a refund request, with a reminder after 2; then it goes to CERVICED, which aims to decide within 5 working days | The client isn't left waiting and the payout isn't held indefinitely |
| 5 Nov | Add-ons belong to the provider, not one service: one price everywhere, optional extra time, can be paused. Bookings keep the name and price paid | Providers retyped the same add-on per service, and a price change meant editing every copy |
| 1 Nov | A provider can never keep the full price on a late cancellation: the whole deposit if the client paid a deposit, half the service price if they paid in full. "Full charge" became "Half the price", and existing bookings follow it too | The user's rule: based on what was paid in the app, in line with the 50% cap on late and no-show fees |
| 13 Nov | The no-show action Custom (a typed £ fee) is replaced by **Half the price**: on a deposit-only booking the provider keeps the deposit and may charge the rest up to half the price after marking the no-show. Paid in full: nothing more. Saved Custom fees became Half (one live provider, £25). Live since 16 November (`20261113200000_no_show_half`); the app part needs a new build; no edge function changes | The user's call: the same rule as a late cancellation, no typed amounts. **Not lawyer-reviewed** |
| 13 Nov | Custom on a late cancellation is replaced by one **Half the price** option. A client who paid only a deposit and cancels late under it keeps losing the deposit, and the provider may also charge their saved card the rest up to half the price, from the booking, within 24 hours of the appointment's end. Agreed in its own tick box at checkout. Clients can also be held to moving a booking within the same calendar month. Not live until migration `20261113160000_late_cancel_half_top_up` is applied, `booking-fee`, `apply-cancellation-refund`, `create-payment-intent` and `client-saved-cards` are deployed, and a new app build ships | The user's call: providers wanted half of the price, not just a small deposit, when a deposit-only client cancels late. **Not lawyer-reviewed** |
| 2 Nov | "Half the price" on a late cancellation becomes Custom: the provider sets a £ amount, and the server caps what they keep at half the service price, and at the deposit if that's all that was paid. Providers who saved "half" keep it until they enter an amount. Not live until `apply-cancellation-refund` is deployed from main, which must happen before an app build carrying this ships. The no-show fee is now set by a Custom no-show action, and the grace period sits in a new Late section | Providers choose their own charge, and a client still never loses more than half |
| 1 Nov | Receipts end with just Paid (what left the card, fee included) and Due at Appointment. No combined receipt for a multi-booking checkout | Simple, and Paid matches the bank statement |
| 8 Nov | A paid deposit gets its own "Deposit paid" line on the client's receipt (booking details, PDF, confirmation email), under Total beside "Paid (incl. fee)". It's part of the price, so Total, Paid and Due don't change. (First built above Total; moved the same day because it read as an addition) | The client wanted to see the deposit amount itself, not only the Paid figure that includes the fee |
| 1 Nov | The fee becomes 5% of what's charged + 40p (£1.99–£24.99), deposits count as the deposit, shared across every booking in the checkout; PayPal only up to £600; the fee is refunded Uber-style (already how refunds worked) | The flat £1.99/£3.99/£5.99 tiers lost money on larger bookings and on most PayPal payments over £50 |
| 2 Nov | Link-only pros can become full members themselves. The app shows £25.99 a month with 2 months free, counted from the day they go live again, but charges nothing until pricing is final | Lets demand from client nudges turn into full providers now, without building billing first |
| 6 Nov | The £25.99 monthly price comes off every full-membership screen; only "2 months free" stays | Pricing isn't final, so the app shouldn't name a number yet |
| 2 Nov | A provider has 24 hours, not 48, to answer a booking request. Still fully refunded if they don't | The user's call, 2 November 2026 |
| 25 Nov | A request's email says "Request sent" and that the amount is held on the card, not taken, and only charged if accepted. "Booking confirmed" goes out when the provider accepts (`20261125100000`) | It said "Booking confirmed" for a booking that wasn't, and a website client has only the email |
| 25 Nov | A request the provider declines, or that expires unanswered, is emailed "Request declined" (no answer counts as declined), saying the hold was released and nothing taken (or, for an older charged request, that it's refunded in full) (`20261125110000`) | A website client has no notifications and was told "we'll email you again" |
| 3 Nov | Providers can require a non-refundable deposit: kept whenever the client cancels, frozen per booking, still refunded if the provider cancels, declines or doesn't answer. CERVICED refunds its fee when the deposit is the only thing kept | The user's call (2 and 3 Nov), including not waiting for a solicitor. **Not lawyer-reviewed** |
| 10 Nov | A waitlist slot is paid for at checkout like any booking: 15-minute hold, the clock keeps running while paying, missing it or passing takes the client off that waitlist. "Offer automatically" rolls a lapsed slot to the next person; off, it opens to everyone and the provider can offer it. A provider's own offer is a hold too | Confirming used to book with £0 paid: no deposit, fee, saved card or policy agreement. The user's call, 10 November 2026 |
| 18 Nov | Waitlist **Auto** decides the first hold as well as the roll-on: with it off, a freed slot goes back to the provider to offer. Holds are 10 minutes, not 15. Closing when full works with the waitlist on, and the waitlist alone gets a slot freed while closed | The owner's call, 18 November 2026: "Enable waitlist" is the manual waitlist and Auto the automatic hold |
| 24 Nov | A held waitlist slot is paid for on its own ticket: Confirm & pay opens the payment sheet there instead of sending the client to the Cart. Same checkout, same agreement, same Stripe sheet; only where it opens changes | The user's call, 24 November 2026 (idea A's ticket with idea B's checkout) |
| 24 Nov (later) | Undone: Confirm & pay on the ticket goes to the Cart and checks out like any booking. The ticket opens from the client's "2nd in line" chip on the provider's page as well as from Bookings | The user's call, 24 November 2026: "it should use cart like normal to checkout" |
| Standing | Off-app payments are never tracked | A liability boundary (Terms, "Deposits & Remaining Balances") |
| Standing | CERVICED's fee is never taken from the provider and never shown to them | Clear, simple provider earnings |
| 10 Nov | Booking payout transfers stop naming a transfer group and are found by their `payout_id` metadata instead. Fix only: no change to who is paid what or when. On branch `fix/payout-transfer-group` until merged and `release-payouts` + `apply-cancellation-refund` are deployed | Every payout after the first from a multi-booking checkout was refused by Stripe, so those providers were never paid |
| 10 Nov | Providers choose how often Stripe pays their bank (daily, weekly or monthly), not how long CERVICED holds their money. The release hold is fixed at 24 hours, and everyone starts on monthly, the 1st. Not live until migration `20261111100000_payout_bank_schedule` is applied, `create-connect-account` is deployed, and a new app build ships | Day counts were read as "when the bank gets paid", and a long CERVICED hold was an unreviewed legal risk. Money waiting in the provider's Stripe balance can still cover refunds |
| 12 Nov | One payout's Stripe check failing no longer stops the payout job; it becomes a failed try on the usual schedule. A checkout whose payment Stripe doesn't have is closed as abandoned and support is told | One bad payout could otherwise hold up every provider's payout indefinitely, and the September test checkout had errored every 5 minutes since |
| 12 Nov | Deleting an account or profile waits until no money on it is still moving (`account_deletion_blockers`); the 30-day job re-checks and deletes each account on its own. Live since 12 November (migration `20261112110000_account_deletion_waits_for_money`) | Deleting used to erase held payouts, open refund requests and debts with nothing paid, refunded or recovered, and one tipped client made every deletion in a run fail |
| 12 Nov | A cancelled booking whose refund never went out is sent again (`process_unsent_refunds`, every 10 minutes: 5 tries, then daily) and listed in support's daily email after an hour. Live since 12 November (migration `20261112120000_retry_unsent_refunds`; `apply-cancellation-refund`, `refund-payment` and `money-daily-summary` deployed) | Every refund after a cancel was a single unchecked call: if it failed, the client's money stayed taken and nothing noticed |
| 13 Nov | A provider can't offer new times once an appointment has started, and a client can't decline a cancel-if-declined offer after the start. Each side is told to message the other. Live since 13 November (migration `20261113170000`); the in-app note needs a new build | A "cancel if declined" offer was a side door to the full refund that a provider cancel after the start is refused |
| 13 Nov | A provider's written cancellation notice always says the window actually applied; the database rewrites the text from the window, never the reverse. Daminkfinesse (24h → 48h), Nails Studio (48h → 24h) and CuratedByCilva (12h → 24h) were corrected; no window applied changed. Live since 13 November (migration `20261113180000`) | Clients saw one notice on the profile and another on their booking page |
| 13 Nov | Refund requests close at the end of the fifth UK day after the appointment day, for bookings made from then on, for every reason; complaints stay open | Gives clients time to notice a problem while letting a booking's money settle; older bookings keep the terms they were booked under; the owner's rule |
| 26 Nov | A client booking can only be made by paying for it. The practice card form is gone from the app, and the old `hold_cart_booking_slots` / `claim_cart_booking_slots` / `release_cart_booking_slots` functions are dropped. Not live until migration `20261126120000_checkout_only_through_payment` is applied | The claim function wrote whatever the caller sent as the payment, and any signed-in user could call it, so a booking could be made and shown as paid with no money taken |
| 26 Nov | A price the provider changed after the service went in the cart is charged at the new price, and the payment sheet says so before the client pays ("You'll pay £new, not £old") | The user's call ("update the price and carry on"); the client was charged the new price before, with no word that it had changed |
| 26 Nov | When Cerviced declines a "The provider didn't turn up" refund request, the provider is paid their held payout. The booking stays a provider no-show rather than becoming Completed. Live since 26 November (`release-payouts` v27) | Cerviced has decided the provider turned up, so the money is theirs; it used to stay with Cerviced. Marking it Completed would have sent the client a review prompt, points and reminders right after their claim was turned down (the owner's call) |
| 26 Nov | A fee charge left at "processing" when charging stopped part-way is settled by `release-payouts` after 15 minutes, as Stripe says: recorded and the client told if taken, cancelled and the provider told if not | A stuck row blocked every other fee on the visit, and a charge Stripe had taken could never be recorded, paid out or refunded in the app |
| 26 Nov | After the start time a client can't cancel in the app; on the day they can report that the provider didn't turn up instead, and for a booking paid in the app that opens a refund request ("The provider didn't turn up") for the provider to answer like any other | The owner's call. A client whose provider never came used to cancel and pay the late-cancel charge, and the report itself stopped the payout but refunded nobody until they found the separate refund request |
| 15 Nov | A bank dispute takes money back only from the provider(s) whose booking it's about, matched by amount; when the amount fits no booking, or more than one way, an admin picks and nothing is taken back until then. A won dispute pays the provider back automatically | One payment can pay several providers, and taking from all of them punished providers the client had no complaint about. An admin picking was chosen over splitting the cost across everyone on the payment, which would still charge providers the client had no complaint about |
| 16 Nov | Bank disputes live. CERVICED stays in the middle because it charges the card (one payment per basket); paying each provider directly was considered and not chosen. An unclear dispute stays an admin pick, not an automatic split by share. Providers see "Paid back · dispute won" and the other dispute lines. Provider Terms §9 explains it all; no 15-day notice while the provider base is being built | Keeps the one-checkout basket; the bank decides and the provider whose booking it was carries the cost |

---

*This replaces the 3 October 2026 PDF snapshot and earlier versions of this
file. Testing steps are in `docs/STRIPE_TESTING.md`, legal gaps in
`LEGAL-COMPLIANCE-NOTES.md`, and launch tasks in `PRE-LAUNCH-TODO.md`.*
