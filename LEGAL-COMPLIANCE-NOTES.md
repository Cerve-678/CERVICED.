# Legal & Compliance Notes — NOT LEGAL ADVICE

Written by Claude at the user's request, from reading the codebase. This is a
punch-list of gaps and risk areas to raise with an actual solicitor/lawyer
before launch or at the next review — not a legal opinion, not a substitute
for one, and not something to treat as "handled" just because it's written
down. Update this file as items get resolved or reviewed; don't let it go
stale into a false sense of completeness.

Business context as understood from the code: **Cerviced Ltd**, UK-based
(£ pricing), a two-sided marketplace app connecting clients with independent
beauty/wellness providers. Some data collected is health-adjacent.

**2026-11-03: the in-app Terms screen is gone.** Every Terms link in the app
(sign-in, settings, Help Centre, checkout, a provider agreeing at publish or in
Policies, the Terms-changed notice) now opens `cerviced.co/legal`, built from
`waitlist/legal/index.html`. That page is the only copy of the Terms. The
mentions of `TermsScreen` below describe the old in-app text and are kept as
history. The in-app Privacy Policy in About (`AboutScreen.tsx`) is still
separate from the website's and still says privacy@cerviced.app.

---

## 1. Missing Privacy Policy

There's a Terms & Conditions screen (`src/screens/TermsScreen.tsx`) but no
Privacy Policy screen anywhere in `src/screens/`. A UK-facing app processing
personal data — and especially the health-adjacent data below — needs a
Privacy Policy covering: what's collected, lawful basis for processing,
retention periods, which third parties process data on the app's behalf
(Supabase, Sentry, push notification delivery, any AI chat provider, payment
processor once real payments exist), international data transfers if any of
those process outside the UK/EEA, and how a user exercises access/erasure
rights. UK GDPR requires this regardless of app size.

## 2. Health-adjacent data may be "special category" data

The `services` schema includes `is_pregnancy_safe`, `patch_test_required`,
`contraindications`, `min_age`, and `aftercare_notes`, and client intake forms
likely capture some of this about the *client* (allergies, pregnancy status,
skin conditions). Under UK GDPR Article 9, health data is a special category
requiring an explicit lawful basis (typically explicit consent) beyond what's
needed for ordinary personal data. Worth confirming with counsel whether the
current intake-form consent flow meets that bar, and whether it needs its own
explicit opt-in separate from general Terms acceptance.

**2026-08-17 update**: added a checkout-time acknowledgement for
`patch_test_required`/`is_pregnancy_safe` (see
`supabase/migrations/20260817085443_safety_acknowledgement_checkout.sql` —
`bookings.safety_ack_required`/`safety_ack_at`, enforced server-side in
`prepare_checkout` and `provider_create_manual_booking`, surfaced client-side
folded into `CartScreen.tsx`'s existing Terms checkbox and as its own
checkbox on the provider's `AddBookingScreen.tsx`). Deliberately framed as
relaying the *provider's* stated requirement, not a CERVICED safety
determination — not a hard block on booking. This makes the gap above
*more* pressing, not less: there is now a new client-identity-linked record
(timestamp + which flags were active) with **no corresponding Terms/Privacy
language describing it exists yet** — same missing-Privacy-Policy problem as
item 1, now with a concretely-shipped feature sitting on top of it. `min_age`
was deliberately excluded from this pass (see the migration's own comment) —
it can be a statutory minimum (item 5) and needs a DOB-verified mechanism,
not a soft acknowledgement checkbox; folding it into this same pattern would
be the wrong legal posture.

**2026-08-21 correction — the 2026-08-17 update above overstated what is
live.** The safety-acknowledgement gate it describes was only ever in
`prepare_checkout`, which is reachable only when `USE_STRIPE_PAYMENTS` is on
— and `EXPO_PUBLIC_STRIPE_PAYMENTS_ENABLED` is set in no `.env` file and no
`eas.json` profile, so it is **off in every build**. Real bookings went
through `hold_cart_booking_slots` -> `claim_cart_booking_slots`, neither of
which referenced `safety_ack_required`/`safety_ack_at` at all. Three live
bookings exist against a service the provider flagged **not pregnancy-safe**
with `safety_ack_required = false` and `safety_ack_at` NULL: nothing rejected
them and nothing recorded that anyone was shown the flag. All affected rows
are the developer's own test accounts (confirmed 2026-08-21), so no real
person's record is involved — but the enforcement described above should not
have been read as live, and this file said it was.

Separately, `bookings.policy_accepted_at` — the record that a client agreed
to CERVICED's Terms and the provider's cancellation policy — was NULL on 45
of 59 live bookings, carried the *previous* checkout attempt's timestamp on a
retry, and on 4 rows sat NULL beside a populated `policy_snapshot` (which
reads as "consent on file" to anything checking only for a snapshot). Cause:
the app stamped the live cart items but booked from a snapshot captured
before the stamp.

Both are closed by
`supabase/migrations/20260827115930_consent_recorded_before_payment.sql`,
which moves both records server-side into `hold_cart_booking_slots` — the
last step before the client is charged. The database now derives *whether* an
acknowledgement is required from the service row rather than trusting the
payload, refuses the batch without the client's acknowledgement, and stamps
*when* consent happened from its own clock. A client-supplied consent
timestamp is no longer representable.

**Still open**: `prepare_checkout` (Stripe path) records the safety
acknowledgement but still writes no `policy_accepted_at`. Harmless while that
path is unreachable; it must be closed before `USE_STRIPE_PAYMENTS` is turned
on, or the consent-record gap returns on the path that handles real money.

**Not done, on purpose**: the pre-fix rows were left as they are. Backfilling
a `policy_accepted_at` would assert that a client agreed at a time nobody can
evidence — fabricating a consent record, which is a worse position than an
honest NULL. Left for a lawyer to direct if it ever matters.

**2026-08-18 update — three non-agreeing definitions of "unset"**: Becca can
now report these flags conversationally (`provider.safety` in
`src/services/becca/capabilities/client.ts`). Building it surfaced that the
codebase has **three different conventions for what an unset
`is_pregnancy_safe` means**, with no single source of truth:

| Where | Test | Unset (`null`) treated as |
|---|---|---|
| `ProviderProfileScreen.tsx` (display) | `!service.isPregnancySafe` | **Not safe** — renders the warning |
| `databaseService.ts` (checkout gate) | `is_pregnancy_safe !== false` | **Safe** — no acknowledgement required |
| Becca `provider.safety` | `=== false` / `== null` handled separately | **Unknown** — states it as not recorded |

These disagree on the most common real-world state, since the field is opt-in
and a provider may simply never touch it. The checkout gate is the one worth
scrutiny: it treats "never filled in" as safe and collects no acknowledgement,
which is the most permissive of the three and the only one attached to a
booking record. Becca's posture (a blank is neither a yes nor a no — ask the
provider) was chosen deliberately after a legal-flagger review flagged that
omitting an unset field from an otherwise-populated safety answer reads as
reassurance-by-silence. **Worth deciding one convention and applying it in all
three places** — not something to resolve unilaterally, since "unset = safe"
vs "unset = unknown" is a liability posture, not a coding-style choice.

Also from that review: Becca relays provider-authored `contraindications` free
text verbatim, exactly as `ProviderProfileScreen.tsx` already does. Not a new
exposure channel, but an AI assistant answering a direct question carries
different implied authority than a profile page a user reads passively — worth
raising with counsel if the assistant's framing is ever questioned.

## 3. Payment flow is not production-ready

`CartScreen.tsx`'s `PaymentModal` collects raw card number/expiry/CVC directly
into component state via a custom form — this is not a PCI-DSS-compliant flow
(card data should be tokenized by a processor like Stripe/Adyen and never
touch app-controlled state in the clear). (Update 21 Oct 2026: bookings,
PayPal and tips now go through Stripe in test mode — Stripe's CardForm /
PaymentSheet, no raw card fields in app state. Tips became a real Stripe card
payment on 21 Oct, see docs/PAYMENTS_AND_LOGIC.md §6a. Tips are non-refundable,
go to the provider in full (CERVICED covers the card fee) and can only be
left for 48 hours after the appointment (user decisions 21 Oct; Terms §9,
§31 and the tip sheet say so). Open on tips: no
chargeback path exists for one, and §31's "money reversed after you've been
paid is taken back" isn't true for tips yet. Update 26 Nov 2026: the
practice card form is deleted from the app, and the hold/claim functions it
booked through are dropped from the database (migration
`20261126120000_checkout_only_through_payment`), so a client booking can
only be made by paying through Stripe. The original wording below predates all of that.) Before
this handles real transactions: integrate a proper
processor, remove raw card-field collection from app state entirely, and make
sure marketing/T&Cs copy doesn't imply a payment guarantee that isn't real yet.

## 4. Deposit / remaining-balance boundary (addressed, keep it that way)

Terms & Conditions now states (`TermsScreen.tsx`, "Deposits & Remaining
Balances") that any balance remaining after a deposit is settled directly
between client and provider — Cerviced doesn't collect, verify, or mediate
it. The in-app "mark balance collected" feature was removed for the same
reason (see `src/screens/ProviderBookingDetailScreen.tsx` history). Keep this
consistent: don't reintroduce any UI/notification that implies the app
verifies or guarantees that payment.

Two provider reminders that breached exactly this were removed on
2026-08-21: **"Payment Not Collected"** (fired off `payment_status`, which
isn't evidence of whether anyone was actually paid, and offered a "Collect
Payment" action) and **"Appointment Not Started"** (asserted an appointment
hadn't happened because a button hadn't been tapped — a claim the app would
have had to defend in any client/provider dispute). See
`docs/vault/Notifications.md`. The generalised rule: a notification must not
assert a fact the app has no way to verify.

## 5. Age verification and cosmetic-treatment minimum ages

Per `APP_STATE.md`, sign-up enforces 16+ generally. Two separate legal questions
worth checking: (a) whether 16 is an appropriate age for entering a paid
contract via the app under UK law, and (b) whether any service categories
offered (fillers, botulinum toxin / "Botox"-type treatments, tattooing,
piercing) are subject to their own statutory minimum age — e.g. the UK's
Botulinum Toxin and Cosmetic Fillers (Children) Act 2021 restricts those
specific treatments for under-18s regardless of general sign-up age. If any
such categories exist or could be added by providers, age-gating needs to be
enforced per-service, not just at account creation.

## 6. Cancellation/refund policy delegation

T&Cs state cancellation/refund policy is "set by individual providers" with
Cerviced disclaiming liability for disputes. Reasonable as a marketplace
model, but confirm this holds up against UK consumer protection law (Consumer
Rights Act 2015, Consumer Contracts Regulations 2013) — some of those
protections attach to the transaction regardless of what a platform's T&Cs
say, particularly if bookings could be characterized as distance/off-premises
contracts.

**Added 2026-08-20 — the delegation is currently to nothing.** Verified against
the live functions: `cancel_own_booking()` only sets `status='cancelled'`; it
never touches `payment_status`, `amount_paid`, or Stripe, and no refund code
exists anywhere in the app. `refundPolicyNote` is free text on the provider's
profile enforced by nothing, and all 4 live providers had it blank on that date.
So a paying client who cancels currently gets nothing back, no screen says so,
and the provider has no in-app way to issue a refund even if they wanted to.
Deposits are non-refundable purely by omission. This becomes live exposure the
moment Stripe is enabled — see `PRE-LAUNCH-TODO.md` item 1b for the engineering
work and the product/legal decisions it's blocked on.

**Updated 2026-10-02 — notice window no longer blocks cancellation.**
`cancel_own_booking()` used to `RAISE EXCEPTION 'This provider requires % hours
notice to cancel'` inside the provider's notice window, hard-stopping the
cancel. Per user direction that was removed: a client can now always cancel a
pending/confirmed booking, and a late cancel is only recorded against the
`client_provider_reliability` counter (now keyed to the provider's own notice
window, 24h fallback). **The consequence is still nothing the client feels** —
no fee, no deposit forfeit, no refund logic exists.
The intended end-state the user described — "the client gets charged the
cancellation fee if any, or the deposit is held, according to the provider's
set policy; if the provider set free cancellation, it just cancels" — is **NOT
built** and is a distinct, payment-sensitive feature:
- Charging a cancellation fee or forfeiting/holding a deposit is real money
  movement. It must run through the Stripe payment path (currently flag-gated
  off / mid-integration), never the mock flow, and never as an off-app amount
  the app attests to — that is the deliberate liability boundary in CLAUDE.md
  and section 4 above.
- It also needs the product/legal decision on refund rules (this section's
  open UK-consumer-law question) resolved before it ships.
Until then, the app reads the provider's policy only to *display* it and to
*warn* the client they're inside the notice window — it does not act on it
financially.

**Updated 2026-11-02 — late-cancel charge is now a provider-set amount (PR #266, not yet live).**
"Half the price" became a £ amount the provider types, capped by the server at
half the service price, and at the deposit if that's all the client paid.
Questions to raise, not resolved:
- The Terms and legal site still say the most a provider can keep is the deposit
  or half the price. That stays true, but neither mentions a provider-set amount.
- The client sees "£20 kept, at most half the price" on the profile and booking,
  not the exact figure for their own booking before they tick to agree.
- `bookings.policy_snapshot` comes from the client's checkout payload, and
  `apply-cancellation-refund` reads the penalty from it. A tampered snapshot could
  lower or remove a late-cancel charge. This predates the custom amount.

**Added 2026-11-03 — non-refundable deposits (user-directed, PR #261's
replacement on `feat/non-refundable-deposit-v2`).** A provider can require one:
it's kept whenever the client cancels, even well before the notice window.
CERVICED refunds its own fee when the deposit is the only thing kept. The user
chose to ship without a solicitor's review. Still open: whether keeping a
deposit on a cancellation made well in advance is fair under the Consumer
Rights Act 2015 (the amount against the provider's real loss), and whether the
Consumer Contracts Regulations 2013 give a cooling-off right on these bookings
(there is no stated position). Terms clauses 10, 13 and 31 carry wording that
is **not lawyer-reviewed**, and Provider Terms have no re-consent step
(section 10).

## 7. Reviews and user-generated content

T&Cs already prohibit "false reviews" and fraudulent activity (good). Worth
confirming there's a moderation/reporting path for defamatory or abusive
reviews, since marketplace platforms carry some responsibility for
user-generated content moderation under UK online safety expectations.

**Status 2026-11-25 (App Store guideline 1.2):** the path now exists. Report a
message, a review or a person in the app, and block someone from messaging
you (#781). A database language filter refuses slurs and abuse in messages,
reviews, names, descriptions, promotions, Info Packs and announcements
(migration `20261125170000_refuse_blocked_language`; the word list is the
`blocked_terms` table, editable by an admin without a release). Client Terms
§23 and Community Guidelines §8 now state zero tolerance and a **24-hour
review of reports** (wording chosen by the user). Still to raise with
counsel: the 24-hour promise is operational, so support@cerviced.co must be
read daily, weekends included; and photos are not filtered, only reportable.

## 8. Marketing vs transactional notifications

Push notifications (booking confirmations, reminders, promotions) should keep
transactional and marketing consent separate under PECR (Privacy and
Electronic Communications Regulations) — a user should be able to opt out of
promotional pushes without losing booking-critical ones. Worth confirming the
notification preference settings actually separate these.

## 9. Account deletion

Per existing project notes, there's a per-hat deletion flow with a 30-day
grace period and reactivation-on-login, with transactions surviving
pseudonymised. This is a reasonable pattern for GDPR "right to erasure" vs.
legitimate record-keeping (tax/accounting) — flag to counsel for sign-off
rather than re-litigating, since the mechanism already exists.

## 10. Provider Terms acceptance has no versioning/re-consent

As of 2026-08-10, providers must check "I agree to the Terms & Conditions"
during first-time profile setup (`InfoRegScreen.tsx`) before they can publish
— `providers.terms_accepted_at` records when. This closes the previous gap
where nothing recorded a provider ever having seen/agreed to the Terms. Two
things worth flagging to counsel: (a) it's a single undifferentiated checkbox
covering every clause in `TermsScreen.tsx`, including the deposit/remaining-
balance liability language in item 4 above and the age-related questions in
item 5 — no separate opt-in for those; (b) it's asked once, at first publish,
and never again — if the Terms content is later revised, existing providers'
`terms_accepted_at` still points at whatever version they originally saw,
with no re-prompt and no record of *which* version they accepted. Fine for a
v1, but not durable evidence of "accepted the current Terms" once the
document changes.

As of 2026-08-10, clients now have a persisted counterpart too, but scoped
narrower: `bookings.policy_accepted_at`/`policy_snapshot` record when a
client agreed to the specific PROVIDER's cancellation/booking policy at
checkout (`BookingSheet.tsx`/`MultiBookingSheet.tsx`).

**Updated 2026-08-27 — the parenthetical that used to sit here is now wrong.**
It said the general Cerviced Terms checkbox on `CartScreen.tsx` "remains local
UI state only, never persisted". As of migration
`20260827115930_consent_recorded_before_payment` it IS persisted:
`hold_cart_booking_slots()` refuses a hold whose payload lacks
`policy_accepted` and stamps `bookings.policy_accepted_at` from the database
clock, before payment. See item 14 below for what that single checkbox is now
being asked to cover.

Separately, as of 2026-08-26 the PROVIDER's own written T&Cs are frozen onto
the booking too (`policy_snapshot.providerTerms`), so the text a client agreed
to survives the provider editing it afterwards. Previously the "I agree" tick
gated Add to Cart and was then discarded. Same versioning caveat as the provider side:
the snapshot freezes the policy text at booking time (by design — so a
provider can't retroactively change what a client agreed to), but there's no
equivalent record for the general Terms & Conditions on either side. A
`policy`-type intake-form question (`ProviderIntakeFormScreen.tsx`) also now
lets a provider send a client the same policy as a document to read and
sign via the existing typed-name-signature flow — this is a second,
independent acceptance record (a signed intake-form answer/signature) for
providers who want a more explicit paper trail than the checkout checkbox
alone; it wasn't reconciled or deduplicated against `policy_accepted_at`,
since they serve different purposes (implicit checkout consent vs. an
explicit, provider-initiated signed document) — worth flagging to counsel
whether both are needed or whether that's confusing to have two records of
"agreed to the policy" that don't reference each other.

## 11. Accessibility

No specific findings, but a consumer-facing app taking payments should be
checked against WCAG-equivalent accessibility expectations (and the European
Accessibility Act if the user base includes the EU) — screen reader labels,
contrast, tap-target sizing.

## 12. Unanswered requests have no expiry, and no stated deadline

**Raised 2026-08-21.** Verified live: a `booking_reschedule_requests` row has
no deadline and no expiry job — it stays `pending` (waiting on the provider) or
`provider_responded` (waiting on the client) indefinitely. See
[BOOKINGS.md](BOOKINGS.md) §7a for the engineering detail and the rule agreed
but not yet built.

Why it belongs on this list rather than being purely an engineering fix:

- **Nothing in the T&Cs says how long a provider has to respond to anything** —
  not a reschedule request, not a booking request. The 48-hour auto-cancel of
  an unaccepted booking request is enforced in a cron job (`process_expire_
  stale_pending_bookings()`) that no user-facing document mentions. A deadline
  the app enforces but never states is the wrong way round: users should be
  told the rule before it's applied to them, and it should be the same number
  in both places.
- **Provider silence currently penalises the client.** While a request is open
  the client cannot submit another one, the appointment auto-completes on
  schedule regardless (recorded as attended), and the provider's own notice
  window can lapse in the meantime — so a client who asked in good time can end
  up with no reschedule, no refund path, and a "completed" appointment they
  didn't attend. If the intended answer is that the client gets a no-penalty
  cancellation when a provider never responds, that's a consumer-facing promise
  and needs stating in the T&Cs, not just coding.
- **Wording of the expiry notice matters.** The intended message is that the
  provider was unable to meet the request. That's a statement the platform
  makes about a provider, generated automatically from silence — worth a
  lawyer's eye on the phrasing so it reads as "this request expired without a
  response" rather than an assertion about the provider's conduct.
- Interacts with §6 (cancellation/refund delegation): if expiry is going to
  entitle a client to anything, that entitlement lands in the same gap where
  no refund mechanism currently exists.

Decisions needed from you (not to be guessed at): whether expiry entitles the
client to a no-penalty cancellation or refund, and the exact notice wording.
The deadline itself was decided and built 2026-08-26 (`BOOKINGS.md` §7a).

**Update 2026-08-27:** a first-pass factual inventory of every deadline the app
enforces, plus draft clause wording for a lawyer to correct, is in
[LEGAL-DRAFT-RESPONSE-DEADLINES.md](LEGAL-DRAFT-RESPONSE-DEADLINES.md). That
draft was written by an engineer at explicit request and is not reviewed copy —
it exists so the review starts from something concrete.

## 13. The contact addresses in the legal copy don't exist (2026-08-24)

A real support address now exists — `support@cerviced.co` — and the app's
support links point at it. The legal copy does not:

- `src/screens/shared/AboutScreen.tsx:95,97` — the Privacy Policy text names
  `privacy@cerviced.app` twice: once as the address to request the list of
  third-party processors, once as the address for access/correction/erasure
  requests and data exports.
- ~~`src/screens/shared/TermsScreen.tsx:54` — the Terms name
  `legal@cerviced.app` for questions about the terms.~~ Fixed 2026-10-19: the
  Terms now say support@cerviced.co (§19). The Privacy Policy is still open.

`cerviced.app` is not a domain this project controls; the real one is
`cerviced.co`. So both addresses are unreachable. This was left as-is
deliberately on 2026-08-24 rather than silently rewritten, because it's legal
copy — but it should not stay this way:

- A Privacy Policy that names an unreachable contact for data-subject access
  and erasure requests means those requests cannot actually be made, which is
  a UK GDPR problem in itself, on top of §1's missing Privacy Policy screen.
- The decision needed is only whether to point both at `support@cerviced.co`
  (one working inbox) or to create real `privacy@` and `legal@` aliases on
  `cerviced.co`. Either is fine; leaving dead addresses is not.

Separately (not legal, but the same wrong-domain root cause): the booking
receipt in `src/screens/provider/ProviderBookingDetailScreen.tsx:210,1853`
prints `cerviced.app` as the footer on both the HTML and in-app receipt.

---

**Next step:** take this list to an actual lawyer rather than resolving items
by guessing at correct legal language. Items 1–3 look like the highest
priority (no Privacy Policy at all, health data handling, non-compliant
payment collection).

---

## 14. One checkbox answers two different questions, one of them health-adjacent (2026-08-27)

At checkout, `CartScreen.tsx` sends the **same** boolean as both consents:

```ts
{ policyAccepted: agreedToPolicy, safetyAcknowledged: agreedToPolicy }
```

So `bookings.policy_accepted_at` and `bookings.safety_ack_at` always carry the
same value and the same timestamp. Two columns, one fact — they can never
disagree, so the separate safety record evidences nothing the terms record
doesn't already.

The second of those is health-adjacent. `safety_ack_required` is derived
server-side from the service row (patch-test required, or flagged not
pregnancy-safe), and `hold_cart_booking_slots()` correctly refuses to proceed
without an acknowledgement — that part is sound. The question is what the
acknowledgement actually means.

**Three things worth putting to counsel:**

1. **The in-code justification overstates the mechanism.** The comment at
   `CartScreen.tsx` says the box "can't be ticked while it's required and
   unread, so `agreedToPolicy` IS the ack here." There is no read-tracking
   anywhere in the flow. What actually happens is that a safety notice renders
   directly above the checkbox — adjacency, not an unread gate.

2. **The safety detail is not on screen at the moment of acknowledgement.**
   The notice reads "...has flagged safety information for this treatment
   (patch test and/or pregnancy) — **see the service page for details**." The
   client is acknowledging information they are simultaneously being told to
   go and find elsewhere.

3. **No separate opt-in**, same criticism as item 10(a) for providers: a
   single undifferentiated tick covers the Cerviced Terms, the provider's
   cancellation policy, and a treatment-safety acknowledgement that may bear
   on a pregnancy or an allergy.

**Not changed unilaterally** — this is consent design on health-adjacent data,
which is a product/legal call, not an engineering one. The engineering options,
should counsel want them, are (a) a second, separate tick shown only when
`needsSafetyAck`, and (b) rendering the actual flagged detail inline instead of
linking away. Both are small; the decision is not.

## 15. Emergency Booking Policy is a third provider-authored document (2026-08-28)

On 2026-08-28 the provider's single client-facing "Terms & Conditions" was split
into two: the T&Cs (the `is_terms` intake form, still the add-to-basket gate,
unchanged), and a new **Emergency Booking Policy** — a free-text
`emergencyBookingPolicy` key on `providers.booking_policies`, authored on
`PoliciesScreen`, that `EmergencyBookingPrompt` sends the client to read before
requesting an out-of-hours / blocked-date / short-notice / beyond-window time.
The whole emergency-request feature is currently gated **off**
(`EMERGENCY_BOOKINGS_ENABLED = false`), so none of the below is live exposure —
they are re-enable blockers.

1. **Snapshot exists but is inert.** `buildPolicySnapshot()` already spreads the
   whole `booking_policies` blob into `policy_snapshot`, so the emergency
   policy's value at checkout *is* frozen — but nothing reads it back
   (`readProviderTermsSnapshot` only pulls `providerTerms`, added 2026-08-26 per
   item 10) and `bookings.emergency_ack_at` is a bare timestamp with no
   reference to which text the client saw. A provider rewriting the policy after
   acknowledgement leaves no surfaced record of the prior version.
2. **Free text, single boolean.** It is the "text box nobody signs" pattern
   that the T&Cs deliberately avoid by being a `policy`-type form
   (per-question, timestamped). The emergency acknowledgement folds into
   `EmergencyBookingPrompt`'s one tick, which also covers "I understand this is
   out-of-hours" — same undifferentiated-tick criticism as items 10(a) and 14.
3. **No Cerviced Terms language.** `TermsScreen` says nothing about out-of-hours
   times being *requests* a provider can decline, or what happens to a payment
   taken when a request is declined or goes unanswered — ties into items 6 and
   12 (no refund path).
4. The `PoliciesScreen` placeholder was scrubbed of its original surcharge /
   message-only-confirmation example, which would have coached providers into an
   undisclosed off-app money term (item 4). Keep it non-monetary; the emergency
   surcharge question is parked in `FUTURE_LOGIC.md`.

**Not changed unilaterally** — consent design and Terms wording are product/legal
calls. Flagging for the re-enable checklist, not resolving.

## 16. Link-only providers: off-platform bookings and a planned subscription (2026-10-10)

See `docs/vault/Link-Only Providers.md`. Raised, not resolved:

1. **Off-platform booking.** Tapping Book sends a client to the provider's own
   booking site (opened inside the app). The booking, payment, cancellation and
   data handling all happen under that site's terms, not ours. Covered in
   `TermsScreen` clause 12 since 2026-10-19 (§19).
2. **Client-entered "booked elsewhere" entries.** The client's Upcoming list
   will hold appointments CERVICED never saw. The copy is deliberately framed as
   the client's own note ("we just keep track of them") — keep it that way so
   the app never appears to confirm or vouch for an external booking (same
   boundary as item 4).
3. **Planned £5.99/month subscription with a free trial** (calendar sync +
   in-app messages). Free for now; before it is switched on it needs Terms
   wording for price, trial length, auto-renewal, cancellation and refunds, and
   the App Store / Play billing rules for in-app subscriptions.
4. **"Become a full member" shows a price (2026-11-02).** Link-only Home and
   the switch sheet said "£25.99 a month, 2 months free on us" (the price was
   taken off every screen on 2026-11-06; "2 months free" still shows), but nothing is
   charged and the Terms don't mention a provider subscription. A stated price
   and free period reads as a promise: before anyone is billed, the Terms need
   the price, that the free months start the day they go live again
   (decided 2026-11-02, recorded in `providers.full_member_free_from`),
   auto-renewal, cancellation and refunds, and whether App Store / Play billing rules apply (a subscription
   sold inside the app). Until then, providers who switched were told a price
   that may change, which is worth checking with a solicitor.

**Not changed unilaterally** — flagged for the product owner.

## 17. Late arrival and no-show fees charged after the appointment (2026-10-18)

Branch `feat/late-no-show-fees`. Providers can charge a client's saved card a
fixed late or no-show fee within 24 hours of the appointment, capped at half
the booking price; the client ticks a box at checkout. Drafted at the user's
direction and **not lawyer-reviewed**:

- Terms §6 "Late Arrival & No-Show Fees" and the checkout tick-box line, both
  from `src/constants/feeTerms.ts`; a Privacy Policy paragraph on saved cards
  being used for agreed fees (AboutScreen).
- Things to raise: whether a 50% cap is proportionate under the Consumer Rights
  Act 2015 unfair-terms test; whether the tick box is a sufficient mandate for
  merchant-initiated (off-session) charges under SCA; provider terms must say a
  bank chargeback is taken back from the provider's payout (the webhook now does
  this for booking payments and fees); the client fee disputes go to the
  provider, never to Cerviced, so the Terms say Cerviced doesn't decide them.
- **Consent record (2026-10-19, branch `feat/saved-cards-fee-consent-record`,
  not live):** at the user's direction each agreement is now a
  `fee_consent_records` row: client, database time, checkout, wording version
  (full text kept in `fee_terms_versions`, matched by sha256), frozen fee
  amounts per provider, app platform/version. Each fee charge names its record.
  User decision 2026-10-19: records are kept **six years, including after the
  client deletes their account**, and the Privacy Policy now says so. Nothing
  purges them after six years yet. There's still no flow asking the client to
  approve a fee their bank sends back for authentication (SCA); such a fee
  simply fails (the user is deciding how this should work).
- **Wording brought in 2026-10-19 at the user's direction** (from
  feat/combined-saved-cards-fees, not lawyer-reviewed): a longer checkout
  tick-box line (fee terms version '2026-10-19'), Terms §4 "Cancellations &
  Refunds", Terms §5 "Deposits & Remaining Balances", and the Privacy Policy
  "Payments and saved cards" paragraph. **Raise:** the new §5 says a provider's
  policy will say whether an unpaid balance is "payable in person or in the
  app". That reads as if the app might collect remaining balances, which
  contradicts the product's standing liability boundary (CERVICED never collects,
  tracks or attests to off-app balances — CLAUDE.md, Security). No in-app
  balance payment exists, so the clause promises something that isn't built.
- **Automatic retries (2026-10-19, user-directed, branch `feat/fee-auto-retry`):**
  a declined fee may be retried on the saved card up to three times within 7
  days, and the client is asked to pay it in the app or by a Stripe email link.
  The fee wording (version '2026-10-19-retries'), Terms §4, the Privacy
  paragraph and the provider Policies text now say so. Only agreements made on
  that wording are retried. Raise: whether repeated merchant-initiated retries
  of a consumer's card fit card-scheme retry rules and the CMA's unfair-terms
  guidance on default charges; the retry count and spacing are a product call.
  Hard declines (lost/stolen/fraud/closed/stop-payment) are never retried, and
  the client is notified after every retry, paid or not. Still open: a client
  can't withdraw consent to retries other than by paying (the card can't be
  removed while retries are pending); and deleting an account during a pending
  request doesn't cancel it — decide whether deletion should void the
  invoice and stop retries.
- A client can't remove a saved card while a booking paid with it is still
  inside its 24-hour fee window (user decision 2026-10-19); the app says when
  they can.

**Not changed unilaterally** — flagged for the product owner and a lawyer.

---

## 18. Beauty Maintenance learns each client's rebooking habit (2026-10-19)

**What it is:** when a booking completes, the server works out how often that
client's own completed bookings of the same kind were. It takes the median gap
over their last 3–6 visits, ignoring gaps under a week, and stores it on the
reminder (`maintenance_items.learned_days`, `learned_from`). If the client
hasn't set an interval and the provider hasn't recommended one, the reminder
repeats on that habit. The card says "Your last N bookings were about X weeks
apart". It is owner-only, never readable by a provider, and deleted with the
reminder and the account.

**User decisions (2026-10-19):** the provider's recommendation outranks the
learned habit. Aesthetics types (facials, waxing) learn too. Build now, and
cover it in the Privacy Policy before launch.

**Gaps to raise (not resolved):**
- **Privacy Policy (§1).** This is a stored inference about the person
  ("profiling" in UK GDPR terms, low-risk because it has no legal or similarly
  significant effect). No policy text covers "we work out your usual cadence
  from your bookings" yet.
- **Retention.** The learned value stays on the reminder until the next
  completed booking refreshes it, even if older bookings are later deleted.
  There's no separate retention rule.
- **"Completed" isn't attendance (§12).** Bookings auto-complete, so the basis
  can include visits that didn't happen. The wording describes past bookings,
  never the client.
- **Aesthetics.** A learned cadence for facials or waxing is close to the
  clinical judgement the app said it wouldn't make (the header of
  `maintenanceServiceTypes.ts`). Injectables can't become reminders, because
  Aesthetics has no catch-all type (pinned by
  `src/tests/maintenanceLearnedIntervals.test.ts`).
- **Push consent (§8).** Snooze moves the date a week. The reminder fires
  again only for clients who opted in, through the same gate as before.


---

## 19. Terms & Conditions rewritten to match the live app (2026-10-19)

`TermsScreen.tsx` went from 11 sections to 38, at the product owner's
direction. It now covers the service fee (refunded only on a full refund),
automatic cancellation refunds and the refund-request route, provider payouts
and chargeback recovery, link-only (off-platform) bookings, health
information, Becca, loyalty points, promo codes, reviews and content rules,
account suspension, 30-day deletion, an in-app display licence for uploaded
photos, and standard UK clauses (company details, governing law, changes,
general). The topic list was checked against Fresha, Treatwell, Uber, Pinterest
and Squarespace/Acuity terms; the wording is our own. Review page:
https://claude.ai/artifact/TxdENX6Ftr7kxYybHXToXh. **Not lawyer-reviewed.**

Decisions (product owner): contact = support@cerviced.co; payout timing stays
general ("the payout period you choose"); Announcements removed for link-only
pros instead of treating a save as consent; Terms say 30-day deletion grace.

**Open before launch:**
- `[company number]` and `[registered address]` placeholders in clause 1.
- The app's deletion grace is still 1 day for testing. The Terms say 30.
- **Deletion can now take longer than 30 days (2026-11-12).** An account isn't deleted while money on it is still moving (a held payout, an open refund request, a debt, a refund processing); the job waits and retries daily. The Terms and Privacy wording promise deletion after 30 days, so they may need to say "or once any payments are settled". A provider with an unsettled debt has no future payouts to clear it, so their deletion can wait indefinitely until someone settles it by hand. Raise both with the solicitor (UK GDPR erasure vs. keeping what's needed to settle money); not reworded here.
- **Settled money records are still erased with the account** (payouts, refunds, fee charges, tips). UK accounting and tax rules usually expect transaction records to be kept for years, which is a lawful reason to keep them after a deletion request. Keeping them, anonymised, is a product and legal decision for the user, not built.
- Clause 4 describes Search order as featured-then-rating (main today). Update
  it when ranked search ships, and say so if featuring is ever paid.
- No in-app report button for reviews: clause 13 routes reports to the support
  inbox (§7).
- Things to put to a solicitor: 16 as the contracting age (§5); provider-set
  cancellation terms under the CRA 2015 (§6); the foreseeable-loss liability
  clause; chargeback recovery from future payouts in shared Terms rather
  than a signed provider agreement; the provider indemnity;
  who is data controller for client health information passed to providers
  (§2); PECR separation of marketing and booking notifications (§8).
- No re-consent: existing users aren't asked to accept the new Terms (§10).
- **Payouts changed 2026-11-10 and the Terms haven't:** provider Terms (cerviced.co/legal, "Payout period" and "Payouts") say CERVICED holds a provider's share for "the payout period you choose", then Stripe pays it "on its own schedule". Now CERVICED always holds 24 hours, and the provider chooses their Stripe bank schedule (daily, weekly, monthly; monthly by default). The 30-day hold question is gone with it. Wording is the user's call, not drafted here. Existing providers are moved to monthly the first time they open Payments, with **no advance notice**: the user decided on 2026-11-10 that this isn't a change needing the Provider Terms' 15-day notice. The legal review flagged it as arguable (Provider Terms §12 and §34, "significant change"); raise it with the solicitor along with the Terms wording. Nothing records that a provider was told.
- The Privacy Policy (AboutScreen) still names privacy@cerviced.app (§13).

## 20. PayPal at checkout (2026-10-19)

**What it is:** clients can pay by PayPal as well as card, Apple Pay and Google
Pay, processed through Stripe (merged #118 and deployed 2026-10-19, test mode).
A checkout where a provider has a late arrival or no-show fee stays card-only,
because that fee is charged off-session to a saved card. PayPal accounts are
never saved. CERVICED doesn't store the PayPal payer name, email or ID that
come back on the charge. Terms (payments, refunds, third-party services), the Privacy text (About) and Payment
Methods were updated in the same change.

**Gaps to raise (not resolved):**
- **Stripe's marketplace approval.** Stripe needs a PayPal onboarding request
  before PayPal works live for a Connect marketplace. Not yet submitted.
- **PayPal's Acceptable Use Policy** hasn't been checked against the kinds of
  services providers sell. PayPal requires pre-approval for some categories.
- **Processing fee.** CERVICED absorbs Stripe's fee out of its service fee.
  Compared 2026-11-01: PayPal through Stripe costs about 3.1% + 40p against
  about 1.5% + 20p by card, and PayPal keeps its fee on refunds. Answered by
  the percentage fee and the £600 PayPal limit (§22).
- **Not lawyer-reviewed**, like the rest of the Terms and Privacy text.

## 21. "Always visible" now publishes a provider's full address (2026-10-26)

Branch `feat/always-visible-address-on-profile` (migration `20261026120000`).
A salon or studio on address release "Always visible" now shows its full
street address and map pin on its public profile (Contact → Location) to any
signed-in user, not only to booked clients. Home-based and mobile providers
can't pick it, and the server checks that too. The setting's own wording was
changed to say so.

**Gaps to raise (not resolved):**
- **Consent for providers who chose it before.** One live studio picked
  "Always visible" when it said "visible to booked clients". The same stored
  value now publishes its address. Re-prompt them, or reset them to "On
  confirmation" until they re-confirm, before the migration goes live. It's
  not known whether that studio's address is also a home.
  **Decision 2026-10-29 (the user):** left as is — choosing "Always visible"
  is taken as wanting it public. No reset and no separate message.
- **Terms and Privacy text are silent.** Neither tells providers that this
  option makes their address public to all users. The only explanation is the
  setting's own line.
- **No undo for exposure.** Switching away from "Always visible" stops it
  showing, but can't recall screenshots or saved map pins. The setting doesn't
  say so.
- **Not lawyer-reviewed**, like the rest of this list.

## 22. The service fee becomes a percentage, and PayPal gets a £600 limit (2026-11-01)

Live 2026-11-01 (PR #204, migration `20261101150000`, Stripe test mode). The
client's service fee changes from £1.99 / £3.99 / £5.99 tiers to **5% of what
the card is charged + 40p, at least £1.99 and at most £24.99**. A deposit
booking is charged its deposit, so the fee is on the deposit, not the full
price. PayPal isn't offered when the checkout total is over £600; card, Apple
Pay and Google Pay always are. The fee is the same whichever way the client
pays. Refunds of the fee are unchanged: back on a full refund (provider
cancels or declines, or the client cancels early), kept on a partial refund or
a late cancellation.

**Gaps to raise (not resolved):**
- **Surcharge ban.** UK law (Consumer Rights (Payment Surcharges) Regulations
  2012, as amended in 2018, covering PayPal too) bans charging more for a
  payment method, which is why there's no PayPal-only fee. Limiting PayPal by
  amount isn't a surcharge, but confirm that reading.
- **Terms §10 names no amount or formula.** The fee is shown before payment,
  so the Terms stay accurate, but whether they should state "5% + 40p, £1.99
  to £24.99" and the PayPal limit is a solicitor's call.
- **Price transparency.** The fee is now a different amount on every
  checkout. It's shown on the cart and payment sheet before paying; check
  that's enough under the CMA's drip-pricing rules (DMCC Act 2024).
- **PayPal named without the limit.** Terms (TermsScreen §6 and the
  payments section) list PayPal as a way to pay, qualified only for
  late/no-show-fee bookings, not for totals over £600; the payment sheet just
  doesn't show the button and says nothing about why. Whether PayPal-only
  clients are disadvantaged is also open.
- **One fee per checkout, shared.** Terms §10 says a fee is added "to each
  booking". It's now one fee split across the bookings, so a provider
  declining one booking refunds only that booking's share (§12's "refunded in
  full, including the service fee" is true per booking).
- **Bigger forfeited fee.** A late cancellation or partial refund keeps the
  fee, which can now be up to £24.99 rather than £5.99. Fairness under the
  CRA 2015, and whether §13's "you're refunded the rest" is clear enough.
- **Minimum fee on small deposits.** A £5 deposit pays the £1.99 minimum,
  about 40% of what's charged.
- **Notice of the change.** The Terms still say "Last updated 21 October
  2026". Does a change to a charge need a notice or re-acceptance (§10)?
- **One name for the fee.** The user chose "Platform Fee" (2026-11-01). The
  Terms now say platform fee instead of service fee. That is the only Terms
  wording changed here; §10's "added to each booking" and the rest above are
  still open.
- **Rollout order.** The app shows a fee it works out itself, and the server
  charges its own. Between applying the migration and every client updating
  the app, the cart screen can show a different fee from the one charged.
  The payment sheet always shows the server's total (`prepareCheckout`
  reads `checkout_batches.amount_due`), so what the client confirms is what
  they pay; the earlier cart figure can still disagree.
- **VAT.** Once CERVICED's fee income passes the VAT threshold (£90,000 a
  year), a sixth of every fee is VAT. Not a Terms question, but it changes
  what the fee earns. Ask an accountant. (Assumes the fee is VAT-inclusive; confirm.)
- **Not lawyer-reviewed**, like the rest of this list.

## 23. Following people and "Show where I go" (2026-11-08)

Being built on `feat/follow-people-backend` (migration `20261108220000`, applied
live 2026-11-08), with the client screens on `feat/follow-people-find`. Clients can follow other clients. People who follow you and are
approved see your face on the cards of providers you've recommended or
booked with. Raised by `cerviced-legal-flagger` on 2026-11-08. These are the
user's decisions:

- **"Show where I go" is on by default for adults.** It is one switch: off
  means you appear on no cards at all, recommends included. For under-18s it
  starts off.
- **There is no choice screen at sign-up.** A one-time notice comes after the
  client's first completed booking. Their bookings don't show anyone anything
  until they've seen it. Recommends are a deliberate tap, so they show before
  the notice.
- **Follows need approval by default.** An open account accepts everyone, and
  every follower of an open account sees where they go. Under-18s are always
  private.
- **Contacts are matched on unverified numbers.** `users.phone` is typed in
  and never checked, and 0 of 18 accounts are verified. So someone can enter
  a friend's number and appear in their friends' contacts as a match. The user
  chose this over SMS verification.
- **Clients can hide any provider.** Aesthetics visits never show unless the
  client recommends that provider.
- **Cards never name a service,** only that someone recommends or has been and
  how many times.

**Gaps to raise (not resolved):**
- **Art. 25 (data protection by default).** Booking history is shared by
  default with no choice at sign-up. The flagger rated a two-button choice at
  sign-up as most defensible. The user chose the post-booking notice instead.
  Record the reasoning in a DPIA.
- **No DPIA.** Sharing behaviour and uploading contact hashes is likely
  high-risk under Art. 35. A one-page DPIA is needed before launch, and it
  must cover 16–17 year olds.
- **Children's Code.** Under-18s get default-off, always-private and are not
  findable by phone. Open questions: should adults be able to follow a 16 or
  17 year old at all, and does a request from an adult need extra friction?
- **Special-category inference.** A provider's name alone can reveal health
  or sex life (laser, medical aesthetics, intimate waxing). Mitigations are
  Aesthetics hidden unless recommended, plus a per-provider hide. Waxing
  isn't a separate category, so intimate waxing under BROWS/AESTHETICS etc. is
  not auto-hidden.
- **Hashing is not anonymisation.** UK mobiles are a small space, so
  `match_contact_hashes` can be brute-forced into a "who is on CERVICED"
  oracle. Hashes are compared in-query and never stored. Edge, Supabase and
  Sentry logs must not capture the request body. Privacy text must say all
  of this, plus the "findable by number" switch.
- **Privacy Policy and Terms say nothing about this yet.** Both need text
  before launch: what is shared and with whom, the default, contact
  matching, blocking, retention and deletion. (There is no search by name
  since 2026-11-09, see below.) That means
  `waitlist/legal/index.html` and the in-app About text, which still names the
  dead privacy@ address (§13). Provider Terms should say clients can show
  they've visited.
- **Store requirements.** iOS needs an `NSContactsUsageDescription`, with
  wording to be decided by the user. Android needs `READ_CONTACTS` and an
  update to the Data safety form. The App Store privacy label needs Contacts
  added, plus booking history shared with other users.
- **Accuracy.** "Has been" counts completed bookings, which are
  auto-completed (§12), so a visit that didn't happen can still show.
- **Deletion.** Removing the client hat deletes every follow, block,
  recommend, hide and setting by trigger. Account deletion cascades. During
  the 30-day grace period the person disappears from cards, search and
  matching straight away.
- **Reporting.** There is no report route for harassment, impersonation or a
  stranger following a minor. Decide whether support@cerviced.co covers it
  at launch.
- **Age is self-declared.** `users.dob` can be edited by its owner (the
  `users_owner_update` policy), so a 16-year-old could change it and unlock
  open accounts and phone matching. Unknown age counts as under 18.
  Someone who joined under 18 keeps "Show where I go" off after turning 18
  until they switch it on.
- **Security review mitigations (2026-11-08).** Contact matching is limited
  to 3000 numbers a day and 20 checks an hour per account, at most 1000 per
  call. A number on two accounts matches neither. Follow requests are limited to 100 a day, and a declined
  request can't be re-sent for 30 days; the decline is never shown. All of
  this is client-hat only. Open question: should "findable by phone
  number" default to off? Both the security review and the legal flagger
  suggest it. It is on now so the feature works.
- **Contacts only, no name search (user decision 2026-11-09).** People can
  only be found through phone contacts. The name search box was removed and
  `search_people` is dropped by migration 20261109240000. So "findable by
  phone number" is now the only way anyone finds you: with it off (and
  always for under-18s), nobody can find you, though people you follow
  still see you in Followers with a Follow back button. This makes the
  findable-default question above more consequential than it was.
- **Raised on the client screens (`feat/follow-people-find`, 2026-11-08).**
  These are not resolved:
  - **"Never which service you had" is literally true, but the provider's name
    can still say a lot** (see Special-category inference above). The copy
    used to say "never what you had done", which claimed more than this.
  - **Turning the switch on counts as the notice.** If someone turns Show where
    I go on in Your circle, that marks the notice seen, so their visits count.
    Without this, an under-18 who opts in later would never have visits shown.
    Under-18s now get a confirm first (decided 2026-11-08). Still open: is
    the switch's own subtitle enough for adults?
  - **Dismissing the notice.** It is marked seen only when the client taps
    "Got it" or "Turn it off". Swiping it away hides it for that session.
  - **The "Findable by phone number" switch was hidden** until contacts
    matching was built. It is back on `feat/follow-people-contacts`, where
    contacts matching now exists. The server default is still on for adults.
- **Decided by the user on 2026-11-08 (`feat/follow-people-decisions`,
  migration `20261109130000`, APPLIED live 2026-11-09):**
  - **Visits count only from the notice onwards.** Only appointments that end
    after the client saw the notice (or turned Show where I go on) count. Past
    bookings are never shared. The notice now says "From now on… Appointments
    you've already had aren't shown." That is true now the migration is
    applied.
  - **Under-18s get a confirm** before Show where I go turns on.
  - **Blocks can be undone** from a Blocked list in Your circle. The block
    confirm now says where.
- **Contacts matching built (`feat/follow-people-contacts`, 2026-11-08).**
  - iOS `NSContactsUsageDescription`, chosen by the user on 2026-11-08: "Find
    friends who are already on CERVICED. Your address book is never saved."
    It gives the reason, which App Store review (guideline 5.1.1) expects. It
    replaced an earlier line that said "scrambles", which promised more than
    unsalted hashing gives.
  - Android requests `READ_CONTACTS` only; `WRITE_CONTACTS` is blocked.
  - The permission is asked only when the client taps "Allow contacts" in Your
    circle.
  - Only hashes leave the phone. At most 3000 numbers are checked per day.
    Nothing is kept on the device or logged.
  - **Matches show only the account's own name,** under an "On CERVICED"
    heading. The user decided on 2026-11-08 not to show the name the client
    saved, so a fake account can't borrow it to look confirmed.
  - **Since 2026-11-09 (PR #407) contact names ARE read**, on the phone only,
    to list everyone not on CERVICED with an Invite button (opens a text
    message). Names are held in memory for the session and are never sent,
    stored or logged; the server still only gets hashes. To raise: whether the
    Privacy text, the App Store label and Play Data safety need to mention
    on-device name reading (Apple generally treats on-device-only processing
    as not "collected", but this hasn't been checked by a lawyer).
  - Still open: the App Store privacy label (Contacts), the Play Data safety
    form, and the Privacy text above.

## 24. Becca keeps the questions she didn't understand (2026-11-10)

`becca_misses` (`20261110170000_becca_misses.sql`, branch
`feat/becca-learns-from-misses`) keeps a question Becca missed for 90 days,
linked to the account, with what the person ended up choosing. A weekly review
(`/review-becca-misses`, run with Claude, so Anthropic processes the rows)
turns them into new phrases. User decisions 2026-11-10: 90 days; never keep a
question about health. Privacy Policy sections 3 (lawful basis), 5 (Becca),
6 (Anthropic's purpose) and 8 (retention) were updated in the same change.

What's done:
- Questions that mention health or another Art. 9 subject (religion,
  sexuality, gender identity), or a child's details, are dropped server-side
  before anything is stored. Emails, phone numbers, street addresses,
  postcodes and @handles are blanked. The policy says the check isn't
  perfect rather than promising "never", and the review deletes any that slip
  through (asking the user first).
- Rows go when the person deletes a Becca chat, that hat's profile or the
  account (trigger on `becca_chat_sessions`, plus the `auth.users` cascade),
  and after 90 days regardless.

To raise (not lawyer-reviewed):
- **No written Legitimate Interests Assessment.** The basis is legitimate
  interest. A one-page LIA (purpose, necessity, balancing) is expected by the
  ICO and should cover 16-17 year old users (Children's Code), free text
  linked to the account, and the imperfect keyword filter.
- **Objection requests need a step.** Section 9 offers the right to object.
  Act on one with `DELETE FROM public.becca_misses WHERE user_id = '<id>'`.
  There's no in-app switch to opt out of this log; consider one.
- **Necessity of unresolved rows.** Rows that resolved nowhere teach no
  phrase; they're kept for "what Becca can't do yet" themes. Whether that
  justifies keeping them linked to the account is a balancing call.
- **Special category leak route.** A sensitive question the filter misses
  sits in the table until the next weekly review. See section 2 above.
- **Becca chat history** (`becca_chat_messages`) already keeps everything
  typed, unfiltered, while the account is open. That predates this change and
  is the larger exposure.
- **Section 5 still says messages go to NVIDIA,** but the AI router is off in
  production (user's call: switch on only after a scorecard). It overstates,
  which is the safe direction; recheck when the router changes.

## 25. Late cancellation charge on deposit bookings, and same-month reschedules (2026-11-13)

Branch `feat/late-cancel-half-top-up`. At the user's direction, **not
lawyer-reviewed**:

- **What changed:** the late-cancel Custom £ amount is replaced by one "Half the
  price" option. A client who paid only a deposit and cancels inside the notice
  period loses the deposit, and the provider may now also charge the client's
  saved card the rest up to half the price (half of service + add-ons, minus the
  deposit), within 24 hours of the appointment's end. Until now the app only
  ever kept part of what had been paid; this is the first charge **after a
  cancellation**, not just after an appointment.
- **Wording (user chose a separate tick box, option C):** fee terms version
  `2026-11-13-late-cancel` in `src/constants/feeTerms.ts`: new heading, a
  late-cancellation paragraph in the body, and `LATE_CANCEL_CONSENT_LINE`. The
  cancel sheet says "Late cancellation: you'll lose your £X deposit and may be
  charged up to £Y more." (the user's chosen wording 2). cerviced.co/legal Client
  Terms §12, §13 and §16, Provider Terms §8 and the Privacy payments line were
  updated to match.
- **Raise:** whether deposit + charge up to half the price is a genuine
  pre-estimate of loss rather than a penalty under the Consumer Rights Act 2015
  (Schedule 2 grey list para 5 / 6: disproportionate sums on cancellation),
  especially for long-notice bookings where the slot can be re-sold; whether
  the checkout tick box is a sufficient mandate for this merchant-initiated
  charge; and whether a 24h-after-appointment window is reasonable when the
  cancel may be days earlier.
- **Same-month reschedules:** providers can require a client's new date to stay
  in the booking's calendar month. Raise whether restricting a move this way,
  combined with a late-cancel charge, leaves a client who can't make any date
  that month with only a charged cancellation.
- **Raised by the legal-flagger review (2026-11-13), for the solicitor:**
  - SCA / merchant-initiated transaction rules for a variable "up to £Y"
    off-session charge after a cancellation: is an exemption claimed, does the
    mandate need the ceiling and timing stated, and who carries a chargeback on
    it (provider, Cerviced as collecting agent, or both).
  - The right test: CRA 2015 s.62 fairness and Schedule 2 paras 5-6, plus CMA
    guidance on cancellation charges (for consumers), rather than "genuine
    pre-estimate"; Cavendish v Makdessi for the penalty rule.
  - The saved card can't be removed until the charge window closes, which now
    runs to 24 hours after a cancelled appointment, possibly weeks after the
    cancel. Is that consistent with UK GDPR withdrawal and erasure, and should
    the Privacy text say so?
  - No notice or re-acceptance is asked of existing users for this material
    change (CRA Sch 2 para 11, variation of terms). Bookings already made carry
    no late cancellation amount, so none can be charged; future bookings are
    agreed at checkout. Providers whose saved Custom policy was turned into
    Half (0 at authoring) weren't asked.
  - Agreement to the late cancellation fee is a condition of booking (the
    tick box blocks checkout); confirm "performing our contract" is the right
    lawful basis framing.
  - How the Consumer Contracts Regulations 14-day cancellation right interacts
    with a pre-paid deposit for an appointment inside 14 days (the leisure
    services exemption may or may not cover a salon appointment).
  - Providers contracting with consumers carry their own unfair-terms risk for
    the Half policy they choose; the Provider Terms don't tell them so.

## 26. Refund requests close five days after the appointment (2026-11-13)

The owner's rule: "client has five days after the day of the appointment to
request for a refund". In-app refund requests close at the end of the fifth
UK day after the appointment day (`request_booking_refund()`, migration
`20261113190000`; `REFUND_REQUEST_DAYS` in the app). Complaints, emailing
support, a provider refunding on their own, requests already open, and
chargebacks are not limited. Terms: Client Terms §15, Fees policy §9,
Provider Terms §10, Complaints §1. Not lawyer-reviewed. Same untested area as
section 6.

Owner's answers (2026-11-13): applies only to bookings made after the
migration is applied (`refund_request_window_starts_at()`), so earlier
bookings keep the open-ended rule, as Client Terms §34 promises; no Terms
notice is sent; the five days apply to every reason, including a wrong
charge.

To raise (not lawyer-reviewed):
- **Notice (owner chose none).** Client Terms §34 promises notice before a
  significant change, and Provider Terms §12 promises providers 15 days'
  notice; §10 changed. Only the page's "Last updated" date moves.
- **Billing errors (owner chose five days for all).** "I was charged the
  wrong amount" is one of the request reasons. A wrong or duplicate charge is
  a payment-services question as well as a consumer one; "statutory rights"
  alone may not cover it.
- **Consumer Rights Act.** The Act's remedies against the provider have no
  five-day limit. The in-app channel is not the remedy itself, and each place
  that closes it says statutory rights are unaffected; whether the overall
  refund/complaint structure is fair under Part 2 is unchecked.
- **Late/no-show fees** have their own 7-day dispute route (Client Terms §16),
  decided by the provider; the page does not say which route applies to a fee
  after day 5.
- **No-show Half (2026-11-13, live since 2026-11-16):** the no-show
  Custom £ fee is replaced by "Half the price": deposit kept, plus the rest up
  to half the price charged to the saved card on a deposit-only booking. One
  live provider's £25 fee was converted without them choosing it. Raise the
  same CRA proportionality question as the late cancellation charge.

## 27. A waitlist slot is paid for within 15 minutes (2026-11-12)

Before this, confirming a held waitlist slot booked it with £0 paid: no
deposit, no fee, no saved card for late or no-show fees, and no recorded
agreement to the provider's policies. Now it goes through the normal checkout
(consent recorded server-side at the hold, §11). Decided by the user on
2026-11-10: the client has 15 minutes from the offer, the clock keeps running
while they pay, and missing it or passing takes them off that waitlist.

What the copy now says (Terms §17 Waitlists, the join pop-up, the held card in
Bookings, the "slot has gone" notice):
- the 15-minute deadline, that deposit and fee apply, and that missing it
  loses their place;
- the booking is made when payment goes through;
- a payment caught by the clock is cancelled or refunded in full (done by
  `reconcile-checkouts`, which sends its own `payment_not_completed` notice).

Still for a lawyer:
- Whether a 15-minute window, running during payment (including 3D Secure),
  is a fair term under the Consumer Rights Act 2015.
- Cooling-off (Consumer Contracts Regulations 2013) for a waitlist booking,
  often near-term and made under time pressure. Same open question as §6,
  more likely to come up here.
- Providers weren't asked to re-agree to the changed waitlist behaviour
  (their own offer is now a hold, not an unpaid booking). Same as §10.
- The Terms page goes live when merged to main, ahead of the app build that
  follows it. Older builds can't confirm a held slot at all once the
  migration drops `claim_waitlist_hold` (they show an error), so they never
  book against the old rule; nobody has ever been offered a waitlist slot.

## 28. A bank dispute is charged only to the booking it is about (2026-11-16)

One checkout can pay several providers. Before this, a chargeback on that
payment took money back from every provider in it and froze all their unpaid
payouts for good, even if CERVICED won. Now CERVICED matches the disputed
amount to the booking(s) it concerns (an admin picks when it can't tell),
only those providers are affected, and a won dispute is paid back
(`fix/dispute-per-booking`, migration `20261115090000`). How the money
moves is in `docs/PAYMENTS_AND_LOGIC.md` §2.7.

Owner's choices (2026-11-16): Provider Terms promise the payback on a win,
"within a reasonable time" (1A + 1B), and say how CERVICED decides which
booking a dispute concerns, that other payouts on the payment may wait while
it does, and how to challenge it (2A). The owner asked for no gaps, so
Provider Terms §9 now has a "Bank disputes" part covering: who decides the
outcome (the bank), the provider's duty to give information for the
response, how the booking is chosen, holding every payout on the payment
until then, open / lost / won outcomes (including cancelling a debt and
returning amounts taken from later payouts), CERVICED paying Stripe's
dispute fee, and a support route for a provider who disagrees.

To raise (not lawyer-reviewed):
- **Notice (owner chose none, 2026-11-16: "we are still building up").**
  Provider Terms §12 promises 15 days' notice of a change. The owner's view is
  that no notice is needed while the provider base is still being built.
  Holding *every* payout on a payment, and the duty to give information, are
  new; only the page's "Last updated" date moved. Worth confirming with a
  lawyer whether §12 already binds the providers who are live today.
- **Holding innocent providers' money.** The hold has no fixed time limit
  ("as soon as reasonably practicable"). Whether an open-ended hold of a
  provider whose booking wasn't disputed is fair, and how it sits with
  CERVICED being a commercial agent collecting on their behalf.
- **CERVICED choosing the booking.** CERVICED makes a decision that moves
  money between providers, with only an internal review by support. Whether
  that needs a stated timescale, or an outside route.
- **Corrections are manual.** A wrong pick can only be put right by hand
  (the system refuses a second, different answer). The Terms promise to
  return the money, so support must actually do it.
- **What the provider sees (fixed 2026-11-16, `fix/dispute-payback-shown`).**
  The payout list now says "Paid back · dispute won" after a win, and "On
  hold · bank dispute" while one is open, instead of "Returned" throughout.
  Needs an app build. A fee won back says "being paid back" because support
  does it by hand.

## 29. Businesses listed before they join ("Not on CERVICED yet") (2026-10-19)

**What it is:** client Search shows unclaimed directory listings: 515
London beauty businesses imported from a third party's public directory
(Gina's Maintenance Directory), plus the booking link from each business's
Instagram bio (`supabase/import_gina_directory_listings.sql`, run on
2026-11-24: 515 listings, six businesses listed twice kept once).
Each shows the Instagram handle as its name, area, category and links, with a
grey initial instead of a logo. They can't be booked in the app. The owner can
claim a listing (Instagram bio code, approved by hand) and anyone can email
support@cerviced.co to have one corrected or removed. Client Terms §6,
Privacy Policy §2 ("Public business information", which on 2026-11-24 gained
"its public social media profile") on cerviced.co/legal and the listing page
say so. Built on `feat/directory-listings-in-search` (PR #123).

**Gaps to raise (not resolved):**
- **Lawful basis.** Many listings are sole traders, so handle + area is
  personal data about people who never signed up. Legitimate interests is the
  likely basis, and that needs a written legitimate interests assessment.
- **Article 14 notice.** Data collected indirectly normally has to be told to
  each person within a month. The in-app Privacy text doesn't reach people who
  aren't users. Whether a public notice is enough ("disproportionate effort"),
  or each business must be contacted (e.g. on Instagram), is a solicitor
  question.
- **Removal handling.** There's no owner, deadline (one month) or suppression
  list for removal requests, so a removed business could come back in a later
  import. Retention for listings that are never claimed isn't set.
- **The source directory.** A compiled directory can be protected by UK
  database right and copyright. Check its terms and whether there's
  permission to re-use 521 entries. Instagram's terms restrict automated
  collection, which matters for how the bio links were gathered.
- **Endorsement.** Terms and the listing page now say a listing doesn't mean
  the business approved of or partnered with CERVICED. Whether chains or
  registered marks should be excluded is undecided.
- **Logos.** If real logos or Instagram profile pictures are added later,
  they're usually the business's copyright, and a sole trader's picture is
  often their face. That's a bigger step than a handle and an area.
- ~~**Contact addresses disagree.**~~ Resolved: the Privacy Policy moved to
  cerviced.co/legal, which no longer names privacy@cerviced.app.
- **New notice wording (2026-11-24).** The product owner reworded the listing
  page notice and added "We list beauty businesses so beauty lovers can find
  them in one place. Press Nudge if you want them on the app." Every point
  from Client Terms §6 is kept (not partnered, not bookable in the app, their
  page isn't run by CERVICED, may be out of date, claim or email to correct or
  remove). For the 146 listings with no booking link, "You book on their own
  page" is replaced by "To book, get in touch with them on Instagram". Text:
  `listingNotice()` in `src/features/providers/directoryListings.ts`.
- **Join nudges on listings (2026-11-24).** A signed-in client can nudge a
  listing to join. It's stored as the client's id, the business and the day
  (`provider_stat_viewers`, the same record a link-only provider's nudge uses),
  and the team messages nudged businesses on Instagram by hand. That's new
  personal data: which client wants which business. The Privacy Policy on
  cerviced.co doesn't mention it yet. The owner sees only a count when
  claiming, never who. The client is told "We'll let them know", so the team
  has to actually message nudged businesses for that to stay true.
- **Not lawyer-reviewed**, like the rest of the Terms and Privacy text (§19).

## 30. Paying for a booking on the website (2026-11-24)

**What it is:** a client without the app can book and pay on a provider's
page at cerviced.co/@handle: email-code sign-in (a real CERVICED account),
the Cart's single policies tick, the late/no-show and late cancellation fee
ticks, then Stripe card or Apple Pay, and a Booked screen pointing to the app
(`src/web/WebPaymentStep.tsx`, branch `feat/web-pay`). The Book buttons stay
switched off on cerviced.co until Stripe goes live, so none of this is live.
Flagged by the legal-flagger review; nothing below is resolved.

**Gaps to raise before switching it on:**
- **Distance-selling information (Consumer Contracts Regulations 2013).**
  A website sale is a distance contract, and a mobile visit may be
  off-premises. The web checkout shows no 14-day cancellation right or the
  request to start the service within it, and the provider's cancellation
  policy and the Terms are linked, not shown, at the tick. Same open
  question as the app (above), made live for the first time here. Solicitor.
- **Confirmation on a durable medium.** The booking confirmation email
  carries the reference, services and total, but not the cancellation policy,
  the Terms or any cooling-off notice. Solicitor.
- **Web-only clients can't cancel. PARTLY CLOSED 2026-12-01 (PR #899).** User
  decided: web cancel. Every booking email has a private "Manage booking"
  link to www.cerviced.co/booking/<id>, where a client can cancel (or withdraw
  a request) under the same rules and wording as the app. Still open:
  - **Cooling-off.** Nothing says whether a 14-day cancellation right applies to
    a website booking (a distance contract), so a client who books and cancels
    the same day, weeks ahead, is treated like one cancelling the day before.
    Same open question as §6. Solicitor.
  - **Moving a booking is by email** to support, with no stated reply time and
    nothing recording that an emailed request preserves the client's position
    if the reply comes after the notice window opens. Rescheduling on the web
    is the next PR. User, then solicitor.
- **A forwarded "Manage booking" link (2026-12-01).** Anyone holding the email
  can open the booking and cancel it. A cancel that would cost the client money
  (inside the notice window) also needs a 6-digit code sent to the client's
  account email (user decision), and the client is emailed whenever the link
  cancels. A free cancel is one tap. Who bears a late charge if a third party
  got hold of both the email and the code is not stated. Solicitor.
- **Address on the booking page (2026-12-01).** The page shows the released
  venue, or a mobile client's own address, to whoever holds the link. The
  confirmation email already carries the same address. No Privacy wording
  covers either. User and solicitor.
- **The cancel box** links the provider's page (their policy) and the Terms
  but doesn't quote what was agreed, and the done message says "as you agreed
  when booking". Same wording as the app, not lawyer-reviewed. Solicitor.
- **The tick is still placeholder copy.** It's the Cart's wording, marked
  TODO(copy) there; the web reuses it for real payments. User, then solicitor.
- **Cookies.** The legal page says the website sets no cookies; Stripe.js on
  the checkout sets fraud-prevention cookies. Whether "strictly necessary"
  covers them, and whether Stripe is named as a processor, is open. Solicitor.
- **Health-adjacent data and the mobile address** are collected from an
  account made minutes earlier, with no wording on why or who sees them (same
  gap as §2 for the app). User and solicitor.
- **Age.** The web asks for a date of birth (16+, like the app) only when the
  account has none. Neither the web nor `prepare_checkout` checks a service's
  `min_age` (also true of the app). Solicitor, then user.

## 31. Home-screen widgets (2026-12-18)

Three widgets ship in the code (not yet in a public build): a client's next
appointment, a client's "you're due" maintenance reminders, and a provider's
"Your day". The app copies display text into the phone's widget store (the iOS
App Group `group.com.cerviced.app`, or Android's widget store), outside the
app's encrypted session storage. Sign-out, losing the hat, and account deletion
(which signs out) clear it. Raise before a public build ships widgets:

- **The Privacy Policy doesn't mention widgets** or the copies on the device
  (extends §1). User, then solicitor.
- **A provider's widget shows clients' first names, times and services.** The
  owner chose to show the service. On iOS the service is hidden while the phone
  is locked (lock screen, StandBy). Android has no such hiding, so anyone holding
  an unlocked phone reads "Jade · 11:00am · Lash lift". Services can be
  health-adjacent (extends §2). Decide: accept and record it, drop the service
  on Android, or let providers turn it on. User, then solicitor.
- **Clients aren't told** their name and treatment can appear on their
  artist's home screen. Decide whether Terms or Privacy say so, or providers
  acknowledge it. Solicitor.
- **App Store privacy labels and Play Data Safety**: confirm the existing
  answers still hold (likely no new data type). User.

## 32. Filling in a provider's form on the website (2026-12-20)

A client without the app now gets an email with a link to fill in the
provider's form on cerviced.co (extends §2). The owner approved the flow and
the wording; no lawyer has seen either. To raise:

- **The consent tick's wording is a draft**: "I'm happy for {provider} to use my
  answers, including anything about my health, for this appointment." Whether
  that is valid explicit consent for health data, names everyone who handles it
  (CERVICED stores it), and says how to withdraw it. Solicitor.
- **There is no way to withdraw the consent** or delete one form's answers,
  short of deleting the account. User, then solicitor.
- **Older app builds still send answers without the tick**, and forms answered
  before this have none (`answers_consent_at` is NULL for both). Decide whether
  to require a new build. User.
- **The link in the email is the only proof of who's answering.** Anyone it is
  forwarded to can fill the form in and sign it with a typed name. Sent answers
  are never shown on the page. Solicitor, for how far the signature counts.
- **The booking page doesn't link the Privacy Policy** beside the tick. User,
  then solicitor.

## 33. Questions asked before booking (2026-12-20)

A provider can ask questions before a client books ("Are you pregnant?") and
set an answer to stop the booking. Health answers are now saved onto a held
booking straight after the time is held, before payment: a new place health
data is stored. A hold that lapses unpaid is deleted with its answers; a paid
booking keeps them, and neither side can change or delete them from the app.
Open points to raise, not resolved (cerviced-legal-flagger, 2026-12-20):

- The consent tick is a condition of booking with that provider. A solicitor
  should say whether explicit consent is the right basis, given it isn't
  freely refusable without losing the booking.
- The tick (owner-approved 2026-12-20) reads: "I agree to share these
  answers, including anything about my health, with {provider} so they can
  decide whether they can do this treatment." Its second sentence, "CERVICED
  keeps them with my booking, or deletes them if I don't book.", was taken out
  at the owner's request on 2026-12-24, so the tick no longer says what happens
  to the answers. A "Privacy Policy" link under it opens
  cerviced.co/legal#privacy, but that page doesn't yet mention these answers.
  It doesn't name CERVICED's hosting, and gives no retention period.
- Clients can't withdraw consent or delete answers once booked (as section
  32). Owner's call 2026-12-20: leave it; a client who asks is handled by
  email, by hand.
- A booking can be refused on a health answer by the provider's own rule.
  A person (the provider) sets the rule in advance; whether that counts as an
  automated decision under UK GDPR is for a solicitor.
- The stop line names the provider (owner, 2026-12-20): "You can't go ahead
  with this booking as it doesn't meet {provider}'s requirements.", so it
  doesn't read as CERVICED refusing the client.

## 34. Listings promoted on Home: Artists to know and treatment rows (2026-12-21)

Home now shows "Not on CERVICED yet" listings in its own sections, not only
when a client searches: ARTISTS TO KNOW (listings the owner flagged
`is_featured`) and one row each for FRONTALS, LIP FILLERS and ACRYLICS
(listings whose read service menu offers it). Clients can also bookmark a
listing; a business that later claims it keeps those clients as savers
(owner's decision, 2026-12-21). To raise, not resolved:

- **Lip fillers on the first screen.** Dermal fillers are an injectable
  treatment and ASA/CAP rules restrict how they are promoted (and bar
  targeting under-18s); Home has no age check. The owner chose to show the
  row; a lawyer should confirm the row's wording and placement are allowed.
- **Promotion versus being findable.** §29 covered listing businesses in
  Search. Featuring them on Home (their logo, often their own photo) is a
  bigger step for businesses that haven't agreed to it: lawful basis,
  Article 14 notice and the takedown route should cover it.
- **"ARTISTS TO KNOW" reads as a recommendation**; the owner picked it
  after that was raised.
- **Listing bookmarks** are new personal data (a client's link to a business
  not on the app) that the Privacy Policy doesn't mention yet.

## 35. The Weekly: a marketing email that's on by default (2026-12-30)

**What changed.** The client's "Weekly Summary" switch, which nothing ever
read, became **The Weekly** ("One email a week: the looks everyone's saving,
new artists, and when you're due"). It is now **on by default** for new
accounts, and migration `20261230150000` turned it on for every existing
account not under 18. The owner chose this (2026-12-30) after the
legal-flagger's options below. Accounts with no birth date count as under 18
(`social_is_minor`) and stay off. Every change is recorded in
`marketing_email_choices`: when it changed, whether it came from the default,
the backfill, settings or an unsubscribe link, and the wording version. **No
email is sent yet.** The sender isn't built.

**Raise before the first send:**
- **The Privacy Policy says the opposite.** `waitlist/legal/index.html` says
  "We only send marketing … if you have agreed to receive it" and lists the
  basis as consent. A default-on email makes that untrue. The policy needs
  new wording from the owner before anything goes out.
- **PECR consent.** A switch nobody touched isn't consent. The soft opt-in
  (reg 22(3)) could at best cover clients who paid for a booking, and only if
  they were offered an opt-out when their address was collected. Existing
  accounts weren't. It's arguable whether a marketplace promoting other
  providers counts as "our own similar services". Accounts that never booked
  have no soft opt-in. The flagger rated this high risk for them and medium
  for paying clients. Take it to a solicitor.
- **"You're due" uses Beauty Profile data**, which the policy says is never
  used for marketing. Maintenance reminders are opt-in (default off). Show it
  only to clients with maintenance reminders on, or leave it out.
- **The footer line "because you said yes to it"** must not ship to anyone
  who got the email by default.
- **The sender must skip under-18s at send time.** A new account starts on
  before its age is known. It also needs a one-click unsubscribe that works
  without signing in, a List-Unsubscribe header, the company name and
  address, and the unsubscribe acted on promptly.
- **Featured providers.** Check the provider Terms licence covers using their
  photos, names and handles in CERVICED's marketing email. Also check client
  faces in work photos.
- The switch sits on a mostly-push settings screen (see §8).
