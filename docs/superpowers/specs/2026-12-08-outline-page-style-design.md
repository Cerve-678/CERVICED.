# Outline page style

Date: 2026-12-08 · Branch: `feat/outline-page-style` · Approved by the owner 2026-12-08 ("let me get the design").

## Intent

A page style inspired by a lash artist's Acuity booking site the owner sent
(reeslashesbookingsite.as.me). The page sits in thin outlined frames, and each
frame's title is set in a small box that breaks the frame's top line. It adds
an optional "tag me" selfie sign-off at the very bottom of the page. Mockups are
in `.superpowers/brainstorm/` (`framed-style.html`, take B picked).

The name "Framed" was already taken by an existing style (`framed`), so this one
is **Outline**. The owner can rename it.

## What it looks like

- **Top** (new hero `glowWelcome`): the round logo with a soft glow on the
  left. On the right, a tiny spaced "WELCOME TO MY PAGE", the first word of
  the name in handwriting (Mrs Saint Delafield) with the rest in thin spaced
  capitals (Jost Light) under it, then the area with a pin.
- **Titles** (new heading `tabPair`): a small outlined box set into the
  frame's top line, holding the heading pair (`headingPair`). The lead word is
  in handwriting and the rest in tall narrow capitals (League Gothic), e.g.
  "*Meet* THE ARTIST", "*The* SERVICES", "BOOKING *Policies*". For Policies
  the order is caps then script, as on the reference.
- **Sections**: `cards: 'outline'` (thin frames, no fill).
- **Policies**: `circleRow` (one row of outlined icon circles, as Artist uses).
- **Contact and hours**: two small outlined frames side by side, each with its
  own tab title (new flag `framedHoursContact`).
- **Box grid** (new flag `shortLineBoxes`): any of the provider's own text
  sections (Key information, Aftercare, Disclaimer, Custom) whose text is two
  to eight lines of at most 28 characters each shows those lines as a two-up
  grid of small outlined boxes in thin caps. Otherwise it shows as normal text.
- **Selfie sign-off** (optional, new `selfieSignOff`): at the very bottom of
  the sheet, the provider's first two portfolio photos in two tilted phone
  frames, then three lines and their Instagram handle (if they have one). With
  no photos, the words only. It always comes last.
- Colours come from the provider's own colour set, like every style. The grey
  look of the reference is Outline with the **Grey & Black** set.

## The switch

- Branding → Layout shows a "Selfie sign-off" switch only while Outline is
  picked, as Typeset's "Section titles" choice shows only on Typeset. It's off
  to start with.
- It's stored in `profile_theme`'s seventh part, the part Typeset uses for
  "script". The `scriptTitles` plumbing is generalised into one per-style
  on/off extra (`styleExtra`): Typeset's is `script`, Outline's is `selfies`. A
  saved Typeset theme reads exactly as before. No migration.

## Copy (approved 2026-12-08)

- Page foot: "Thank you for booking with me" / "Tag me to be featured" /
  "I love your selfies" / "@handle"
- Branding switch: "Selfie sign-off"; help: "Asks clients to tag you, at the
  very bottom of your page."
- Style picker: name "Outline", description "Your sections in fine frames,
  each title in a box on the line, handwriting with tall capitals, and an
  optional selfie sign-off".

## Non-goals

- New database fields. The box grid and policy lines use what the provider
  has already written.
- Changing any other style.

## Approaches

- **One style in the provider's colours (picked).** The grey look comes from
  the Grey & Black set.
- Two styles (grey and colours): rejected, because it duplicates a style just
  for a colour choice.
- The sign-off as an always-on part of the style: rejected, because the owner
  asked for it to be optional.

## Order of work

This is built before section ordering (`feat/page-section-order`), as its own
PR. When section ordering lands, the sign-off is a fixed foot like Latte's
Book bar, and contact and hours stay one block.

## Changes after launch (owner, 2026-12-08, after #1105)

- The selfie sign-off is on **every** page style ("add selfie stuff to all
  layouts"), switched in Branding → Layout whatever the style. It's stored as a
  ninth `profile_theme` part (`selfies`), not Outline's seventh part. An Outline
  page saved with the old seventh-part `selfies` still reads as on. On banded
  styles (Latte, Torn Paper) it's the last band, in the pour's deepest shade.
- Outline has **no content area** (`barePage`): its frames sit on the page's own
  colour. On bare pages the accent is lifted to 3:1 against the page, so Book
  and Get in touch buttons show.
- The handwritten first word of the name has a taller line, so it isn't cut
  off, and the capitals sit right under it.
