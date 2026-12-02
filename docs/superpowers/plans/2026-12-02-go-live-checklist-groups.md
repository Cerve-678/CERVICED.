# Grouped Setup Checklist Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace My Profile's flat go-live step list with a short grouped card (Profile / Payments / Business Details / Business Profile) that opens a new Setup checklist page covering 17 rows.

**Architecture:** `goLiveStatus.ts` keeps owning the blocking rows (the server mirror). A new pure module `setupChecklist.ts` folds those rows plus six new suggestion rows into four groups and the "N required · N suggested left" words. My Profile renders the short card from it. A new `SetupChecklistScreen` on the My Profile stack loads the same inputs itself, on focus.

**Tech Stack:** React Native / Expo, TypeScript, Supabase via `databaseService`, jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-02-go-live-checklist-groups-design.md`

## Global Constraints

- No migration, and no change to `check_and_set_provider_live()`. Blocking rows stay exactly the server's set.
- Copy never says a suggestion stops clients finding the provider.
- No "x/17" or "4/6" counts anywhere. The bar is labelled `YOUR SETUP` on the left and `{r} required · {s} suggested left` on the right (drop whichever part is 0), or `Everything's set up`.
- Link-only providers (`booking_mode === 'external'`) are untouched. They keep `buildLinkOnlyGoLiveSteps`.
- Supabase only through `databaseService`. Failed reads throw and are logged by the caller. A failed read is never shown as "not done".
- New strings go in `en` plus `de`, `es`, `fr` and `pl` (`i18nCatalogs.test.ts` enforces parity).
- `automation_settings` is merged shallowly (`||` in `merge_provider_automation_settings`), so saved markers are flat top-level keys, never a nested object.

## Review Focus

1. Admin-made blank provider (`detailsPending`): the `ownerDetails` row still comes first, inside Profile, and blocks. Test in Task 3.
2. A salon or studio provider is never told "Missing: areas you cover". That's only for `providerTravelsToClient(business_type)`. Test in Task 3.
3. Stripe connected but no deposit choice: Payments shows 1 left with a required tag, and the headline still says "Not live yet". Tests in Tasks 1 and 3.
4. A provider who customised Branding or Communications before this ships, and never saves again, sees those rows ticked (non-default value). Test in Task 3.
5. The specialties read fails: the new suggestion rows are left out (extras `null`), not shown as undone. Test in Task 3. The UI path is checked in Task 6.

---

### Task 1: Stripe and deposit become two required rows

**Files:**
- Modify: `src/features/providers/goLiveStatus.ts` (`buildGoLiveSteps`, the stripe/payment ternary)
- Modify: `src/screens/provider/ProviderHomeScreen.tsx:396` (comment only, the map already has both keys)
- Test: `src/tests/goLiveStripeStep.test.ts`

**Interfaces:**
- Produces: when `stripeSet !== undefined`, `buildGoLiveSteps` emits `stripe` (done = `stripeSet`, label `providerProfile.goLive.step.stripe`) immediately followed by `payment` (done = `paymentSet`). When undefined, only `payment`, as today.

- [ ] **Step 1: Update the tests.** Rewrite the second and third cases:
  - `'adds a blocking Stripe row beside the deposit row when the feature is on'`: with `stripeSet: false`, both `stripe` and `payment` exist and are blocking, and `steps.filter(s => s.blocking)` has length **7**.
  - `'ticks Stripe and the deposit choice separately'`: `stripeSet: true, paymentSet: false` gives stripe done and payment not done.
  - Position case: `keys.indexOf('stripe') === keys.indexOf('policies') + 1` and `keys.indexOf('payment') === keys.indexOf('stripe') + 1`.
- [ ] **Step 2:** `npx jest src/tests/goLiveStripeStep.test.ts` fails.
- [ ] **Step 3:** Change the ternary to spread `[stripe, payment]` when `stripeSet !== undefined`. Update the doc comments that say "one row" (the module header and the ternary comment) to say the deposit choice and Stripe are separate rows (user, 2026-12-02). Change en `providerProfile.goLive.step.stripe` to "Connect Stripe so you can be paid" and `...step.payment` to "Choose how deposits are taken", and update de/es/fr/pl to match.
- [ ] **Step 4:** `npx jest src/tests/goLive` passes.
- [ ] **Step 5:** Commit: `feat(go-live): show connecting Stripe and choosing deposits as two separate rows`.

### Task 2: Saved markers for Branding, Communications and Scheduling

**Files:**
- Modify: `src/types/database.ts:483` (`automation_settings` type)
- Modify: `src/screens/provider/BrandingScreen.tsx:495` (after `updateProviderBranding` succeeds)
- Modify: `src/screens/provider/ProviderCommunicationsScreen.tsx:198` (inside the same `Promise.all`)
- Modify: `src/screens/provider/SchedulingScreen.tsx:252` (inside `handleSave`'s writes)

**Interfaces:**
- Produces: `automation_settings.brandingSaved?: boolean`, `.commsSaved?: boolean`, `.schedulingSaved?: boolean`. Each is written `true` via `mergeProviderAutomationSettings(providerId, { <key>: true })` as part of that screen's save.

- [ ] **Step 1:** Add the three optional keys to the type, each with a one-line doc saying it is only a "has saved this screen" marker for the setup checklist, and that it is flat because the merge RPC is shallow.
- [ ] **Step 2:** Add the merge call to each save path, inside the existing try, so a failure surfaces through that screen's existing error toast. Communications and Scheduling add it to their `Promise.all`. Branding awaits it after `updateProviderBranding`.
- [ ] **Step 3:** `npx tsc --noEmit` is clean.
- [ ] **Step 4:** Commit: `feat(setup): remember when a provider has saved Branding, Communications or Scheduling`.

### Task 3: `setupChecklist.ts`, the grouped checklist model

**Files:**
- Create: `src/features/providers/setupChecklist.ts`
- Modify: `src/i18n/catalogs/en/providerProfile.ts` (new `providerProfile.setup.*` keys)
- Test: `src/tests/setupChecklist.test.ts`

**Interfaces:**
- Consumes: `GoLiveStatus`, `buildGoLiveSteps`, `GoLiveStepKey` (Task 1); `providerTravelsToClient` from `features/business-details/options`; `DbProvider`.
- Produces:
  ```ts
  export type SetupGroupKey = 'profile' | 'payments' | 'details' | 'brand';
  export type SetupRowKey = GoLiveStepKey | 'contact' | 'pricing' | 'aboutYou' | 'bookingSettings' | 'branding' | 'comms';
  export interface SetupRow { key: SetupRowKey; label: string; hint: string; done: boolean; blocking: boolean }
  export interface SetupGroup { key: SetupGroupKey; name: string; where: string; rows: SetupRow[]; left: number; requiredLeft: number }
  export interface SetupChecklist { groups: SetupGroup[]; done: number; total: number; ratio: number; requiredLeft: number; suggestedLeft: number }
  export type ContactGap = 'phoneOrEmail' | 'link';
  export type PricingGap = 'specialty' | 'priceRange';
  export type AboutGap = 'patchTest' | 'qualifications' | 'languages' | 'areas';
  export interface SetupExtras { contactGaps: ContactGap[]; pricingGaps: PricingGap[]; aboutGaps: AboutGap[]; bookingSettingsSet: boolean; brandingSet: boolean; commsSet: boolean }
  export function deriveSetupExtras(profile: DbProvider, specialtyCount: number): SetupExtras;
  export function buildSetupChecklist(status: GoLiveStatus, extras: SetupExtras | null): SetupChecklist;
  export function setupLeftWords(c: SetupChecklist): string;
  export function firstMissingLine(group: SetupGroup): string; // "Next: <label> · +N more" | "All done"
  ```

Group membership and order (undone rows sort first, then blocking before suggestions; the original order otherwise):
- profile: `ownerDetails`, `logo`, `address`, `services`, `profile` (intro), `portfolio`, `contact`, `terms`
- payments: `stripe`, `payment`
- details: `schedule`, `policies`, `pricing`, `aboutYou`, `bookingSettings`
- brand: `branding`, `comms`, `automations`

Rows whose input is `undefined` or `null` are left out (portfolio/terms/automations follow the existing `GoLiveStatus` rule; the six extras rows are left out when `extras` is `null`). A group with no rows is dropped.

Done rules in `deriveSetupExtras` (from the spec table):
- contact gaps: `phoneOrEmail` if neither `phone` nor `email` is non-blank; `link` if none of `instagram`, `tiktok`, `website` is non-blank.
- pricing gaps: `specialty` if `specialtyCount === 0`; `priceRange` if `!price_tier && price_bands.length === 0`.
- about gaps: `patchTest` if `!patch_test_policy`; `qualifications` if blank; `languages` if `!languages_spoken?.length`; `areas` only if `providerTravelsToClient(business_type) && !service_locations?.length`.
- `bookingSettingsSet`: `automation_settings?.schedulingSaved === true || booking_window_days !== 30 || slot_interval_mins !== 30 || buffer_mins !== 0 || min_booking_notice_hrs !== 0`.
- `brandingSet`: `brandingSaved === true || (!!profile_theme && profile_theme !== 'app') || !!accent_color`.
- `commsSet`: `commsSaved === true || !(preferred_contact_methods?.length === 1 && preferred_contact_methods[0] === 'in_app')`.

en copy (fixed):
- Group names: `Profile`, `Payments`, `Business Details`, `Business Profile`. Where: `Edit profile`, `Payments`, `Business Details`, `Business Profile`.
- Rows: contact "Add your contact details & links"; pricing "Add your specialties & price range"; aboutYou "Fill in About You"; bookingSettings "Check your booking settings"; branding "Choose your page style & colours"; comms "Set how booked clients reach you". Existing rows keep their labels.
- Hints: gap rows read `Missing: {list}`, with gaps joined by ", " and named "phone or email", "Instagram, TikTok or website", "a specialty", "price range", "patch test", "qualifications", "languages", "areas you cover". Other hints: logo "Shows on your profile and in Search"; address "Add it so clients can find you on the map"; services "Clients book a service, so you need one"; profile "A few lines about you and your work"; portfolio "At least one photo of your work"; terms "Clients agree to these before they book"; stripe "Stripe needs your details before you can be paid"; payment "Full amount, deposit, or no deposit"; schedule "Clients can't see any times until this is set"; policies "Cancellations, reschedules and no-shows"; bookingSettings "Notice, buffer and how far ahead clients can book"; branding "Your page is still on the starter look"; comms "In-app messages only, until you choose"; automations "Rebooking nudges and review requests"; ownerDetails: reuse `OWNER_DETAILS_GO_LIVE_MESSAGE`'s first sentence.
- Words: `{r} required · {s} suggested left`, `{n} required left`, `{n} suggested left`, `Everything's set up`, `Next: {label}`, `+{n} more`, `All done`, `{n} left`.

- [ ] **Step 1: Write `src/tests/setupChecklist.test.ts`**, with a full `DbProvider`-shaped fixture helper and these cases:
  - `'puts all 17 rows in four groups when every input is present'`: total 17; group keys `['profile','payments','details','brand']`; row counts 7/2/5/3.
  - `'keeps exactly the go-live blocking rows blocking'`: the set of blocking keys equals `buildGoLiveSteps(status).filter(s=>s.blocking).map(s=>s.key)`.
  - `'puts the owner-details row first in Profile and blocking'` (Review Focus 1).
  - `'names what is missing in a partial About You'`: `aboutGaps: ['languages','patchTest']` gives hint `Missing: patch test, languages` (gap order is fixed: patchTest, qualifications, languages, areas).
  - `'only asks a travelling provider for areas'`: same profile, salon `business_type` has no `areas` gap, mobile has `areas` (Review Focus 2).
  - `'counts Stripe-without-deposit as one required left in Payments'` (Review Focus 3).
  - `'ticks branding and comms from customised values without the saved marker'` (Review Focus 4).
  - `'leaves the extras rows out when extras is null'`: total 11, no `pricing` key (Review Focus 5).
  - `'words'`: `setupLeftWords` gives `3 required · 9 suggested left`, `9 suggested left` when required is 0, and `Everything's set up` when both are 0. `firstMissingLine` gives `Next: Add your logo · +2 more` and `All done`.
- [ ] **Step 2:** `npx jest src/tests/setupChecklist.test.ts` fails (module missing).
- [ ] **Step 3:** Implement `setupChecklist.ts` and the en keys. Labels for existing keys come from `buildGoLiveSteps`, so there's one source for those.
- [ ] **Step 4:** The test passes. Also run `npx jest src/tests/i18n`. It is expected to fail on parity until Task 4.
- [ ] **Step 5:** Commit (with Task 4, so main never has a catalog-parity failure).

### Task 4: Translations

**Files:** `src/i18n/catalogs/{de,es,fr,pl}/providerProfile.ts`

- [ ] **Step 1:** Add every new `providerProfile.setup.*` key, translated, keeping `{placeholders}` identical.
- [ ] **Step 2:** `npx jest src/tests/i18n src/tests/setupChecklist.test.ts` passes.
- [ ] **Step 3:** Commit Tasks 3 and 4 together: `feat(setup): group the setup checklist into Profile, Payments, Business Details and Business Profile`.

### Task 5: Setup checklist page

**Files:**
- Create: `src/screens/provider/SetupChecklistScreen.tsx`
- Modify: `src/features/providers/setupChecklist.ts` (add a loader)
- Modify: `src/navigation/types.ts:313` (add `SetupChecklist: undefined; ServicesPricing: undefined; AboutYou: undefined; Communications: undefined;`)
- Modify: `src/navigation/provider/tabs/ProviderServicesNavigator.tsx` (register all four, `headerShown: false, presentation: 'card'`, each with a one-line "why registered here" comment like its neighbours)

**Interfaces:**
- Produces: `export async function fetchSetupChecklist(): Promise<SetupChecklist | null>` in `setupChecklist.ts`. It takes the caller's own row (`getMyProviderProfile`), returns null for a missing row or a link-only provider, then in one `Promise.all` runs `fetchGoLiveStatus(profile)`, `countProviderPortfolioItems`, `getMyProviderTermsText` and `getProviderSpecialties(profile.id)`. If only the specialties read fails, it builds with `extras: null` and logs the error. Any other failure throws.
- Produces: `export const SETUP_ROW_SCREENS: Record<Exclude<SetupRowKey, 'ownerDetails' | 'portfolio'>, keyof ProviderServicesStackParamList>`. It extends My Profile's existing map with contact→`EditProfile`, pricing→`ServicesPricing`, aboutYou→`AboutYou`, bookingSettings→`Scheduling`, branding→`Branding`, comms→`Communications`. My Profile's `GO_LIVE_STEP_SCREENS` is deleted in Task 6 in favour of this.

- [ ] **Step 1:** Build the screen using `BusinessDetailsScreen`'s chrome (`useBusinessPalette`, header with a title and a close button, `FocusAwareStatusBar`, `activeOpacity` and haptics as there). Content:
  - Title "Setup checklist" and one line: "Required rows stop clients finding you. The rest make your page complete."
  - The bar block (YOUR SETUP + `setupLeftWords`, a 6px track, amber `#FF9500` while not live, accent once live).
  - One card per group: name, `{n} left` or a check icon, `In {where}`, then the rows. Undone rows: an empty circle, the label, the hint, an amber REQUIRED tag if blocking, and a chevron. Done rows: a check, struck-through label, no hint, not tappable.
- [ ] **Step 2:** Row taps: `ownerDetails` → `AccountHolderDetails` `{ addDetailsForCurrentUser: true }`; `portfolio` → `EditProfile` (Info Reg's page 02 holds the portfolio). Everything else uses `SETUP_ROW_SCREENS`.
- [ ] **Step 3:** Load with `useFocusEffect` plus an `active` flag. Show a spinner while loading. On error: log with `logger.error('[SetupChecklist] load failed:', e)`, then show "Couldn't load your checklist" with a Try again button.
- [ ] **Step 4:** `npx tsc --noEmit` is clean.
- [ ] **Step 5:** Commit: `feat(setup): add a Setup checklist page listing every setup row and what's missing`.

### Task 6: My Profile short card

**Files:**
- Modify: `src/screens/provider/ProviderMyProfileScreen.tsx` (`GO_LIVE_STEP_SCREENS` ~180, `setup`/`showSteps` ~1150-1175, `handleGoLiveStep` ~1533, the status card ~1765-1900)
- Test: `src/tests/goLiveCardPlacement.test.ts` (existing; must still pass)

**Interfaces:**
- Consumes: `deriveSetupExtras`, `buildSetupChecklist`, `setupLeftWords`, `firstMissingLine`, `SETUP_ROW_SCREENS` (Tasks 3 and 5).

- [ ] **Step 1:** Add `getProviderSpecialties(profile.id)` to the first wave. Store `specialtyCount: number | null`, with null on a failed read (log it). Build `checklist = buildSetupChecklist(goLiveWithHealth, specialtyCount === null ? null : deriveSetupExtras(profile, specialtyCount))` in a `useMemo`. `profile` here is the provider row this screen already holds.
- [ ] **Step 2:** Drive the ring and `goLiveCardLeads` from `checklist.ratio` and `checklist` percent. Keep the existing word logic (Setup / Almost / Live / Excellent) and the headline from `buildGoLiveHeadline`.
- [ ] **Step 3:** Replace the expandable `stepList` with: the bar block (same as Task 5), then one tappable line per group (empty circle or check, name, `firstMissingLine`, `{n} REQUIRED` tag when `requiredLeft > 0`, `{n} left` or nothing, chevron), each pushing `SetupChecklist`. Replace the View/Hide details pill with "See full checklist", which also pushes `SetupChecklist`.
- [ ] **Step 4:** Delete what's now dead: `stepsOpen`/`showSteps`/`handleToggleSteps`, `GO_LIVE_STEP_SCREENS`, `handleGoLiveStep` (if nothing else calls it), the `SETUP · N STEPS` header, the old `stepRow`/`stepLabel`/`requiredTag` styles if unused, and the `myProfile.status.viewDetails`/`hideDetails` keys in every catalog if they have no other callers (grep first). Check `myProfileTour.ts`: the tour step that points at the status card must still find `tourStatusRef`.
- [ ] **Step 5:** `npx tsc --noEmit` and `npm test` are both clean.
- [ ] **Step 6:** Commit: `feat(my-profile): show setup as four groups with a bar, opening the full checklist`.

### Task 7: Verify and finish

- [ ] **Step 1:** Run the app (the `run` skill). Sign in as a provider with partial setup. Check the card shows four lines and the words; open the page, tap a missing row, fix it, come back, and the row is ticked. Check both themes. If the app can't be run here, say so plainly.
- [ ] **Step 2:** Review the diff with the `cerviced-scalability-review` pass (one extra read in the first wave, no N+1) and `cerviced-design-review` (the new screen), and fix what they find.
- [ ] **Step 3:** Update `APP_STATE.md`'s go-live section and the auto-memory (new file plus a MEMORY.md line).
- [ ] **Step 4:** Push the branch and open a PR.
