# Providers put the sections of their page in order

Date: 2026-12-07 · Branch: `feat/page-section-order`

## Intent

A provider can choose the order of the sections on their page, so it reads
the way they want clients to meet their work (for example photos or reviews
before the price list). It is part of making every page feel like the
provider's own brand.

## Goals

- In **Branding → Layout**, a card "Order of your page": a list of the page's
  sections the provider holds and drags into the order they want.
- The saved order is used on the provider page in the app **and** on the web
  page (`src/web/ProviderWebPage.tsx`). Both render
  `features/providers/page/ProviderPageSheet.tsx`, so the order is applied there once.
- The order **is kept when the provider switches page style** (owner decision,
  2026-12-07). Their order overrides a style's own placement, such as Posy and
  the other `portfolioFirst` styles putting Photos first, or a style's policy
  pictures placement.
- "Back to how <style> sets it" clears the saved order. The page then follows
  the current style's own order again.
- A provider who never touches this sees no change at all.

## Non-goals

- Hiding sections. This is order only.
- Moving anything in the top of the page (hero, name, logo, hero photos,
  About when the style puts it in the top).
- Reordering inside a section (services, photos, FAQ items: they already have
  their own order).
- A separate order per page style.

## Anti-goals (a failure even if it works)

- Any page that looks different from today for a provider who hasn't set an
  order.
- A style breaking visually because of a moved section. Examples: Classic's
  About | Policy switch split apart, a paired hours-and-contact block torn in
  two, or Latte's Book bar no longer last.
- An order that saves in Branding but the web page ignores, or the reverse.

## The sections (rows in the list)

Each row is a **block**: one or more sections that move together. Keys are
stable strings, saved in order.

| Key | Row label | Renders today (ProviderPageSheet) |
|---|---|---|
| `about` | About | About (band or PageSection) |
| `policies` | Policies | Policies text card |
| `services` | Services (link-only: "Specialities") | Services, or `ProviderSpecialitiesSection` for link-only |
| `policyPictures` | Policy pictures | Policy pictures block (placement `top` / `afterServices` today) |
| `reviews` | Reviews | `ProviderReviewPreviewSection` (not shown for link-only) |
| `hoursContact` | Opening hours & contact | Contact + Opening hours, or `ProviderHoursContactPair` |
| `photos` | Photos | `ProviderPortfolioSection` |
| `additionalInfo` | Additional info | `ProviderAdditionalInfoSection` |
| `ownSections` | FAQ, aftercare & your own sections | `ProviderOwnSections` |

Rules:

- **Classic** (`!separateAboutAndPolicies`): `about` and `policies` show as one
  row, "About & policies", and move together.
- **About in the top** (`aboutInHero` styles): the About row shows greyed
  with "in your top on this style" and can't be dragged. Its saved position is
  kept for when they switch to a style where About sits in the page.
- **Classic from a saved order** where About and Policies are apart: the
  combined row sits at About's place. *(Call, 2026-12-07.)*
- **Story policy pictures** (`policyPlacement === 'top'`, which comes from the
  provider's Policy Pictures look, not the style): the circle stays pinned at the
  top of the page, and the Policy pictures row is greyed "at the top with the
  Story look", like About on About-in-the-top styles. Otherwise the provider
  would have two Branding settings contradicting each other. `resolveSectionOrder`
  therefore takes the policy look as an input. *(Call, 2026-12-07.)*
- **Paired hours & contact** (`pairedHoursContact` styles): already one block,
  so no special case. On other styles the block renders Contact then Opening
  hours, as today.
- **Fixed, never in the list:** the jump bar (Cover/Lounge) stays at the head
  of the sheet, and Latte's Book bar (`pour`) stays at the foot.
- A row only appears when the page would show that section to clients, using
  the same tests the sheet uses today (e.g. no `policyPictures` row with no
  policy pages, no `reviews` row for link-only). *Builder's call:* showing empty
  ones greyed is fine if simpler, but hidden is preferred.

## Resolving the order (pure function)

`resolveSectionOrder(saved: SectionKey[] | null, style): SectionKey[]` in
`src/features/providers/page/sectionOrder.ts`:

1. `styleOrder(style)` gives today's order for that style, exactly as
   `ProviderPageSheet` renders now, including the `portfolioFirst` and
   `policyPlacement` variants. With no saved order, this is the result, so
   nothing changes for anyone who hasn't set one.
2. With a saved order: take the saved keys that are valid. Unknown keys are
   dropped and duplicates collapse to the first. Then append any keys the saved
   list is missing in `styleOrder` order, so a future new section lands
   somewhere sensible rather than vanishing.

Unit tests cover the following. No saved order equals each style's current
order, checked against every style in `PAGE_STYLES`. A saved order applies on
any style. A Classic pairing keeps `about` and `policies` adjacent. Garbage and
missing keys are handled.

The jump links (`pageJumpTargets` / `jumpTargets`) follow the resolved order.

## Rendering

Refactor `ProviderPageSheet` so each block's JSX comes from a keyed map
(`Record<SectionKey, ReactNode | null>`) rendered in `resolveSectionOrder`
order. Things that currently depend on position must keep working after the
change:

- `showsDividerAbove` / dividers (today they read `portfolioFirst`) must be
  based on "is this the first block on the sheet", not on the flag.
- Styles whose colours step down the page are coloured **by place, not by
  section name** *(call, 2026-12-07)*: the nth block gets the colour the nth
  block has today, so the look holds after a reorder. This covers Latte
  (`LATTE_POUR` in `heroes/LatteHero.tsx`, which darkens down the page and
  ends on its deepest band), Torn Paper (`TORN_BANDS` in `heroes/TornHero.tsx`,
  which alternates so neighbours differ) and Velvet (`VELVET_TAB_SIDE` in
  `ProfilePageStyle.tsx`, which alternates heading tab sides). A section's
  shade changes when it moves, which is the point of these styles. Likewise
  `bandEdge(aboutPalette)` must use the **first block's** palette.
- Refs for the jump bar (`aboutCardRef`, `servicesSectionRef`, …) stay on
  their own blocks.

This is the highest-risk part. The page-style tests (`pageStyles.test.ts`,
`providerProfileArchitecture.test.ts`) must stay green, and a render test
should prove the default order is unchanged.

## Storage

- New column `providers.section_order text[] NULL` (NULL = follow the style).
  A separate column, not a ninth part of `profile_theme`: that string is
  already overloaded and order is not a theme.
- Migration per `supabase/MIGRATION_OWNER.md`: take the lock, number above
  live `max(version)`, **ask the owner before applying it live**. No RLS
  change. `providers` is already readable for live providers and writable by
  the owner. Regenerate the typed Supabase client (#1096).
- Read: add `section_order` to the provider select in
  `database/providers.ts` (the ~L969 list the page and web page use) and to
  `getMyProviderBranding`. Map it in `profileMapper.ts` to
  `sectionOrder: SectionKey[] | null`.
- Write: `updateProviderBranding` gains `section_order`. Branding's save
  already writes there. Patch the cached branding (`patchCachedProviderBranding`)
  so the provider's own page updates without a reload.
- Older app builds ignore the column, so it is safe to ship before the build.

## Branding screen (option A, picked 2026-12-07)

- A card in the **Layout** part, after the page style picker: title
  "Order of your page", help line "Hold and drag. The top of your page stays
  as it is."
- Rows: grip ⠿ + label. Uses `useVerticalDragReorder` (hold 220 ms, haptic, the
  same feel as reordering services). That hook **swaps** the carried row with
  the one it's dropped on, which is the app's established reorder behaviour,
  so keep it.
- "Back to how <style name> sets it" under the list, shown only when an order
  is saved. It sets the draft to `null`.
- Draft lives with Branding's other draft state, and is saved by the existing
  Save bar. It counts towards "unsaved changes" like other picks.
- The Branding preview (`ProfileStylePreview.tsx`) follows the draft order live
  **for the sections it already shows** (About, Policies, Services, Policy
  pictures, Reviews, Photos). It is a separate, cut-down copy of the page with
  its own `portfolioFirst` logic (~L607, ~L870), so the same
  `resolveSectionOrder` drives it there too. It does **not** gain the missing
  sections (hours & contact, Additional info, FAQ): those rows still save and
  show on the real page. *(Call, 2026-12-07.)*
- Palette from `useTheme().palette`, light and dark, `activeOpacity` and
  haptics per DESIGN_SYSTEM.md.
- **Copy** (row labels, title, help line, reset link) is shown to the owner for
  sign-off before it's built in, per CLAUDE.md "Copy & voice".

## Verification

- `npx tsc --noEmit`, `npm test`, `npm run lint` (0 errors).
- Run the app. Reorder in Branding, save, and check the provider page and the
  web page on at least Classic, a `portfolioFirst` style (Posy), a banded
  style (Latte), a `pairedHoursContact` style and an `aboutInHero` style.
  Then switch style and check the order carries over. Then reset.
- Reviews: `cerviced-design-review` (Branding card),
  `cerviced-security-review` (new column on a client-facing query),
  `cerviced-scalability-review` (no extra query: the column rides the
  existing select).

## Approaches considered

- **Drag list in Layout (picked).** Matches how services are reordered.
- Up/down arrows: easier to get right, but slow for long moves. Not picked.
- Tap on a sketch of the page: shows the result, but takes more room and
  isn't in the provider's real colours. Not picked.
- Storage as a ninth `profile_theme` part: no migration, but it would
  overload an already crowded string and tie order to theme parsing. Not picked.

## Left to the builder

- Exact component split for the keyed block map.
- Whether empty sections show greyed or hidden in the list (hidden preferred).
- Test file names and layout.
