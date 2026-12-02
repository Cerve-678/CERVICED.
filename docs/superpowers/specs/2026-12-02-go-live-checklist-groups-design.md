# Go-live checklist, grouped (design)

Date: 2026-12-02. Mockup: Layout 2 in the session mockup (`go-live-checklist-mockup.html`).

## Intent

The provider's setup checklist on My Profile should cover everything a
CERVICED account needs to be fully set up and working, grouped the way the app
is laid out: Profile (Info Reg), Payments, Business Details, Business Profile.
When a provider has filled in part of something, the checklist names what's
still missing.

## Goals

- One checklist that covers Info Reg, Payments, Business Details (policies,
  info, services & pricing, about you, scheduling) and Business Profile
  (branding, communications, automations).
- The rows that stop a provider going live stay exactly as they are today.
  Everything new is a suggestion that only counts toward the setup ring/bar.
- A half-done row says what's missing ("Missing: languages, patch test").

## Non-goals

- No change to what makes a provider live. No migration, no change to
  `check_and_set_provider_live()`. The rule in `goLiveStatus.ts` stands: never
  mark a row blocking unless the server gates on it.
- Link-only providers keep their own four-step list
  (`buildLinkOnlyGoLiveSteps`), untouched.
- Home's card keeps showing only the required rows.

## Anti-goals

- A row that ticks when the provider hasn't actually chosen anything, or one
  that stays unticked after they've filled it in.
- Copy that says a suggestion stops clients finding them.
- Two rows for the same fields (Info Reg's contact page and Business Info both
  edit Instagram/website, so there is one row for them).

## Approaches considered

1. **Grouped card**: all rows inside the My Profile card, finished groups
   shrink to one line. Everything in one place, but long for a new provider.
2. **Short card + checklist page (picked)**: the card shows the ring, the
   headline, the bar, and one line per group. Tapping opens a Setup checklist
   page with every row. A tidy dashboard with room to explain each row, at the
   cost of one extra tap and one new screen.
3. **Card + menu badges**: Layout 1 plus "N left" badges on the Business
   Profile menu. The most visible option, but it touches more screens, and the
   badges and the card must never disagree.

The user picked 2.

## What they see

**My Profile card** (replaces the current flat step list):
- The ring with % and the headline, as today (Not live yet / Live — a few
  things left / Live — clients can find you).
- `YOUR SETUP` on the left and `3 required · 9 suggested left` on the right,
  above the progress bar. When nothing is left, it reads `Everything's set up`.
  No "x/17" or "4/6" counts anywhere (user, 2026-12-02).
- Four group lines: group name; "Next: <first missing row> · +N more" or "All
  done"; an amber `N REQUIRED` tag when the group has required rows left;
  "N left" on the right, or a tick.
- A `See full checklist` pill. Tapping it or any group line opens the page.

**Setup checklist page** (new screen on the My Profile stack):
- Back button, title "Setup checklist", one line of explanation, then the same
  bar and the same words.
- One card per group: name, "N left" or a tick, "In <screen>", then every row.
  Undone rows come first (required ones first), each with its hint. Done rows
  are ticked and struck through.
- Tapping an undone row opens the screen that fixes it (same pushes as today's
  `GO_LIVE_STEP_SCREENS`; portfolio keeps its inline-picker special case).

## The rows (17)

`*` = required (stops going live, unchanged from today).

| Group | Row | Ticks when | Opens |
|---|---|---|---|
| Profile | Add your logo* | `logo_url` set | EditProfile |
| | Add your business address* | geocoded address (`hasMyProviderGoLiveAddress`) | EditProfile |
| | Add at least one service* | service count > 0 | EditProfile |
| | Write your business introduction | `about_text` not blank | EditProfile |
| | Add portfolio photos | 1 or more portfolio items | inline picker |
| | Add your contact details & links | (`phone` or `email`) and (`instagram`, `tiktok` or `website`) | EditProfile |
| | Set your Terms & Conditions | terms text not blank (existing `termsSet`) | EditProfile |
| Payments | Connect Stripe so you can be paid* | `stripe_charges_enabled` | Payments |
| | Choose how deposits are taken* | `resolveDepositMode(booking_policies) !== null` | Payments |
| Business Details | Set your schedule & availability* | 1 or more open days | ProviderSchedule |
| | Set your booking policies* | `booking_policies.cancelNotice` set | Policies |
| | Add your specialties & price range | 1 or more specialties and (`price_tier` or `price_bands` non-empty) | ServicesPricing |
| | Fill in About You | `patch_test_policy`, `qualifications`, `languages_spoken` filled, plus `service_locations` if the provider travels (`providerTravelsToClient`) | AboutYou |
| | Check your booking settings | Scheduling saved once, or any setting differs from the default | Scheduling |
| Business Profile | Choose your page style & colours | Branding saved once, or `profile_theme` ≠ `'app'`, or `accent_color` set | Branding |
| | Set how booked clients reach you | Communications saved once, or `preferred_contact_methods` ≠ `{in_app}` | Communications |
| | Choose your automations | `automation_settings.rebookingNudgeWeeks` set (existing) | Automations |

Hints for partial rows name exactly what's missing, e.g. "Missing: price
range", "Missing: languages, patch test".

## Decisions made in the conversation

- Option A: new rows are suggestions only. Required rows are unchanged
  (user, 2026-12-02).
- Layout 2 (user).
- Bar kept, counts replaced by "3 required · 9 suggested left" (user).

## Calls made in the design (the user can correct these)

1. **Stripe and the deposit choice are two rows again.** On 2026-11-16 the user
   asked for one combined row. Inside a Payments group, two rows say which half
   is missing. This also means Home's required list shows two Payments rows.
2. **Contact details & links is one row, under Profile**, because Info Reg's
   contact page and Business Info both edit the same columns.
3. **"Saved once" marker.** The DB fills in defaults for
   `preferred_contact_methods` (`{in_app}`), `profile_theme` (`'app'`) and the
   scheduling columns (30/30/0/0). All 17 live providers have non-null values,
   so nothing records whether a provider has ever saved those screens. On save,
   Branding, Communications and Scheduling each merge a key into
   `providers.automation_settings` (e.g. `setupSaved.branding = true`) through
   the existing `mergeProviderAutomationSettings`. That needs no migration and
   follows the same precedent as Automations' `rebookingNudgeWeeks`. A
   non-default value also ticks the row, so a provider who already customised
   it isn't told to do it again.
4. **The 80% rule stays.** The card leads My Profile until 80%. With 17 rows, a
   live provider who has only the old ten done sits near 59%, so their card
   moves back to the top. That's intended: it's the nudge.
5. **The ring's % and word** (Setup / Live / Excellent) are computed exactly as
   today, over all 17 rows.

## Left to the builder

- Where the specialties read comes from (`getProviderSpecialties`), keeping the
  fetch to one `Promise.all` and no N+1.
- i18n: new strings go in the `en` catalogs, plus every other shipped language,
  as the translation rollout requires.
- Tests alongside the existing `goLive*` tests: group building, done rules
  (especially the partial/missing hints), the "left" wording, and that blocking
  rows are unchanged.
- Remove the old flat step list from My Profile in the same change. No two
  versions left side by side.
