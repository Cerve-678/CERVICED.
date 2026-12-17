# Own section names — design

Owner, 2026-12-11: idea 7 of the 10 December customisation list ("own-words
section titles"). A provider renames the headings on their own page.

## Intent

A provider's page should read in their words, not only the page style's.
"Services" can be "The Menu", "About" can be "Meet Jade".

## Decided by the owner

- Free typing, with a few ready-made names to tap if they're stuck.
- It lives inside Branding → Layout → "Order of your page" (option A): each
  row gets a pencil; tapping it opens the naming sheet. No second list.

## Approaches considered

- **A. In "Order of your page" (picked).** Order and names in one list, no
  sections listed twice.
- B. A separate "Section names" card under it. Easier to spot, but repeats the
  same list straight after the order card.
- Storage in `profile_theme` (rejected): it's a `|`-joined key string; free
  text with any character doesn't belong in it.

## Design

- **Storage:** new column `providers.section_titles jsonb` (NULL = none),
  keys are `PageSectionKey`, values trimmed text, max 30 characters. Grants
  match `section_order`. Migration numbered above live `max(version)`; applied
  only with the owner's OK.
- **What can be renamed:** About, Policies, Services, Reviews, Opening Hours,
  Contact, Photos, Additional Information, Full Policy. A row that holds two
  sections (Opening Hours + Contact; Classic's About + Policies) shows two
  boxes. Pinned rows (kept in the style's top) can't move but can still be
  renamed. Not renamable: Key Information, FAQs, Aftercare, Disclaimer and the
  provider's own Custom sections (Custom already has its own name).
- **Empty box = the style's own heading**, exactly as today.
- **On the page:** the name goes through the existing `title` override on
  `PageSectionHeading` (and the style-specific headings that already accept a
  Custom title: Haze, Signpost, Statement, Maison, Desktop, Novel, Studio,
  Planner, Lookbook labels, Hush, Collage). Each style keeps its own casing and
  font. The top menu bar (Bento, Arc, Blur, Signpost) and the jump bar show the
  new name too. Screen readers read the new name.
- **Language:** the name is the provider's own words and shows as typed in
  every app language. The ready-made names are translated.
- **Everywhere the page draws:** app profile, Branding preview, web `/@handle`.

## Wording (approved 2026-12-17)

Naming sheet:
- Title: "Name this section"
- Box placeholder: the style's current heading
- Under the box: "Leave it empty to keep your page style's heading."
- Ready-made names header: "Or pick one"
- Button: "Save"

Ready-made names:
- About: Meet the Artist · My Story · Hello
- Services: The Menu · Treatments · What I Do
- Policies: Before You Book · House Rules · The Details
- Reviews: Kind Words · What Clients Say · Love Notes
- Opening Hours: Studio Hours · When I'm In · Hours
- Contact: Get in Touch · Say Hello · Find Me
- Photos: My Work · The Looks · Lookbook
- Additional Information: Good to Know · Worth Knowing · The Small Print
- Full Policy: The Full Policy · Read Before Booking

## Left to the builder

- Exact sheet layout inside the existing Layout tab colours.
- Where `section_titles` is folded into the palette/props the page already
  passes down (alongside `section_order`).
- Tests: mapper round-trip, 30-character cap, empty = style heading, the
  menu bar label, the Branding row pencil.

## As built (2026-12-17)

- `page/sectionTitles.ts` holds the rules (clean, 30 characters, which
  sections, which row holds which). The names ride on the page palette
  (`sectionTitles`), so the app page, the web page and the Branding preview
  all read them from one place; menu bars and jump bars use `sectionLabel`.
- A renamed section is drawn the way a Custom section's own name already is,
  so every style letters it its own way. Where a style draws no title at all
  (Blush's and Arc's Policies), it still draws none; Arc's Policies name
  shows beside its questions. Glam keeps its Services band.
- On a link-only page the Services name heads Specialities.
- Classic's About | Policy switch shows the names too.
- The box's placeholder is the plain section name (what Classic shows),
  not each style's own wording.
- The database keeps the same rule: `providers_section_titles_check` allows
  only the nine sections and 1–30 characters each.
- `?titles=services:The Menu|reviews:Kind Words` on `/_dev/page-styles`
  previews names on any style.
