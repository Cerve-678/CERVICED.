# Page Section Order Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A provider drags the sections of their page into their own order in Branding → Layout. The order shows on their page in the app and on the web page, and it is kept across page styles.

**Architecture:** A pure module (`sectionOrder.ts`) turns a saved list of block keys plus the page style into the order to render. It also produces a "slot" map, so styles whose colours step down the page colour each section by its place. `ProviderPageSheet` renders its blocks from a keyed map in that order. One nullable column, `providers.section_order`, stores the list.

**Tech Stack:** React Native / Expo, TypeScript, Supabase (Postgres), jest-expo, @testing-library/react-native.

**Spec:** `docs/superpowers/specs/2026-12-07-page-section-order-design.md`

## Global Constraints

- A provider with no saved order (`section_order` NULL) must see their page exactly as today, on every style.
- The order is kept when the provider changes page style. "Back to how <style> sets it" sets it back to NULL.
- Fixed, never reordered: everything in the top of the page, the jump bar (Cover/Lounge), Latte's Book bar (last), and Story-style policy pictures (`policyPlacement === 'top'`), which stay at the top.
- Classic: About and Policies are one row, "About & policies". A saved order with them apart renders the combined card at About's place.
- Latte / Torn Paper / Velvet are coloured **by place**: the nth key on the page takes the colour today's nth key has.
- Supabase only from `src/services/database/*` through `databaseService`. No `any`. Database functions throw on error.
- The migration follows `supabase/MIGRATION_OWNER.md`: take the lock, number above live `max(version)`, and **stop and ask the user before applying it live**.
- Copy is in UK English, in CERVICED's voice. The strings in Task 6 are **pending the owner's sign-off**. Don't build them in until it's given.
- Colours come from `useTheme().palette`. `<Image fadeDuration={0}>`. Keys are entity keys, not indexes.
- Done means: `npx tsc --noEmit`, `npm test` and `npm run lint` (0 errors) all pass.

## Review Focus

1. **A saved order containing an unknown, duplicate or garbage value** (an older or newer build, or a hand-edited row) must still render every section once. Pinned in Task 1 (`resolveBlockOrder` garbage cases).
2. **A link-only provider** has no Services block (Specialities instead) and no Reviews. A saved order must not create empty gaps or crash. Pinned in Task 4 (link-only render case).
3. **Switching to Classic from an order where About and Policies are apart** must render one combined card, at About's place, once. Pinned in Task 1 and Task 4.
4. **Pressing "Back to how <style> sets it" and saving** must write NULL, not the style's current order. Otherwise a later style switch would carry the old style's order with it. Pinned in Task 6 (save payload test).
5. **Latte with Photos dragged to the top** must still get darker down the page and end on its deepest band before the Book bar. Pinned in Task 2 (slot monotonic test).

---

## File Structure

| File | Responsibility |
|---|---|
| Create `src/features/providers/page/sectionOrder.ts` | Block keys, each style's default order, resolve and normalise a saved order, pinned blocks, Classic row merge/expand, slot map |
| Create `src/tests/sectionOrder.test.ts` | Unit tests for the above |
| Modify `src/features/providers/ProfilePageStyle.tsx` | `PageStylePalette.sectionSlots`; slot-aware `pourPalette`, `showsDividerAbove`, Velvet tab side |
| Create `src/tests/sectionSlotsPalette.test.ts` | Slot-aware palette tests |
| Create `supabase/migrations/<version>_providers_section_order.sql` | The column |
| Modify `src/types/supabase.ts`, `src/types/database.ts` | Regenerated / extended types |
| Modify `src/services/database/providers.ts` | Select `section_order` (public fields + own branding) |
| Modify `src/services/database/providerAccount.ts` | `updateProviderBranding` writes `section_order` |
| Modify `src/features/providers/profileTypes.ts`, `profileMapper.ts` | `sectionOrder: PageBlockKey[] \| null` |
| Modify `src/services/providerRegistrationService.ts` | Cached own-page record carries `sectionOrder` |
| Modify `src/features/providers/page/ProviderPageSheet.tsx` | Keyed block map rendered in resolved order; slotted palette |
| Modify `src/features/providers/page/jumpTargets.ts` | Targets follow the resolved order |
| Modify `src/screens/client/ProviderProfileScreen.tsx`, `src/web/ProviderWebPage.tsx` | Pass order into `pageJumpTargets` |
| Create `src/tests/providerPageSheetOrder.test.tsx` | Render-order tests |
| Modify `src/features/providers/ProfileStylePreview.tsx` | Preview follows the draft order for the sections it shows |
| Create `src/features/providers/SectionOrderCard.tsx` | Branding's drag list card |
| Modify `src/screens/provider/BrandingScreen.tsx` | Draft state, load, save, reset, preview wiring |
| Modify `src/i18n/catalogs/en/providerProfile.ts` | Copy |

---

### Task 1: Section order logic

**Files:**
- Create: `src/features/providers/page/sectionOrder.ts`
- Test: `src/tests/sectionOrder.test.ts`

**Interfaces:**
- Consumes: `PageStyle`, `PageSectionKey`, `PAGE_STYLES` from `src/constants/pageStyles.ts`; `policyPicturePlacement` in `constants/pageStyles.ts` (returns `'top' | 'afterServices'`). Task 1 exports `type PolicyPicturePlacement = ReturnType<typeof policyPicturePlacement>`.
- Produces:
  ```ts
  export type PageBlockKey =
    | 'about' | 'policies' | 'services' | 'policyPictures' | 'reviews'
    | 'hoursContact' | 'photos' | 'additionalInfo' | 'ownSections';
  export const PAGE_BLOCK_KEYS: readonly PageBlockKey[]; // in the plain (non-portfolioFirst) default order
  export const BLOCK_SECTIONS: Record<PageBlockKey, readonly PageSectionKey[]>;
  export function isClassicCombined(style: PageStyle): boolean;           // !style.separateAboutAndPolicies
  export function styleBlockOrder(style: PageStyle): PageBlockKey[];
  export function normalizeSectionOrder(raw: unknown): PageBlockKey[] | null;
  export function resolveBlockOrder(saved: readonly PageBlockKey[] | null, style: PageStyle): PageBlockKey[];
  export function pinnedBlocks(style: PageStyle, policyPlacement: PolicyPicturePlacement): PageBlockKey[];
  export type SectionRowKey = PageBlockKey | 'aboutPolicies';
  export function toRows(order: readonly PageBlockKey[], style: PageStyle): SectionRowKey[];
  export function fromRows(rows: readonly SectionRowKey[], style: PageStyle): PageBlockKey[];
  export function sectionSlots(
    order: readonly PageBlockKey[], style: PageStyle, isLinkOnly: boolean,
  ): Partial<Record<PageSectionKey, PageSectionKey>> | undefined;
  ```

Values the spec pins:
- `BLOCK_SECTIONS`: `about: ['about']`, `policies: ['policies']`, `services: ['services']` (link-only uses `['specialities']`, see `sectionSlots`), `policyPictures: ['policyPages']`, `reviews: ['reviews']`, `hoursContact: ['contact', 'hours']`, `photos: ['portfolio']`, `additionalInfo: ['info']`, `ownSections: ['keyInfo', 'faq', 'aftercare', 'custom', 'disclaimer']`.
- `styleBlockOrder`: if `style.portfolioFirst && !isClassicCombined(style)`, `photos` comes first, then the rest of `PAGE_BLOCK_KEYS` without `photos`. Otherwise it is `PAGE_BLOCK_KEYS` as is: `about, policies, services, policyPictures, reviews, hoursContact, photos, additionalInfo, ownSections`. This matches today's `ProviderPageSheet` (L500–747).
- `resolveBlockOrder`: with `saved === null`, it returns `styleBlockOrder(style)`. Otherwise it takes the saved keys, keeping only the first of any duplicate, then appends missing keys in `styleBlockOrder` order. On a Classic style, `policies` is then moved to sit directly after `about`.
- `normalizeSectionOrder`: if the value isn't an array, or no item in it is a valid block key, the result is `null`. Invalid items are dropped and duplicates are kept only once.
- `pinnedBlocks`: `about` when `style.aboutInHero`; `policyPictures` when `policyPlacement === 'top'` or `isClassicCombined(style)`.
- `toRows` / `fromRows`: on a Classic style, `about` + `policies` become one `'aboutPolicies'` row at About's place, and `fromRows` expands it back to `about, policies`. On every other style, rows are the block keys unchanged.
- `sectionSlots`: returns `undefined` when `order` equals `styleBlockOrder(style)`. Otherwise it expands both orders through `BLOCK_SECTIONS` (with `services` expanded to `specialities` when `isLinkOnly`). It then maps the i-th key of the resolved expansion to the i-th key of the default expansion.

- [ ] **Step 1: Write the failing tests** in `src/tests/sectionOrder.test.ts`:
  - `styleBlockOrder` for a plain style (e.g. `velvet`) equals `['about','policies','services','policyPictures','reviews','hoursContact','photos','additionalInfo','ownSections']`, and for a `portfolioFirst` style (Posy) starts `['photos','about',…]`. For every style in `PAGE_STYLES`, the result is a permutation of `PAGE_BLOCK_KEYS`.
  - `resolveBlockOrder(null, s)` equals `styleBlockOrder(s)` for every style.
  - `resolveBlockOrder(['reviews','photos'], plain)` equals `['reviews','photos','about','policies','services','policyPictures','hoursContact','additionalInfo','ownSections']`.
  - On a `portfolioFirst` style, a saved order without `photos` first is honoured.
  - **Classic** with saved `['services','about','reviews','policies']` gives `['services','about','policies','reviews',…rest]`.
  - **Garbage:** `normalizeSectionOrder(['reviews','nope','reviews',3])` gives `['reviews']`, and `normalizeSectionOrder('x')`, `null` and `[]` give `null`.
  - `pinnedBlocks`: on an `aboutInHero` style it contains `'about'`; with `'top'` it contains `'policyPictures'`; on Classic it contains `'policyPictures'`.
  - `toRows` on Classic merges to `'aboutPolicies'`, and `fromRows(toRows(x))` equals `x` for a Classic-resolved `x`.
  - `sectionSlots(styleBlockOrder(s), s, false)` is `undefined`. With `photos` moved first on a plain style, `slots.portfolio === 'about'` and `slots.about === 'policies'`.
- [ ] **Step 2: Run** `npx jest src/tests/sectionOrder.test.ts`. Expected: FAIL, because the module isn't found.
- [ ] **Step 3: Implement** `sectionOrder.ts` with the interfaces above.
- [ ] **Step 4: Run** `npx jest src/tests/sectionOrder.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit**
  ```bash
  git add src/features/providers/page/sectionOrder.ts src/tests/sectionOrder.test.ts
  git commit -m "feat(branding): work out the order a provider's page sections show in" src/features/providers/page/sectionOrder.ts src/tests/sectionOrder.test.ts
  ```

### Task 2: Colour by place

**Files:**
- Modify: `src/features/providers/ProfilePageStyle.tsx` (`PageStylePalette` L53–72, `pourPalette` L78, `showsDividerAbove` L1138, `VELVET_TAB_SIDE` lookup L1259, the `showsDividerAbove` call L1161)
- Modify: `src/features/providers/ProviderProfileSections.tsx:695` (the portfolio's `showsDividerAbove` call)
- Test: `src/tests/sectionSlotsPalette.test.ts`

**Interfaces:**
- Consumes: `sectionSlots` output (Task 1).
- Produces:
  - `PageStylePalette.sectionSlots?: Partial<Record<PageSectionKey, PageSectionKey>>`
  - `export function slotOf(palette: PageStylePalette, section: PageSectionKey): PageSectionKey` (returns `palette.sectionSlots?.[section] ?? section`)
  - `showsDividerAbove(palette: PageStylePalette, section: PageSectionKey): boolean`. **The signature changes from `(pageStyle, section)`.** It applies the existing rule to `slotOf(palette, section)`.
  - `pourPalette` passes `slotOf(palette, section)` to `sectionBand`. The Velvet side becomes `VELVET_TAB_SIDE[slotOf(palette, section)]`.

- [ ] **Step 1: Write the failing tests:**
  - With no `sectionSlots`, `pourPalette(p, k).background` is unchanged for every key on Latte and Torn Paper (compare to `sectionBand(style, accent, sheet, k)`).
  - **Latte monotonic:** build slots with `sectionSlots` for Photos-first on Latte. Mapping each key of the resolved expansion through `LATTE_POUR[slotOf(...)]` gives a non-decreasing sequence.
  - `showsDividerAbove`: on a divider style with Photos moved first, it is `false` for `portfolio` and `true` for `about`. With no slots, it matches today for `about` and `portfolio` on both `portfolioFirst` and plain styles.
- [ ] **Step 2: Run** `npx jest src/tests/sectionSlotsPalette.test.ts`. Expected: FAIL.
- [ ] **Step 3: Implement.** Update both `showsDividerAbove` callers to pass the palette.
- [ ] **Step 4: Run** `npx jest src/tests/sectionSlotsPalette.test.ts src/tests/pageStyles.test.ts`, then `npx tsc --noEmit`. Expected: PASS, and tsc clean.
- [ ] **Step 5: Commit** the touched files with `git commit -m "feat(branding): banded and alternating styles colour each section by its place on the page" <paths>`.

### Task 3: Store the order

**Files:**
- Create: `supabase/migrations/<version>_providers_section_order.sql`
- Modify: `supabase/MIGRATION_OWNER.md`, `src/types/supabase.ts` (via `npm run gen:types`), `src/types/database.ts` (the providers row type, if it mirrors columns by hand)
- Modify: `src/services/database/providers.ts`: `PROVIDER_PROFILE_PUBLIC_FIELDS` (~L955–1003) and `getProviderBrandingByUserId` select and return type (~L1554–1586)
- Modify: `src/services/database/providerAccount.ts:14`: `updateProviderBranding` data gains `section_order: PageBlockKey[] | null`
- Modify: `src/features/providers/profileTypes.ts` (beside `profileTheme`, L81), `src/features/providers/profileMapper.ts:107`
- Modify: `src/services/providerRegistrationService.ts`: `ProviderRegistrationData` (L126), the live mapper (~L1061), `patchCachedProviderBranding` (L1313–1340). **Not** the sign-up writes at ~L693/L756.
- Test: extend the existing profile-mapper test (find it with `grep -l "mapProvider\|profileMapper" src/tests`)

**Interfaces:**
- Consumes: `normalizeSectionOrder`, `PageBlockKey` (Task 1).
- Produces: `ProviderProfileData.sectionOrder: PageBlockKey[] | null`; `ProviderRegistrationData.sectionOrder?: PageBlockKey[] | null`; `patchCachedProviderBranding(userId, { …, sectionOrder: PageBlockKey[] | null })`; `getProviderBrandingByUserId` returns `section_order: string[] | null`.

SQL:
```sql
alter table public.providers add column if not exists section_order text[] null;
comment on column public.providers.section_order is
  'Branding → Layout: the provider''s order of their page sections (features/providers/page/sectionOrder.ts). NULL follows the page style.';
```

- [ ] **Step 1: Write the failing mapper test.** `section_order: ['reviews','photos']` maps to `sectionOrder: ['reviews','photos']`. `null` and `['junk']` map to `null`.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Write the migration file.** Take the lock in `MIGRATION_OWNER.md` and number it above live `max(version)`. Query it with `select max(version) from supabase_migrations.schema_migrations` via the Supabase MCP `execute_sql`, and check open PR branches too.
- [ ] **Step 4: STOP: ask the user** "Apply the section_order column migration to the live database?" Apply only on a yes, following `MIGRATION_OWNER.md`'s apply steps. Then check that the column is readable by `anon` and `authenticated`, the same as `profile_theme`:
  ```sql
  select grantee, privilege_type from information_schema.column_privileges
  where table_schema='public' and table_name='providers' and column_name in ('profile_theme','section_order') order by 1,2;
  ```
  Both columns must list the same grantees. Then mark the migration APPLIED and release the lock.
- [ ] **Step 5: Run `npm run gen:types`**, then add the selects, mapper, write and cache fields above. The own-page cache must carry `sectionOrder` wherever it carries `profileTheme`.
- [ ] **Step 6: Run** the mapper test, then `npx tsc --noEmit`. Expected: PASS, and tsc clean.
- [ ] **Step 7: Commit** with the message `feat(branding): save the order a provider puts their page sections in`, naming the paths.

### Task 4: Render the page in the saved order

**Files:**
- Modify: `src/features/providers/page/ProviderPageSheet.tsx` (L182–760)
- Modify: `src/features/providers/page/jumpTargets.ts`
- Modify: `src/screens/client/ProviderProfileScreen.tsx:2121–2132`, `src/web/ProviderWebPage.tsx:211`
- Test: `src/tests/providerPageSheetOrder.test.tsx`

**Interfaces:**
- Consumes: `resolveBlockOrder`, `sectionSlots`, `PageBlockKey`, `isClassicCombined` (Task 1); `PageStylePalette.sectionSlots` (Task 2); `provider.sectionOrder` (Task 3).
- Produces: `pageJumpTargets(provider, hasJumpBar, policyPageCount, refs, order: readonly PageBlockKey[])`. Targets are sorted by the index of their block in `order`. Map `about→'about'`, `services→'services'`, `reviews→'reviews'`, `policies→'policies'` (or `'policyPictures'` when it lands on the pictures). Both callers pass `resolveBlockOrder(provider.sectionOrder, pageStyle)`.

Approach:
- Inside the sheet, compute `order = resolveBlockOrder(provider.sectionOrder, pageStyle)` and `slots = sectionSlots(order, pageStyle, isLinkOnly)`, both `useMemo`'d.
- Make `orderedPalette = slots ? { ...sectionPalette, sectionSlots: slots } : sectionPalette` (also `useMemo`'d). Pass it everywhere `sectionPalette` went **except** the sheet's own top colour and `bandEdge(...)`. Those keep using the unslotted `pourPalette(sectionPalette, 'about')`, which is by definition the first slot's colour.
- Build `blocks: Record<PageBlockKey, React.ReactNode>` from today's JSX: `about` and `policies` are the two halves of L513–585; on Classic, `about` is the combined card (L306–510) and `policies` is `null`. `services` is L587–662 (specialities for link-only), `policyPictures` is the `afterServices` block L664–694, `reviews` L696–707, `hoursContact` L709–733, `photos` the `portfolio` element, `additionalInfo` L737–745 and `ownSections` L747.
- Render `order.map(k => <React.Fragment key={k}>{blocks[k]}</React.Fragment>)`.
- Unchanged in place: the jump bar before the blocks, the Story rings (`policyPlacement === 'top'`) before the blocks, and `LatteBookBar` after them.
- Delete the old `portfolioFirst` conditionals (L512, L735). `styleBlockOrder` now owns them.

- [ ] **Step 1: Write the failing render tests.** Render `ProviderPageSheet` with a fixture provider. Find one by searching `src/tests` for `ProviderProfileData` fixtures; `providerPagePalette.test.ts` builds a palette. Give the blocks testIDs like `page-block-<key>` and assert the order of the testIDs:
  - with `sectionOrder: null` on a plain style, the order is today's (about … ownSections)
  - on a `portfolioFirst` style, photos come first
  - with `['reviews','photos']`, reviews then photos come first
  - **link-only** with `['reviews','services']` renders no reviews block, renders specialities, and doesn't crash
  - **Classic** with `['services','policies','reviews','about']` renders exactly one combined About card, after services
  - Latte's Book bar is last whatever the order
- [ ] **Step 2: Run** `npx jest src/tests/providerPageSheetOrder.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Implement** the sheet refactor and `pageJumpTargets` ordering, and update both callers.
- [ ] **Step 4: Run** `npx jest src/tests/providerPageSheetOrder.test.tsx src/tests/pageStyles.test.ts src/tests/providerProfileArchitecture.test.ts src/tests/linkOnlyPolicyDisplay.test.ts src/tests/ownSections.test.ts`, then `npx tsc --noEmit`. Expected: all pass. If an architecture test pins source text that moved, update its assertion to the new structure, and only where the behaviour is unchanged.
- [ ] **Step 5: Commit** with `feat(branding): a provider's page shows its sections in the order they chose, in the app and on the web page`, naming the paths.

### Task 5: Branding preview follows the order

**Files:**
- Modify: `src/features/providers/ProfileStylePreview.tsx` (palettes L305–309, the `portfolioFirst` lines ~L607 and ~L870, and the block JSX between them)

**Interfaces:**
- Consumes: Task 1 and Task 2.
- Produces: a new prop `sectionOrder?: readonly PageBlockKey[] | null` on `ProfileStylePreview` (default `null`, meaning today's behaviour).

Approach: the same keyed-map pattern as Task 4, but only over the blocks the preview already draws (`about`, `policies`, `services`, `policyPictures`, `reviews`, `photos`). Use `resolveBlockOrder(sectionOrder, pageStyle).filter(k => k in previewBlocks)`. Slot its palettes with the same `sectionSlots` (computed on the full order), so Latte's shades match the real page.

- [ ] **Step 1: Write the failing test** (in `src/tests/providerPageSheetOrder.test.tsx` or a sibling). Render `ProfileStylePreview` with `sectionOrder: ['photos','reviews']`; the testIDs show photos before reviews before about. With `null`, the order is unchanged.
- [ ] **Step 2: Run it.** Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4: Run** the test, then `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(branding): the Branding preview shows the provider's section order as they drag`.

### Task 6: The Branding card

**Files:**
- Create: `src/features/providers/SectionOrderCard.tsx`
- Modify: `src/screens/provider/BrandingScreen.tsx` (state ~L169, load ~L251 and ~L287, `handleSave` L492–562, Layout part render ~L1193, `ProfileStylePreview` ~L854)
- Modify: `src/i18n/catalogs/en/providerProfile.ts`
- Test: `src/tests/sectionOrderCard.test.tsx`

**Interfaces:**
- Consumes: `toRows`, `fromRows`, `pinnedBlocks`, `resolveBlockOrder`, `SectionRowKey` (Task 1); `useVerticalDragReorder` (`src/features/provider-registration/useVerticalDragReorder.ts`: `{ keys, onReorder }` → `{ orderedKeys, draggingKey, getHandlers, getItemStyle, onItemLayout }`; it swaps, it doesn't insert); `updateProviderBranding` / `patchCachedProviderBranding` with `section_order` / `sectionOrder` (Task 3); the `ProfileStylePreview` `sectionOrder` prop (Task 5).
- Produces:
  ```ts
  export function SectionOrderCard(props: {
    order: readonly PageBlockKey[];          // resolved, for display
    hasSavedOrder: boolean;                  // shows the reset link
    style: PageStyle;
    policyPlacement: PolicyPicturePlacement;
    isLinkOnly: boolean;
    styleName: string;
    onChange: (next: PageBlockKey[]) => void;
    onReset: () => void;
  }): React.ReactElement;
  ```

Behaviour:
- Pinned blocks render first as greyed rows that can't be dragged, with their tag. The exception is `policyPictures` on Classic, which is hidden: Classic shows its policy pictures as a button on the About card. The draggable rows are `toRows(order)` minus the pinned ones.
- On reorder, put the pinned keys back at their indices in the full order, then `onChange(fromRows(...))`.
- For link-only: the `reviews` row is hidden, and `services` is labelled Specialities.
- In Branding: `const [sectionOrder, setSectionOrder] = useState<PageBlockKey[] | null>(null)`, loaded with `normalizeSectionOrder(data.section_order)` and from the cache. It's passed to the card, as `resolveBlockOrder(sectionOrder, PAGE_STYLES[pageStyle])`, and to the preview. Saving writes `section_order: sectionOrder`. Reset is `setSectionOrder(null)`. `sectionOrder` joins `handleSave`'s deps and the unsaved-changes check, wherever `pageStyle` is compared.
- Place the card in the `part === 'layout'` branch, after the page style picker. Take colours from Branding's `P` (its existing LIGHT/DARK) so it matches the cards around it. Use `activeOpacity={0.7}` and the hook's haptics.

Copy (en catalog keys; **owner sign-off pending**, don't merge before it):
| Key | Text |
|---|---|
| `providerProfile.sectionOrder.title` | Order of your page |
| `providerProfile.sectionOrder.help` | Hold and drag. The top of your page stays as it is. |
| `providerProfile.sectionOrder.reset` | Back to how {style} sets it |
| `providerProfile.sectionOrder.pinnedTop` | In your top on this style |
| `providerProfile.sectionOrder.pinnedStory` | At the top with the Story look |
| `providerProfile.sectionOrder.row.about` | About |
| `providerProfile.sectionOrder.row.policies` | Policies |
| `providerProfile.sectionOrder.row.aboutPolicies` | About & policies |
| `providerProfile.sectionOrder.row.services` | Services |
| `providerProfile.sectionOrder.row.specialities` | Specialities |
| `providerProfile.sectionOrder.row.policyPictures` | Policy pictures |
| `providerProfile.sectionOrder.row.reviews` | Reviews |
| `providerProfile.sectionOrder.row.hoursContact` | Opening hours & contact |
| `providerProfile.sectionOrder.row.photos` | Photos |
| `providerProfile.sectionOrder.row.additionalInfo` | Additional info |
| `providerProfile.sectionOrder.row.ownSections` | FAQ, aftercare & your own sections |

- [ ] **Step 1: Write the failing tests** (`@testing-library/react-native`):
  - The card on a plain style lists 9 rows in order. On an `aboutInHero` style the About row shows the `pinnedTop` text and has no drag handlers. On Classic there's one "About & policies" row. For link-only there's no Reviews row and the services row reads Specialities.
  - The reset link shows only when `hasSavedOrder`.
  - **Save payload:** in a BrandingScreen-level test, or a test of an extracted `brandingSavePayload(...)` helper if `handleSave` is easier to test that way, after reset the `updateProviderBranding` mock receives `section_order: null`.
- [ ] **Step 2: Run them.** Expected: FAIL.
- [ ] **Step 3: Implement** the card, the Branding wiring and the copy.
- [ ] **Step 4: Run** `npx jest src/tests/sectionOrderCard.test.tsx src/tests/i18nCatalogs.test.ts src/tests/brandingPickerLocks.test.tsx src/tests/brandingCustomColours.test.tsx`, then `npx tsc --noEmit`. Expected: PASS.
- [ ] **Step 5: Commit** with `feat(branding): providers drag the sections of their page into their own order in Branding → Layout`.

### Task 7: Verify, review, ship

- [ ] **Step 1:** Run `npx tsc --noEmit && npm test -- --testTimeout=60000 && npm run lint`. Expected: tsc clean, all suites pass, and lint shows 0 errors.
- [ ] **Step 2: Run the app** (the `run` skill). Go to Branding → Layout, drag Photos to the top and Reviews second, then Save. Open your own page and the web page (`/@handle`), and check the order on Velvet, Posy (`portfolioFirst`), Latte (shades still darken, Book bar last), Classic (one combined card), an `aboutInHero` style and a `pairedHoursContact` style. Switch style: the order holds. Press reset and save: the style's order returns. Take screenshots of each.
- [ ] **Step 3: Reviews:** `cerviced-design-review` on `SectionOrderCard.tsx` and the Branding change, `cerviced-security-review` on the new column in a client-facing select, and `cerviced-scalability-review` (memoised order, slots and palette; stable keys). Fix what they confirm.
- [ ] **Step 4: Memory:** add a project memory for the feature (PR number, migration version, APPLIED or not, and the four calls) and an index line in `MEMORY.md`.
- [ ] **Step 5:** Push `feat/page-section-order` and open a PR. Its body covers what changed, the migration status and the screenshots.
