import type { PageHero } from "../../../constants/pageStyles";

/** Where every page's top starts: clear of the status bar and the buttons on
 *  most phones, with a centred logo or name in the gap between them. */
export const HERO_TOP_PADDING = 100;

/** Where every page's top starts on the website, which has no status bar and
 *  no buttons over it (owner, 2026-12-19: "web doesn't have to start too low,
 *  they can go higher for all designs"). */
export const WEB_HERO_TOP_PADDING = 28;

/** How far under the back, bookmark and share buttons a top that reaches them starts. */
export const HERO_GAP_UNDER_BUTTONS = 16;

/** The tops with something right under the back button or the bookmark and
 *  share buttons at the usual 100pt: a photo, block or strip of colour that
 *  runs out to the sides, or words, a logo or a mark at the left or right
 *  edge. Measured on every style in the dev web preview at 430 wide
 *  (2026-12-09): anything that starts within 10pt of the buttons' bar and
 *  reaches under a button is here. Every other top opens on a logo or name
 *  centred between the buttons, or already sits lower, and moving those
 *  only left a gap (user, 2026-12-09: the Sheers, and Cover Story, which
 *  already sits low, came out too far down when every page moved). */
const TOPS_THAT_REACH_THE_BUTTONS: ReadonlySet<PageHero> = new Set<PageHero>([
  "blockName",        // Snapshot
  "split",            // Posy
  "colourBlock",      // Riviera
  "storefrontBanner", // Storefront
  "stripes",          // Stripes
  "portfolioFront",   // Portfolio
  "echoName",         // Hibiscus, and Custom's Hibiscus top
  "collage",          // Moodboard
  "hushFan",          // Hush
  "tallCapsule",      // Capsule
  "posterCover",      // Poster
  "lookGrid",         // Lookbook
  "mosaicTop",        // Collage
  "spotlightTop",     // Spotlight: its nav row runs out to the sides (user, 12-04)
  "backdropTop",      // Backdrop: its photo runs nearly to the sides
  "monogramBackdrop", // Monogram Rows: the same photo
  "rawGrid",          // Raw: what they do, at the left edge
  "plannerCover",     // Planner: what they do, at the left edge
  "objectTop",        // Object: its mark at the left edge
  "crossoverTop",     // Crossover: its thank-you line at the left edge
  "nameLine",         // Typeset and Serenade: the logo at the left edge
  "headlineTop",      // Custom's Headline top: the logo at the left edge
  "letterhead",       // Letterhead: the initial at the left edge
  "statementTop",     // Statement: the name at the left edge, very big
  "bentoTop",         // Bento: its photo and pill of links run out to the sides
  "arcTop",           // Arc: the name at the left edge, its pill of links at the right
  "blurTop",          // Blur: the sharp name at the left edge, the big word at the right
  "signpostTop",      // Signpost: its photo runs out to the sides
  "tonalTop",         // Tonal: its name card runs nearly to the sides
  "glazeTop",         // Glaze: its wordmark runs nearly to the sides
  "mosaicAbout",      // Mosaic: its photos run out to the sides
  "cocoaTorn",        // Cocoa: its photo runs out to the sides
  "bulletinTop",      // Bulletin: the name at the left edge, very big
  "reelTop",          // Reel: its strip of film at the right edge
  "afterDarkTop",     // After Dark: its photo runs out to the sides
  "parlourTop",       // Parlour: its panel runs nearly to the sides
  "salonTop",         // Salon: the name at the left edge, Book at the right
  "teahouseTop",      // Teahouse: its wide photo runs nearly to the sides
  "brandBoardTop",    // Brand board: its photo tile runs nearly to the sides
  "billboardTop",     // Billboard: its strips run out to the sides
  "zebraTop",         // Zebra: its print runs out to the sides
  "blushSlides",      // Blush: its block of colour runs out to the sides
]);

/**
 * How far down the screen the top of a provider's page starts.
 *
 * `headerBottom` is where the app's back, bookmark and share buttons end,
 * measured from the top of the screen; leave it out where nothing sits over
 * the page (the website, Branding's preview, the owner's own preview). On
 * the website (`onWebsite`) every top starts higher, as nothing is over it.
 * Only a top that reaches the buttons moves, and only by what the phone
 * needs, so a small-notch phone keeps the usual start.
 */
export function heroTopPadding(
  hero: PageHero,
  hasHeroPhotos: boolean,
  headerBottom: number | undefined,
  onWebsite = false,
): number {
  if (onWebsite) return WEB_HERO_TOP_PADDING;
  if (headerBottom === undefined) return HERO_TOP_PADDING;
  // Pinboard opens on its pins (full width, 12pt down) only when it has photos.
  const reaches = TOPS_THAT_REACH_THE_BUTTONS.has(hero) || (hero === "pinboardHeader" && hasHeroPhotos);
  if (!reaches) return HERO_TOP_PADDING;
  return Math.max(HERO_TOP_PADDING, headerBottom + HERO_GAP_UNDER_BUTTONS);
}
