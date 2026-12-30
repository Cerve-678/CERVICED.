// ── Profile page styles ──────────────────────────────────────────────────────
// Branding → Page Style. A page style changes how the public profile is laid
// out and decorated — section headings, card treatment, how the policies are
// drawn, the frame round the logo — on top of whatever colour set, finish,
// card shape and business-name font the provider picked. It never changes the
// colours themselves, so every style works with every colour set.
//
// Chosen by the owner on 2026-11-13 from the concept canvas
// https://claude.ai/artifact/Q3iiDvPo8zuXkbPBHYtqW3 (templates 1, 2, 3, 4, 8
// and 9), then six more on 2026-11-14 from
// https://claude.ai/artifact/5jGhmNUFgb2cY8SZhdeQYc (templates 11–16:
// Editorial, Heritage, Duet, Groovy, Gallery, Apothecary), and from round 4
// on 2026-11-15. Stored as the fifth `|` part of providers.profile_theme (see
// encodeThemeKey), so it needs no column of its own.
//
// Each style is a small set of switches the profile reads, not a layout of its
// own: the profile keeps one structure, and these decide how each part looks.

import type { NameCase } from './nameCase';
import { DEFAULT_PROVIDER_FONT } from './providerFonts';
import { customPageStyle, DEFAULT_CUSTOM_CHOICES, type CustomChoices, type CustomHeadingStyle, type CustomLayout } from './customPageStyle';

export type PageStyleKey =
  | 'classic' | 'cover' | 'arch' | 'framed' | 'scrapbook' | 'spa' | 'glossy'
  | 'editorial' | 'heritage' | 'duet' | 'groovy' | 'gallery' | 'apothecary'
  | 'snapshot' | 'signature' | 'quiet'
  | 'sheer'
  | 'sheerFloating'
  | 'sheerBoxed'
  | 'embossed'
  | 'callingCard'
  | 'boutique'
  | 'gazette'
  | 'novel'
  | 'studio'
  | 'lounge'
  | 'softFocus'
  | 'hush'
  | 'stripes'
  | 'bow'
  | 'pure'
  | 'grid'
  | 'slate'
  | 'halo'
  | 'posy'
  | 'riviera'
  | 'noir'
  | 'muse'
  | 'retreat'
  | 'bonbon'
  | 'ledger'
  | 'pinboard'
  | 'portfolio'
  | 'atelier'
  // 2026-11-19, from the owner's reference boards (a coach's Instagram grid,
  // a café's drink posts and a hair shop's Shopify site): each built from
  // parts of its own rather than the ones the other styles share.
  | 'poster'
  | 'hibiscus'
  | 'storefront'
  | 'orbit'
  | 'typeblock'
  | 'filmstrip'
  | 'neon'
  | 'capsule'
  | 'moodboard'
  | 'latte'
  // 2026-11-29, the owner's picks from the two concept boards: Raw from the
  // second, Lookbook and Cover Story from the first (Puffy removed 2026-12-01).
  | 'raw'
  | 'lookbook'
  | 'coverStory'
  // 2026-11-30, from the owner's reference: a hair stylist's booking page
  // in black ink, a calligraphic monogram and script titles in fine boxes.
  | 'monogram'
  // 2026-12-04: Monogram with Backdrop's services (owner: "another version
  // of monogram but like backdrop with its service area").
  | 'monogramRows'
  // 2026-12-04: "D" of the Monogram Rows tops, as its own style with the
  // Gallery sections (owner: "d should be a different branding template").
  | 'letterhead'
  // 2026-12-08: the owner's lash artist booking site, fine frames with tabbed titles.
  | 'outline'
  // 2026-12-01, the owner's next pick from the same stationery mockups.
  | 'flourish'
  | 'planner'
  // 2026-12-01, from the owner's Acuity booking-page templates.
  | 'artist'
  | 'established'
  | 'chrome'
  | 'tornPaper'
  // 2026-12-01, the owner's picks from the chrome mockups (Pinterest-led).
  | 'chromeDoll'
  | 'object'
  | 'stepped'
  | 'desktop'
  // 2026-12-01, from the nikahairlab booking page the owner sent.
  | 'collage'
  // 2026-12-01, from the bbukkstheebrand booking page the owner sent.
  | 'crossover'
  | 'velvet'
  // 2026-12-02, the owner's ask for two with no content area and no real
  // top, straight into the sections: Collage's, and a cursive Velvet and Duet.
  | 'typeset'
  | 'serenade'
  // 2026-12-04, from the "POV: I designed your booking site" videos the owner sent.
  | 'spotlight'
  | 'backdrop'
  // 2026-12-09, from the wispylashlondon booking page the owner sent.
  | 'statement'
  // 2026-12-09, from the Style & Grace Acuity site (chanelcreatives) the owner sent.
  | 'glam'
  // 2026-12-09, from the raehairlldn booking page the owner sent.
  | 'haze'
  | 'bentoBox'
  | 'arc'
  | 'blur'
  | 'signpost'
  // 2026-12-11, from the kabelluxehair.co shop pages the owner sent.
  | 'maison'
  // 2026-12-11, after rhodeskin.com, from the owner's ask for a template inspired by it.
  | 'tonal'
  | 'mosaic'
  | 'cocoa'
  | 'bulletin'
  | 'blush'
  // 2026-12-17, from the pink haircare shop page the owner sent.
  | 'glaze'
  | 'plush'
  // 2026-12-18, round four (Noir was taken).
  | 'afterDark'
  | 'zebra'
  // 2026-12-19, after the cocoa Acuity page with glowing handwriting.
  | 'afterglow'
  // 2026-12-19, round five: after the "please read all info before booking" Acuity page.
  | 'pinstripe'
  // 2026-12-19, round five: after the birthday-sale collage poster.
  | 'zine'
  // 2026-12-20, round six: after the cocoa serif intake form.
  | 'parlour'
  // 2026-12-24: after an ivory nail-studio site (smbtouch.com).
  | 'linen'
  // 2026-12-30, round eight: after an editorial hair-studio site.
  | 'salon'
  // 2026-12-30, round eight: after a brown and pink tea-house brand board.
  | 'teahouse'
  // 2026-12-30, round eight: a brand identity board made from what the app knows.
  | 'brandBoard'
  // 2026-12-22: after the musebylove Acuity booking page.
  | 'billboard'
  // 2026-12-17, round four of the Acuity pages (Filmstrip was taken).
  | 'reel'
  | 'custom'; // built from the provider's own picks (constants/customPageStyle)

/** How a section's title is drawn. */
export type PageHeading =
  | 'plain'      // Bakbak, inside the card (the profile as it has always been)
  | 'bigLower'   // huge lowercase sans, above the section
  | 'scriptPair' // a handwritten word then a serif word, centred
  | 'legend'     // set into the top line of an outlined box
  | 'capsScript' // heavy caps then a handwritten word
  | 'spacedCaps' // tiny, widely spaced caps, centred
  | 'bubbly'     // a fat rounded display face, centred
  | 'dotCaps'    // a light word, then a full stop in the accent and bold caps, between hairlines
  | 'italicCaps' // an italic word between short rules, spaced engraved caps under it
  | 'layered'    // a big handwritten word in the accent, heavy caps laid over its foot
  | 'groovy'     // a soft, chunky italic in lowercase with a squiggle under it
  | 'serifTitle' // a large serif title, nothing above it (Gallery)
  | 'labelCaps'  // spaced serif caps between hairlines, like a printed label
  | 'indexed'    // a section number in the accent, a short rule, then the title (Signature)
  | 'condensed'  // huge condensed caps over a short accent bar (Snapshot)
  | 'quietCaps'  // spaced sans caps on the left, a hairline running out to the right (Quiet)
  | 'sheerCaps' // thin, widely spaced serif caps, centred (Sheer)
  | 'embossCaps' // display caps pressed up out of the page, in the page's own colour (Embossed)
  | 'engravedCaps' // engraved serif caps, centred between hairlines (Calling Card)
  | 'shopSerif' // a big serif title on the left, like a shop's department heading (Boutique)
  | 'newsRule'  // condensed caps under a thick rule, a thin rule beneath, like a newspaper section (Gazette)
  | 'chapter'   // "CHAPTER III" in small caps over an italic title and a foil ornament (Novel)
  | 'chunkyCaps' // a lowercase script word, then the title in big serif caps, centred (Studio)
  | 'loungeCaps' // tall condensed caps, centred
  | 'twoToneCaps' // huge condensed caps, the lead word in the ink and the rest in the accent (Poster)
  | 'enjoyStack'  // a thin, widely spaced lead word over heavy condensed caps, centred (Hibiscus)
  | 'slantCaps'   // a tiny spaced overline, then heavy slanted caps, centred, like a shop banner (Storefront); Policies gets "PLEASE REVIEW MY" over it (Lounge)
  | 'softCaps'   // heavy grotesk caps at the top left of its own card (Soft Focus)
  | 'hushRule'   // tiny spaced caps between hairlines, in the style's own quiet words (Hush)
  | 'stripeCaps' // spaced serif caps, centred, at the top of the section's colour strip (Stripes)
  | 'bowSerif'   // a small satin bow over an italic serif title, centred (Bow)
  | 'appBold'    // a bold sans title on the left, like an app's section (Pure)
  | 'gridIndex' // the section's number in the accent, then a bold sans title (Grid)
  | 'neonScript' // a lowercase handwritten word in the accent, glowing like a lit tube on a dark page (Neon)
  | 'pillMark' // a small pill in a quiet tone, then a soft lowercase title (Capsule)
  | 'pourSerif' // a plain serif title on the section's band, in the band's own ink (Latte)
  | 'rawIndex'  // heavy grotesk caps on the left, the section's number in typewriter type on the right (Raw)
  | 'lookLabel' // a tiny spaced label in the accent ("THE LOOKS") over the title in spaced serif caps (Lookbook)
  | 'mastRule'  // a magazine's section title in a heavy serif over a thick rule and a thin one ("Contents") (Cover Story)
  | 'tabPair'   // a small outlined box set into the frame's top line: a handwritten word and tall narrow capitals (Outline)
  | 'plannerTab' // a handwritten title on the left, a small caps label on the right, a fine rule under, like a diary page (Planner)
  | 'swashScript' // a big handwritten title with a pen swash under it, centred, no box (Flourish)
  | 'stickerCaps' // chunky Bricolage caps, the lead-in in the ink and the rest in the accent (Torn Paper)
  | 'velvetTab' // an outlined pill, the lead-in in light caps and the name in bold caps, set into its box's top line (Velvet)
  | 'osBar' // the section's name as a file name in a chrome window's title bar beside three glass bubbles (Desktop)
  | 'railCaps' // the title in tall condensed caps, turned on its side on a solid rail down the left of the section (Stepped)
  | 'objectTitle' // a big condensed title on the left, a small drop of chrome and the section's number on the right, a hairline under (Object)
  | 'dollScript' // the title in a script of pale chrome tinted with the accent, rimmed in dark ink, centred (Chrome Doll)
  | 'chromeRule' // the section's words in a lowercase italic serif with a full stop, between two lit neon lines glowing in your accent (Chrome)
  | 'scriptLabel' // a big formal script word over tiny, very widely spaced caps, centred ("Important" over KEY DETAILS) (Established)
  | 'artistCaps' // a glowing handwritten lead-in in the accent beside thin Cormorant caps, centred (Artist)
  | 'scriptLegend' // a handwritten title set into the top line of a fine outlined box (Monogram)
  | 'heavyCaps' // the title in heavy wide caps, centred, a thin spaced overline over some ("ALL ABOUT OUR" over BOOKING POLICIES) (Collage)
  | 'crossCaps' // heavy caps in the ink with a handwritten word in the accent written through them ("BOOKING" crossed by "Policies"), glowing softly on a dark page (Crossover)
  | 'scriptTab' // the whole title in a flowing script inside an outlined pill, set into its box's top line (Serenade)
  | 'spotlightScript' // a script word in the accent over serif capitals ("the" over MENU); the Work's a serif line ending in italic in the accent (Spotlight)
  | 'galleryBand' // the title in spaced serif capitals on a tinted band the width of the section, its number on the right (Letterhead)
  | 'backdropRule' // the title in small spaced capitals over a fine rule (Backdrop)
  | 'statementPair' // a heavy capital word with a big script word written over its foot ("CONTACT" / "Information"), centred (Statement)
  | 'glamCaps' // plain geometric capitals, centred; Services is a band of the accent the width of the page ("CHOOSE YOUR SERVICE BELOW") (Glam)
  | 'signpostPair' // a heavy spaced word over big thin capitals ("BOOKING" / "POLICIES"), centred (Signpost)
  | 'reelPair' // a big script word laid over heavy capitals ("Booking" / "POLICIES"), or the capitals over the script ("OPENING" / "Hours"), centred (Reel)
  | 'glazeTitle' // light geometric type on the left, a word or two of it in italic ("what *they said*") (Glaze)
  | 'zineCaps' // heavy capitals, the last word in their colour ("THE MENU") (Zine)
  | 'parlourCaps' // tall light serif capitals on the left in their colour (Parlour)
  | 'salonLabel' // the section's name in small spaced capitals on the left, in a soft ink (Salon)
  | 'teahouseLower' // the section's name in lowercase rounded heavy type in their colour ("services") (Teahouse)
  | 'brandLabel' // the section's name in small spaced capitals in their colour, as a board labels its tiles (Brand board)
  | 'linenPair' // the section's name as a small spaced label over two lines of a light serif, the second in their colour ("Pick your" / "next look.") (Linen)
  | 'billboardCaps' // heavy capitals, centred, "ALL ABOUT MY" in thin capitals over the policies' (Billboard)
  | 'pinstripePair' // tall thin serif capitals with a signature script word beside them on the same line, never crossing ("BOOKING Policies"), centred (Pinstripe)
  | 'afterglowPair' // a chunky lowercase word with glowing handwriting across its foot ("booking" / "policies"), centred (Afterglow)
  | 'zebraScript' // a script, centred ("Booking Policies"); Services' in heavy capitals (Zebra)
  | 'afterDarkPair' // a light serif word beside a glowing script one ("BOOKING Policy"), centred (After Dark)
  | 'plushPair' // light spaced capitals, the last word in their colour ("BOOKING POLICIES") (Plush)
  | 'tonalLower' // bold lowercase, centred ("the menu"), like rhode's titles (Tonal)
  | 'blushCaps' // heavy capitals in their colour with a soft white glow, centred; Policies has none, each policy carrying its own (Blush)
  | 'bulletinLower' // heavy, tight lowercase on the left ("business hours"); Policies' on the right (Bulletin)
  | 'cocoaGlow' // a big monoline script that glows in their colour, centred; Policies is "BOOKING" spaced and glowing over big thin "POLICIES" between two hearts (Cocoa)
  | 'mosaicCaps' // thin geometric capitals, centred; a one-word title spaced right out ("S E R V I C E S") (Mosaic)
  | 'maisonSerif' // a light Garamond title on the left ("The looks", "The menu"), like a shop's collection (Maison)
  | 'blurCaps' // small, very widely spaced heavy capitals in their colour (Blur)
  | 'arcCaps' // condensed capitals, centred; Policies' title moves beside its questions (Arc)
  | 'bentoCaps' // big condensed capitals in their colour, on the left (Bento)
  | 'hazePair' // a hairline with a drop from its middle, a small light word over big thin capitals ("Get in" / "TOUCH"), a hairline under (Haze)
  | 'captionCaps' // tiny, very widely spaced caps in a quiet ink, a hairline running out after them, like a print's caption (Moodboard)
  | 'custom';   // the title in the font the provider picked, as typed or in spaced caps (Custom)

/** What a section sits on. */
export type PageCards =
  | 'frosted' // the frosted glass card it has always been
  | 'none'    // straight on the page, with a hairline between sections
  | 'flat'    // a flat, solid tile with no shadow
  | 'outline' // a thin outlined box, no fill
  | 'paper'   // a solid card with a soft drop shadow
  | 'gloss'   // a rounder card with a tinted rim and a shine along the top
  | 'open'    // straight on the page with no rule (the heading carries its own lines)
  | 'offset'  // a white card, a dark outline and a hard shadow in a soft accent
  | 'chunky'  // a rounder card, a thick outline and a hard accent shadow
  | 'label'    // a square card with a fine outline and an inner accent rule
  | 'topRule'  // a square card with a heavy rule along its top edge
  | 'block'    // a square card with a thick dark outline
  | 'sheer'   // a square hairline outline over a faint wash, see-through (Sheer)
  | 'raised'  // a card pressed up out of the page: a lit top edge and a soft drop shadow (Embossed)
  | 'clipped' // a near-square card with an inner rule, held at the top by a clip in the accent (Calling Card)
  | 'product' // a clean card, a fine outline and small corners, like a shop's product tile (Boutique)
  | 'ruled'   // straight on the page, each item over a printed rule (Gazette)
  | 'pages'   // a square card with two page edges showing behind it, like a closed book (Novel)
  | 'tabbed'  // a square solid card with a little tab on its top edge naming the section (Studio)
  | 'outlineRound' // a card with a fine dark outline and big round corners (Lounge)
  | 'soft'    // a soft solid card with big round corners, its heading inside (Soft Focus)
  | 'stripes' // each section on a full-width strip of colour, its content in a finely outlined box (Stripes)
  | 'bow'     // a solid card with round corners (Bow)
  | 'grouped' // a solid card with round corners and no shadow, like a phone's grouped settings rows (Pure)
  | 'gridBox' // a square card in a fine ink outline, its heading inside (Grid)
  | 'lit'  // a rounded card outlined in the accent, glowing on a dark page (Neon)
  | 'cocoa' // the page tears into a deep cocoa band that every section sits straight on; their own sections (Key Information, FAQs…) on a darker band at the foot (Cocoa)
  | 'torn' // each section on a full-width band taking turns between the page colour, near black and a tint of the accent, its top edge torn like paper (Torn Paper)
  | 'oval' // the whole content area is one tall oval of glass outlined in the accent with a soft glow, the sections straight on it (Artist)
  | 'capsule' // a soft card in their card colour with big round corners, no shadow; services as full pills taking turns in a tint of the accent and their card colour (Capsule)
  | 'print' // a white print: square corners and a soft drop shadow, like the photos on its board; the services sit on the page between hairlines (Moodboard)
  | 'velvetTab' // a rounded outline, the title's pill set into its top line, on the left or the right section by section (Velvet)
  | 'window' // each section a computer window: a silver ring, a dark frame, a chrome title bar named like a file, the content on their card colour (Desktop)
  | 'rail' // straight on the page beside a solid rail in the page's ink, the section's title turned on its side up it (Stepped)
  | 'thickRule' // straight on the page, a thick ink rule across the top of each section (Raw)
  | 'brandTiles' // each section on a rounded tile in one of the board's five colours, its title and words inside in the ink that reads on it (Brand board)
  | 'pour'; // each section on a full-width band a shade deeper than the one above (milk to espresso, the other way on a dark page), its rounded top lapping over the band above, the ink light on the deep ones (Latte)

/** How the policy rows are drawn. */
export type PagePolicies =
  | 'rows'      // icon, label and value in a list (as it has always been)
  | 'boxes'     // two-up bordered boxes
  | 'discTiles' // two-up flat tiles, each with its icon in a filled disc
  | 'circles'   // two-up, each under an outlined circle icon
  | 'circleRow' // one straight row of outlined circles, each policy under its circle, swiped sideways (Artist)
  | 'band'      // two-up on a band of the accent colour with wavy edges
  | 'hairline'  // quiet rows between hairlines
  | 'bubbles'   // two-up rounded tiles
  | 'tiles'     // two-up tiles tinted with the accent, a bold caps label
  | 'numerals'  // rows numbered in roman numerals
  | 'divided'   // a two-up grid split by accent lines, each with its icon
  | 'stickers'  // two-up filled tiles, each tilted a little
  | 'definition' // a small caps label beside each value, between hairlines
  | 'outlined'   // two-up square hairline boxes, a fine icon over thin serif caps (Sheer)
  | 'recessed'  // label-and-value rows inside a panel pressed down into the page (Embossed)
  | 'ribbon'    // two-up on one card with a ribbon across its corner (Calling Card)
  | 'accordion'  // rows that open and close, like a shop's "Delivery & returns" (Boutique)
  | 'columns'   // two-up newspaper columns boxed by ink rules (Gazette)
  | 'numberedRules' // numbered paragraphs, the label in small caps running into its value (Novel)
  | 'membership'  // two-up square tiles in blush, the card colour and a deep accent, like a studio's price plans (Studio)
  | 'loungeGrid'  // two-up columns straight on the page, a condensed caps label over each (Lounge)
  | 'softTiles'   // two-up round tiles tinted with the accent, inside the section's card (Soft Focus)
  | 'gentleNotes' // centred notes: a small caps label, then the policy in a light italic (Hush)
  | 'pearlNotes'  // rows in the outlined box, each beside a single pearl (Stripes)
  | 'ribbonBand' // one card with a satin ribbon across its top, two-up italic titles (Bow)
  | 'settingsRows' // the label on the left, the policy on the right, a fine line between rows (Pure)
  | 'checklist'   // each policy beside an empty tick box, like a to-do list (Planner)
  | 'checker'     // two-up square tiles in the ink, filled and outlined in a checkerboard, spaced caps over each policy (Established)
  | 'dialog'     // a warning dialog: a yellow warning sign beside each policy, a chrome OK under them (Desktop)
  | 'steps'      // outlined boxes lined up, a condensed caps label over each policy (Stepped)
  | 'heavyColumns' // two-up columns straight on the page, a heavy caps label over each policy (Collage)
  | 'boldIcons' // two-up, centred: a bold line icon, the label in heavy caps, the policy small under it (Statement)
  | 'glamCapsules' // tall capsules outlined in the accent, glowing, each with its icon in a ringed badge on its top edge, the policy in small capitals (Glam)
  | 'glamBoxes'    // each policy in a square box outlined in the ink, the same box as Glam's services (Custom)
  | 'signposts' // each policy under a cream pill on a long line, swapping sides, its words on the pill's side (Signpost)
  | 'reelCross' // two across, an icon over the name in small capitals and the words under it, split by lines of their colour (Reel)
  | 'glazeRows' // ruled rows on a pale card: the policy on the left, its words on the right in their ink (Glaze)
  | 'dieCutNumbered' // two across on die-cut white stickers tilting in turn, each numbered in a circle of their colour (Custom's Numbered Stickers)
  | 'zineNotes' // notes two across, outlined in white and taped on, the name in felt-tip over its words (Zine)
  | 'parlourRadios' // a filled-in form: each policy beside a drawn round button, filled (Parlour)
  | 'salonLines' // plain lines: the label in a medium weight, then " · " and its words (Salon)
  | 'teahouseRows' // mint rows stacked, the name in heavy type in a fixed column on the left and its words beside it (Teahouse)
  | 'brandTiles' // tiles two across, each in the next of the board's five colours, the label in small capitals over its words (Brand board)
  | 'linenFolds' // ruled rows numbered 01, 02…, each open with its words, no plus or minus (Linen)
  | 'billboardCircles' // two across, each under a round circle of the ink with its icon, the label in heavy capitals (Billboard)
  | 'pinstripeBoxes' // the first three as outlined boxes three across, any more under "FINAL Policies" as centred italic lines (Pinstripe)
  | 'afterglowPlain' // two across, centred, no boxes: the name in chunky lowercase over its words (Afterglow)
  | 'zebraBoxes' // boxes two across, each with its icon on a small square of their colour beside its name in heavy capitals (Zebra)
  | 'afterDarkGrid' // two across, split by fine rules, each icon in a fine circle over its name and its words in small capitals, over one of their photos faded into the page (After Dark)
  | 'plushCells' // boxed cells three across, each with its icon in a small square of their colour (Plush)
  | 'tonalRows' // ruled rows in bold lowercase that open and close, the open one in the ink and the rest softer (Tonal)
  | 'blushPaper' // each policy under its own glowing title on torn watercolour paper, three across (Blush)
  | 'bulletinIcons' // thin icons four across, each over its name in small capitals and its words small under (Bulletin)
  | 'cocoaSteps' // three across, a cream circle with the policy's icon over its name glowing and its words in small capitals, the money parts in their colour, arrows between (Cocoa)
  | 'mosaicTable' // a table three across under a fine rule, upright rules between the columns: each policy's name in heavy capitals over its words in small capitals (Mosaic)
  | 'maisonRows' // ruled rows in spaced capitals that open and close, the first open (Maison)
  | 'blurLines' // each policy's name in heavy capitals, its words light under it, a fine rule between (Blur)
  | 'arcQuestions' // the title big on the left, each policy a line in condensed capitals that opens to its words (Arc)
  | 'bentoTiles' // outlined tiles two across, numbered "1/", mixed in with a soft glow and a heart (Bento)
  | 'hazeColumns' // two-up and centred, a thin capital label over each, a fine line between the columns (Haze)
  | 'iconPairs' // two-up, a spaced label over each, the policy's icon beside its words, centred (Crossover)
  | 'gridCells';   // two-up cells split by fine lines, a small caps label over each policy (Grid)

/**
 * How the hero (the top of the profile, over the photo or colours) is laid
 * out. Every layout keeps the stars, the slots pill with its bell, Instagram
 * and a link-only provider's Book block; they differ in where the logo, the
 * name and the words around them sit.
 */
export type PageHero =
  | 'stacked'    // logo, then the name under it, centred (Classic, Glossy)
  | 'cover'      // no logo: a huge name low over the photo, pills under it
  | 'masthead'   // the name at the top as a heading, then the arched logo beside "Meet" and their About
  | 'sideBySide' // the logo on the left; "Welcome to", the name, their About and area on the right
  | 'poster'     // a polaroid logo and a big name
  | 'spa'        // what they do as a tiny spaced line, the name, a ringed logo and their opening line
  | 'editorial'  // the name left in light and bold caps with an accent full stop, two tilted cards beside it
  | 'crest'      // a seal: the name curved round the top of a dotted ring, the logo inside
  | 'duet'       // a white welcome card: the logo beside the name in signature script over caps
  | 'groovy'     // a sticker sheet: logo sticker, rating starburst, the name on a tilted pill
  | 'exhibition' // a gallery wall label, the name large, the logo framed and matted
  | 'labelCard'  // the logo, then the name on a double-ruled label like the page's cards (Apothecary)
  | 'blockName'  // photos edge to edge, the name huge in condensed caps on an accent block, the logo beside it
  | 'signed'     // a ringed logo on the left, the name signed in pen beside it, then area and what they do
  | 'quietBand'  // their photo left clear, the name and logo on a pale band across it
  | 'veil'      // their photo under a see-through black veil: an oval monogram, spaced caps
  | 'quietBand' // their photo left clear, the name and logo on a pale band across it
  | 'pressed'  // pressed straight into the theme backdrop, no card: the logo in a blind-stamped ring, the name raised out of it
  | 'callingCard' // satin in the theme colour, and a cream calling card held by an accent clip with the logo and name
  | 'productPage' // a product page: their logo big on their colour, then the name as the product title on a white panel with Add to basket (Boutique)
  | 'gazette'  // a newsprint front page: blackletter masthead, today's dateline, what they do as the headline
  | 'studio'    // a studio website's top: what they do in chunky caps on a deep bar, then the logo and the name pressed into a panel of the accent as a lowercase wordmark
  | 'lounge'   // a rounded-top panel of their colour with the name in tall caps in the page's colour across its foot
  | 'softCard' // a tinted card with a wave: the round logo beside the name in heavy caps and a pill of what they do
  | 'hushFan'  // quiet: what they do in tiny caps, a ringed logo, the name in light italic, three of their chosen photos in separate boxes
  | 'stripes'  // a full-width strip of their colour: the logo in a ring of pearls, the name in spaced serif caps, no photo
  | 'bow'      // their photo with a ribbon down it and a bow on top, the logo on its foot, the name in italic serif
  | 'appHeader' // the logo on the left, the name and what they do beside it, like an app's profile top (Pure)
  | 'gridHeader' // the logo and name in a box of fine lines, what they do and their area in cells under it (Grid)
  | 'slateHeader' // a large name and compact logo above one accent rule (Slate)
  | 'haloHeader' // a centred logo in a fine ring, name and details beneath (Halo)
  | 'prismHeader' // angled translucent colour planes frame the logo and name (Custom's Prism top)
  | 'roseCampaign' // the name and a rule on a deep panel beside one chosen work photo, in a rose frame (Custom's Rose top)
  | 'customLeft' // the logo on the left, the name and what they do beside it (Custom: Cards)
  | 'customBig'  // no logo: what they do in small caps, then the name large on the left (Custom: Big Name)
  | 'archWindow' // their chosen photo in a tall arched window, the logo on its foot, the name centred under it (Retreat)
  | 'colourBlock' // a block of the accent: what they do, the name huge in a fat italic, the logo over its corner (Riviera)
  | 'split'    // their chosen photo down the left half, the logo, name and details on the right (Posy)
  | 'portfolioFront' // a chosen work photo above a compact provider identity and booking details
  | 'pinboardHeader' // up to three rounded photo pins side by side, all one height, then the logo beside the name
  | 'atelierLetterhead' // a tall noncursive wordmark, fine rules and a small provider image
  | 'posterCover' // a pill label, the name in huge two-tone caps, a taped photo and a handwritten line in a sparkle loop (Poster)
  | 'echoName'   // the name repeated large and faint behind a chosen photo, a dark round panel over it with the name (Hibiscus)
  | 'storefrontBanner' // a chosen photo the full width of the page, then a soft band with the name in slanted caps (Storefront)
  | 'orbitMark' // identity held inside offset orbital rings, with the name below
  | 'typeblockMark' // asymmetric typographic block with a vertical accent rail
  | 'filmstripMark' // two chosen images in a numbered film strip above the identity
  | 'neonSign' // a dark wall: the name as a glowing neon script sign, a lit tube under it, what they do in thin caps (Neon)
  | 'tallCapsule' // their chosen photo in a tall capsule; beside it the logo with the name in light lowercase to its right, area and pill chips of what they do; no Book button (Capsule)
  | 'collage' // up to four chosen photos layered at angles as captioned white prints, one round, the name in huge thin lowercase across their foot, an italic line and an outline Book pill under it (Moodboard)
  | 'pourTop' // the palest band of the pour: their logo, the name huge in an italic serif, what they do and where in spaced caps (Latte)
  | 'rawGrid'   // what they do and where in typewriter type, the name massive in heavy caps, a ruled row of facts, then a chosen photo edge to edge (Raw)
  | 'lookGrid'  // four chosen photos edge to edge in a grid, the name in spaced serif caps on a plate in the middle (Lookbook)
  | 'magCover'  // a magazine cover: a chosen photo, the name as the masthead, an issue line and cover lines over it (Cover Story, and Custom's Cover Story top)
  | 'monogram' // their initials as a monogram, a tall thin capital crossed by a script one, the name in spaced caps under it (Monogram)
  | 'flourishFrames' // the name in a big script over a pen swash, what they do in spaced caps, then up to three chosen photos in fine frames (Flourish)
  | 'stickerTop' // "welcome" caps, the whole name huge in a chunky face in the accent with a hard sticker shadow (two lines when long), the logo small beside it, the area on a pill (Torn Paper)
  | 'velvetCurtain' // a curtain of soft light, the name huge in a thin lowercase serif filled with brushed metal, a short first word stacked small beside it (Velvet)
  | 'desktopWindow' // a chrome window named like a program ("halo.exe"): the name in silver bubble chrome, a lilac starburst sticker; a scrolling chrome ticker and a chrome Book button under it (Desktop)
  | 'objectTop' // editorial: a small logo and their area on one line, the name enormous in condensed caps the width of the page (up to three lines), what they do small under it (Object)
  | 'dollTop' // long spiky stars round the whole name in a big script of the same chrome as the titles, what they do in silver chrome italic caps (Chrome Doll)
  | 'chromeFrames' // two chosen photos as tilted polaroids with lit edges, the first word of the name in glowing bold caps, the rest in script (Chrome)
  | 'estStrip' // up to three chosen photos in a strip on a dark band, "Hello, welcome to my booking page", the first word of the name huge in a thin lowercase Bodoni between two pills, the rest in script, a starred rule (Established)
  | 'artistSpotlight' // on the veil: the first word of the name in thin spaced caps with the rest glowing in script across it, what they do and the details (Artist)
  | 'plannerCover' // what they do as an overline, the name in a big script on the left, their area and About, coloured diary tabs down the right edge (Planner)
  | 'mosaicTop' // up to four chosen photos tiled edge to edge (two small stacked on the left, two tall beside them), the whole name in thin, very widely spaced caps over their foot, what they do and where in heavy caps under it (Collage)
  | 'crossoverTop' // "THANK YOU FOR CHOOSING", the whole name in a big serif in the accent, what they do and their area in spaced caps, up to two chosen photos as overlapping circles on the right (Crossover)
  | 'nameLine' // no top to speak of: one small line of the logo and the name (heavy caps like the section titles on Typeset, plain script on Serenade), the stars and the rest in a row under it, then straight into the sections (Typeset, Serenade)
  | 'spotlightTop' // the name as a mark beside a square Book, the first chosen photo lighting the right and fading into the satin, the first word of the name in script stacked on the rest in serif capitals, the photo's caption and their About (Spotlight)
  | 'letterhead' // a small monogram beside the name in tall serif capitals on two lines, a fine rule, what they do on the left and where on the right (Letterhead)
  | 'monogramBackdrop' // Backdrop's photo melting into a plain page, the monogram set where it fades, the name in spaced caps under it (Monogram Rows)
  | 'backdropTop' // a small centred logo, one chosen photo in the middle melting into the page at every edge, the name under it in tall serif capitals on two lines with a small joining word ("by") beside the second, a spaced line of what they do and where, their About (Backdrop)
  | 'headlineTop' // a small logo and Book, what they do "by appointment" and their area, the last word of the name huge in Anton capitals with a full stop and the rest written across it in a pen script in the accent, their About, then their chosen photos as arches drifting slowly along the foot (Custom's Headline top)
  | 'glowWelcome' // the round logo glowing on the left; "WELCOME TO MY PAGE", the first word of the name handwritten over the rest in thin spaced capitals, and the area, on the right (Outline)
  | 'statementTop' // the name very heavy in capitals on the left, its last word underlined with a full stop after it, what they do in spaced heavy capitals under it (Statement)
  | 'glamTop' // the name in Lobster in their colour, as "Tag me." is, centred (Glam)
  | 'signpostTop' // their photo across the page, the name over its foot in thin wide capitals, what they do split by bars, an area pill over the photo's edge (Signpost)
  | 'reelTop' // WELCOME TO, the first word of the name huge in script with a paper plane, the rest in heavy capitals, Based in, and a film strip of two photos down the right edge (Reel)
  | 'glazeTop' // the name huge as a soft glossy wordmark, their cut-out (Branding → A cut-out of you) at its foot, a white "Next free" pill and a dripping Book now (Glaze)
  | 'zineTop' // a halftone burst, WELCOME TO in heavy white capitals and the whole name in their colour, a tilted Book now, then a collage of torn newsprint and their cut-out with a white sticker edge (Zine)
  | 'parlourTop' // the head of the page's one fine-edged panel: their logo, the name in tall light serif capitals, what they do and where in italic, and a flat Book now the panel's width (Parlour)
  | 'salonTop' // a slim row of the name and what they do beside an outlined Book, then their photo with what they do in huge thin outlined lowercase off its foot and the name in a tilted script over it, then what they do as a phrase and the area (Salon)
  | 'teahouseTop' // a wide photo with the name in their colour in big lowercase over it and what they do and where in spaced capitals, then six square tiles three across (the name on their colour, their photos, their logo on mint, the name pressed into a dusty tile), then a strip of the five colours (Teahouse)
  | 'brandBoardTop' // a tall rounded tile of their photo with the name centred over it in their font, what they do and where and Book at its foot; their five colours with hex codes beside a type sample; their logo, a round stamp and their photo as three squares (Brand board)
  | 'linenTop' // centred: what they do and where in small spaced capitals, the name in light serif small capitals with its second half in their colour, their logo over it, two of their photos tilted at the edges, their round photo and a glossy Book pill (Linen)
  | 'billboardTop' // a grey strip "WELCOME TO MY BOOKING PAGE", the name huge in heavy white capitals, what they do and where, a Book now block, their cut-out standing on a second strip that says when bookings open (Billboard)
  | 'pinstripeTop' // one of their photos washed pale behind WELCOME TO, the name up to "by" in tall thin serif capitals and the rest in a signature script beside them, what they do and where, and a dashed Book pill (Pinstripe)
  | 'afterglowTop' // "Welcome to my booking page", the name in chunky lowercase with the rest of it in glowing handwriting across its foot, what they do and where beside a pin, Book (Afterglow)
  | 'zebraTop' // zebra stripes with a paper card on them: WELCOME TO MY BOOKING PAGE on a tag, the first word of the name huge in heavy capitals, the rest in a script, where they are (Zebra)
  | 'afterDarkTop' // their photo across the page fading into it, WELCOME TO MY PAGE, the name up to "by" in light serif capitals and the rest in a glowing script (After Dark)
  | 'plushTop' // "WELCOME TO MY BOOKING PAGE", the first word of the name huge in fluffy fur in their colour, the rest in light spaced capitals, where they are, and a fine rule (Plush)
  | 'tonalTop' // the name as a heavy lowercase wordmark on its own card, dots counting their photos, then a card of their photos (they take turns, and swipe) with what they do and where and a Book pill (Tonal)
  | 'blushSlides' // a soft block of their colour with the name as a wordmark, and slides they swipe: WELCOME huge in white over what they do, the name and area, each photo (Blush)
  | 'bulletinTop' // the name in heavy, tight lowercase on the left, what they do and where slanted under it, a photo beside a round one, their About slanted and centred (Bulletin)
  | 'cocoaTorn' // their photo across the page with a torn foot, what they do and where on a cocoa pill over the tear, the name in wide capitals, "First time booking?" in a big script with hearts, their About in a rounded box (Cocoa)
  | 'mosaicAbout' // the name and area in small capitals, then their photos tiled edge to edge with "ABOUT" huge and thin in one square, the name in italic and their About in small capitals under it (Mosaic)
  | 'maisonTop' // their photo the page's width, the name in capitals over it with a white square Book now, then a band running their services (Maison)
  | 'blurTop' // the first word of the name huge and blurred in their colour, sharp and lowercase on top, small words round it, a row of links with "book" circled, their photo beside what they do (Blur)
  | 'arcTop' // the name small beside a pill of links, then huge in condensed capitals, a short line, and a row of photos (Arc)
  | 'bentoTop' // a pill of section links, then their photo across the page with the name in tall condensed capitals of their colour along its foot (Bento)
  | 'hazeTop' // the first word of the name in big thin capitals, the rest small and light under it, over the blurred photo (Haze)
  | 'titlePage'; // a book's title page set straight on the backdrop: ringed logo, the name in IM Fell, an ornament, what they do in italic

/** The frame round the logo in the hero. */
export type PageLogoFrame =
  | 'circle' | 'arch' | 'polaroid' | 'doubleRing' | 'glossRing'
  | 'tilted'     // a rounded square card, tilted (Editorial)
  | 'accentRing' // a ring of the accent with a gap round the logo (Duet)
  | 'mat'        // square, in a white mat and a thin dark frame (Gallery)
  | 'square'     // a square with barely rounded corners (Snapshot)
  | 'stamped'    // a ring pressed into the paper round it (Embossed)
  | 'rounded'    // a square with soft, round corners, like an app icon (Pure)
  | 'sharp';     // a square with barely any rounding (Grid)

export interface PageStyle {
  key: PageStyleKey;
  name: string;
  description: string;
  heading: PageHeading;
  cards: PageCards;
  policies: PagePolicies;
  logo: PageLogoFrame;
  hero: PageHero;
  /** Their About sits in the hero (Arch, Framed), so the page doesn't repeat it as a section. */
  aboutInHero: boolean;
  /** Service types, area and venue as white pills under the name. */
  heroPills: boolean;
  /** A bar of section links (About, Services, Policies, Reviews) at the top of the page. */
  jumpBar: boolean;
  /** The section links as words between two fine rules instead of a filled pill (Lounge, owner 2026-11-17). */
  jumpBarRuled?: boolean;
  /** About and Policies as two sections of their own instead of one tabbed card. */
  separateAboutAndPolicies: boolean;
  /** A service without a photo shows its number in the menu (01, 02…) instead of its first letter. */
  numberedServices: boolean;
  /** Their About on a full-width band of the accent (Editorial). */
  aboutOnBand?: boolean;
  /** Policy numerals in lower case ("i.", "ii.") rather than capitals. */
  numeralsLower?: boolean;
  /** Portfolio photos as perforated postage stamps, each tilted a little (Custom's Stamps). */
  stampPhotos?: boolean;
  /** Portfolio photos sit in a plate mark pressed into the page, like prints (Embossed). */
  plateMarkPhotos?: boolean;
  /** Portfolio photos as cream-bordered prints, each pinned by a small accent clip (Calling Card). */
  clippedPhotos?: boolean;
  /** The word on each service's book button, when the style has its own (Boutique: "Add to basket").
   *  Only the word changes: the button still opens the booking sheet. */
  bookLabel?: string;
  /** Portfolio photos square, in a fine ink frame with a halftone dot screen (Gazette). */
  halftonePhotos?: boolean;
  /** Portfolio photos set on a page, their caption in italic under each (Novel). */
  pagePhotos?: boolean;
  /** The page itself is the veil: the photo and the black veil stay behind the
   *  whole profile, and the content sits on a see-through dark glass sheet in
   *  white ink (Sheer, owner 2026-11-15). */
  veilPage?: boolean;
  /** On a veil page: no glass sheet under the content and no ring round the
   *  logo, so everything sits straight on the veiled photo (Sheer Floating,
   *  Sheer Boxed, owner 2026-12-01). */
  bareVeil?: boolean;
  /** No content area: the page uses the chosen background colour
   *  (their photo under a wash of it), with no sheet, panel or rounded top,
   *  and the sections straight on it (Typeset, Serenade; owner 2026-12-02). */
  barePage?: boolean;
  /** Opening hours and Get in touch as rows of brushed-metal pills, with no box (Velvet). */
  metalRows?: boolean;
  /** A curtain of soft light behind the whole page, the top included (Velvet). */
  curtainPage?: boolean;
  /** Satin in the page's colour behind the whole page, the top included (Spotlight). */
  satinPage?: boolean;
  /** The top paints a solid background of its own over the whole backdrop
   *  (Lounge's colour block, Neon's wall), so a moving background drawn
   *  behind the page can't show; only the ones drawn in front of the top
   *  (motionDrawsInFront) do. Branding greys the rest out (owner, 2026-12-11). */
  topHidesMotion?: boolean;
  /** Portfolio photos with big round corners (Lounge, Soft Focus, Bow). */
  roundedPhotos?: boolean;
  /** How each service on the price list is laid out, when not as the usual
   *  row (photo left, details, Book on the right). */
  serviceLayout?: ServiceLayout;
  /** How the portfolio's photos are laid out, when not as the usual columns. */
  photoLayout?: PhotoLayout;
  /** A small mark drawn between sections. */
  divider?: SectionDivider;
  /** A fine pattern printed across the content sheet, under everything. */
  pagePattern?: PagePattern;
  /** The portfolio comes straight after the top of the page, before the About ("work first"). */
  portfolioFirst?: boolean;
  /** On the Stripes strips, the content sits straight on its strip with no outlined box (Riviera). */
  openStrips?: boolean;
  /** A bar pinned over the foot of the page: the name, the lowest price and Book, which jumps to Services. */
  pinnedBookBar?: boolean;
  /** The style's own face for the name on a top that otherwise uses the
   *  Branding name font (Cover, Big Name, Centred, Side by Side), so the parts
   *  styles can reuse those tops in their own type. */
  heroNameFont?: HeroNameFont;
  /** Branding → Name's lettering for the name (AA, Ab, aa), laid over the
   *  style's own capitals or lowercase. Left out keeps the style's own. */
  nameCase?: NameCase;
  /** Their About ends signed in script, "yours truly, Halo", with the first
   *  word of their name (Monogram). */
  signOff?: boolean;
  /** The script for Monogram's boxed titles (heading 'scriptLegend') when it
   *  isn't Great Vibes: Monogram Rows' are in Pinyon Script (owner, 2026-12-04). */
  legendScriptFont?: 'PinyonScript_400Regular';
  /** Contact and Opening hours side by side under heavy caps, a fine rule
   *  between them, each in a rounded tile in the page's ink (Collage). */
  pairedHoursContact?: boolean;
  /** "A photo of you" as a tall rounded photo beside a centred About, rather
   *  than the small round one (Collage). */
  tallPortrait?: boolean;
  /** Contact and Opening hours side by side, each in its own fine frame with its own title (Outline). */
  framedHoursContact?: boolean;
  /** One of the provider's own sections written as a short list shows as a
   *  two-up grid of small outlined boxes (Outline; see page/shortLineItems). */
  shortLineBoxes?: boolean;
  /** "Tag me to be featured": two of their photos in tilted phones and a
   *  thank-you at the very foot of the page. Outline's on/off extra, so it's
   *  set by getPageStyle, never in PAGE_STYLES. */
  selfieSignOff?: boolean;
  /** Contact and Opening hours as one section, each line beside its icon in
   *  a solid circle of the ink, the hours first and the rest two across (Statement). */
  iconHoursContact?: boolean;
  /** Opening hours and Contact each on a glowing panel of the accent (the
   *  hours split by a line, the ways in as dark pills), then a silver bar for
   *  the area; a script line and their Instagram before the services (Glam). */
  glamHoursContact?: boolean;
  /** One photo they pick blurred right out behind the whole page under a
   *  veil of the page colour, so it reads as soft colour (Haze). The page is
   *  bare: the veil's colour is the page colour the inks are worked from. */
  hazePage?: boolean;
  /** Their name huge and faint at the very bottom of the page, and the
   *  opening hours as a track of stops along a dotted line (Arc). */
  arcPage?: boolean;
  /** About beside a photo of them with a cross drawn on it, and the ways in
   *  as stacked heavy capitals (Blur). */
  blurPage?: boolean;
  /** Their About on a band a step from the page under "Meet your artist",
   *  with a pill of ways in (Signpost). */
  signpostPage?: boolean;
  /** Pale fact boxes before the menu, Book this look on tagged work and a
   *  dark foot with the ways in and the hours (Maison). */
  maisonPage?: boolean;
  /** Every part on a soft card in a wash of their colour: their About with
   *  its first sentence big, the policies on a card, and a foot card of the
   *  hours, the ways in and the area with the name very big (Tonal). */
  tonalPage?: boolean;
  /** Their About on a tinted card with their portrait, four tiles (photo,
   *  the first treatment and its price, "first time?", photo), a card that
   *  goes through their categories, their work pinned up as a moodboard,
   *  reviews on white cards, Tag me, a band booking the next free time, and
   *  a Contact foot with the name huge at the bottom (Glaze). */
  glazePage?: boolean;
  /** About beside their portrait in a fur ring, signed in a hand; hours and
   *  contact as two columns split by a fine rule; reviews as cards two across;
   *  their own short lists as numbered pills; and "Tag me" with a fur heart at
   *  the foot (Plush). */
  plushPage?: boolean;
  /** About as "INTRODUCING YOUR" and what they do in a glowing script beside
   *  two of their photos as taped prints; hours and contact as two columns
   *  split by a fine rule; the policies over one of their photos faded into
   *  the page; Storefront's arches as fine outlines; and a taped photo beside
   *  a glowing "Tag me" at the foot (After Dark). */
  afterDarkPage?: boolean;
  /** About as "MEET YOUR" and what they do in a script beside their portrait
   *  in an arch; hours and contact in two boxes, the hours on tags; their own
   *  short lists as boxes two across; questions that open and close; and a
   *  tilted photo beside "THANK YOU for booking with me" at the foot (Zebra). */
  zebraPage?: boolean;
  /** About as their portrait on two tilted dark cards beside "Meet Nia",
   *  signed "love, Nia"; hours and contact as two centred columns; and "thank
   *  you" at the foot (Afterglow). */
  afterglowPage?: boolean;
  /** "PLEASE READ ALL INFO BEFORE BOOKING" on a strip of their colour under
   *  the top; Additional information on a band of their colour; hours and
   *  contact in two outlined boxes; and "THANK YOU for Reading" over one of
   *  their photos at the foot (Pinstripe). */
  pinstripePage?: boolean;
  /** Their About in an outlined round box; hours and contact on a torn
   *  newsprint panel; and "TAG ME in your selfies" at the foot (Zine). */
  zinePage?: boolean;
  /** The whole page on one fine-edged panel, sections split by hairlines;
   *  hours and contact as two columns; and "Thank you for choosing me" at
   *  the foot (Parlour). */
  parlourPage?: boolean;
  /** Sand bands under the services and the work, reviews on sand cards,
   *  their About under two photos, the questions as numbered rows that open,
   *  hours and contact as two columns, and a sand card asking if they're
   *  ready before the name large in lowercase (Linen). */
  linenPage?: boolean;
  /** The services on a nude band the page's width, the first three as
   *  outlined photo cards with coloured tags and the rest as ruled rows
   *  under "The rest of the menu" in a script; and the hours and contact on
   *  a dark foot under "See you soon", with Book across it (Salon). */
  salonPage?: boolean;
  /** Their About on a big panel of their colour beside their initials, the
   *  services on a brown panel, the policies as mint rows, the work two
   *  across, hours and contact on a white card, and a full-width pill "book
   *  with {name}" at the foot (Teahouse). */
  teahousePage?: boolean;
  /** A bento of rounded tiles on the page in five colours worked out from
   *  theirs (heroes/brandBoardColours): About, Reviews and their own lists on
   *  tiles, the services in an outlined tile, Hours and Find me side by side
   *  on the deep tile, and a Book pill the page's width at the foot (Brand board). */
  brandBoardPage?: boolean;
  /** Their About as their photo beside "MEET YOUR ARTIST" and their name
   *  in a script; the menu's categories as ink pills three across; the
   *  photos and "Before your appointment" on a grey band the page's width,
   *  its lines as white cards two across ("Payment: …" puts PAYMENT on top);
   *  and "Stay connected with us" over a dark card of their ways in and
   *  hours, their cut-out three times beside it (Billboard). */
  billboardPage?: boolean;
  /** Their About beside a round portrait ringed in their colour under
   *  their name in script; hours and contact in two boxes outlined in their
   *  colour; their own short lists as outlined pills; and "Thank you for
   *  booking with me" with "Tag me in your SELFIES" at the foot (Reel). */
  reelPage?: boolean;
  /** Opening hours and Contact in two outlined boxes whose glowing script
   *  titles break their top line, and "Tag me on instagram" with two of their
   *  work photos as polaroids after the services (Cocoa). */
  cocoaPage?: boolean;
  /** Hours and contact side by side, each line in a rounded outlined pill
   *  under its day or kind in small capitals; Additional Information as icons
   *  in solid circles split by fine rules; and "THANK YOU for Booking" at the
   *  foot (Bulletin). */
  bulletinPage?: boolean;
  /** Policies straight under the top, then the services, as the page it's
   *  after runs (Blush). */
  blushPage?: boolean;
  /** Contact and Opening hours as cells of Mosaic's table, carrying on from
   *  its policies (Mosaic). */
  mosaicPage?: boolean;
  /** A Business Name Font picked in Branding → Name letters the style's
   *  titles and names in every section too, not only the business name
   *  (Maison, owner 2026-12-11). Small labels and body text keep the
   *  style's own type. */
  titlesTakeNameFont?: boolean;
  /** The colours the style opens in when a provider picks it in Branding
   *  (Cocoa, owner 2026-12-14), laid on as their colour set by
   *  `coloursOnStyleSwitch`, unless they've made their own colours, which
   *  stay. They can change them after, as on any style.
   *  Every style mocked in its own colours has them (owner, 2026-12-20),
   *  all four parts: on a style with a content area the top (backdrop),
   *  the boxes (card) and the content area (sheet) each differ; on a bare
   *  page the backdrop and the content area are the one page colour. */
  ownColours?: StyleColours;
  /** That font's key once picked, laid on by `withTitleFont` from the
   *  saved brand_font. Left out keeps the style's own lettering. */
  titleFontKey?: string;
  /** Their About centred in widely spaced type (Crossover). */
  spacedAbout?: boolean;
  /** Monogram: the one to three letters the provider typed for their monogram
   *  (Branding → Name); without them the hero takes the initials of their name. */
  monogramLetters?: string;
  /** The shape of the Book buttons, when not the usual round pill. */
  buttonShape?: ButtonShape;
  /** The heading and text fonts and the heading treatment. Custom fills it
   *  from the provider's picks (constants/customPageStyle); the styles built
   *  from Custom's parts (Posy on, owner 2026-11-19) set their own. */
  custom?: {
    /** Custom only: the look its parts started from. */
    layout?: CustomLayout;
    headingFont: string;
    headingScale: number;
    textFont: string;
    headingStyle: CustomHeadingStyle;
    /** Headings sit in the middle of the page (a centred top on an open page, or Script Word). */
    centred: boolean;
    /** The handwritten face for Script Word's lead-in (Custom: Pinyon Script). */
    scriptFont?: string;
  };
}

/** Service layouts beyond the usual row (owner, 2026-11-19, the parts canvas). */
export type ServiceLayout =
  | 'tiles'      // two across: the photo on top, then the name, length and price, Book under them (Posy)
  | 'photoCards' // one across: a wide photo on top, then the name and price beside Book (Riviera)
  | 'pillMenu'   // no photos: each name in a filled accent pill, the price and length beside it (Custom's Pills; Poster's until 2026-11-29)
  | 'capsMenu'   // no photos: each name in bold caps with no pill, the price and length beside it (Poster)
  | 'taggedRows' // no photos: the name in a serif, the price in light type, a hairline between rows (Moodboard)
  | 'spotlight'  // a row each: the photo in a round plate, the name in condensed caps, the price, "Book now" on the right (Hibiscus)
  | 'archTiles'  // two across, each photo standing in a soft arched frame, the name and price under (Storefront)
  | 'zineStrips' // no photos: torn paper strips tilting in turn, the name in heavy capitals over its length and price (Zine)
  | 'parlourRadios' // no photos: rows on the panel, a drawn round button beside the name, its length in italic under it and the price on the right (Parlour)
  | 'photoWheel' // Custom only: every service's photo on a wheel that turns under a finger, the middle one's card centred and still under it
  | 'salonCards' // the first three as outlined cards, a coloured tag, the name, its length and price and a round arrow, their photo filling the right; the rest as ruled rows under a script title (Salon)
  | 'teahouseRows' // no photos: rows on a brown panel, the name in medium rounded type over its length, the price on the right in their colour, a faint rule between; the row books (Teahouse)
  | 'brandRows' // no photos: ruled rows in an outlined tile, the name in their font, the length, the price and an arrow to book (Brand board)
  | 'linenSwipe' // one photo at a time, the next leaning in either side, swinging round under a finger, the middle one's card under it: the name big in a light serif, the length and price in one capsule, its own Book (Linen)
  | 'pinstripeRows' // no photos: outlined boxes, the name in spaced serif capitals over its length in italic, the price in the serif (Pinstripe)
  | 'afterglowCards' // no photos: soft raised cards, the name in chunky lowercase over its length and price (Afterglow)
  | 'zebraRows' // no photos: outlined rows on paper, the name in heavy capitals over its length and price, an arrow at the end (Zebra)
  | 'afterDarkArches' // Storefront's arches drawn as fine outlines in the ink, the name in serif capitals over its length and price (After Dark)
  | 'specRows'  // no photos: the name in bold caps, the length and price in typewriter type, a square Book, over a fine ink rule (Raw)
  | 'lookTiles' // one across: the service's photo full width, "LOOK 01", the name in spaced caps and the price over a dark fade, a white Book (Lookbook)
  | 'contents'  // a contents page: the number in a heavy serif in the accent, the name, its length and price in italic, a boxed Book (Cover Story)
  | 'insertCards' // each service on a small card with an inner frame, tilted a little, like a parcel's thank-you card (Custom's Cards)
  | 'slots'     // no photos: the length in small caps on the left like a diary's time, the name and price on a card with an accent edge (Planner)
  | 'galleryTiles' // two across in fine square outlines, no photos: the price big in a serif on top, the name, its length in spaced caps, then Book (Letterhead)
  | 'works'     // two across, no photos: "No. 1", the name in italic serif, its length, the price in a big serif (Custom's The Works; first drawn for the Exhibition style, removed 2026-12-01)
  | 'osRows'    // no photos: the name and length, the price in heavy caps, a chrome button, a fine line between rows (Desktop)
  | 'stepRows'  // no photos: a big outlined number, the name and length, the price in condensed type (Stepped)
  | 'inkRows'  // no photos: each a rounded box in their accent, the name in heavy caps, a square Book in the ink that reads on it (Collage)
  | 'satinMenu' // no photos: the name in a serif, its length under, the price in italic in the accent, a square Book, a fine rule between rows (Spotlight)
  | 'backdropRows' // one labelled row per group of the chosen type, each a sideways row of tall cards: the photo, the name, length, price and Book (Backdrop)
  | 'statementRows' // no photos: the name in heavy caps, its length and price small under it, a thick ink rule between rows (Statement)
  | 'glamRows' // no photos: each service in a box outlined in the ink, the name and its length and price, a Book in the accent (Glam)
  | 'signposts' // no photos: each service under a cream pill on a long line, swapping sides, its length and price beside Book (Signpost)
  | 'billboardList' // no thumbnail: each service on a white panel under a fine rule, its name in bold, "1 hour @ £130", the whole description, then its photo big and centred, a square BOOK at the top right (Billboard)
  | 'reelRows' // no photos: the name in heavy capitals over its length and price, a fine rule under each row, an outlined BOOK pill in their colour (Reel)
  | 'glazeRail' // on a pale card under category tabs with degree marks: white product cards that swipe, the photo, the name, the price and length beside a round + (Glaze)
  | 'plushPills' // rounded pills two across, filled in their colour and outlined in turn, the name in spaced capitals over its length and price (Plush)
  | 'tonalCards' // one card per service, swiped across: the category as a big lowercase word, the photo, the name in capitals with the price, a full-width pill that books it (Tonal)
  | 'blushBoxes' // no photos, two across: rounded boxes filled and outlined in their colour like a chequerboard, the name in a serif's capitals, the price heavy, a pill to book (Blush)
  | 'bulletinRows' // no photos: each service a rounded row outlined in the ink, the name bold over its length, the price heavy beside an ink Book pill (Bulletin)
  | 'cocoaRounds' // a round photo in a cream ring, swapping sides: the name in spaced capitals, the price big with its length small, its words, a cream BOOK tab, a short rule (Cocoa)
  | 'mosaicTiles' // two across, numbered "01." over a tall square-cornered photo, the name in capitals, the price and length beside a small outlined BOOK (Mosaic)
  | 'maisonMenu' // a photo card per category, then no photos: the name in a light Garamond, its length and price under, a fine rule between (Maison)
  | 'blurRows' // no photos: the name in heavy capitals, its price on the right, its length under, a fine rule between rows (Blur)
  | 'arcPlans' // three across like price plans: the name in condensed capitals, its words, the price beside a small Book pill (Arc)
  | 'bentoMenu' // each service in full in a rounded outlined tile, "1/" over the name in condensed capitals of their colour (Bento)
  | 'hazeMenu' // two across, no photos: the name in small spaced capitals with its price on the right, a thin dark pill for Book (Haze)
  | 'zigzag'  // one across: a bigger photo that swaps sides row by row, the number in italics over the name, an outline Book (Custom's Zigzag)
  | 'priceTable' // no photos: Service, Time and Price headings once, then each service a line in those columns, a fine rule between (Custom's Table)
  | 'deck'    // one card at a time with its photo on top, two more tilted behind it, arrows and dots under it to go through them (Custom's Card Deck)
  | 'letterBoard' // no photos: white condensed capitals on a black board in a wooden frame, the group's name across the top (Custom's Letter Board)
  | 'menu';      // a printed menu: no photos, the name, a dotted leader and the price, its length under (Muse)

/** Portfolio layouts beyond the usual columns. */
export type PhotoLayout =
  | 'arches'     // three across, each photo with a round arched top (Posy, Retreat, Storefront)
  | 'portfolioWall' // three airy cover images with the middle print set higher
  | 'pins'      // two staggered columns of rounded photos with captions
  | 'polaroids'  // three across as white-bordered prints, each tilted a little (Riviera)
  | 'feature'    // one big photo beside two small, then two more under them (Ledger)
  | 'swipe'     // one row of tall photos that scrolls sideways (Muse, Noir, Hibiscus)
  | 'capsules'  // four across as tall capsules at different heights, their feet level, like a skyline (Capsule)
  | 'tiltCards' // one row that swipes, each photo square on a tilted dark card (Afterglow)
  | 'paperClips' // two across as plain square photos with room round them, each held by a silver paperclip (Planner, and Custom's Paper Clips)
  | 'squares' // two across as plain square photos with a fine edge (Parlour)
  | 'teahouseTall' // two across as plain 4:5 photos with square corners (Teahouse)
  | 'brandBento' // one big rounded photo beside two small ones, then two across under them (Brand board)
  | 'linenCaptions' // the first wide, then two across, each a rounded photo with its caption under it on the page colour (Linen)
  | 'cardPrints' // two across as small prints with an even white border and a fine inner rule, tilted by hand (Custom's Prints)
  | 'files'    // three across as square files in a white and dark ring, a file name under each (Desktop)
  | 'stairs'   // the first three photos stepping down to the right like a staircase (Stepped)
  | 'spotlightRail' // a swipe row of big frames, each with its tag on the photo, its caption in italic and its price, counted "02 / 12" with a progress line (Spotlight)
  | 'taped'     // two across as white-bordered prints held on by a strip of tape, tilted by hand (Poster)
  | 'blurTiles' // three across, a word on each (the middle one in their colour), a heart drawn over (Blur)
  | 'arc'       // up to seven tilted photos fanned along a curve, the title and See all under (Arc)
  | 'billboardTrio' // three across as tall rounded photos, on the grey band (Billboard)
  | 'reelStrip' // a strip of film in their colour across the page, tilted a touch, the photos in its frames, swiping (Reel)
  | 'glazeBoard' // pinned up as a moodboard: polaroids at angles round a note, the ones tagged with a service booking it (Glaze)
  | 'tonalLooks' // on a card under "looks by {name}": rounded squares that swipe, a track and two round arrows (Tonal)
  | 'maisonLooks'; // one row of tall photos, the next peeking; a photo tagged with a service carries its name and Book this look (Maison)

export type SectionDivider =
  | 'wave'  // a fine wavy line in the accent (Posy)
  | 'line'  // a hairline across the page (Noir)
  | 'stars'  // three small stars between two fine rules (Muse)
  | 'dots'  // three small dots, centred (Retreat)
  | 'sparkles'; // a hand-drawn loop with a sparkle at each end (Poster)

export type ButtonShape =
  | 'square'    // barely rounded, the word in spaced capitals (Noir)
  | 'textLink'  // no button at all: the word underlined in the accent (Muse)
  | 'outline'   // a round outline in the ink, no fill (Retreat)
  | 'arrowPill' // a filled pill, the word then a small arrow in a circle, like "Order now" (Hibiscus)
  | 'shopBox'   // a small square outline, the word in spaced capitals, like "Shop now" (Storefront)
  | 'glowPill'  // a round outline in the accent, the word in spaced capitals, glowing on a dark page (Neon)
  | 'darkPill' // a full pill in the page's ink (dark on a pale page, pale on a dark one), the word in lowercase (Capsule)
  | 'dollPill' // a chrome pill in the accent, rimmed in silver, the word in white spaced italic caps (Chrome Doll)
  | 'visit'    // no fill: the word in an italic serif between two rules, like "Book a visit" (Custom's The Works)
  | 'metalPill' // a pill of brushed metal from the accent, the word in spaced caps (Velvet)
  | 'osPill'   // a small chrome pill with a dark outline, the word in heavy spaced caps (Desktop)
  | 'block'    // a solid block in the page's ink, barely rounded, the word in condensed caps (Stepped)
  | 'inkPill'  // a full pill in the page's ink, the word as written in a semibold sans (Statement)
  | 'blushPill' // a small pill: white on a filled box, their colour on an outlined one, BOOK in spaced capitals (Blush)
  | 'bulletinPill' // the same full pill in the page's ink, beside a heavy price (Bulletin)
  | 'softBox'  // a filled box in the accent with softly rounded corners, the word as written (Glam)
  | 'signpostPill' // a cream pill, the word in heavy type (Signpost)
  | 'reelPill' // an outlined pill in their colour, BOOK in heavy spaced capitals (Reel)
  | 'glazePlus' // a round + in their ink beside the price (Glaze)
  | 'zineSticker' // a round sticker in the second colour, BOOK in heavy capitals, tilted (Zine)
  | 'parlourLink' // BOOK in small spaced serif capitals, underlined, in their colour (Parlour)
  | 'teahouseRow' // no button: the whole row books (Teahouse)
  | 'brandArrow' // an arrow in their colour at the end of the row (Brand board)
  | 'linenPill' // a glossy pill in their colour, the word with an arrow up and out (Linen)
  | 'pinstripeDashed' // a dashed outlined pill, BOOK in spaced capitals (Pinstripe)
  | 'afterglowPill' // a pill outlined in their colour (Afterglow)
  | 'zebraArrow' // an arrow at the end of the row (Zebra)
  | 'afterDarkLine' // BOOK in small spaced capitals over a fine line in the ink (After Dark)
  | 'plushLink' // a small BOOK in spaced capitals, underlined (Plush)
  | 'tonalPill' // an outlined pill in the ink, the whole width of the card: "BOOK {SERVICE} · £{PRICE}" (Tonal)
  | 'cocoaTab' // a small cream box with softly rounded corners, BOOK in heavy spaced capitals in cocoa (Cocoa)
  | 'mosaicBox' // a small square outline in the ink, BOOK in heavy spaced capitals (Mosaic)
  | 'maisonBox' // a small square outline in the ink, BOOK in spaced capitals (Maison)
  | 'blurCircle' // the word "book" circled by hand in their colour (Blur)
  | 'arcPill' // a small pill of their colour, the word in plain small type (Arc)
  | 'bentoBlock' // a flat block, ink with their colour on a light page and their colour on a dark one (Bento)
  | 'hazePill' // a thin full pill in the page's ink, the word in small, widely spaced capitals (Haze)
  | 'captionPill'; // a fine outline pill in the ink, the word in thin, very widely spaced capitals (Moodboard)

export interface HeroNameFont {
  fontFamily: string;
  /** Some faces draw small for their size; this evens them out. */
  scale?: number;
  /** Line height as a multiple of the size; 1.35 unless the face needs more. */
  lineRatio?: number;
  transform?: 'uppercase' | 'lowercase';
  letterSpacing?: number;
}

export type PagePattern =
  | 'gingham' // a soft check of the accent (Posy)
  | 'glow'    // a soft wash of the accent from the top left corner (Retreat)
  | 'lined'  // ruled lines across the page, like a ledger (Ledger)
  | 'dotGrid' // a faint dot grid, like planner paper (Planner)
  | 'osGrid'  // a fine square grid of lines, like a computer desktop (Desktop)
  | 'columns' // fine column lines down the page in the ink (Arc)
  | 'marble' // a pale wash of soft veins and smudges in the ink, like marble (Blur)
  | 'pinstripes' // a fine line down the page every 22pt in the ink, like pinstripe suiting (Pinstripe)
  | 'chalk'; // a fine grain of dots in the ink, like chalk on a blackboard (Zine)

export const DEFAULT_PAGE_STYLE: PageStyleKey = 'classic';

export const PAGE_STYLES: readonly PageStyle[] = [
  {
    key: 'classic', name: 'Classic', description: 'Frosted cards, the profile as it has always looked',
    heading: 'plain', cards: 'frosted', policies: 'rows', logo: 'circle',
    hero: 'stacked', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: false, numberedServices: false,
  },
  {
    key: 'cover', name: 'Cover', description: 'Your name huge across your photo, big lowercase headings',
    heading: 'bigLower', cards: 'none', policies: 'boxes', logo: 'circle',
    hero: 'cover', aboutInHero: false,
    heroPills: true, jumpBar: true, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'arch', name: 'Arch', description: 'Your name at the top, an arched logo beside your About',
    heading: 'scriptPair', cards: 'flat', policies: 'discTiles', logo: 'arch',
    hero: 'masthead', aboutInHero: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'framed', name: 'Framed', description: 'Your logo beside your name, outlined boxes',
    heading: 'legend', cards: 'outline', policies: 'circles', logo: 'arch',
    hero: 'sideBySide', aboutInHero: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'scrapbook', name: 'Scrapbook', description: 'A polaroid logo, your name big, policies on a wavy band',
    heading: 'capsScript', cards: 'paper', policies: 'band', logo: 'polaroid',
    hero: 'poster', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'spa', name: 'Spa', description: 'Calm and minimal: fine lines, your treatments in a table',
    heading: 'spacedCaps', cards: 'none', policies: 'hairline', logo: 'doubleRing',
    hero: 'spa', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    // Owner, 2026-12-19: Custom's Table for its treatments, in place of the numbered list.
    serviceLayout: 'priceTable', buttonShape: 'textLink',
  },
  {
    key: 'glossy', name: 'Glossy', description: 'Shiny, rounded cards and bubbly headings',
    heading: 'bubbly', cards: 'gloss', policies: 'bubbles', logo: 'glossRing',
    hero: 'stacked', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'editorial', name: 'Editorial', description: 'Your name in light and bold with a full stop, colour bands',
    heading: 'dotCaps', cards: 'open', policies: 'tiles', logo: 'tilted',
    hero: 'editorial', aboutInHero: false, aboutOnBand: true,
    heroPills: false, jumpBar: true, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'heritage', name: 'Heritage', description: 'Old-money engraved caps, a seal, house rules',
    heading: 'italicCaps', cards: 'open', policies: 'numerals', logo: 'circle',
    hero: 'crest', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'duet', name: 'Duet', description: 'A welcome card, signature script, cards with a pop of colour',
    heading: 'layered', cards: 'offset', policies: 'divided', logo: 'accentRing',
    hero: 'duet', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'groovy', name: 'Groovy', description: 'Retro and fun: a sticker sheet, chunky type, bold outlines',
    heading: 'groovy', cards: 'chunky', policies: 'stickers', logo: 'circle',
    hero: 'groovy', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'gallery', name: 'Gallery', description: 'Your work like an exhibition: wall labels, framed logo',
    heading: 'serifTitle', cards: 'none', policies: 'definition', logo: 'mat',
    hero: 'exhibition', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
  },
  {
    key: 'apothecary', name: 'Apothecary', description: 'Your name on a ruled label, numbered treatments',
    heading: 'labelCaps', cards: 'label', policies: 'numerals', logo: 'circle',
    hero: 'labelCard', aboutInHero: false, numeralsLower: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
  },
  // 2026-11-15: Duet's A and C heroes and Apothecary's C, each made a
  // template of its own (Signature restyled so it isn't another Duet), from https://claude.ai/artifact/RopN63UF8acRMG1aCYK4Hh.
  {
    key: 'snapshot', name: 'Snapshot', description: 'Bold: your photos edge to edge, your name huge on a colour block',
    heading: 'condensed', cards: 'block', policies: 'boxes', logo: 'square',
    hero: 'blockName', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
  },
  {
    key: 'signature', name: 'Signature', description: 'Your name signed in pen beside a ringed logo, numbered sections',
    heading: 'indexed', cards: 'topRule', policies: 'boxes', logo: 'accentRing',
    hero: 'signed', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'quiet', name: 'Quiet', description: 'Your photo left clear, your name on a calm band',
    heading: 'quietCaps', cards: 'none', policies: 'definition', logo: 'circle',
    hero: 'quietBand', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
  },
  // 2026-11-15, round 4 (https://claude.ai/artifact/68xp8mxLLTCV6pVuiQHJZS):
  // a see-through black veil over their photo, like the owner's sheer-black reference.
  {
    key: 'sheer', name: 'Sheer', description: 'Your photo under a black veil down the whole page, content on see-through glass',
    heading: 'sheerCaps', cards: 'sheer', policies: 'outlined', logo: 'circle',
    hero: 'veil', aboutInHero: false, veilPage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // Owner, 2026-12-01 ("Sheer Floating" mockup): Sheer with no ring round the
  // logo and no glass or boxes, everything floating on the veil, a dot between sections.
  {
    key: 'sheerFloating', name: 'Sheer Floating', description: 'Your photo under a black veil down the whole page, everything floating on it with no boxes',
    // No boxes round the policies either (owner, 12-01): centred notes instead of Sheer's outlined squares.
    heading: 'sheerCaps', cards: 'open', policies: 'gentleNotes', logo: 'circle',
    hero: 'veil', aboutInHero: false, veilPage: true, bareVeil: true, divider: 'dots',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // Owner, 2026-12-01: "sheer floating but with boxes around the sections":
  // no ring round the logo and no glass sheet, each section in Sheer's fine box.
  {
    key: 'sheerBoxed', name: 'Sheer Boxed', description: 'Your photo under a black veil down the whole page, each section floating in a fine box',
    heading: 'sheerCaps', cards: 'sheer', policies: 'outlined', logo: 'circle',
    hero: 'veil', aboutInHero: false, veilPage: true, bareVeil: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // 2026-11-15, round 4 (https://claude.ai/artifact/68xp8mxLLTCV6pVuiQHJZS):
  // blind emboss, everything tone on tone, after the owner's embossed
  // "BOOKING for September" reference.
  {
    key: 'embossed', name: 'Embossed', description: 'Pressed paper: your name raised in the page, your photos in plate marks',
    heading: 'embossCaps', cards: 'raised', policies: 'recessed', logo: 'stamped',
    hero: 'pressed', aboutInHero: false, plateMarkPhotos: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
    // The page it's after: a pink card pressed tone on tone.
    ownColours: { backdrop: '#DCC4C7', card: '#F4ECEC', accent: '#8A5E64', sheet: '#F4ECEC' },
  },
  // 2026-11-15, round 4 (https://claude.ai/artifact/68xp8mxLLTCV6pVuiQHJZS,
  // board 23): satin and a calling card held by a clip, both in the theme colours.
  {
    key: 'callingCard', name: 'Calling Card', description: 'Your name on a card held by a clip, over satin in your colours',
    heading: 'engravedCaps', cards: 'clipped', policies: 'ribbon', logo: 'circle',
    hero: 'callingCard', topHidesMotion: true, aboutInHero: false, clippedPhotos: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // 2026-11-15, round 4 (https://claude.ai/artifact/68xp8mxLLTCV6pVuiQHJZS,
  // board 24): "shopping cart vibes", the logo printed on the bag.
  {
    key: 'boutique', name: 'Boutique', description: 'Your page as a product page: your logo up top, Add to basket',
    heading: 'shopSerif', cards: 'product', policies: 'accordion', logo: 'circle',
    hero: 'productPage', topHidesMotion: true, aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    bookLabel: 'Add to basket',
  },
  // 2026-11-15, round 4 (https://claude.ai/artifact/68xp8mxLLTCV6pVuiQHJZS, board 25).
  {
    key: 'gazette', name: 'Gazette', description: 'A newspaper front page: blackletter masthead, headlines, printed rules',
    heading: 'newsRule', cards: 'ruled', policies: 'columns', logo: 'square',
    hero: 'gazette', aboutInHero: false, halftonePhotos: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
  },
  // 2026-11-15, round 4 (https://claude.ai/artifact/68xp8mxLLTCV6pVuiQHJZS):
  // a book's type and chapters round the provider's own content. The
  // cloth-bound cover hero and the bookish section names (The Author, House
  // Rules, Praise, Plates) were dropped at the owner's request on 2026-11-15.
  {
    key: 'novel', name: 'Novel', description: 'A book\'s title page with your name set in old type, sections as chapters',
    heading: 'chapter', cards: 'pages', policies: 'numberedRules', logo: 'circle',
    hero: 'titlePage', aboutInHero: false, pagePhotos: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // 2026-11-16: from the owner's references, a burgundy-and-blush studio
  // website ("TURN UP the HEAT.") and an embossed lowercase wordmark ("imani.").
  {
    key: 'studio', name: 'Studio', description: 'A studio website: what you do in chunky caps, your name pressed in below your logo',
    heading: 'chunkyCaps', cards: 'tabbed', policies: 'membership', logo: 'circle',
    hero: 'studio', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // 2026-11-16, the demure set (https://claude.ai/artifact/LPquiWNrboArq6NjcZi9ny,
  // boards 28–32), from the owner's Acuity "lash lounge" booking sites and a
  // lilac beauty-app mockup. Hush opens on three photos the provider picks in
  // Branding (portfolio_items.is_featured; see heroPhotos.ts). 2026-11-17
  // (https://claude.ai/artifact/L6KZ2rjSqidNWQ7r9sd8ee): Lounge lost its photo
  // and got ruled section tabs, and Pearl's fan was replaced by colour strips
  // and outlined boxes and renamed Stripes.
  {
    key: 'lounge', name: 'Lounge', description: 'Your name in tall caps on your colour, outlined round boxes',
    heading: 'loungeCaps', cards: 'outlineRound', policies: 'loungeGrid', logo: 'circle',
    hero: 'lounge', topHidesMotion: true, aboutInHero: false, roundedPhotos: true,
    heroPills: false, jumpBar: true, jumpBarRuled: true, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'softFocus', name: 'Soft Focus', description: 'Soft tinted cards, your logo on a wave, heavy caps',
    heading: 'softCaps', cards: 'soft', policies: 'softTiles', logo: 'circle',
    hero: 'softCard', aboutInHero: false, roundedPhotos: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
  },
  {
    key: 'hush', name: 'Hush', description: 'Very quiet: a light italic name and three of your favourite photos',
    heading: 'hushRule', cards: 'open', policies: 'gentleNotes', logo: 'doubleRing',
    hero: 'hushFan', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'stripes', name: 'Stripes', description: 'Each section on a strip of your colour, everything in fine outlined boxes',
    heading: 'stripeCaps', cards: 'stripes', policies: 'pearlNotes', logo: 'circle',
    hero: 'stripes', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'bow', name: 'Bow', description: 'A satin bow tied over your photo, soft italic headings',
    heading: 'bowSerif', cards: 'bow', policies: 'ribbonBand', logo: 'circle',
    hero: 'bow', aboutInHero: false, roundedPhotos: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // 2026-11-18: two simple, clean templates the owner picked (2 and 6) from
  // https://claude.ai/artifact/CouRMrARqSAzAiqF73dtYe. No ornaments: the
  // provider's colours do the work.
  {
    key: 'pure', name: 'Pure', description: 'Clean and modern: your logo beside your name, tidy grouped rows',
    heading: 'appBold', cards: 'grouped', policies: 'settingsRows', logo: 'rounded',
    hero: 'appHeader', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  {
    key: 'grid', name: 'Grid', description: 'Neat and graphic: fine lines box everything in, numbered sections',
    heading: 'gridIndex', cards: 'gridBox', policies: 'gridCells', logo: 'sharp',
    hero: 'gridHeader', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
  },
  // Clean, category-neutral looks. Both use the provider's colours, name font
  // and category labels rather than beauty-service-specific artwork or copy.
  {
    key: 'slate', name: 'Slate', description: 'A bold name, fine accent line and clean service cards',
    heading: 'quietCaps', cards: 'flat', policies: 'settingsRows', logo: 'rounded',
    hero: 'slateHeader', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    buttonShape: 'outline', photoLayout: 'swipe', divider: 'line',
  },
  {
    key: 'halo', name: 'Halo', description: 'A centred logo and name with soft framing and airy sections',
    heading: 'spacedCaps', cards: 'sheer', policies: 'outlined', logo: 'circle',
    hero: 'haloHeader', aboutInHero: false, roundedPhotos: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    buttonShape: 'outline', divider: 'dots',
  },
  // 2026-11-19: styles built from Custom's parts, each its own fixed mix
  // (owner picked all eight on https://claude.ai/artifact/3kCvU1EuLzUqpUaH9jBsCd).
  {
    key: 'posy', name: 'Posy', description: 'Fresh and garden-sweet: your photo beside your name, soft round cards on gingham',
    heading: 'custom', cards: 'soft', policies: 'softTiles', logo: 'circle',
    hero: 'split', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'tiles', photoLayout: 'arches', divider: 'wave', pagePattern: 'gingham', portfolioFirst: true,
    custom: {
      headingFont: 'YoungSerif-Regular', headingScale: 0.95, textFont: 'Figtree-SemiBold',
      headingStyle: 'script', centred: true, scriptFont: 'Ephesis-Regular',
    },
  },
  {
    key: 'riviera', name: 'Riviera', description: 'A holiday postcard: your name on a block of your colour, stripes and polaroids',
    heading: 'custom', cards: 'stripes', policies: 'gentleNotes', logo: 'circle',
    hero: 'colourBlock', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    openStrips: true, serviceLayout: 'photoCards', photoLayout: 'polaroids', pinnedBookBar: true,
    custom: { headingFont: 'Jost-Light', headingScale: 1, textFont: 'Jost-Light', headingStyle: 'caps', centred: true },
  },
  {
    key: 'noir', name: 'Noir', description: 'Moody and photo-led: your photo fills the top, sharp outlined boxes, numbered services',
    heading: 'custom', cards: 'outline', policies: 'accordion', logo: 'circle',
    hero: 'cover', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
    heroNameFont: { fontFamily: 'Gloock-Regular' },
    // No pinned Book bar, and the portfolio scrolls sideways (user, 2026-11-19).
    photoLayout: 'swipe', divider: 'line', buttonShape: 'square', portfolioFirst: true,
    custom: { headingFont: 'Gloock-Regular', headingScale: 1, textFont: 'HankenGrotesk-Medium', headingStyle: 'underlined', centred: false },
  },
  {
    key: 'muse', name: 'Muse', description: 'Wedding stationery: your name very large, a printed menu on paper cards, stars between',
    heading: 'custom', cards: 'paper', policies: 'gentleNotes', logo: 'circle',
    hero: 'customBig', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    heroNameFont: { fontFamily: 'Italiana_400Regular', scale: 1.05 },
    serviceLayout: 'menu', photoLayout: 'swipe', divider: 'stars', buttonShape: 'textLink',
    custom: {
      headingFont: 'Bellefair-Regular', headingScale: 1.05, textFont: 'Bellefair-Regular',
      headingStyle: 'script', centred: true, scriptFont: 'Italianno-Regular',
    },
  },
  {
    key: 'retreat', name: 'Retreat', description: 'Calm and open: your photo in an arched window, no boxes, a soft glow',
    heading: 'custom', cards: 'open', policies: 'hairline', logo: 'circle',
    hero: 'archWindow', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    divider: 'dots', buttonShape: 'outline', pagePattern: 'glow', photoLayout: 'arches',
    custom: { headingFont: 'Marcellus-Regular', headingScale: 1, textFont: 'DidactGothic-Regular', headingStyle: 'typed', centred: true },
  },
  {
    key: 'bonbon', name: 'Bonbon', description: 'Sweet and playful: chunky rounded type, soft cards, tilted polaroids',
    heading: 'custom', cards: 'soft', policies: 'softTiles', logo: 'circle',
    hero: 'stacked', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    heroNameFont: { fontFamily: 'Sniglet_800ExtraBold', scale: 0.95, lineRatio: 1.4 },
    serviceLayout: 'tiles', photoLayout: 'polaroids', divider: 'wave',
    custom: { headingFont: 'Fredoka_600SemiBold', headingScale: 1, textFont: 'VarelaRound_400Regular', headingStyle: 'typed', centred: false },
  },
  {
    key: 'ledger', name: 'Ledger', description: 'An old shop ledger: your name in engraved capitals, a ruled page, a dotted price list',
    heading: 'custom', cards: 'paper', policies: 'hairline', logo: 'circle',
    hero: 'stacked', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    heroNameFont: { fontFamily: 'LibreCaslonDisplay-Regular', scale: 0.8, transform: 'uppercase', letterSpacing: 2 },
    serviceLayout: 'menu', photoLayout: 'feature', divider: 'line', buttonShape: 'square', pagePattern: 'lined',
    custom: { headingFont: 'Oswald-Medium', headingScale: 1, textFont: 'OldStandardTT-Regular', headingStyle: 'caps', centred: true },
  },
  {
    key: 'pinboard', name: 'Pinboard', description: 'Your work as a board of rounded pins, with bold headings and soft cards',
    heading: 'custom', cards: 'soft', policies: 'softTiles', logo: 'circle',
    hero: 'pinboardHeader', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'tiles', photoLayout: 'pins', portfolioFirst: true, roundedPhotos: true,
    custom: { headingFont: 'Manrope-Bold', headingScale: 1, textFont: 'HankenGrotesk-Medium', headingStyle: 'typed', centred: false },
  },
  {
    key: 'poster', name: 'Poster', description: 'Bold two-tone capitals, taped prints and your services in bold capitals',
    heading: 'twoToneCaps', cards: 'open', policies: 'stickers', logo: 'circle',
    hero: 'posterCover', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    // Owner, 2026-11-29: the service names no longer sit in pills.
    serviceLayout: 'capsMenu', photoLayout: 'taped', divider: 'sparkles',
  },
  {
    key: 'hibiscus', name: 'Hibiscus', description: 'Your name echoing behind your work, round panels and "Book now" pills',
    heading: 'enjoyStack', cards: 'soft', policies: 'bubbles', logo: 'rounded',
    hero: 'echoName', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'spotlight', photoLayout: 'swipe', buttonShape: 'arrowPill',
  },
  {
    key: 'storefront', name: 'Storefront', description: 'A full-width photo, bold slanted headings and services in arches, like a shop',
    heading: 'slantCaps', cards: 'stripes', policies: 'accordion', logo: 'circle',
    hero: 'storefrontBanner', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    openStrips: true, serviceLayout: 'archTiles', photoLayout: 'arches', buttonShape: 'shopBox',
  },
  {
    key: 'orbit', name: 'Orbit', description: 'Concentric rings, a floating mark and spacious modern lettering',
    heading: 'custom', cards: 'outline', policies: 'divided', logo: 'circle',
    hero: 'orbitMark', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    divider: 'dots',
    custom: { headingFont: 'PoiretOne_400Regular', headingScale: 1.25, textFont: 'HankenGrotesk-Medium', headingStyle: 'caps', centred: true },
  },
  {
    key: 'typeblock', name: 'Typeblock', description: 'An offset colour rail, oversized name and graphic section rhythm',
    heading: 'custom', cards: 'block', policies: 'columns', logo: 'square',
    hero: 'typeblockMark', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
    serviceLayout: 'menu', photoLayout: 'feature', buttonShape: 'square',
    custom: { headingFont: 'BebasNeue_400Regular', headingScale: 1.3, textFont: 'HankenGrotesk-Medium', headingStyle: 'typed', centred: false },
  },
  {
    key: 'filmstrip', name: 'Filmstrip', description: 'Two frames of your work, numbered like a contact sheet',
    heading: 'custom', cards: 'topRule', policies: 'numberedRules', logo: 'sharp',
    hero: 'filmstripMark', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    photoLayout: 'swipe', portfolioFirst: true,
    custom: { headingFont: 'TenorSans_400Regular', headingScale: 1.05, textFont: 'HankenGrotesk-Medium', headingStyle: 'caps', centred: false },
  },
  {
    key: 'portfolio', name: 'Portfolio', description: 'A chosen cover photo, your image and a calm gallery of your work',
    heading: 'custom', cards: 'open', policies: 'hairline', logo: 'circle',
    hero: 'portfolioFront', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    photoLayout: 'portfolioWall', portfolioFirst: true,
    heroNameFont: { fontFamily: 'GildaDisplay-Regular', scale: 1.1, lineRatio: 1.2 },
    custom: { headingFont: 'GildaDisplay-Regular', headingScale: 1.1, textFont: 'HankenGrotesk-Medium', headingStyle: 'typed', centred: false },
  },
  {
    key: 'atelier', name: 'Atelier', description: 'Tall elegant lettering, fine rules and plenty of breathing room',
    heading: 'custom', cards: 'open', policies: 'definition', logo: 'circle',
    hero: 'atelierLetterhead', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    divider: 'line',
    custom: { headingFont: 'Bellefair-Regular', headingScale: 1.2, textFont: 'HankenGrotesk-Medium', headingStyle: 'typed', centred: false },
  },
  {
    key: 'neon', name: 'Neon', description: 'Your name as a glowing neon sign on a dark wall, lit outlines round your services',
    heading: 'neonScript', cards: 'lit', policies: 'outlined', logo: 'circle',
    hero: 'neonSign', topHidesMotion: true, aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    roundedPhotos: true, buttonShape: 'glowPill',
  },
  // 2026-11-23: the clean-girl round of the same canvas (owner picked 14
  // Capsule, 13 Moodboard and 11 Latte).
  {
    key: 'capsule', name: 'Capsule', description: 'Pilates-studio calm: your photo in a tall capsule, everything a soft pill in your colours',
    heading: 'pillMark', cards: 'capsule', policies: 'softTiles', logo: 'circle',
    hero: 'tallCapsule', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    photoLayout: 'capsules', buttonShape: 'darkPill',
  },
  {
    key: 'moodboard', name: 'Moodboard', description: 'A soft Pinterest board: your photos layered as captioned prints, your name huge and thin across them',
    heading: 'captionCaps', cards: 'print', policies: 'hairline', logo: 'circle',
    hero: 'collage', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'taggedRows', photoLayout: 'polaroids', buttonShape: 'captionPill',
  },
  {
    key: 'latte', name: 'Latte', description: 'A tonal pour: each section a shade deeper than the last, milk to espresso, soft pill services',
    heading: 'pourSerif', cards: 'pour', policies: 'gentleNotes', logo: 'circle',
    hero: 'pourTop', topHidesMotion: true, aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    roundedPhotos: true,
  },
  // 2026-11-29: the owner's picks from the concept boards.
  {
    key: 'raw', name: 'Raw', description: 'Bold and stripped back: your name massive in heavy capitals, thick black lines, typewriter text',
    heading: 'rawIndex', cards: 'thickRule', policies: 'definition', logo: 'sharp',
    hero: 'rawGrid', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'specRows', buttonShape: 'square',
  },
  {
    key: 'lookbook', name: 'Lookbook', description: 'Work first: four big photos with your name on a plate, each service a full-width photo, LOOK 01, LOOK 02',
    heading: 'lookLabel', cards: 'open', policies: 'settingsRows', logo: 'circle',
    hero: 'lookGrid', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'lookTiles', buttonShape: 'square',
  },
  {
    key: 'coverStory', name: 'Cover Story', description: 'Your page as a magazine cover: your name as the masthead over your photo, your services as the contents',
    heading: 'mastRule', cards: 'open', policies: 'hairline', logo: 'circle',
    hero: 'magCover', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'contents', buttonShape: 'square',
  },
  {
    key: 'monogram', name: 'Monogram', description: 'Stationery: your initials as a monogram, script titles set into fine boxes, your About signed "yours truly"',
    heading: 'scriptLegend', cards: 'outline', policies: 'circles', logo: 'circle',
    hero: 'monogram', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'menu', buttonShape: 'square', signOff: true,
  },
  // Owner, 2026-12-04: "another version of monogram but like backdrop with
  // its service area". Monogram's own top, titles, boxes and sign-off, with
  // Backdrop's services: the group tabs, then rows of tall cards that each
  // scroll sideways (serviceLayout 'backdropRows').
  {
    key: 'monogramRows', name: 'Monogram Rows', description: 'One of your photos melting into a plain page with your monogram where it fades, script titles in fine boxes, and your services in rows that each scroll sideways',
    heading: 'scriptLegend', cards: 'outline', policies: 'circles', logo: 'circle',
    // Its own top (owner, 2026-12-04, "C"): Backdrop's photo on a plain page,
    // the monogram over where it fades (heroes/MonogramHero).
    hero: 'monogramBackdrop', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'backdropRows', buttonShape: 'square', signOff: true,
    // Owner, 2026-12-04: "a different font, still script", then picked
    // Pinyon Script, the face of the monogram's script letter and the sign-off.
    legendScriptFont: 'PinyonScript_400Regular',
  },
  {
    key: 'flourish', name: 'Flourish', description: 'Pen and ink: your name in a big script over a pen swash, three of your photos in fine frames, no boxes',
    heading: 'swashScript', cards: 'open', policies: 'divided', logo: 'circle',
    hero: 'flourishFrames', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'menu', buttonShape: 'outline',
  },
  {
    key: 'planner', name: 'Planner', description: 'A diary page: your name in script by coloured tabs, your services as time slots, your policies as a checklist, your photos held by paperclips, on dotted paper',
    heading: 'plannerTab', cards: 'open', policies: 'checklist', logo: 'circle',
    hero: 'plannerCover', aboutInHero: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    // Photos clipped into the diary (owner, 2026-12-19).
    serviceLayout: 'slots', pagePattern: 'dotGrid', photoLayout: 'paperClips',
  },
  // 2026-12-01, the owner's Acuity templates (the first: "LASHED by Medea").
  {
    // Owner, 2026-12-01: "it should kind of be like Sheer", then "the arch
    // need to connect all the way … the ring or oval": the photo under a
    // veil down the whole page, and the content one tall oval of glass from
    // "Meet your artist" to the foot, as in the template. Later the same day
    // the owner swapped the glass oval for the "Sheer Ring" mockup's ring:
    // a fine double line, no glass.
    key: 'artist', name: 'Artist', description: 'Your photo under a dark veil down the whole page, your name in thin capitals and glowing script, everything else inside one tall ring of fine lines',
    // Policies in one row of circles swiped sideways, never pairs or a
    // stack (owner, 2026-12-07: "it should be in one horizontal line").
    heading: 'artistCaps', cards: 'oval', policies: 'circleRow', logo: 'circle',
    hero: 'artistSpotlight', aboutInHero: false, veilPage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    roundedPhotos: true, buttonShape: 'glowPill',
  },
  // 2026-12-01, the owner's Acuity templates (the fourth: "lashes by luxe").
  {
    key: 'established', name: 'Established', description: 'Editorial: a strip of your photos, your name huge in a thin lowercase serif with a script line, script titles over small capitals, black and outlined tiles',
    heading: 'scriptLabel', cards: 'open', policies: 'checker', logo: 'circle',
    hero: 'estStrip', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'menu', buttonShape: 'square',
    // The page it's after: greige with black tiles.
    ownColours: { backdrop: '#ECE7E0', card: '#F5F2ED', accent: '#141112', sheet: '#ECE7E0' },
  },
  // 2026-12-01, the owner's Acuity templates (the third: "THE hair BAR").
  {
    key: 'chrome', name: 'Chrome', description: 'Neon-lit in your colour: two of your photos as tilted polaroids, your name in lit capitals, neon lines between sections',
    heading: 'chromeRule', cards: 'open', policies: 'divided', logo: 'circle',
    hero: 'chromeFrames', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'menu', photoLayout: 'polaroids',
  },
  // 2026-12-01, the owner's Acuity templates (the fifth: "LASHED by Amarah").
  {
    key: 'tornPaper', name: 'Torn Paper', description: 'Bold and fun: your name as a chunky sticker with your logo beside it, sections on white, black and colour bands with torn paper edges',
    heading: 'stickerCaps', cards: 'torn', policies: 'discTiles', logo: 'circle',
    hero: 'stickerTop', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    // The page it's after: white, black and pink bands.
    ownColours: { backdrop: '#FFFFFF', card: '#FFFFFF', accent: '#E25A8B', sheet: '#FFFFFF' },
  },
  // 2026-12-01, the owner's picks from the chrome mockups, built from Pinterest
  // research into chrome type ("NOIR", "SMONE", inflated "Chrome"). Mercury
  // was removed on 2026-12-18 at the owner's request.
  {
    key: 'chromeDoll', name: 'Chrome Doll', description: 'Y2K pop: your name and titles in a script of pale chrome tinted with your colour, spiky stars, chrome Book buttons',
    heading: 'dollScript', cards: 'outlineRound', policies: 'bubbles', logo: 'circle',
    hero: 'dollTop', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    roundedPhotos: true, buttonShape: 'dollPill',
  },
  {
    // The owner asked for it without the chrome blob over the name: the chrome
    // is a small drop beside each section's number.
    key: 'object', name: 'Object', description: 'Editorial: your name enormous in condensed capitals, clean numbered sections, a drop of chrome by each',
    heading: 'objectTitle', cards: 'none', policies: 'settingsRows', logo: 'circle',
    hero: 'objectTop', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
    serviceLayout: 'menu', photoLayout: 'feature', buttonShape: 'square',
  },
  {
    // The owner asked for it without the diagonal stepped-letter top: the
    // plain centred top with the name in Anton caps, and the stepping in the
    // body (heroes/SteppedRail).
    key: 'stepped', name: 'Stepped', description: 'Bold condensed type: each section on a solid side rail, big outlined numbers, photos and policies that step',
    heading: 'railCaps', cards: 'rail', policies: 'steps', logo: 'sharp',
    hero: 'stacked', aboutInHero: false,
    heroNameFont: { fontFamily: 'Anton-Regular', scale: 1.1, lineRatio: 1.25, transform: 'uppercase', letterSpacing: 1 },
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
    serviceLayout: 'stepRows', photoLayout: 'stairs', buttonShape: 'block',
  },
  {
    // As mocked: the page is a Y2K computer screen (heroes/DesktopHero).
    key: 'desktop', name: 'Desktop', description: 'A Y2K computer screen: your name in silver bubble chrome in a window, every section a window, a folder of your work',
    heading: 'osBar', cards: 'window', policies: 'dialog', logo: 'rounded',
    hero: 'desktopWindow', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'osRows', photoLayout: 'files', buttonShape: 'osPill', bookLabel: 'Add', pagePattern: 'osGrid',
  },
  // 2026-12-01, from the nikahairlab booking page the owner sent.
  {
    key: 'collage', name: 'Collage', description: 'Four of your photos tiled across the top under your name in thin spaced capitals, heavy capital titles, your contact and hours side by side in black boxes',
    heading: 'heavyCaps', cards: 'open', policies: 'heavyColumns', logo: 'circle',
    hero: 'mosaicTop', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'inkRows', buttonShape: 'square', pairedHoursContact: true, tallPortrait: true,
    // Owner, 2026-12-02: "allow font change for collage".
    // The page it's after: white with black boxes.
    ownColours: { backdrop: '#FFFFFF', card: '#FAFAFA', accent: '#0D0D0D', sheet: '#FFFFFF' },
  },
  // 2026-12-01, from the bbukkstheebrand booking page the owner sent.
  {
    key: 'crossover', name: 'Crossover', description: 'Heavy capital titles with a handwritten word in your colour written through them, your name in a big serif beside two circle photos, your hours and contact in outlined boxes',
    heading: 'crossCaps', cards: 'open', policies: 'iconPairs', logo: 'circle',
    hero: 'crossoverTop', aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    buttonShape: 'glowPill', pairedHoursContact: true, spacedAbout: true, signOff: true,
    // The page it's after: black with a hot pink.
    ownColours: { backdrop: '#050505', card: '#050505', accent: '#E2399A', sheet: '#050505' },
  },
  // Owner, 2026-12-01: "let me get velvet", after the bylaideldn booking
  // page (mockup Velvet.html): a curtain-lit top with the name in metal,
  // pill titles in two weights set into rounded boxes, brushed-metal hours,
  // contact and Book buttons.
  {
    key: 'velvet', name: 'Velvet', description: 'A curtain of soft light down the whole page, your whole name in a script of brushed metal, titles in pills set into rounded boxes, your hours and Book buttons in brushed metal',
    heading: 'velvetTab', cards: 'velvetTab', policies: 'hairline', logo: 'circle',
    hero: 'velvetCurtain', aboutInHero: false, metalRows: true, buttonShape: 'metalPill',
    // Owner, 2026-12-01: the curtain "all the way down", not just the top.
    // Owner, 2026-12-02: no pattern on the content area, only the curtain
    // behind the whole page.
    curtainPage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    // The page it's after: a deep brown curtain with brushed gold.
    ownColours: { backdrop: '#25170F', card: '#2C1D14', accent: '#D9BE96', sheet: '#25170F' },
  },
  // Owner, 2026-12-02: "a template without a content area, like Floating,
  // but with those service sections", "getting to the point": Collage's
  // sections on one plain page, under a single line with the name.
  {
    key: 'typeset', name: 'Typeset', description: "No content area, straight to the point: one line with your name, then Collage's heavy capital titles, policy columns, boxed services, and contact and hours side by side",
    heading: 'heavyCaps', cards: 'open', policies: 'heavyColumns', logo: 'circle',
    hero: 'nameLine', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'inkRows', buttonShape: 'square', pairedHoursContact: true, tallPortrait: true,
  },
  // Serenade keeps Duet's policies and script section titles on a plain page.
  {
    key: 'serenade', name: 'Serenade', description: 'A plain page with your name in script, script section titles, open services, and Duet\'s policies',
    heading: 'scriptTab', cards: 'velvetTab', policies: 'divided', logo: 'accentRing',
    hero: 'nameLine', aboutInHero: false, barePage: true, metalRows: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
  },
  // The Headline style from the same videos was removed on 2026-12-18 at the
  // owner's request; its top stays as one of Custom's tops (heroes/HeadlineHero).
  // Owner, 2026-12-04: "let me get the other design", from the same videos
  // (Stella's DESIGNS and its portfolio shot): satin down the whole page, no
  // content area, the Work as a counted rail of big frames (heroes/SpotlightHero).
  {
    key: 'spotlight', name: 'Spotlight', description: 'Satin in your colours down the whole page, your photo lighting the top beside your name in script and serif capitals, your work as a row of big frames with their captions and prices',
    heading: 'spotlightScript', cards: 'open', policies: 'definition', logo: 'circle',
    hero: 'spotlightTop', aboutInHero: true, barePage: true, satinPage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'satinMenu', photoLayout: 'spotlightRail', buttonShape: 'square',
    // The page it's after: black satin with gold.
    ownColours: { backdrop: '#0E0D0D', card: '#0E0D0D', accent: '#D9B25F', sheet: '#0E0D0D' },
  },
  // Owner, 2026-12-04: "yes i want nails by nara design", from the same videos:
  // one photo on a seamless backdrop, the name in tall serif capitals, and the
  // services as rows that each scroll sideways (heroes/BackdropHero).
  {
    key: 'backdrop', name: 'Backdrop', description: 'One photo of yours melting into a plain page, your name under it in tall serif capitals, and your services in rows that each scroll sideways',
    heading: 'backdropRule', cards: 'open', policies: 'hairline', logo: 'circle',
    hero: 'backdropTop', aboutInHero: true, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'backdropRows', buttonShape: 'outline',
    // The page it's after: a warm seamless backdrop with a berry.
    ownColours: { backdrop: '#EFEAE2', card: '#F6F2EC', accent: '#9B2F4E', sheet: '#EFEAE2' },
  },
  // Owner, 2026-12-04: "d should be a different branding template, think of
  // the vibes for the rest", then picked "Gallery" of four section looks:
  // the monogram beside the name like headed paper, titles on tinted bands,
  // policies and services as square tiles two across (heroes/MonogramHero).
  {
    key: 'letterhead', name: 'Letterhead', description: 'Your monogram beside your name like headed paper, titles on soft bands of your colour, your policies and services as square tiles with big prices',
    heading: 'galleryBand', cards: 'open', policies: 'boxes', logo: 'circle',
    hero: 'letterhead', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'galleryTiles', buttonShape: 'square',
    custom: { headingFont: 'GildaDisplay-Regular', headingScale: 1, textFont: 'HankenGrotesk-Medium', headingStyle: 'caps', centred: false },
  },
  // 2026-12-08: the owner's lash artist booking site. The name "Framed" was
  // taken, so Outline. The grey look of the original is Outline with the
  // Grey & Black colour set.
  {
    key: 'outline', name: 'Outline', description: 'Your sections in fine frames, each title in a box on the line, handwriting with tall capitals',
    heading: 'tabPair', cards: 'outline', policies: 'circleRow', logo: 'circle',
    hero: 'glowWelcome', barePage: true, aboutInHero: false,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    framedHoursContact: true, shortLineBoxes: true, buttonShape: 'square',
  },
  // 2026-12-09: the owner's pick from round two of the Acuity booking pages,
  // after wispylashlondon.as.me (heroes/StatementHero).
  {
    key: 'statement', name: 'Statement', description: 'Your name very heavy in capitals with the last word underlined, titles that pair a heavy word with a big script one, and your contact details beside solid circles',
    heading: 'statementPair', cards: 'open', policies: 'boldIcons', logo: 'circle',
    hero: 'statementTop', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'statementRows', buttonShape: 'inkPill', iconHoursContact: true,
    // The page it's after: warm white with a black ink.
    ownColours: { backdrop: '#F4F1EE', card: '#FAF8F6', accent: '#0E0E0E', sheet: '#F4F1EE' },
  },
  // 2026-12-09: the owner's pick from the same round, after the Style &
  // Grace Acuity site by chanelcreatives (heroes/GlamHero).
  {
    key: 'glam', name: 'Glam', description: 'Your name in a bold script in your colour, your hours and contact on glowing panels of your colour, a silver bar for your area, and your policies in tall capsules',
    heading: 'glamCaps', cards: 'open', policies: 'glamCapsules', logo: 'circle',
    hero: 'glamTop', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'glamRows', buttonShape: 'softBox', glamHoursContact: true,
    // The page it's after: white with its pink.
    ownColours: { backdrop: '#FFFFFF', card: '#FFFFFF', accent: '#F1A7D3', sheet: '#FFFFFF' },
  },
  // 2026-12-09: the owner's pick from the same round, after raehairlldn.as.me
  // (heroes/HazeHero).
  {
    key: 'haze', name: 'Haze', description: 'One of your photos blurred into soft colour behind the whole page, two-part titles in thin capitals hung from fine lines, and your services two across',
    heading: 'hazePair', cards: 'open', policies: 'hazeColumns', logo: 'circle',
    hero: 'hazeTop', aboutInHero: false, barePage: true, hazePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'hazeMenu', buttonShape: 'hazePill',
    // The page it's after: a soft grey haze with a near-black ink.
    ownColours: { backdrop: '#C9C6C6', card: '#D6D4D4', accent: '#2A2829', sheet: '#C9C6C6' },
  },
  // 2026-12-09: the owner's pick from the same round, after the Madison Glow
  // studio site (heroes/BentoHero). Keyed bentoBox, not bento: an older
  // Bento was removed on 2026-12-01 and a page still saved with that key
  // falls back rather than turning into this one.
  {
    key: 'bentoBox', name: 'Bento', description: 'A pill of links above your photo, your name in tall condensed capitals of your colour, and your services and policies in rounded outlined tiles, with a soft glow and a heart among the policies',
    heading: 'bentoCaps', cards: 'open', policies: 'bentoTiles', logo: 'circle',
    hero: 'bentoTop', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'bentoMenu', buttonShape: 'bentoBlock',
    // The page it's after: blush with pink tiles.
    ownColours: { backdrop: '#F6EDEF', card: '#FBF6F7', accent: '#F7C9D4', sheet: '#F6EDEF' },
  },
  // 2026-12-09: the owner's pick from the same round, after the Pixel Rebels
  // site by @lizsks_s (heroes/ArcHero).
  {
    key: 'arc', name: 'Arc', description: 'Fine column lines down the page, your name huge in condensed capitals over a row of your photos, your work in an arc, services side by side like price plans, your hours as a track and your policies as questions that open',
    heading: 'arcCaps', cards: 'open', policies: 'arcQuestions', logo: 'circle',
    hero: 'arcTop', aboutInHero: false, barePage: true, pagePattern: 'columns', photoLayout: 'arc',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'arcPlans', buttonShape: 'arcPill', arcPage: true,
    // The page it's after: pale stone with pink buttons.
    ownColours: { backdrop: '#F2F0EE', card: '#FFFFFF', accent: '#F6C9D5', sheet: '#F2F0EE' },
  },
  // 2026-12-09: the owner's pick from the same round, after the Gills café
  // page (heroes/BlurHero).
  {
    key: 'blur', name: 'Blur', description: 'Your name huge and blurred in your colour, a sharp version of it on top with a few small words round it, one menu word circled by hand, a cross and a heart drawn on, on pale marble',
    heading: 'blurCaps', cards: 'open', policies: 'blurLines', logo: 'circle',
    hero: 'blurTop', aboutInHero: false, barePage: true, pagePattern: 'marble', photoLayout: 'blurTiles',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'blurRows', buttonShape: 'blurCircle', blurPage: true,
    // The page it's after: pale marble with a red.
    ownColours: { backdrop: '#ECEAE7', card: '#F5F4F2', accent: '#C8141E', sheet: '#ECEAE7' },
  },
  // 2026-12-09: asked for after the six, from the same round, after
  // thelashssurgeon.as.me (heroes/SignpostHero).
  {
    key: 'signpost', name: 'Signpost', description: 'Your photo at the top with your name across it in thin, wide capitals and your area in a pill over its edge, and each policy and service under a cream pill on a long line, swapping sides like signs along a path',
    heading: 'signpostPair', cards: 'open', policies: 'signposts', logo: 'circle',
    hero: 'signpostTop', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'signposts', buttonShape: 'signpostPill', signpostPage: true,
    // The page it's after: taupe with cream pills.
    ownColours: { backdrop: '#978672', card: '#978672', accent: '#8B7A65', sheet: '#978672' },
  },
  // 2026-12-11: from the kabelluxehair.co shop pages the owner sent; the
  // mockup picked whole ("yes build") (heroes/MaisonHero).
  {
    key: 'maison', name: 'Maison', description: 'Your photo across the top with your name and a white Book now, a band running your services, your work in tall photos that each book their look, and your menu by category, like a luxury shop',
    heading: 'maisonSerif', cards: 'open', policies: 'maisonRows', logo: 'circle',
    hero: 'maisonTop', aboutInHero: false, barePage: true, photoLayout: 'maisonLooks',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'maisonMenu', buttonShape: 'maisonBox', maisonPage: true,
    titlesTakeNameFont: true,
    // The page it's after: stone with deep warm buttons.
    ownColours: { backdrop: '#F2F0EC', card: '#E9E6E1', accent: '#3B3531', sheet: '#F2F0EC' },
  },
  // 2026-12-11: after rhodeskin.com; the mockup picked whole ("build")
  // (heroes/TonalHero).
  {
    key: 'tonal', name: 'Tonal', description: 'Every part on a soft rounded card in a wash of your colour, your name as a heavy lowercase wordmark, your menu as cards that swipe, and outlined pill buttons, like a skincare shop',
    heading: 'tonalLower', cards: 'open', policies: 'tonalRows', logo: 'circle',
    hero: 'tonalTop', aboutInHero: false, barePage: true, photoLayout: 'tonalLooks',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'tonalCards', buttonShape: 'tonalPill', tonalPage: true,
    // The page it's after: white with one warm grey.
    ownColours: { backdrop: '#FFFFFF', card: '#F0EFEB', accent: '#67645E', sheet: '#FFFFFF' },
  },
  // 2026-12-14: round three, after stylezbyjordy.as.me (heroes/MosaicHero).
  {
    key: 'mosaic', name: 'Mosaic', description: 'Three of your photos tiled across the top with ABOUT huge and thin in the fourth square, your policies, contact and hours in a ruled table, and your services numbered under spaced-out capitals',
    heading: 'mosaicCaps', cards: 'open', policies: 'mosaicTable', logo: 'circle',
    hero: 'mosaicAbout', aboutInHero: true, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: true,
    serviceLayout: 'mosaicTiles', buttonShape: 'mosaicBox', mosaicPage: true,
    // The page it's after: greige with a black ink.
    ownColours: { backdrop: '#E8E5E0', card: '#F2F0EC', accent: '#121212', sheet: '#E8E5E0' },
  },
  // 2026-12-14: round three, after bookdivineglow.as.me (heroes/CocoaHero).
  {
    key: 'cocoa', name: 'Cocoa', description: 'Your photo with a torn edge, "First time booking?" in a big script with hearts over your About, then a deep cocoa band where your hours, contact and policies glow in your colour and your services sit in round photos',
    heading: 'cocoaGlow', cards: 'cocoa', policies: 'cocoaSteps', logo: 'circle',
    hero: 'cocoaTorn', aboutInHero: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'cocoaRounds', buttonShape: 'cocoaTab', cocoaPage: true,
    // The page it's after: a cream page and a cocoa band (the band is their
    // colour, so it opens in cocoa brown), which glows caramel.
    ownColours: { backdrop: '#F6F1EC', card: '#FBF6F1', accent: '#3E2B23', sheet: '#F6F1EC' },
  },
  // 2026-12-14: round three, after the Lamin Label Acuity page (heroes/BulletinHero).
  {
    key: 'bulletin', name: 'Bulletin', description: 'A printed info sheet in black and white: every title in heavy lowercase, your hours and contact in outlined pills, your policies as thin icons, your services in rounded rows, and "THANK YOU for Booking" at the foot',
    heading: 'bulletinLower', cards: 'open', policies: 'bulletinIcons', logo: 'circle',
    hero: 'bulletinTop', aboutInHero: true, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'bulletinRows', buttonShape: 'bulletinPill', shortLineBoxes: true, bulletinPage: true,
    // The page it's after: a white sheet with a red for the fees.
    ownColours: { backdrop: '#FFFFFF', card: '#FFFFFF', accent: '#D2383D', sheet: '#FFFFFF' },
  },
  // 2026-12-14: round three, after the mercicosmetixs Square site (heroes/BlushHero).
  {
    key: 'blush', name: 'Blush', description: 'A soft block of your colour with slides to swipe, "WELCOME" huge in white, then heavy glowing titles, your policies on watercolour paper, and your services in boxes filled and outlined in turn',
    heading: 'blushCaps', cards: 'open', policies: 'blushPaper', logo: 'circle',
    hero: 'blushSlides', aboutInHero: false, barePage: true,
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'blushBoxes', buttonShape: 'blushPill', blushPage: true,
    // The page it's after: pale pink with a pink block.
    ownColours: { backdrop: '#F6F4F5', card: '#FFFFFF', accent: '#E99AD6', sheet: '#F6F4F5' },
  },
  // 2026-12-17: from the pink haircare shop page the owner sent; the mockup
  // picked whole ("build") (heroes/GlazeHero).
  {
    key: 'glaze', name: 'Glaze', description: 'Your name huge in a soft glossy type with your photo standing in front of it, your services as product cards that swipe, your work pinned up as a moodboard, and a pink shop look all the way down',
    heading: 'glazeTitle', cards: 'open', policies: 'glazeRows', logo: 'circle',
    hero: 'glazeTop', aboutInHero: false, barePage: true, photoLayout: 'glazeBoard',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'glazeRail', buttonShape: 'glazePlus', glazePage: true,
    // The page it's after: a soft pink page with a deep berry ink.
    ownColours: { backdrop: '#F6DDE3', card: '#FCF1F3', accent: '#6E1F3F', sheet: '#F6DDE3' },
  },
  // Afterglow (owner 2026-12-19, after the cocoa Acuity page with a chunky name
  // and glowing handwriting): built from its mockup (heroes/AfterglowHero).
  {
    key: 'afterglow', name: 'Afterglow', description: 'Your name in chunky lowercase with glowing handwriting across it, every title the same, your photo on tilted cards beside "Meet you", and no boxes round your sections',
    heading: 'afterglowPair', cards: 'open', policies: 'afterglowPlain', logo: 'circle',
    hero: 'afterglowTop', aboutInHero: false, barePage: true, photoLayout: 'tiltCards',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'afterglowCards', buttonShape: 'afterglowPill', afterglowPage: true,
    // The page it's after: cocoa with a tan.
    ownColours: { backdrop: '#463731', card: '#4E403A', accent: '#D6C09A', sheet: '#463731' },
  },
  // Pinstripe (owner 2026-12-19, round five, after the "please read all info
  // before booking" Acuity page; "not overlapping": the script sits under the
  // capitals): built from its mockup (heroes/PinstripeHero).
  {
    key: 'pinstripe', name: 'Pinstripe', description: 'Fine pinstripes, your name in tall thin capitals beside a signature script, a "please read before booking" strip, and your policies in three outlined boxes',
    heading: 'pinstripePair', cards: 'open', policies: 'pinstripeBoxes', logo: 'circle',
    hero: 'pinstripeTop', aboutInHero: false, barePage: true, pagePattern: 'pinstripes',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'pinstripeRows', buttonShape: 'pinstripeDashed', pinstripePage: true,
    // The page it's after: greige with a warm grey.
    ownColours: { backdrop: '#ECEAE6', card: '#F7F6F3', accent: '#4A4644', sheet: '#ECEAE6' },
  },
  // Zine (owner 2026-12-19, round five, after the birthday-sale collage
  // poster): built from its mockup (heroes/ZineHero).
  {
    key: 'zine', name: 'Zine', description: 'A cut-and-paste poster: heavy capitals, torn newsprint, your cut-out stuck on like a sticker, and your menu on torn paper strips',
    heading: 'zineCaps', cards: 'open', policies: 'zineNotes', logo: 'circle',
    hero: 'zineTop', aboutInHero: false, barePage: true, pagePattern: 'chalk',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'zineStrips', buttonShape: 'zineSticker', zinePage: true,
    // The page it's after: charcoal chalk with a cyan.
    ownColours: { backdrop: '#29292B', card: '#323234', accent: '#5FE1E8', sheet: '#29292B' },
  },
  // Teahouse (owner 2026-12-30, round eight, after a brown and pink
  // tea-house brand board): built from its mockup (heroes/TeahouseHero).
  {
    key: 'teahouse', name: 'Teahouse', description: 'Near-black brown with soft pink, mint and white: your name in big lowercase over your photo, a row of tiles and colour swatches, and your services on a brown panel',
    heading: 'teahouseLower', cards: 'open', policies: 'teahouseRows', logo: 'circle',
    hero: 'teahouseTop', aboutInHero: false, barePage: true, photoLayout: 'teahouseTall',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'teahouseRows', buttonShape: 'teahouseRow', teahousePage: true,
    // The board it's after: near-black brown, a brown panel and a soft pink.
    ownColours: { backdrop: '#231509', card: '#482B2B', accent: '#E7C4C5', sheet: '#231509' },
  },
  // Brand board (owner 2026-12-30, round eight, after brand identity boards):
  // built from its mockup (heroes/BrandBoardHero), every tile in five colours
  // worked out from theirs (heroes/brandBoardColours).
  {
    key: 'brandBoard', name: 'Brand board', description: 'Your page as a brand board: your photo and name, five colours made from yours, your font, a stamp, and a tile for everything else',
    heading: 'brandLabel', cards: 'brandTiles', policies: 'brandTiles', logo: 'rounded',
    hero: 'brandBoardTop', aboutInHero: false, barePage: true, photoLayout: 'brandBento',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'brandRows', buttonShape: 'brandArrow', brandBoardPage: true,
    // The mockup's nails board: burgundy and cream with a cherry; the peach,
    // blush and deep burgundy are worked out from them.
    ownColours: { backdrop: '#6B0F22', card: '#4A0A18', accent: '#C8173E', sheet: '#6B0F22' },
  },
  // Linen (owner 2026-12-24, after an ivory nail-studio site): built from
  // its mockup (heroes/LinenHero).
  {
    key: 'linen', name: 'Linen', description: 'Ivory and sand with a light serif: your logo and photos, your name in small capitals, your services one photo at a time, and glossy pills to book',
    heading: 'linenPair', cards: 'open', policies: 'linenFolds', logo: 'circle',
    hero: 'linenTop', aboutInHero: false, barePage: true, photoLayout: 'linenCaptions',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'linenSwipe', buttonShape: 'linenPill', linenPage: true,
    // The site it's after: ivory with a warm taupe.
    ownColours: { backdrop: '#FBF9F4', card: '#F2EDE4', accent: '#7A6351', sheet: '#FBF9F4' },
  },
  // Salon (owner 2026-12-30, round eight, the second version, after an
  // editorial hair-studio site): built from its mockup (heroes/SalonHero).
  {
    key: 'salon', name: 'Salon', description: 'An editorial hair-studio page: your photo with what you do in huge outlined letters and your name in a script, your services as photo cards with coloured tags, and a dark foot to book',
    heading: 'salonLabel', cards: 'open', policies: 'salonLines', logo: 'circle',
    hero: 'salonTop', aboutInHero: false, barePage: true, photoLayout: 'swipe',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'salonCards', buttonShape: 'outline', salonPage: true,
    // The site it's after: white with a red script.
    ownColours: { backdrop: '#FFFFFF', card: '#F6ECE5', accent: '#A8332B', sheet: '#FFFFFF' },
  },
  // Parlour (owner 2026-12-20, round six, after the cocoa serif intake form;
  // "go with 11": its capitals are Cormorant Garamond Light): built from its
  // mockup (heroes/ParlourHero).
  {
    key: 'parlour', name: 'Parlour', description: 'Your whole page on one fine-edged panel, like a beautifully printed form: your photo, your name in tall light capitals, and round buttons beside your services and policies',
    heading: 'parlourCaps', cards: 'open', policies: 'parlourRadios', logo: 'circle',
    hero: 'parlourTop', aboutInHero: false, barePage: true, divider: 'line', photoLayout: 'squares',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'parlourRadios', buttonShape: 'parlourLink', parlourPage: true,
    // Cloud's colours (owner 2026-12-24: "parlour should be colour cloud"):
    // its soft cloud grey with the slate accent; the panel is half way to white.
    // Plum with blush before (2026-12-20).
    ownColours: { backdrop: '#E8E9EB', card: '#F4F4F5', accent: '#3E4859', sheet: '#E8E9EB' },
  },
  // Billboard (owner 2026-12-22, after the musebylove Acuity booking page;
  // "build" on the design canvas "Billboard page style"): built from its
  // mockup (heroes/BillboardHero), then matched closer to the page itself
  // the same day ("billboard isn't that accurate", with its service list:
  // each service a block with its photo under it, a square button).
  {
    key: 'billboard', name: 'Billboard', description: 'Your name huge in wide capitals between two grey strips with your cut-out standing beside it, ink pills for your menu, each service in a box with its photo, and your policies under round black circles',
    heading: 'billboardCaps', cards: 'open', policies: 'billboardCircles', logo: 'circle',
    hero: 'billboardTop', aboutInHero: false, barePage: true, photoLayout: 'billboardTrio',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'billboardList', buttonShape: 'square', billboardPage: true,
    // The page it's after: a warm off-white with a near-black ink.
    ownColours: { backdrop: '#F1F0EC', card: '#FFFFFF', accent: '#2B2A28', sheet: '#F1F0EC' },
  },
  // Zebra (owner 2026-12-17, round four, after the greige esthetician Acuity
  // pages with zebra print): built from its mockup (heroes/ZebraHero).
  {
    key: 'zebra', name: 'Zebra', description: 'Your name on a paper card over zebra print, the first word huge, the rest in a script, your hours on tags, and your services as outlined rows',
    heading: 'zebraScript', cards: 'open', policies: 'zebraBoxes', logo: 'circle',
    hero: 'zebraTop', aboutInHero: false, barePage: true, photoLayout: 'swipe',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'zebraRows', buttonShape: 'zebraArrow', shortLineBoxes: true, zebraPage: true,
    // The page it's after: greige with a near-black ink.
    ownColours: { backdrop: '#ECEAE7', card: '#F7F6F4', accent: '#141312', sheet: '#ECEAE7' },
  },
  // After Dark (owner 2026-12-17, round four, after the dark "LASHED by …"
  // Acuity page with a glowing script name): built from its Noir mockup
  // (heroes/AfterDarkHero). Noir was taken, so After Dark.
  {
    key: 'afterDark', name: 'After Dark', description: 'Your photo across the top fading to black, your name in a glowing script, your About beside two taped prints, and your services in fine arches',
    heading: 'afterDarkPair', cards: 'open', policies: 'afterDarkGrid', logo: 'circle',
    hero: 'afterDarkTop', aboutInHero: false, barePage: true, photoLayout: 'taped',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'afterDarkArches', buttonShape: 'afterDarkLine', afterDarkPage: true,
    // The page it's after: near-black with a warm white glow.
    ownColours: { backdrop: '#0A0909', card: '#0A0909', accent: '#FFF4E8', sheet: '#0A0909' },
  },
  // Plush (owner 2026-12-17, round four, after the "LASHED by …" Acuity page
  // in fur lettering on black): built from its mockup (heroes/PlushHero).
  {
    key: 'plush', name: 'Plush', description: 'The first word of your name huge in soft pink fur on black, your portrait in a fur ring, your services as pills two across, and a fur heart beside "Tag me" at the foot',
    heading: 'plushPair', cards: 'open', policies: 'plushCells', logo: 'circle',
    hero: 'plushTop', aboutInHero: false, barePage: true, photoLayout: 'swipe',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'plushPills', buttonShape: 'plushLink', shortLineBoxes: true, plushPage: true,
    // The page it's after: near-black with a soft pink.
    ownColours: { backdrop: '#0E0B0C', card: '#0E0B0C', accent: '#F2A7C3', sheet: '#0E0B0C' },
  },
  // 2026-12-17: from the pink "Hair by …" Acuity template the owner sent
  // (round four, "build all"); Filmstrip was taken, so Reel (heroes/ReelHero).
  {
    key: 'reel', name: 'Reel', description: 'The first word of your name huge in script beside a strip of film holding two of your photos, titles in script over heavy capitals, and your work on a second strip of film',
    heading: 'reelPair', cards: 'open', policies: 'reelCross', logo: 'circle',
    hero: 'reelTop', aboutInHero: false, barePage: true, photoLayout: 'reelStrip',
    heroPills: false, jumpBar: false, separateAboutAndPolicies: true, numberedServices: false,
    serviceLayout: 'reelRows', buttonShape: 'reelPill', shortLineBoxes: true, reelPage: true,
    // The page it's after: white with a hot pink film.
    ownColours: { backdrop: '#FFFFFF', card: '#FFFFFF', accent: '#D6247F', sheet: '#FFFFFF' },
  },

];

/** How many portfolio photos this style's hero shows, from the ones the
 *  provider picks in Branding → Your Photos (heroPhotos.ts); 0 when it has
 *  nothing to pick (owner, 2026-11-17: "any template with images should be
 *  able to select the image"). */
export function heroPhotoPickLimit(style: PageStyle): number {
  switch (style.hero) {
    case 'editorial': return 1; // the tilted card
    case 'blockName': return 3; // Snapshot's strip
    case 'hushFan': return 3;   // three boxes
    // The photo under the ribbon. Owner, 2026-11-19: every template that
    // needs a photo lets the provider pick it (the design itself is unchanged).
    case 'bow': return 1;
    case 'split': return 1;    // Posy's left half
    case 'archWindow': return 1; // Retreat's window
    case 'portfolioFront': return 1; // Portfolio's cover image
    case 'pinboardHeader': return 3; // Pinboard's board of pins
    case 'roseCampaign': return 1; // Custom's Rose top: the photo beside the name
    case 'posterCover': return 1;  // Poster's taped print
    case 'echoName': return 1;     // Hibiscus's photo in front of the echoed name
    case 'storefrontBanner': return 1; // Storefront's full-width photo
    case 'filmstripMark': return 2;
    case 'tallCapsule': return 1;  // Capsule's tall capsule
    case 'collage': return 4;  // Moodboard's four prints
    case 'flourishFrames': return 3; // Flourish's three frames
    case 'rawGrid': return 1;  // Raw's photo under the name
    case 'lookGrid': return 4; // Lookbook's grid
    case 'magCover': return 1; // Cover Story's cover photo
    case 'estStrip': return 3; // Established's strip
    case 'mosaicTop': return 4; // Collage's mosaic
    case 'crossoverTop': return 2; // Crossover's two circles
    case 'headlineTop': return 4; // Headline's drifting arches
    case 'spotlightTop': return 1; // Spotlight's lit photo
    case 'backdropTop': return 1; // Backdrop's one photo on the backdrop
    case 'monogramBackdrop': return 1; // Monogram Rows' photo under the monogram
    case 'chromeFrames': return 2; // Chrome's two frames
    case 'hazeTop': return 1; // Haze's photo, blurred behind the whole page
    case 'bentoTop': return 1; // Bento's photo across the top
    case 'arcTop': return 4; // Arc's row of photos under the name
    case 'blurTop': return 4; // Blur's photos beside what they do, taking turns (owner, 2026-12-10)
    case 'signpostTop': return 1; // Signpost's photo across the top
    case 'maisonTop': return 1; // Maison's photo across the top
    case 'reelTop': return 2; // Reel's two frames of film
    case 'brandBoardTop': return 1; // Brand board's tall photo tile
    case 'linenTop': return 2; // Linen's two little tilted cards
    case 'salonTop': return 1; // Salon's photo under the name
    case 'teahouseTop': return 4; // Teahouse's wide photo, then three of its tiles
    case 'afterDarkTop': return 1; // After Dark's photo across the top
    case 'pinstripeTop': return 1; // Pinstripe's photo, washed pale behind the name
    case 'zineTop': return 1; // Zine's photo in the collage, when there's no cut-out
    case 'tonalTop': return 4; // Tonal's photos, which take turns under its dots, and swipe
    case 'blushSlides': return 4; // Blush's slides, one photo each after the welcome and the name
    case 'bulletinTop': return 2; // Bulletin's photo, and the round one when there's no portrait
    case 'cocoaTorn': return 1; // Cocoa's photo across the top
    case 'mosaicAbout': return 3; // Mosaic's tiles: two across the top, one beside the About
    default: return 0;
  }
}

/** The shape (width ÷ height) of the hero's slot for its `index`th photo of
 *  `count`, roughly as drawn on a phone. Branding's adjust sheet frames the
 *  photo in this shape, so what the provider lines up is what the hero shows. */
export function heroPhotoSlotAspect(hero: PageHero, index: number, count: number): number {
  switch (hero) {
    case 'editorial': return 84 / 118;      // the tilted back card
    case 'blockName': return 130 / 220;     // a third of Snapshot's strip
    case 'hushFan': return 0.72;            // inside Hush's matted box
    case 'bow': return 1.15;                // under the ribbon
    case 'split': return 0.62;              // Posy's left half
    case 'archWindow': return 196 / 236;    // Retreat's window
    case 'portfolioFront': return 358 / 230; // Portfolio's cover
    case 'roseCampaign': return 156 / 248;  // Rose's photo, beside the name panel
    case 'posterCover': return 138 / 168;   // Poster's taped print
    case 'echoName': return 190 / 230;      // Hibiscus's photo
    case 'storefrontBanner': return 390 / 300; // Storefront's full-width photo
    case 'filmstripMark': return 158 / 190;
    case 'tallCapsule': return 142 / 232;  // Capsule's tall capsule
    case 'rawGrid': return 390 / 230;      // Raw's photo, edge to edge
    case 'lookGrid': return 194 / 210;     // a quarter of Lookbook's grid
    case 'magCover': return 390 / 520;     // Cover Story's cover
    case 'chromeFrames': return 0.9; // Chrome's polaroid prints
    // Established's strip: three across with the middle one taller, or fewer, wider.
    // Collage's mosaic: two small on the left and two tall, or fewer side by side.
    case 'mosaicTop': return count >= 4 ? ((index === 0 || index === 3) ? 118 / 165 : 136 / 330) : 390 / Math.max(1, count) / 330;
    case 'crossoverTop': return 1; // Crossover's circles
    case 'headlineTop': return 112 / 176; // one of Headline's arches, all one size
    case 'spotlightTop': return 265 / 380; // Spotlight's photo, right of the name
    case 'bentoTop': return 390 / 300; // Bento's photo across the top
    case 'arcTop': return 1; // Arc's circles and squares
    case 'blurTop': return 146 / 84; // Blur's photo beside what they do
    case 'signpostTop': return 390 / 300; // Signpost's photo across the top
    case 'maisonTop': return 390 / 330; // Maison's photo, the page's width
    case 'reelTop': return 92 / 148; // Reel's frames of film
    case 'teahouseTop': return index === 0 ? 350 / 250 : 1; // Teahouse's wide photo, then its square tiles
    case 'afterDarkTop': return 390 / 400; // After Dark's photo across the top
    case 'salonTop': return 366 / 500; // Salon's photo, a step in from the sides
    case 'pinstripeTop': return 390 / 340; // Pinstripe's photo behind the name
    case 'zineTop': return 220 / 330; // Zine's arch in the collage
    case 'tonalTop': return 358 / 300; // Tonal's photo card, a step in from the sides
    case 'blushSlides': return 1; // Blush's square photos
    case 'bulletinTop': return index === 0 ? 200 / 124 : 1; // Bulletin's photo beside the round one
    case 'cocoaTorn': return 390 / 250; // Cocoa's photo across the top, torn at its foot
    case 'mosaicAbout': return index < 2 ? (count >= 2 ? 1.1 : 2.2) : 1; // Mosaic's tiles: the top two side by side, the one beside the About square
    case 'backdropTop': // Backdrop's photo, the page's width
    case 'monogramBackdrop': return 378 / 400; // the same photo on Monogram Rows
    case 'estStrip': return count >= 3 ? (index === 1 ? 128 / 184 : 104 / 150) : count === 2 ? 170 / 170 : 340 / 190;
    // Moodboard's prints, inside their white borders; the fourth is round.
    case 'collage': return index === 3 ? 1 : ([138 / 164, 128 / 124, 108 / 114][index] ?? 1);
    case 'pinboardHeader': {
      // Side by side, 150 tall each; one photo is 156 across.
      if (count <= 1) return 358 / 156;
      return (count === 2 ? 175 : 114) / 150;
    }
    default: return 0.8;
  }
}

export function isPageStyleKey(value: string | null | undefined): value is PageStyleKey {
  return value === 'custom' || PAGE_STYLES.some(style => style.key === value);
}

/** The style for a stored key; anything unknown is Classic. Custom isn't in
 *  PAGE_STYLES (it has no fixed design): pass the provider's picks, or it
 *  shows with the default ones. */
/** The style with their Business Name Font on its titles, when the style
 *  takes it there (`titlesTakeNameFont`) and they've picked one other than
 *  Classic. Otherwise the style as it is. */
export function withTitleFont(style: PageStyle, brandFont: string | null | undefined): PageStyle {
  return style.titlesTakeNameFont && brandFont && brandFont !== DEFAULT_PROVIDER_FONT ? { ...style, titleFontKey: brandFont } : style;
}

/** The Business Name Font after a provider switches style in Branding. A
 *  style that letters its titles in the picked font (Maison) opens in its own
 *  lettering, so a font chosen for another style doesn't re-letter the whole
 *  page the moment it's tapped (owner, 2026-12-11: "it should still have its
 *  original font when clicked initially"). `kept` holds the font they had;
 *  leaving again without picking a new one puts it back. */
export function brandFontOnStyleSwitch(from: PageStyle, to: PageStyle, font: string, kept: string | null): { font: string; kept: string | null } {
  const was = !!from.titlesTakeNameFont;
  const now = !!to.titlesTakeNameFont;
  if (now && !was) return { font: DEFAULT_PROVIDER_FONT, kept: font };
  if (was && !now) return { font: font === DEFAULT_PROVIDER_FONT && kept ? kept : font, kept: null };
  return { font, kept };
}

/** A style's own colours: the top, the card, the accent and the page. */
export interface StyleColours {
  backdrop: string;
  card: string;
  accent: string;
  sheet: string;
}

/** The colour picks Branding holds (ProviderThemePicker's ThemeSelection). */
export interface StyleColourPick {
  themeChoice: string;
  customBackdrop: string;
  customCard: string;
  customAccent: string;
  sheetColor: string;
}

function sameColours(pick: StyleColourPick, own: StyleColours): boolean {
  return pick.themeChoice === 'custom'
    && pick.customBackdrop.toLowerCase() === own.backdrop.toLowerCase()
    && pick.customCard.toLowerCase() === own.card.toLowerCase()
    && pick.customAccent.toLowerCase() === own.accent.toLowerCase()
    && pick.sheetColor.toLowerCase() === own.sheet.toLowerCase();
}

/** The colours after a provider switches style in Branding. A style with
 *  its own colours (Cocoa) opens in them (owner, 2026-12-14: "will those
 *  automatically have a colour for them? like cocoa"), keeping the colours
 *  they had in `kept`; leaving it again without changing them puts theirs
 *  back. Same shape as `brandFontOnStyleSwitch`.
 *  Colours they made themselves (Make your own) stay whatever style they
 *  pick (owner, 2026-12-20): only a colour set, or the last style's own
 *  colours left as they were, gives way to the new style's. */
export function coloursOnStyleSwitch(from: PageStyle, to: PageStyle, pick: StyleColourPick, kept: StyleColourPick | null): { pick: StyleColourPick; kept: StyleColourPick | null } {
  if (from.key === to.key) return { pick, kept };
  const madeTheirOwn = pick.themeChoice === 'custom' && !(from.ownColours && sameColours(pick, from.ownColours));
  if (madeTheirOwn) return { pick, kept: null };
  if (to.ownColours) {
    const own = to.ownColours;
    return {
      pick: { themeChoice: 'custom', customBackdrop: own.backdrop, customCard: own.card, customAccent: own.accent, sheetColor: own.sheet },
      kept: from.ownColours && sameColours(pick, from.ownColours) ? kept : pick,
    };
  }
  if (from.ownColours) {
    return { pick: kept && sameColours(pick, from.ownColours) ? kept : pick, kept: null };
  }
  return { pick, kept };
}

export function getPageStyle(key: string | null | undefined, custom?: CustomChoices, monogram?: string, styleExtra = false, nameCase: NameCase | null = null, selfies = false): PageStyle {
  const style = baseStyleFor(key, custom, monogram, styleExtra);
  const lettered = nameCase ? { ...style, nameCase } : style;
  // Branding → Layout's selfie sign-off, on any style (owner, 2026-12-08).
  return selfies ? { ...lettered, selfieSignOff: true } : lettered;
}

function baseStyleFor(key: string | null | undefined, custom: CustomChoices | undefined, monogram: string | undefined, styleExtra: boolean): PageStyle {
  if (key === 'custom') return customPageStyle(custom ?? DEFAULT_CUSTOM_CHOICES);
  const style = PAGE_STYLES.find(s => s.key === key) ?? PAGE_STYLES[0]!;
  // Typeset can take Serenade's script titles in place of its heavy caps
  // (owner, 2026-12-02: "the Serenade text choice for the sections").
  if (style.key === 'typeset' && styleExtra) return { ...style, heading: 'scriptTab' };
  const letters = takesMonogramLetters(style.key) ? cleanMonogramLetters(monogram) : '';
  return letters ? { ...style, monogramLetters: letters } : style;
}

/** The styles whose top is the monogram the provider types in Branding → Name. */
export function takesMonogramLetters(key: string | null | undefined): boolean {
  return key === 'monogram' || key === 'monogramRows' || key === 'letterhead';
}

/** The most letters a monogram takes: two tall capitals with a script one
 *  crossing between them (owner, 2026-11-30: "could be 1, 2 or 3"). */
export const MONOGRAM_MAX_LETTERS = 3;

/** What a provider typed for their monogram, kept to letters (no spaces,
 *  numbers or the | the theme key is split on), at most three, in the case
 *  they typed: capitals, lowercase or a mix (owner, 2026-12-02). */
export function cleanMonogramLetters(raw: string | null | undefined): string {
  return Array.from(raw ?? '')
    .filter(ch => /\p{L}/u.test(ch))
    .slice(0, MONOGRAM_MAX_LETTERS)
    .join('');
}

/** Which section a heading belongs to, so a two-part heading can say something better than the bare title. */
export type PageSectionKey =
  | 'about' | 'policies' | 'services' | 'reviews' | 'hours' | 'contact'
  | 'info' | 'portfolio' | 'specialities' | 'policyPages'
  // The provider's own sections (features/providers/ownSections.ts), under Additional Information.
  | 'keyInfo' | 'faq' | 'aftercare' | 'custom' | 'disclaimer';

/** The plain title of each section — what Classic shows, and what screen readers hear in every style. */
export const PAGE_SECTION_TITLES: Record<PageSectionKey, string> = {
  about: 'About',
  policies: 'Policies',
  services: 'Services',
  reviews: 'Reviews',
  hours: 'Opening Hours',
  contact: 'Contact',
  info: 'Additional Information',
  portfolio: 'Portfolio',
  specialities: 'Specialities',
  policyPages: 'Full Policy',
  keyInfo: 'Key Information',
  faq: 'FAQs',
  aftercare: 'Aftercare',
  // Only a fallback: a Custom section is headed with its own name (customHeading).
  custom: 'More Information',
  disclaimer: 'Disclaimer',
};

/** The two halves of a script-and-serif or caps-and-script heading: a short
 *  lead-in drawn in the handwritten face, then the section's name. */
const HEADING_PAIRS: Record<PageSectionKey, [string, string]> = {
  about: ['Meet', 'the Artist'],
  policies: ['Booking', 'Policies'],
  services: ['The', 'Services'],
  reviews: ['Client', 'Reviews'],
  hours: ['Opening', 'Hours'],
  contact: ['Get in', 'Touch'],
  info: ['Good to', 'Know'],
  portfolio: ['My', 'Portfolio'],
  specialities: ['My', 'Specialities'],
  policyPages: ['Before', 'You Book'],
  keyInfo: ['Key', 'Information'],
  faq: ['Common', 'Questions'],
  aftercare: ['Your', 'Aftercare'],
  custom: ['More', 'Information'],
  disclaimer: ['The', 'Disclaimer'],
};

/** Lookbook's small labels over each section's title, like a lookbook's
 *  running heads. */
export const LOOK_LABELS: Record<PageSectionKey, string> = {
  about: 'THE STUDIO',
  policies: 'THE DETAILS',
  services: 'THE LOOKS',
  reviews: 'THE WORD',
  hours: 'THE HOURS',
  contact: 'FIND ME',
  info: 'GOOD TO KNOW',
  portfolio: 'THE WORK',
  specialities: 'THE SPECIALITIES',
  policyPages: 'THE FULL POLICY',
  keyInfo: 'KEY INFORMATION',
  faq: 'QUESTIONS',
  aftercare: 'AFTERCARE',
  custom: 'MORE',
  disclaimer: 'THE SMALL PRINT',
};

/** Styles whose About heading isn't "Meet the Artist" (owner, 2026-11-19).
 *  A one-word heading has no lead-in. */
const ABOUT_HEADING_BY_STYLE: Partial<Record<PageStyleKey, [string, string]>> = {
  // The top of Artist's oval, as in the template's "Meet your Stylist".
  artist: ['Meet', 'your Artist'],
  sheer: ['', 'About'],
  sheerFloating: ['', 'About'],
  sheerBoxed: ['', 'About'],
  signature: ['', 'About'],
  snapshot: ['', 'About'],
  softFocus: ['', 'About'],
  bow: ['', 'About'],
  quiet: ['Meet', 'the Provider'],
  boutique: ['Meet', 'the Provider'],
};

export function headingPair(section: PageSectionKey, styleKey?: PageStyleKey): [string, string] {
  if (section === 'about' && styleKey) return ABOUT_HEADING_BY_STYLE[styleKey] ?? HEADING_PAIRS.about;
  return HEADING_PAIRS[section];
}

/** A Custom section's name split the way the two-part headings need it: the
 *  first word as the lead-in, the rest as the name ("Before" / "you arrive").
 *  A one-word name is all name, with no lead-in. */
export function customHeadingPair(title: string): [string, string] {
  const words = title.trim().split(/\s+/);
  return words.length > 1 ? [words[0]!, words.slice(1).join(' ')] : ['', words[0] ?? ''];
}

/** Hush's section titles: small quiet words, drawn in spaced caps between hairlines. */
export const HUSH_TITLES: Record<PageSectionKey, string> = {
  about: 'hello',
  policies: 'a few gentle notes',
  services: 'services',
  reviews: 'reviews',
  hours: 'opening hours',
  contact: 'say hello',
  info: 'good to know',
  portfolio: 'my work',
  specialities: 'what I love',
  policyPages: 'before you book',
  keyInfo: 'key information',
  faq: 'questions',
  aftercare: 'aftercare',
  custom: 'more information',
  disclaimer: 'disclaimer',
};

/** Signature's section numbers, in the order the profile shows its sections. */
export const SECTION_NUMBERS: Record<PageSectionKey, string> = {
  about: '01',
  policies: '02',
  services: '03',
  policyPages: '04',
  portfolio: '05',
  reviews: '06',
  hours: '07',
  contact: '08',
  info: '09',
  specialities: '10',
  keyInfo: '11',
  faq: '12',
  aftercare: '13',
  disclaimer: '14',
  custom: '15',
};

/** Novel's chapter titles: plain section names under each "Chapter" line. */
const CHAPTER_TITLES: Record<PageSectionKey, string> = {
  about: 'About Me',
  policies: 'Booking Policies',
  services: 'The Services',
  policyPages: 'Before You Book',
  portfolio: 'My Portfolio',
  reviews: 'Client Reviews',
  hours: 'Opening Hours',
  contact: 'Get in Touch',
  info: 'Good to Know',
  specialities: 'My Specialities',
  keyInfo: 'Key Information',
  faq: 'Common Questions',
  aftercare: 'Your Aftercare',
  custom: 'More Information',
  disclaimer: 'Disclaimer',
};

/** Novel's heading for a section: ["Chapter III", "The Services"], numbered in page order. */
export function chapterHeading(section: PageSectionKey): [string, string] {
  return [`Chapter ${romanNumeral(Number(SECTION_NUMBERS[section]) - 1)}`, CHAPTER_TITLES[section]];
}

/** Roman numerals for the numbered policy rows (Heritage, Apothecary). */
export function romanNumeral(index: number, lower = false): string {
  const numerals = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'];
  const value = numerals[index] ?? String(index + 1);
  return lower ? `${value.toLowerCase()}.` : value;
}

/** Two-digit menu numbers for the Spa style: 1 → "01". */
export function menuNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

// ── Policy pictures ──────────────────────────────────────────────────────────
// Branding → Policy Pictures: how a provider's uploaded policy pages sit in
// their profile. Melt in and Bleed (owner's picks A and B on the 2026-11-13
// canvas) run the pages full size after the services, in their own edge
// colours. The owner asked on 2026-11-16 for the story circles (pick D) to be
// a choice of their own rather than always on, and for subtler choices for
// providers who don't want their pages full size in the page: a row of small
// thumbnails, or just a button. Then for more designs of the pages in the page:
// framed prints, a swipe-through, a fanned stack and a peek at the top page.
// Stored as the sixth `|` part of profile_theme.

export type PolicyPictureLook =
  | 'melt' | 'bleed' | 'framed' | 'swipe' | 'fan' | 'peek'
  | 'story' | 'thumbs' | 'button';

export const DEFAULT_POLICY_PICTURE_LOOK: PolicyPictureLook = 'melt';

export const POLICY_PICTURE_LOOKS: readonly { key: PolicyPictureLook; name: string; description: string }[] = [
  { key: 'melt', name: 'Melt in', description: 'Full size, fading into your page' },
  { key: 'bleed', name: 'Bleed', description: 'Full size, on a wavy band of their own colour' },
  { key: 'framed', name: 'Framed', description: 'Each page as a framed print on your page' },
  { key: 'swipe', name: 'Swipe', description: 'Full width, one page at a time, swipe through' },
  { key: 'fan', name: 'Fanned', description: 'Your pages fanned out like cards, tap to read' },
  { key: 'peek', name: 'Peek', description: 'The top of your policy, then Read the full policy' },
  { key: 'story', name: 'Story', description: 'A circle near the top that opens full screen' },
  { key: 'thumbs', name: 'Thumbnails', description: 'A small row of pages after your services' },
  { key: 'button', name: 'Button', description: 'Just a "Read my policy" button' },
];

/** Where a look puts the pages: story circles near the top of the profile,
 *  or (every other look) their own section after the services. */
export function policyPicturePlacement(look: PolicyPictureLook): 'top' | 'afterServices' {
  return look === 'story' ? 'top' : 'afterServices';
}

export function isPolicyPictureLook(value: string | null | undefined): value is PolicyPictureLook {
  return POLICY_PICTURE_LOOKS.some(look => look.key === value);
}
