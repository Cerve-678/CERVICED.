// src/constants/customPageStyle.ts
//
// Branding → Custom: a plain page the provider makes themselves (owner,
// 2026-11-18, from the "Simple template" canvas). Every other page style is a
// fixed design; Custom is the same few switches (constants/pageStyles), set by
// the provider's own picks: each part of the page (the top, what sections
// sit on, the headings, policies, services and photos), a font for the
// headings and a font for the text. The six plain layouts are looks to start
// from, which set every part at once.
// The name keeps the Business Name Font from Branding → Name (brand_font), so
// there is still one name-font setting, not two.
//
// Stored as the seventh `|` part of profile_theme ("plain~prata~jura~0", then
// the parts once they differ from the look's), read only while the page style
// is 'custom'. Anything unreadable falls back to the look's own part.

import type { PageCards, PageHeading, PageHero, PageLogoFrame, PagePolicies, PageStyle } from './pageStyles';

export type CustomLayout = 'plain' | 'cards' | 'bigName' | 'banner' | 'soft' | 'bigBoxes';

export const CUSTOM_LAYOUTS: readonly { key: CustomLayout; name: string; description: string }[] = [
  { key: 'plain', name: 'Plain', description: 'Your logo and name, sections between fine lines' },
  { key: 'cards', name: 'Cards', description: 'Your name on the left, each section in its own card' },
  { key: 'bigName', name: 'Big Name', description: 'Your name large across the top, lots of space' },
  { key: 'banner', name: 'Banner', description: 'Your logo and name, sections in outlined boxes' },
  // 2026-11-18 (owner: "add more to custom").
  { key: 'soft', name: 'Soft', description: 'Your logo and name, each section in a soft round card' },
  { key: 'bigBoxes', name: 'Bold Boxes', description: 'Your name large, sections in round outlined boxes' },
];

export interface CustomFont {
  key: string;
  name: string;
  fontFamily: string;
  /** Some faces draw small for their size; this evens them out. */
  sizeScale?: number;
}

/** Fonts for the section headings. All are already loaded in App.tsx. */
export const CUSTOM_HEADING_FONTS: readonly CustomFont[] = [
  { key: 'prata', name: 'Prata', fontFamily: 'Prata-Regular' },
  { key: 'instrument', name: 'Instrument', fontFamily: 'InstrumentSerif-Regular', sizeScale: 1.15 },
  { key: 'dmSerif', name: 'DM Serif', fontFamily: 'DMSerifDisplay-Regular' },
  { key: 'marcellus', name: 'Marcellus', fontFamily: 'Marcellus-Regular' },
  { key: 'gilda', name: 'Gilda', fontFamily: 'GildaDisplay-Regular' },
  { key: 'tenor', name: 'Tenor', fontFamily: 'TenorSans_400Regular' },
  { key: 'josefin', name: 'Josefin', fontFamily: 'JosefinSans_600SemiBold' },
  { key: 'montserrat', name: 'Montserrat', fontFamily: 'Montserrat-ExtraBold', sizeScale: 0.9 },
  { key: 'syne', name: 'Syne', fontFamily: 'Syne_700Bold', sizeScale: 0.95 },
  { key: 'bebas', name: 'Bebas', fontFamily: 'BebasNeue_400Regular', sizeScale: 1.2 },
  { key: 'fredoka', name: 'Fredoka', fontFamily: 'Fredoka_600SemiBold' },
  { key: 'poiret', name: 'Poiret', fontFamily: 'PoiretOne_400Regular', sizeScale: 1.05 },
  { key: 'bakbak', name: 'Bakbak', fontFamily: 'BakbakOne-Regular', sizeScale: 0.95 },
  // 2026-11-18: more, all already loaded for the fixed page styles.
  { key: 'playfair', name: 'Playfair', fontFamily: 'PlayfairDisplay_700Bold', sizeScale: 0.95 },
  { key: 'cinzel', name: 'Cinzel', fontFamily: 'Cinzel-Medium', sizeScale: 0.9 },
  { key: 'bellefair', name: 'Bellefair', fontFamily: 'Bellefair-Regular', sizeScale: 1.05 },
  { key: 'gloock', name: 'Gloock', fontFamily: 'Gloock-Regular' },
  { key: 'caslon', name: 'Caslon', fontFamily: 'LibreCaslonDisplay-Regular', sizeScale: 1.1 },
  { key: 'youngSerif', name: 'Young Serif', fontFamily: 'YoungSerif-Regular', sizeScale: 0.95 },
  { key: 'oswald', name: 'Oswald', fontFamily: 'Oswald-Medium' },
  { key: 'spartan', name: 'Spartan', fontFamily: 'LeagueSpartan-ExtraBold', sizeScale: 0.95 },
  { key: 'archivo', name: 'Archivo', fontFamily: 'Archivo-ExtraBold', sizeScale: 0.9 },
  { key: 'righteous', name: 'Righteous', fontFamily: 'Righteous_400Regular', sizeScale: 0.95 },
  // 2026-12-01, from the owner's Acuity templates.
  { key: 'bodoni', name: 'Bodoni', fontFamily: 'BodoniModa-Regular' },
  { key: 'cormorant', name: 'Cormorant', fontFamily: 'CormorantGaramond-Light', sizeScale: 1.1 },
  { key: 'cormorantItalic', name: 'Cormorant Italic', fontFamily: 'CormorantGaramond-MediumItalic', sizeScale: 1.05 },
  { key: 'bricolage', name: 'Bricolage', fontFamily: 'BricolageGrotesque-ExtraBold', sizeScale: 0.9 },
];

/** Fonts for the text: the About, services, policies and contact lines. */
export const CUSTOM_TEXT_FONTS: readonly CustomFont[] = [
  { key: 'jura', name: 'Jura', fontFamily: 'Jura-VariableFont_wght' },
  { key: 'jost', name: 'Jost', fontFamily: 'Jost-Light', sizeScale: 1.05 },
  { key: 'hanken', name: 'Hanken', fontFamily: 'HankenGrotesk-Medium' },
  { key: 'montserrat', name: 'Montserrat', fontFamily: 'Montserrat-Medium', sizeScale: 0.95 },
  { key: 'didact', name: 'Didact', fontFamily: 'DidactGothic-Regular' },
  { key: 'josefin', name: 'Josefin', fontFamily: 'JosefinSans_400Regular', sizeScale: 1.05 },
  { key: 'figtree', name: 'Figtree', fontFamily: 'Figtree-SemiBold' },
  { key: 'castoro', name: 'Castoro', fontFamily: 'Castoro-Regular', sizeScale: 1.05 },
  // 2026-11-18: more, all already loaded for the fixed page styles.
  { key: 'garamond', name: 'Garamond', fontFamily: 'EBGaramond-SemiBold', sizeScale: 1.05 },
  { key: 'oldStandard', name: 'Old Standard', fontFamily: 'OldStandardTT-Regular' },
  { key: 'bellefair', name: 'Bellefair', fontFamily: 'Bellefair-Regular', sizeScale: 1.1 },
  { key: 'spartanLight', name: 'Spartan', fontFamily: 'LeagueSpartan-Light', sizeScale: 1.05 },
  { key: 'varela', name: 'Varela', fontFamily: 'VarelaRound_400Regular' },
];

export type CustomHeadingStyle = 'typed' | 'caps' | 'numbered' | 'underlined' | 'script' | 'silver' | 'pill' | 'heavyCaps'
  | 'statement' | 'letterhead' | 'signpost' | 'crossover' | 'flourish' | 'monogram' | 'coverStory';
export type CustomTop = 'centred' | 'ringed' | 'side' | 'bigName' | 'cover' | 'arch' | 'polaroid' | 'calm' | 'prism' | 'rose' | 'hibiscus' | 'filmstrip' | 'coverStory'
  | 'object' | 'chrome' | 'flourish' | 'monogram' | 'lookbook' | 'poster' | 'posy' | 'pure' | 'slate'
  | 'blur' | 'arc' | 'letterhead' | 'headline' | 'glaze';
export type CustomSurface = 'open' | 'cards' | 'outlined' | 'roundBoxes' | 'soft' | 'paper' | 'tabbed';
export type CustomPolicies = 'rows' | 'lines' | 'side' | 'boxes' | 'tiles' | 'discs' | 'notes' | 'open' | 'questions' | 'squareBoxes' | 'plush' | 'table' | 'dieCut' | 'colourTiles' | 'mintRows';
export type CustomServices = 'list' | 'numbered' | 'twoAcross' | 'wide' | 'spotlight' | 'arches' | 'pills' | 'menu' | 'cards' | 'works' | 'metal' | 'inkBoxes' | 'rows' | 'zigzag' | 'table' | 'deck' | 'letterBoard' | 'plans' | 'glam' | 'maison' | 'productCards' | 'mosaic' | 'fineArches' | 'wheel' | 'billboard' | 'boardRows' | 'taggedCards' | 'panelRows';
export type CustomPhotos = 'plain' | 'rounded' | 'stamps' | 'pinned' | 'pressed' | 'newsprint' | 'prints' | 'moodboard' | 'looks' | 'swipe' | 'taped' | 'paperClips';

/** One way a part of the page can look: what the provider sees, and the page switch it sets. */
export interface CustomPartOption<K extends string> {
  key: K;
  name: string;
  description: string;
}

// 2026-11-18 (owner: "the custom can be so much more … the current layout
// options are boring"): every part of a Custom page is its own pick, drawn by
// pieces the fixed page styles already have, so a Custom page can look like
// far more than six layouts. The six layouts are now looks to start from.

export const CUSTOM_TOPS: readonly CustomPartOption<CustomTop>[] = [
  { key: 'centred', name: 'Centred', description: 'Your logo, then your name' },
  { key: 'ringed', name: 'Ringed', description: 'Centred, your logo in a double ring' },
  { key: 'side', name: 'Side by Side', description: 'Your logo left, your name beside it' },
  { key: 'bigName', name: 'Big Name', description: 'Your name large, no logo' },
  { key: 'cover', name: 'Cover', description: 'Your name huge and low, a small logo' },
  { key: 'arch', name: 'Arch', description: 'Your name up top, an arched logo' },
  { key: 'polaroid', name: 'Polaroid', description: 'Your logo as a polaroid' },
  { key: 'calm', name: 'Calm', description: 'Your name spaced out over a ringed logo' },
  { key: 'prism', name: 'Prism', description: 'Angled colour planes round your logo and name' },
  { key: 'rose', name: 'Rose', description: 'Your name on a deep panel beside one of your photos' },
  // Owner, 2026-11-20: "add hibiscus and film strip heros to custom".
  { key: 'hibiscus', name: 'Hibiscus', description: 'Your name echoing behind two of your photos' },
  { key: 'filmstrip', name: 'Filmstrip', description: 'Two of your photos as numbered frames' },
  // Owner, 2026-11-29, from the hero ideas board (Aura was added beside it and removed the same day).
  { key: 'coverStory', name: 'Cover Story', description: 'Your name as a magazine masthead over one of your photos' },
  // Owner, 2026-12-01: "add object, chrome, flourish, monogram, lookbook,
  // poster, posy, pure, slate heros to custom". Each is that page style's own top.
  { key: 'object', name: 'Object', description: 'Your name enormous in condensed capitals' },
  { key: 'chrome', name: 'Chrome', description: 'Two of your photos as tilted polaroids, your name lit up under them' },
  { key: 'flourish', name: 'Flourish', description: 'Your name in a big script over a pen swash, three of your photos' },
  { key: 'monogram', name: 'Monogram', description: 'Your initials as a monogram, your name under it' },
  { key: 'lookbook', name: 'Lookbook', description: 'Four of your photos with your name on a plate' },
  { key: 'poster', name: 'Poster', description: 'Your name in bold two-tone capitals and a taped photo' },
  { key: 'posy', name: 'Posy', description: 'One of your photos beside your name' },
  { key: 'pure', name: 'Pure', description: 'Your logo beside your name, like an app' },
  { key: 'slate', name: 'Slate', description: 'A bold name over a fine accent line' },
  // Owner, 2026-12-10: Blur's, Arc's, Letterhead's and Headline's tops in
  // Custom, "the way it's designed, the surroundings": each that style's own top.
  { key: 'blur', name: 'Blur', description: 'Your name huge and blurred in your colour, sharp on top, on pale marble' },
  { key: 'arc', name: 'Arc', description: 'Your name huge in condensed capitals over a row of your photos, fine column lines' },
  { key: 'letterhead', name: 'Letterhead', description: 'Your monogram beside your name, like headed paper' },
  { key: 'headline', name: 'Headline', description: 'Your name as a headline, your photos drifting past' },
  // Owner, 2026-12-19: Glaze's top.
  { key: 'glaze', name: 'Glaze', description: 'Your name huge in a soft glossy type, a cut-out of you standing in front of it' },
];

export const CUSTOM_SURFACES: readonly CustomPartOption<CustomSurface>[] = [
  { key: 'open', name: 'Open', description: 'Straight on the page, fine lines between' },
  { key: 'cards', name: 'Cards', description: 'Flat solid cards' },
  { key: 'outlined', name: 'Outlined', description: 'Fine boxes, the title in the line' },
  { key: 'roundBoxes', name: 'Round Boxes', description: 'Dark outlines, big round corners' },
  { key: 'soft', name: 'Soft', description: 'Tinted cards, big round corners' },
  { key: 'paper', name: 'Paper', description: 'Cards lifted by a soft shadow' },
  // Owner, 2026-12-01: "add velvet section design to custom".
  { key: 'tabbed', name: 'Tabbed', description: 'Round boxes, the title set into the top line, left then right' },
];

export const CUSTOM_HEADING_STYLES: readonly CustomPartOption<CustomHeadingStyle>[] = [
  { key: 'typed', name: 'As Typed', description: 'Plain titles in your heading font' },
  { key: 'caps', name: 'Spaced Caps', description: 'Small, widely spaced capitals' },
  { key: 'numbered', name: 'Numbered', description: '01, 02, 03 before each title' },
  { key: 'underlined', name: 'Underlined', description: 'A short bar of your colour' },
  { key: 'script', name: 'Script Word', description: 'A handwritten word over each title' },
  // Owner, 2026-12-01: Sky Badge's titles, kept for Custom when that style was removed.
  { key: 'silver', name: 'Silver Caps', description: 'Engraved capitals in polished silver chrome' },
  // Owner, 2026-12-01: Velvet's titles.
  { key: 'pill', name: 'Pill Titles', description: 'In an outlined pill, light then bold capitals' },
  // Owner, 2026-12-02: "add collage heading to custom".
  { key: 'heavyCaps', name: 'Heavy Caps', description: 'Heavy wide capitals, centred, a fine line over some' },
  // Owner, 2026-12-10: the section titles of Statement, Letterhead, Signpost,
  // Crossover, Flourish, Monogram and Cover Story, each drawn as on that style.
  { key: 'statement', name: 'Statement', description: 'A heavy capital word with a big script word over it' },
  { key: 'letterhead', name: 'Letterhead', description: 'Spaced capitals on a soft band of your colour, numbered' },
  { key: 'signpost', name: 'Signpost', description: 'A heavy spaced word over big thin capitals' },
  { key: 'crossover', name: 'Crossover', description: 'Heavy capitals with a handwritten word in your colour through them' },
  { key: 'flourish', name: 'Flourish', description: 'A big handwritten title over a pen swash' },
  { key: 'monogram', name: 'Monogram', description: 'A handwritten title, set into the line on outlined sections' },
  { key: 'coverStory', name: 'Cover Story', description: 'A heavy serif title over a thick rule and a thin one' },
];

export const CUSTOM_POLICY_LAYOUTS: readonly CustomPartOption<CustomPolicies>[] = [
  { key: 'rows', name: 'Rows', description: 'An icon, the title and your policy' },
  { key: 'lines', name: 'Lines', description: 'Quiet rows between fine lines' },
  // Owner, 2026-12-01: it read as plain rows, not side by side, so it's now
  // two policies across, each under a small title (Lounge's columns).
  { key: 'side', name: 'Side by Side', description: 'Two across, a small title over each policy' },
  { key: 'boxes', name: 'Boxes', description: 'Two across, in outlined boxes' },
  { key: 'tiles', name: 'Tiles', description: 'Two across, tinted round tiles' },
  { key: 'discs', name: 'Icons', description: 'Two across, each icon in a circle' },
  { key: 'notes', name: 'Notes', description: 'Centred, in soft italics' },
  { key: 'open', name: 'Tap to Open', description: 'Just the titles until tapped' },
  // Owner, 2026-12-10: Arc's policies.
  { key: 'questions', name: 'Questions', description: 'Capitals with a + that opens each one, the first open' },
  // Owner, 2026-12-10: Glam's square service box, for the policies.
  { key: 'squareBoxes', name: 'Square Boxes', description: 'One under another, each in a square box outlined in your ink' },
  // Owner, 2026-12-19: Plush's policies, where its deposit sits.
  { key: 'plush', name: 'Boxed Cells', description: 'Three across in fine boxes, each icon in a small square of your colour' },
  // Owner, 2026-12-19: Mosaic's table, which carries on into your hours and contact.
  { key: 'table', name: 'Ruled Table', description: 'Your policies, hours and contact in tables three across, fine rules between' },
  // Owner, 2026-12-19: "its deposit section" (the Sticker mockup's policies, round five).
  { key: 'dieCut', name: 'Numbered Stickers', description: 'Two across on white die-cut stickers, each numbered in your colour' },
  // Owner, 2026-12-30: Brand board's and Teahouse's policies, kept for Custom
  // when those styles were removed.
  { key: 'colourTiles', name: 'Colour Tiles', description: 'Two across on tiles in five colours made from yours' },
  { key: 'mintRows', name: 'Mint Rows', description: 'Soft mint rows, each title in a column on the left' },
];

export const CUSTOM_SERVICE_LAYOUTS: readonly CustomPartOption<CustomServices>[] = [
  { key: 'list', name: 'With Photos', description: 'Each service with its photo' },
  { key: 'numbered', name: 'Numbered', description: '01, 02, 03 instead of photos' },
  // Owner, 2026-12-24: Linen's wheel, "I did like this previous look so add
  // in custom". Near the front so it shows without swiping.
  { key: 'wheel', name: 'Photo Wheel', description: 'Your photos on a wheel that turns, the service centred and still under it' },
  // Owner, 2026-11-20: the ways the page styles lay their services out.
  { key: 'twoAcross', name: 'Two Across', description: 'Photo tiles, two to a row' },
  { key: 'wide', name: 'Wide Photo', description: 'One across, a wide photo on top' },
  { key: 'spotlight', name: 'Spotlight', description: 'A row each, the photo round and the name in capitals' },
  { key: 'arches', name: 'Arches', description: 'Two across, each photo in an arch' },
  { key: 'pills', name: 'Pills', description: 'Each name in a pill of your colour' },
  { key: 'menu', name: 'Menu', description: 'A printed price list, no photos' },
  // Owner, 2026-12-01: the Insert Cards mockup's services, in Custom only.
  { key: 'cards', name: 'Cards', description: 'Each on a little thank-you card, tilted by hand' },
  // Owner, 2026-12-01: Exhibition's services, kept for Custom when that style was removed.
  { key: 'works', name: 'The Works', description: 'Two across, no photos: a number, the name in italics, a big price' },
  // Owner, 2026-12-01: Velvet's brushed-metal Book buttons.
  { key: 'metal', name: 'Metal Buttons', description: 'Each service with its photo, a brushed-metal Book' },
  // Owner, 2026-12-02: Collage's services.
  { key: 'inkBoxes', name: 'Colour Boxes', description: 'No photos: each in a round box of your colour, a square Book' },
  // Owner, 2026-12-04: "add backdrop service area to custom".
  { key: 'rows', name: 'Rows', description: 'Tall photo cards in rows that each scroll sideways, under your group tabs' },
  // Owner, 2026-12-10: picked from the new service layout mockups (7 and 9).
  { key: 'zigzag', name: 'Zigzag', description: 'A bigger photo each, swapping sides row by row' },
  { key: 'table', name: 'Table', description: 'No photos: the name, time and price in columns' },
  // Owner, 2026-12-13: "add 8 and 10 from service looks to custom" (the same mockups).
  { key: 'deck', name: 'Card Deck', description: 'One card at a time with its photo, the rest stacked behind' },
  { key: 'letterBoard', name: 'Letter Board', description: 'No photos: white capitals on a black board in a wooden frame' },
  // Owner, 2026-12-10: Arc's services.
  { key: 'plans', name: 'Price Plans', description: 'Side by side like price plans, a pill to book' },
  // Owner, 2026-12-10: Glam's services.
  { key: 'glam', name: 'Square Boxes', description: 'No photos: each in a square box outlined in your ink, a soft Book in your colour' },
  // Owner, 2026-12-11: "add its services section to custom" (Maison's).
  { key: 'maison', name: 'Shop Menu', description: 'A photo card for each group, then each service on a fine line with a square Book' },
  // Owner, 2026-12-19: the services of Glaze, Mosaic and After Dark.
  { key: 'productCards', name: 'Product Cards', description: 'White product cards that swipe under your group tabs, a round + to book' },
  { key: 'mosaic', name: 'Numbered Tiles', description: 'Two across, numbered, a small outlined Book' },
  { key: 'fineArches', name: 'Fine Arches', description: 'Two across in arches drawn as fine outlines, an underlined Book' },
  // Owner, 2026-12-29: "add the service section from billboard to custom".
  { key: 'billboard', name: 'Posters', description: 'Ink tabs for your groups, each service a poster: its name big, its photo, a square Book' },
  // Owner, 2026-12-30: the services of Brand board, Salon and Teahouse, kept
  // for Custom when those styles were removed.
  { key: 'boardRows', name: 'Board Rows', description: 'No photos: ruled rows in an outlined tile, each name in your font, an arrow to book' },
  { key: 'taggedCards', name: 'Tagged Cards', description: 'On a soft band: your first three as photo cards with coloured tags, the rest in rows' },
  { key: 'panelRows', name: 'Panel Rows', description: 'No photos: rows on a deep panel, the price in your colour to book' },
];

export const CUSTOM_PHOTO_LAYOUTS: readonly CustomPartOption<CustomPhotos>[] = [
  { key: 'plain', name: 'Plain', description: 'Your photos as they are' },
  { key: 'rounded', name: 'Rounded', description: 'Big round corners' },
  { key: 'stamps', name: 'Stamps', description: 'Each one a postage stamp' },
  { key: 'pinned', name: 'Pinned', description: 'Prints held by a clip' },
  { key: 'pressed', name: 'Pressed', description: 'Pressed into the page like a print' },
  { key: 'newsprint', name: 'Newsprint', description: 'A fine frame and a dot screen' },
  // Owner, 2026-12-01: the Insert Cards mockup's prints, in Custom only.
  { key: 'prints', name: 'Prints', description: 'Small white-bordered prints, tilted by hand' },
  // Owner, 2026-12-19: the portfolios of Glaze, Maison, Zebra and After Dark.
  { key: 'moodboard', name: 'Moodboard', description: 'Pinned up at angles round a note, a tagged photo booking its look' },
  { key: 'looks', name: 'Tall Looks', description: 'A row of tall photos to swipe, a tagged photo booking its look' },
  { key: 'swipe', name: 'Swipe Row', description: 'One row of tall photos to swipe' },
  { key: 'taped', name: 'Taped Prints', description: 'Two across as white-bordered prints held on by tape' },
  // Owner, 2026-12-19: from an Instagram post of hair close-ups, in Custom only.
  { key: 'paperClips', name: 'Paper Clips', description: 'Two across with space around them, each held by a silver paperclip' },
];

export type CustomPartKey = 'top' | 'surface' | 'headingStyle' | 'services' | 'photos' | 'policies';

/** Every part, in page order, with the name the provider sees and its choices. */
export const CUSTOM_PARTS: readonly { key: CustomPartKey; name: string; options: readonly CustomPartOption<string>[] }[] = [
  { key: 'top', name: 'Top', options: CUSTOM_TOPS },
  { key: 'surface', name: 'Sections', options: CUSTOM_SURFACES },
  { key: 'headingStyle', name: 'Headings', options: CUSTOM_HEADING_STYLES },
  { key: 'policies', name: 'Policies', options: CUSTOM_POLICY_LAYOUTS },
  { key: 'services', name: 'Services', options: CUSTOM_SERVICE_LAYOUTS },
  { key: 'photos', name: 'Photos', options: CUSTOM_PHOTO_LAYOUTS },
];

/** These picks with one part changed, if the value is one of that part's choices. */
export function withPart(choices: CustomChoices, part: CustomPartKey, value: string): CustomChoices {
  const config = CUSTOM_PARTS.find(p => p.key === part);
  if (!config?.options.some(o => o.key === value)) return choices;
  return { ...choices, [part]: value } as CustomChoices;
}

/** The parts a Custom page is made of, besides its fonts. */
export interface CustomParts {
  top: CustomTop;
  surface: CustomSurface;
  headingStyle: CustomHeadingStyle;
  policies: CustomPolicies;
  services: CustomServices;
  photos: CustomPhotos;
}

export interface CustomChoices extends CustomParts {
  /** The look they last started from; its parts fill in any part a saved value doesn't have. */
  layout: CustomLayout;
  heading: string;
  text: string;
}

/** The parts each starting look sets. */
export const LAYOUT_PARTS: Record<CustomLayout, CustomParts> = {
  plain: { top: 'centred', surface: 'open', headingStyle: 'typed', policies: 'lines', services: 'list', photos: 'plain' },
  cards: { top: 'side', surface: 'cards', headingStyle: 'typed', policies: 'rows', services: 'list', photos: 'plain' },
  bigName: { top: 'bigName', surface: 'open', headingStyle: 'typed', policies: 'side', services: 'list', photos: 'plain' },
  banner: { top: 'ringed', surface: 'outlined', headingStyle: 'typed', policies: 'boxes', services: 'list', photos: 'plain' },
  soft: { top: 'centred', surface: 'soft', headingStyle: 'typed', policies: 'tiles', services: 'list', photos: 'rounded' },
  bigBoxes: { top: 'bigName', surface: 'roundBoxes', headingStyle: 'typed', policies: 'boxes', services: 'list', photos: 'plain' },
};

export const DEFAULT_CUSTOM_CHOICES: CustomChoices = { layout: 'plain', heading: 'prata', text: 'jura', ...LAYOUT_PARTS.plain };

/** The look these parts make, if they make one. The heading style is left
 *  out: a look is the page's layout, and keeps whatever headings they chose. */
export function matchingLook(parts: CustomParts): CustomLayout | null {
  const found = CUSTOM_LAYOUTS.find(look => sameParts(LAYOUT_PARTS[look.key], { ...parts, headingStyle: LAYOUT_PARTS[look.key].headingStyle }));
  return found ? found.key : null;
}

function sameParts(a: CustomParts, b: CustomParts): boolean {
  return a.top === b.top && a.surface === b.surface && a.headingStyle === b.headingStyle
    && a.policies === b.policies && a.services === b.services && a.photos === b.photos;
}

/** Just the parts, from a whole set of picks. */
export function partsOf(choices: CustomChoices): CustomParts {
  const { top, surface, headingStyle, policies, services, photos } = choices;
  return { top, surface, headingStyle, policies, services, photos };
}

export type FontSetCollection = 'soft' | 'chic' | 'signed' | 'bold';

export const FONT_SET_COLLECTIONS: readonly { key: FontSetCollection; name: string }[] = [
  { key: 'soft', name: 'Soft & clean' },
  { key: 'chic', name: 'Classic & chic' },
  { key: 'signed', name: 'Signed' },
  { key: 'bold', name: 'Bold' },
];

export interface FontSet {
  key: string;
  name: string;
  collection: FontSetCollection;
  /** A Business Name Font key (constants/providerFonts). */
  nameFont: string;
  heading: string;
  text: string;
}

/** Three fonts that go together, so most providers pick once. */
export const FONT_SETS: readonly FontSet[] = [
  { key: 'clean', name: 'Clean', collection: 'soft', nameFont: 'josefin-sans', heading: 'tenor', text: 'jost' },
  { key: 'rounded', name: 'Rounded', collection: 'soft', nameFont: 'comfortaa', heading: 'fredoka', text: 'figtree' },
  { key: 'calm', name: 'Calm', collection: 'soft', nameFont: 'tenor-sans', heading: 'tenor', text: 'didact' },
  { key: 'friendly', name: 'Friendly', collection: 'soft', nameFont: 'varela-round', heading: 'youngSerif', text: 'varela' },
  { key: 'oldMoney', name: 'Old Money', collection: 'chic', nameFont: 'italiana', heading: 'prata', text: 'castoro' },
  { key: 'editorial', name: 'Editorial', collection: 'chic', nameFont: 'playfair-display', heading: 'instrument', text: 'hanken' },
  { key: 'gallery', name: 'Gallery', collection: 'chic', nameFont: 'default', heading: 'gilda', text: 'montserrat' },
  { key: 'couture', name: 'Couture', collection: 'chic', nameFont: 'italiana', heading: 'cinzel', text: 'oldStandard' },
  { key: 'timeless', name: 'Timeless', collection: 'chic', nameFont: 'playfair-display', heading: 'playfair', text: 'garamond' },
  { key: 'signed', name: 'Signed', collection: 'signed', nameFont: 'great-vibes', heading: 'tenor', text: 'figtree' },
  { key: 'scriptSerif', name: 'Script & Serif', collection: 'signed', nameFont: 'pinyon-script', heading: 'prata', text: 'josefin' },
  { key: 'sweet', name: 'Sweet', collection: 'signed', nameFont: 'sacramento', heading: 'josefin', text: 'jost' },
  { key: 'loveLetter', name: 'Love Letter', collection: 'signed', nameFont: 'pinyon-script', heading: 'bellefair', text: 'bellefair' },
  { key: 'poster', name: 'Poster', collection: 'bold', nameFont: 'bebas-neue', heading: 'montserrat', text: 'hanken' },
  { key: 'studio', name: 'Studio', collection: 'bold', nameFont: 'syne', heading: 'syne', text: 'hanken' },
  { key: 'deco', name: 'Deco', collection: 'bold', nameFont: 'limelight', heading: 'poiret', text: 'josefin' },
  { key: 'sport', name: 'Sport', collection: 'bold', nameFont: 'bebas-neue', heading: 'oswald', text: 'spartanLight' },
  { key: 'sharp', name: 'Sharp', collection: 'bold', nameFont: 'josefin-sans', heading: 'archivo', text: 'hanken' },
];

/** The set these three fonts make, if they make one. */
export function matchingFontSet(nameFont: string, heading: string, text: string): FontSet | null {
  return FONT_SETS.find(s => s.nameFont === nameFont && s.heading === heading && s.text === text) ?? null;
}

export function customHeadingFont(key: string | null | undefined): CustomFont {
  return CUSTOM_HEADING_FONTS.find(f => f.key === key) ?? CUSTOM_HEADING_FONTS[0]!;
}

export function customTextFont(key: string | null | undefined): CustomFont {
  return CUSTOM_TEXT_FONTS.find(f => f.key === key) ?? CUSTOM_TEXT_FONTS[0]!;
}

function isCustomLayout(value: string | undefined): value is CustomLayout {
  return CUSTOM_LAYOUTS.some(l => l.key === value);
}

function pick<K extends string>(options: readonly CustomPartOption<K>[], value: string | undefined, fallback: K): K {
  return options.find(o => o.key === value)?.key ?? fallback;
}

/** The heading style's one-letter code. '0' and '1' are what "as typed" and
 *  "spaced caps" were saved as before there were more. */
const HEADING_CODES: Record<CustomHeadingStyle, string> = {
  typed: '0', caps: '1', numbered: 'n', underlined: 'u', script: 's', silver: 'm', pill: 'p', heavyCaps: 'h',
  statement: 't', letterhead: 'l', signpost: 'g', crossover: 'x', flourish: 'f', monogram: 'o', coverStory: 'c',
};

/** The heading styles that are a page style's own titles, drawn by that
 *  style's heading (in its own type) rather than in the picked font. */
const STYLE_HEADINGS: Partial<Record<CustomHeadingStyle, PageHeading>> = {
  pill: 'velvetTab',          // Velvet
  heavyCaps: 'heavyCaps',     // Collage
  statement: 'statementPair', // Statement
  letterhead: 'galleryBand',  // Letterhead
  signpost: 'signpostPair',   // Signpost
  crossover: 'crossCaps',     // Crossover
  flourish: 'swashScript',    // Flourish
  monogram: 'scriptLegend',   // Monogram
  coverStory: 'mastRule',     // Cover Story
};

/**
 * "plain~prata~jura~0" while the parts are still the look's own (so a page
 * saved before parts existed reads back unchanged), then the six parts after
 * it once any of them is changed.
 */
export function encodeCustomChoices(choices: CustomChoices): string {
  const base = [choices.layout, choices.heading, choices.text, HEADING_CODES[choices.headingStyle]];
  const look = LAYOUT_PARTS[choices.layout];
  const own = { ...partsOf(choices), headingStyle: look.headingStyle };
  if (sameParts(own, look)) return base.join('~');
  return [...base, choices.top, choices.surface, choices.policies, choices.services, choices.photos].join('~');
}

export function parseCustomChoices(value: string | null | undefined): CustomChoices {
  if (!value) return DEFAULT_CUSTOM_CHOICES;
  const [layoutValue, heading, text, headingCode, top, surface, policies, services, photos] = value.split('~');
  const layout = isCustomLayout(layoutValue) ? layoutValue : DEFAULT_CUSTOM_CHOICES.layout;
  const look = LAYOUT_PARTS[layout];
  const headingStyle = (Object.keys(HEADING_CODES) as CustomHeadingStyle[]).find(k => HEADING_CODES[k] === headingCode) ?? look.headingStyle;
  return {
    layout,
    heading: CUSTOM_HEADING_FONTS.some(f => f.key === heading) ? heading! : DEFAULT_CUSTOM_CHOICES.heading,
    text: CUSTOM_TEXT_FONTS.some(f => f.key === text) ? text! : DEFAULT_CUSTOM_CHOICES.text,
    headingStyle,
    top: pick(CUSTOM_TOPS, top, look.top),
    surface: pick(CUSTOM_SURFACES, surface, look.surface),
    policies: pick(CUSTOM_POLICY_LAYOUTS, policies, look.policies),
    services: pick(CUSTOM_SERVICE_LAYOUTS, services, look.services),
    photos: pick(CUSTOM_PHOTO_LAYOUTS, photos, look.photos),
  };
}

const TOP_SWITCHES: Record<CustomTop, { hero: PageHero; logo: PageLogoFrame } & Partial<Pick<PageStyle, 'barePage' | 'pagePattern'>>> = {
  centred: { hero: 'stacked', logo: 'circle' },
  ringed: { hero: 'stacked', logo: 'doubleRing' },
  side: { hero: 'customLeft', logo: 'circle' },
  bigName: { hero: 'customBig', logo: 'circle' },
  cover: { hero: 'cover', logo: 'circle' },
  arch: { hero: 'masthead', logo: 'arch' },
  polaroid: { hero: 'poster', logo: 'polaroid' },
  calm: { hero: 'spa', logo: 'doubleRing' },
  prism: { hero: 'prismHeader', logo: 'sharp' },
  rose: { hero: 'roseCampaign', logo: 'rounded' },
  // Both draw the name in the Business Name Font once one is picked, as their page styles do.
  hibiscus: { hero: 'echoName', logo: 'rounded' },
  filmstrip: { hero: 'filmstripMark', logo: 'sharp' },
  // Cover Story's own cover (the page style's), so there's one magazine top, not two.
  coverStory: { hero: 'magCover', logo: 'circle' },
  // The page styles' own tops and logo frames. Like every Custom top they
  // draw the name in the Business Name Font once one is picked, and in the
  // style's own lettering until then (Slate's already takes it).
  object: { hero: 'objectTop', logo: 'circle' },
  chrome: { hero: 'chromeFrames', logo: 'circle' },
  flourish: { hero: 'flourishFrames', logo: 'circle' },
  monogram: { hero: 'monogram', logo: 'circle' },
  lookbook: { hero: 'lookGrid', logo: 'circle' },
  poster: { hero: 'posterCover', logo: 'circle' },
  posy: { hero: 'split', logo: 'circle' },
  pure: { hero: 'appHeader', logo: 'rounded' },
  slate: { hero: 'slateHeader', logo: 'rounded' },
  // Blur, Arc and Letterhead are drawn straight on the page with no content
  // area, Blur on its marble and Arc on its column lines, so they bring those
  // with them; Headline's top sits over the content area, as on Headline.
  blur: { hero: 'blurTop', logo: 'circle', barePage: true, pagePattern: 'marble' },
  arc: { hero: 'arcTop', logo: 'circle', barePage: true, pagePattern: 'columns' },
  letterhead: { hero: 'letterhead', logo: 'circle', barePage: true },
  headline: { hero: 'headlineTop', logo: 'circle' },
  // Glaze's top is drawn straight on the page, as on Glaze, its name in
  // Glaze's own glossy wordmark (the one top that doesn't take the name font).
  glaze: { hero: 'glazeTop', logo: 'circle', barePage: true },
};

const SURFACE_CARDS: Record<CustomSurface, PageCards> = {
  open: 'none', cards: 'flat', outlined: 'outline', roundBoxes: 'outlineRound', soft: 'soft', paper: 'paper', tabbed: 'velvetTab',
};

const POLICY_LAYOUTS: Record<CustomPolicies, PagePolicies> = {
  rows: 'rows', lines: 'hairline', side: 'loungeGrid', boxes: 'boxes', tiles: 'softTiles', discs: 'discTiles', notes: 'gentleNotes', open: 'accordion', questions: 'arcQuestions', squareBoxes: 'glamBoxes', plush: 'plushCells', table: 'mosaicTable', dieCut: 'dieCutNumbered', colourTiles: 'brandTiles', mintRows: 'teahouseRows',
};

/** The page switches each service layout sets: the layout, and the Book
 *  button the page style it comes from draws with it. */
const SERVICE_SWITCHES: Record<CustomServices, Partial<PageStyle>> = {
  list: {},
  numbered: { numberedServices: true },
  twoAcross: { serviceLayout: 'tiles' },          // Posy, Pinboard
  wide: { serviceLayout: 'photoCards' },          // Riviera
  spotlight: { serviceLayout: 'spotlight', buttonShape: 'arrowPill' }, // Hibiscus
  arches: { serviceLayout: 'archTiles', buttonShape: 'shopBox' },      // Storefront
  pills: { serviceLayout: 'pillMenu' },           // Poster
  menu: { serviceLayout: 'menu' },                // Muse, Typeblock
  cards: { serviceLayout: 'insertCards' },        // the Insert Cards mockup
  works: { serviceLayout: 'works', buttonShape: 'visit' }, // Exhibition (removed 2026-12-01)
  metal: { buttonShape: 'metalPill' },            // Velvet
  inkBoxes: { serviceLayout: 'inkRows', buttonShape: 'square' }, // Collage
  rows: { serviceLayout: 'backdropRows', buttonShape: 'outline' }, // Backdrop
  zigzag: { serviceLayout: 'zigzag', buttonShape: 'outline' },
  table: { serviceLayout: 'priceTable', buttonShape: 'textLink' },
  deck: { serviceLayout: 'deck' },
  letterBoard: { serviceLayout: 'letterBoard', buttonShape: 'textLink' },
  plans: { serviceLayout: 'arcPlans', buttonShape: 'arcPill' }, // Arc
  glam: { serviceLayout: 'glamRows', buttonShape: 'softBox' }, // Glam
  maison: { serviceLayout: 'maisonMenu', buttonShape: 'maisonBox' }, // Maison
  productCards: { serviceLayout: 'glazeRail', buttonShape: 'glazePlus' }, // Glaze
  mosaic: { serviceLayout: 'mosaicTiles', buttonShape: 'mosaicBox', numberedServices: true }, // Mosaic, numbered as there
  fineArches: { serviceLayout: 'afterDarkArches', buttonShape: 'afterDarkLine' }, // After Dark
  wheel: { serviceLayout: 'photoWheel' }, // Linen's wheel (#1439), kept for Custom
  billboard: { serviceLayout: 'billboardList', buttonShape: 'square' }, // Billboard, its ink tabs come with it
  boardRows: { serviceLayout: 'brandRows', buttonShape: 'brandArrow' }, // Brand board (removed 2026-12-30), in its outlined tile
  taggedCards: { serviceLayout: 'salonCards', buttonShape: 'outline' }, // Salon (removed 2026-12-30), on its band
  panelRows: { serviceLayout: 'teahouseRows', buttonShape: 'teahouseRow' }, // Teahouse (removed 2026-12-30), on its panel
};

const PHOTO_SWITCHES: Record<CustomPhotos, Partial<PageStyle>> = {
  plain: {},
  rounded: { roundedPhotos: true },
  stamps: { stampPhotos: true },
  pinned: { clippedPhotos: true },
  pressed: { plateMarkPhotos: true },
  newsprint: { halftonePhotos: true },
  prints: { photoLayout: 'cardPrints' },  // the Insert Cards mockup
  moodboard: { photoLayout: 'glazeBoard' }, // Glaze
  looks: { photoLayout: 'maisonLooks' },    // Maison
  swipe: { photoLayout: 'swipe' },          // Zebra
  taped: { photoLayout: 'taped' },          // After Dark, Poster
  paperClips: { photoLayout: 'paperClips' },
};

/** Tops that sit in the middle of the page, so the headings sit there with them on an open page. */
const CENTRED_TOPS: readonly CustomTop[] = ['centred', 'ringed', 'polaroid', 'calm'];

/** The Custom page style for these picks. */
export function customPageStyle(choices: CustomChoices): PageStyle {
  const heading = customHeadingFont(choices.heading);
  const text = customTextFont(choices.text);
  return {
    key: 'custom',
    name: 'Custom',
    description: 'Your own layout and fonts',
    // A page style's own titles (Velvet's pills, Collage's heavy caps,
    // Statement's and the rest) are drawn as on that style; every other
    // heading style draws the title in the picked font.
    heading: STYLE_HEADINGS[choices.headingStyle] ?? 'custom',
    ...TOP_SWITCHES[choices.top],
    cards: SURFACE_CARDS[choices.surface],
    policies: POLICY_LAYOUTS[choices.policies],
    ...PHOTO_SWITCHES[choices.photos],
    aboutInHero: false,
    heroPills: false,
    jumpBar: false,
    separateAboutAndPolicies: true,
    numberedServices: false,
    ...SERVICE_SWITCHES[choices.services],
    custom: {
      layout: choices.layout,
      headingFont: heading.fontFamily,
      headingScale: heading.sizeScale ?? 1,
      textFont: text.fontFamily,
      headingStyle: choices.headingStyle,
      centred: choices.headingStyle === 'script' || choices.headingStyle === 'silver'
        || (choices.surface === 'open' && CENTRED_TOPS.includes(choices.top)),
    },
  };
}
