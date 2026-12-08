# Outline Page Style Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans (chosen: native, built in this session). Steps use checkbox (`- [ ]`) syntax.

**Goal:** Add the Outline page style, with fine frames, tabbed handwriting-and-caps titles, a glowing welcome top, framed contact and hours, short lists as boxes, and an optional selfie sign-off at the foot.

**Architecture:** A new `PAGE_STYLES` entry built mostly from existing parts (`cards: 'outline'`, `policies: 'circleRow'`). The new parts are one heading kind (`tabPair`), one hero (`glowWelcome`), two flags (`framedHoursContact`, `shortLineBoxes`) and one foot component (`SelfieSignOff`). The sign-off switch generalises Typeset's `scriptTitles` seventh-part flag into a per-style `styleExtra`.

**Tech Stack:** React Native / Expo, TypeScript, jest-expo.

**Spec:** `docs/superpowers/specs/2026-12-08-outline-page-style-design.md`

## Global Constraints

- No other style changes how it looks. A saved Typeset theme with `|script` still reads as script titles.
- Fonts are already registered in `src/constants/appFonts.ts`: `MrsSaintDelafield-Regular`, `Jost-Light`, `LeagueGothic-Regular`.
- Copy is exactly as in the spec. Client-facing strings go through `tr` (en catalog).
- `<Image fadeDuration={0}>` on photos, no index-only keys, and no `any`.
- Done means `npx tsc --noEmit`, `npm test` and `npm run lint` (0 errors), plus the web preview checked in light and dark.

## Review Focus

1. **A theme saved before this change** (`…|typeset|…|script`) must still parse to script titles, and `…|outline|…|selfies` must parse to the sign-off. Pinned in Task 1.
2. **Sign-off on with no Instagram handle and no photos** shows the three lines only and doesn't crash. Pinned in Task 4.
3. **An own section with one long paragraph** must not turn into boxes. Pinned in Task 3 (`shortLineItems`).
4. **A link-only provider on Outline** (no services or reviews) still renders the frames and the sign-off. Covered by the Task 5 run.
5. **A dark colour set** keeps the tab titles' boxes readable (the box fills with the page colour, ink from `sheetInk`). Covered by the Task 5 run.

---

### Task 1: The style entry and the per-style extra

**Files:** `src/constants/pageStyles.ts`, `src/constants/providerThemes.ts`, `src/features/providers/page/providerPagePalette.ts:48`, `src/features/providers/ProfileStylePreview.tsx:257`, `src/screens/provider/BrandingScreen.tsx` (rename only), `src/tests/pageStyles.test.ts`, any test using `scriptTitles`.

**Interfaces (produces):**
- `PageStyleKey` gains `'outline'`; `PageHeading` gains `'tabPair'`; `PageHero` gains `'glowWelcome'`.
- `PageStyle` gains `framedHoursContact?: boolean`, `shortLineBoxes?: boolean`, `selfieSignOff?: boolean`.
- `export const STYLE_EXTRA_PART: Partial<Record<PageStyleKey, string>> = { typeset: 'script', outline: 'selfies' }` in `providerThemes.ts`.
- `parseThemeKey` returns `styleExtra: boolean` in place of `scriptTitles`. `encodeThemeKey`'s 9th parameter is renamed `styleExtra`.
- `getPageStyle(key, custom?, monogram?, styleExtra = false)`: Typeset with extra gives `heading: 'scriptTab'` (as today), and Outline with extra gives `selfieSignOff: true`.
- The entry: `{ key: 'outline', name: 'Outline', description: <spec>, heading: 'tabPair', cards: 'outline', policies: 'circleRow', logo: 'circle', hero: 'glowWelcome', aboutInHero: false, heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false, framedHoursContact: true, shortLineBoxes: true, buttonShape: 'square' }`, placed at the end of `PAGE_STYLES`.

- [ ] Tests first: `parseThemeKey('x|#FFFFFF|…|typeset|…|script').styleExtra === true`; the outline equivalent with `selfies` is `true`; `getPageStyle('outline', undefined, '', true).selfieSignOff === true` and `false` without the extra; `encodeThemeKey` round-trips both. Update the `PAGE_STYLES` key-list test.
- [ ] Run `npx jest src/tests/pageStyles.test.ts`. Expected: FAIL.
- [ ] Implement it, renaming `scriptTitles` to `styleExtra` at every caller (grep).
- [ ] Run tests and `npx tsc --noEmit` (TS will flag missing switch cases for the new union members: add `tabPair`/`glowWelcome` placeholders that fall back to `scriptLegend`/`duet` until Task 2). Expected: PASS.
- [ ] Commit `feat(branding): add the Outline page style and one on/off extra per style`.

### Task 2: Tabbed titles, the glowing welcome top, the picker thumbnail

**Files:** `src/features/providers/ProfilePageStyle.tsx` (heading switch ~L440–520, `isCentredHeading` L1582, `headingStyles`), `src/features/providers/ProfileHero.tsx` (hero switch, near `sideBySide` L957 / `duet` L1080), `src/components/PageStylePicker.tsx`, tests in `src/tests/pageStyles.test.ts`.

- `tabPair`: a `View` with `alignSelf: 'center'`, a 1px border in the section ink, `backgroundColor: palette.background`, and a negative top margin to sit on the frame line (as `scriptLegend`'s `marginTop: -11`). Inside, a row: the lead in `MrsSaintDelafield-Regular` (~30) and the rest uppercased in `LeagueGothic-Regular` (~26), baseline-aligned, gap 10. For `policies` the caps come first, then the script ("BOOKING *Policies*"). Add it to `isCentredHeading`. The accessibility label is the full title.
- `glowWelcome`: the logo (`renderLogo(96)`) in a `View` with a soft shadow glow in the accent (iOS `shadowRadius` 16; Android/web use a translucent ring behind it). On its right: "WELCOME TO MY PAGE" (`tr`), `splitFirst(name)` script over thin caps, the location row with `location-outline`, and `details` under the row, as `sideBySide` does.
- The picker thumbnail follows the Letterhead entry's pattern in `PageStylePicker.tsx`: a tiny frame with a little box on its top line.
- [ ] Test: `PAGE_STYLES.filter(s => s.heading === 'tabPair')` is `['outline']`, and `hero === 'glowWelcome'` is `['outline']`.
- [ ] Implement. Run `npx jest src/tests/pageStyles.test.ts` and tsc. Expected: PASS.
- [ ] Commit `feat(branding): Outline's titles sit in a small box on the frame's line, and its top glows round the logo`.

### Task 3: Framed contact and hours, short lists as boxes

**Files:** `src/features/providers/page/ProviderPageSheet.tsx` (~L709–733), `src/features/providers/ProviderProfileSections.tsx` (`ProviderHoursContactPair`, `ProviderOwnSections` ~L500–560), new `src/features/providers/page/shortLineItems.ts`, test `src/tests/shortLineItems.test.ts`.

- `export function shortLineItems(text: string): string[] | null` returns the trimmed non-empty lines (a leading `-`, `•` or `*` is removed) when there are 2–8 of them, each at most 28 characters. Otherwise it returns `null`.
- In `ProviderOwnSections`, for text kinds, when `palette.pageStyle?.shortLineBoxes` and `shortLineItems(text)` gives items, render a two-up grid of outlined boxes (1px section border, thin caps `Jost-Light` 11, letterSpacing 1, centred) in place of the paragraph. Key each box by its text plus its index among equal texts, not by index alone.
- `framedHoursContact`: the sheet renders contact and opening hours as two `PageSection`s side by side (`flexDirection: 'row'`, gap 8, each `flex: 1`) under `tabPair` titles. Reuse the existing contact and hours bodies with a `compact` prop if they need narrower text. If a side is empty, the other takes the full width.
- [ ] Tests: `shortLineItems('No makeup\nArrive on time')` gives both lines; one long paragraph gives `null`; 9 lines give `null`; bullets are stripped.
- [ ] Implement. Run the tests and tsc. Expected: PASS.
- [ ] Commit `feat(branding): Outline shows contact and hours side by side in frames, and a short list as little boxes`.

### Task 4: The selfie sign-off and its switch

**Files:** new `src/features/providers/page/SelfieSignOff.tsx`, `ProviderPageSheet.tsx` (after `ProviderOwnSections`, before `LatteBookBar`), `src/screens/provider/BrandingScreen.tsx` (the Layout part, beside `sectionTitlesSection` ~L768), `src/i18n/catalogs/en/discover.ts` and `en/providerProfile.ts`, test `src/tests/selfieSignOff.test.tsx`.

- `SelfieSignOff({ photos, instagram, palette }: { photos: readonly string[]; instagram: string; palette: PageStylePalette })` shows up to two photos in tilted phone frames (`<Image fadeDuration={0}>`, rotate −10° / 6°, a dark 3px border, radius 14). Beside them: `discover.page.selfieThanks`, `discover.page.selfieTag` (League Gothic caps), `discover.page.selfieLove` (handwriting in the accent), and `@handle` when `instagram` is set (strip any leading `@` or URL first). With no photos, the text is centred alone.
- The sheet renders it only when `pageStyle.selfieSignOff`, passing `workPortfolio.slice(0, 2)` image URLs and `provider.instagram`.
- Branding: on Outline, a card titled `providerProfile.ui.selfieSignOff` with help text `providerProfile.ui.selfieSignOffHelp` and a `Switch` bound to `styleExtra`. Saving already encodes it (Task 1).
- [ ] Tests: renders the three lines; with `instagram: '@mia'` shows "@mia"; with `'https://instagram.com/mia'` shows "@mia"; with no photos and no handle, no image and no handle.
- [ ] Implement. Run the tests, `src/tests/i18nCatalogs.test.ts` and tsc. Expected: PASS.
- [ ] Commit `feat(branding): an optional selfie sign-off at the foot of an Outline page`.

### Task 5: Verify and ship

- [ ] `npx tsc --noEmit`, `npm test -- --testTimeout=60000`, `npm run lint`. Expected: clean, all pass, 0 errors.
- [ ] Web preview (`CI=1 npx expo start --web --port 8099` from the worktree): pick Outline on a test provider page via the dev style preview (`src/web/dev/PageStylePreview.tsx`) in a light and a dark colour set, and with Grey & Black. Take screenshots of the top, the frames, policies, contact and hours, the box grid and the sign-off.
- [ ] `cerviced-design-review` on the new parts. Fix what it confirms.
- [ ] Memory note, push, PR.
