/**
 * The words a provider can tag a service with, the template services that
 * come pre-tagged, and which category kind a category name belongs to.
 *
 * Moved out of InfoRegScreen so the quick service editor on My Services, the
 * "help clients find your services" review, and suggestServiceDetails() all
 * read the one list the full editor offers. Tags are what client Search
 * matches beyond a service's name (search_services_ranked scores them just
 * under the name), so a tag missing here is a search a client can't make.
 */

import type { ServiceTypeKey } from '../../constants/serviceTypes';
import { editDistance, normalizeTerm, tokenize } from '../../utils/fuzzyMatch';

/** services.service_type, or '' for not stated. The list lives in constants/serviceTypes. */
export type ServiceTypeValue = ServiceTypeKey | '';

// ─── Category kinds ──────────────────────────────────────────────────────────
// Every category a provider adds is tied to one of these "kinds". The kind is
// what drives the smart suggestions below (templates, tags, trend names), so a
// category named "Braids" or "Injectables" still gets HAIR / AESTHETICS help.
export type CategoryKind = 'HAIR' | 'NAILS' | 'LASHES' | 'BROWS' | 'MUA' | 'AESTHETICS' | 'OTHER';

export const CATEGORY_KINDS: CategoryKind[] = ['HAIR', 'NAILS', 'LASHES', 'BROWS', 'MUA', 'AESTHETICS', 'OTHER'];

// Keyword hints so free-text / imported category names still resolve to a kind.
const CATEGORY_KEYWORDS: Record<CategoryKind, string[]> = {
  HAIR:       ['hair', 'braid', 'loc', 'weave', 'wig', 'silk press', 'blow', 'cut', 'colour', 'color', 'balayage', 'extension', 'twist', 'cornrow'],
  NAILS:      ['nail', 'mani', 'pedi', 'acrylic', 'gel', 'biab', 'polish'],
  LASHES:     ['lash', 'extension set', 'lift'],
  BROWS:      ['brow', 'microblad', 'lamination', 'threading'],
  MUA:        ['makeup', 'make up', 'mua', 'glam', 'bridal face'],
  AESTHETICS: ['aesthetic', 'facial', 'skin', 'peel', 'filler', 'botox', 'injectable', 'needling', 'wax', 'laser', 'hifu', 'derma'],
  OTHER:      [],
};

// The word that names a kind outright. "Brow Lift" is brows even though "lift"
// is a lash word, so these are read before any other keyword.
const KIND_NAME_WORDS: Partial<Record<CategoryKind, string[]>> = {
  HAIR:   ['hair'],
  NAILS:  ['nail'],
  LASHES: ['lash'],
  BROWS:  ['brow'],
  MUA:    ['makeup', 'make up'],
};

// Words a kind also does, though on their own they usually mean another kind.
// They count only for the provider's own business: "Waxing" at a brow bar is
// brow waxing, at a salon it's body waxing (AESTHETICS 'wax').
const SHARED_KEYWORDS: Partial<Record<CategoryKind, string[]>> = {
  BROWS:      ['wax', 'tint', 'lift', 'shap', 'sculpt', 'henna'],
  LASHES:     ['tint', 'lamination'],
  AESTHETICS: ['tint'],
};

/**
 * Resolve a category name to a kind. In order: the kind itself ("BROWS") →
 * a word that names a kind ("Brow Lift") → a word the provider's own business
 * does ("Waxing" at a brow bar) → any keyword ("Waxing" elsewhere) → fallback.
 * `fallback` is the business's own kind (providers.service_category).
 */
export const inferCategoryKind = (name: string, fallback: string = 'OTHER'): CategoryKind => {
  const upper = (name || '').trim().toUpperCase();
  if ((CATEGORY_KINDS as string[]).includes(upper)) return upper as CategoryKind;
  const lower = (name || '').toLowerCase();
  const fb = (fallback || '').trim().toUpperCase();
  const business = (CATEGORY_KINDS as string[]).includes(fb) ? (fb as CategoryKind) : 'OTHER';
  const has = (keywords: string[] | undefined) => (keywords ?? []).some(kw => lower.includes(kw));

  for (const kind of CATEGORY_KINDS) {
    if (has(KIND_NAME_WORDS[kind])) return kind;
  }
  if (business !== 'OTHER' && (has(CATEGORY_KEYWORDS[business]) || has(SHARED_KEYWORDS[business]))) {
    return business;
  }
  for (const kind of CATEGORY_KINDS) {
    if (kind === 'OTHER') continue;
    if (has(CATEGORY_KEYWORDS[kind])) return kind;
  }
  return business;
};

// ─── Tag presets per context ─────────────────────────────────────────────────

// "Style / Vibe" — a shared core plus a few flavours that fit each kind.
export const STYLE_TAGS_BY_CATEGORY: Record<CategoryKind, string[]> = {
  HAIR:       ['natural', 'glam', 'sleek', 'lived-in', 'boho', 'edgy', 'classic', 'bold', 'romantic', 'textured', 'polished', 'undone', 'vintage', 'protective', 'low-maintenance', 'sleek-back', 'curly', 'natural-hair', 'french-girl', 'old-money'],
  NAILS:      ['natural', 'glam', 'minimalist', 'y2k', 'baddie', 'soft-girl', 'editorial', 'bold', 'chrome', 'french-inspired', 'grunge', 'coquette', 'clean-girl', 'quiet-luxury', 'cute', 'pastel', 'neutral', 'sparkly', 'abstract', '3d'],
  LASHES:     ['natural', 'glam', 'wispy', 'doll', 'baddie', 'dramatic', 'classic', 'bold', 'fluffy', 'cat-eye', 'anime', 'soft-glam', 'open-eye', 'squirrel', 'textured', 'everyday'],
  BROWS:      ['natural', 'fluffy', 'defined', 'soft-girl', 'bold', 'editorial', 'classic', 'feathered', 'sculpted', 'arched', 'minimal', 'brushed-up', 'soft-arch', 'straight', 'boyish'],
  MUA:        ['natural', 'glam', 'editorial', 'soft-girl', 'clean-girl', 'bridal', 'bold', 'dewy', 'matte', 'sun-kissed', 'vintage-glam', 'monochrome', 'full-glam', 'soft-glam', 'no-makeup', 'glowy', 'bronzed', 'long-lasting'],
  AESTHETICS: ['natural', 'glow-up', 'subtle', 'preventative', 'rejuvenating', 'clinical', 'natural-enhancement', 'restorative', 'youthful', 'refined', 'tweakment', 'medical-grade'],
  OTHER:      ['natural', 'glam', 'editorial', 'classic', 'minimalist', 'bold', 'modern', 'timeless'],
};

// "Best for (occasion)" — universal set, with a tailored list for aesthetics.
export const OCCASION_TAGS_DEFAULT = ['bridal', 'everyday', 'date-night', 'prom', 'photoshoot', 'festival', 'birthday', 'event', 'party', 'graduation', 'holiday', 'girls-night', 'anniversary', 'vacation',
  'bridesmaid', 'mother-of-the-bride', 'wedding-guest', 'engagement', 'nikah', 'mehndi', 'walima', 'traditional-wedding', 'hen-do', 'baby-shower', 'christening', 'eid', 'diwali', 'christmas-party', 'new-years-eve', 'gala', 'awards', 'headshots', 'content-shoot', 'interview', 'back-to-school', 'self-care'];
export const OCCASION_TAGS_BY_CATEGORY: Partial<Record<CategoryKind, string[]>> = {
  AESTHETICS: ['pre-wedding', 'event-prep', 'maintenance', 'glow-up', 'confidence-boost', 'anti-ageing', 'everyday', 'special-occasion', 'seasonal-refresh', 'first-treatment', 'holiday-prep', 'post-summer-repair', 'party-season'],
};

export const TECHNIQUE_TAGS_BY_CATEGORY: Record<CategoryKind, string[]> = {
  // The second line of each list is the words clients search with that the
  // first line didn't cover (search_events, 2026-10-25): a provider can't be
  // found for "wig install" or "pedicure" if no service can be tagged it.
  HAIR:       ['balayage', 'highlights', 'ombre', 'keratin', 'relaxer', 'braids', 'locs', 'twists', 'extensions', 'colour', 'foilyage', 'colour-correction', 'perm', 'silk-press', 'weave', 'toner',
               'haircut', 'trim', 'blow-dry', 'wig-install', 'frontal', 'closure', 'sew-in', 'knotless', 'box-braids', 'cornrows', 'faux-locs', 'retwist', 'ponytail', 'tape-ins', 'micro-rings', 'nano-rings', 'clip-ins', 'fade', 'beard', 'updo',
               'layers', 'pixie-cut', 'bob', 'fringe', 'wash-and-go', 'deep-conditioning', 'scalp-treatment', 'bond-repair', 'hair-treatment', 'barrel-twists', 'two-strand-twists', 'passion-twists', 'senegalese-twists', 'fulani-braids', 'goddess-braids', 'stitch-braids', 'feed-in-braids', 'french-curl-braids', 'starter-locs', 'loc-maintenance', 'interlocking', 'skin-fade', 'taper', 'line-up', 'beard-trim', 'buzz-cut', 'waves', 'quick-weave', 'u-part-wig', 'wig-customisation', 'curls', 'press-and-curl'],
  NAILS:      ['gel', 'acrylic', 'biab', 'nail-art', 'french', 'ombre', 'chrome', 'dip-powder', 'gel-x', 'polygel', 'encapsulated', 'hand-painted', '3d-art', 'cat-eye-gel',
               'manicure', 'pedicure', 'infill', 'press-ons', 'extensions', 'removal', 'almond', 'stiletto', 'coffin', 'square', 'oval', 'toes',
               'gel-polish', 'shellac', 'builder-gel', 'structured-gel', 'rubber-base', 'russian-manicure', 'japanese-gel', 'french-tip', 'squoval', 'ballerina', 'short-nails', 'long-nails', 'overlay', 'nail-repair', 'cuticle-care', 'freestyle', 'charms', 'airbrush-nails', 'medical-pedicure'],
  LASHES:     ['classic', 'hybrid', 'volume', 'mega-volume', 'lash-lift', 'lash-tint', 'russian', 'wispy', 'mink', 'faux-mink', 'colored-lashes', 'bottom-lashes',
               'lash-extensions', 'infill', 'removal', 'spikes', 'wet-look-lashes', 'strip-lashes',
               'cluster-lashes', 'yy-lashes', 'wispy-hybrid', 'wispy-volume', 'keratin-lash-lift', 'lash-lift-and-tint', 'lash-and-brow-combo', 'brown-lashes', 'lower-lashes'],
  BROWS:      ['microblading', 'powder-brow', 'combo-brow', 'lamination', 'tinting', 'hd-brows', 'threading', 'waxing', 'nano-brows', 'brow-mapping', 'henna-brows', 'wax-and-thread',
               'brow-shape', 'brow-tint', 'touch-up',
               'ombre-brows', 'brow-wax', 'brow-thread', 'tint-and-shape', 'brow-lamination-and-tint', 'brow-sculpt', 'semi-permanent', 'pmu', 'brow-bleach'],
  MUA:        ['airbrush', 'full-glam', 'editorial', 'natural', 'bridal', 'sfx', 'cut-crease', 'dewy', 'contour-and-highlight', 'strobing', 'baking', 'graphic-liner',
               'soft-glam', 'smokey-eye', 'bridal-trial', 'makeup-lesson', 'lashes-included', 'prom-makeup', 'party-makeup',
               'hd-makeup', 'skin-prep', 'lash-application', 'hair-and-makeup', 'asian-bridal', 'african-bridal', 'mature-skin', 'melanin-makeup', 'natural-glam', 'photoshoot-makeup', 'gele-tying'],
  AESTHETICS: ['microneedling', 'chemical-peel', 'dermaplaning', 'hifu', 'filler', 'botox', 'laser', 'hydrafacial', 'mesotherapy', 'prp', 'led-therapy', 'radiofrequency', 'cryotherapy', 'lymphatic-drainage',
               'anti-wrinkle', 'lip-filler', 'cheek-filler', 'skin-booster', 'fat-dissolving', 'thread-lift', 'facial', 'peel', 'massage', 'skin-consultation',
               'profhilo', 'polynucleotides', 'tear-trough', 'jawline-filler', 'chin-filler', 'non-surgical-rhinoplasty', 'lip-flip', 'masseter-botox', 'rf-microneedling', 'laser-hair-removal', 'ipl', 'carbon-peel', 'skin-tag-removal', 'b12-injection', 'vitamin-drip', 'acne-treatment', 'pigmentation', 'lip-dissolve',
               // A "Waxing" heading resolves here (CATEGORY_KEYWORDS 'wax'), not OTHER.
               'waxing', 'brazilian-wax', 'hollywood-wax', 'leg-wax', 'sugaring'],
  // Waxing, tanning, massage and the rest land here; without a list these
  // providers had no technique chips at all and their Techniques section hid.
  OTHER:      ['waxing', 'hot-wax', 'brazilian-wax', 'hollywood-wax', 'leg-wax', 'underarm-wax', 'sugaring', 'spray-tan', 'tanning', 'massage', 'deep-tissue', 'sports-massage', 'facial', 'body-treatment', 'teeth-whitening', 'ear-piercing', 'henna', 'semi-permanent-makeup'],
};

export const OUTCOME_TAGS_BY_CATEGORY: Record<CategoryKind, string[]> = {
  HAIR:       ['volume', 'length', 'shine', 'grey-coverage', 'protection', 'growth', 'smoothness', 'definition', 'texture', 'colour-vibrancy', 'repair', 'bounce', 'frizz-free', 'hydration', 'healthy-hair', 'edges', 'low-tension'],
  NAILS:      ['length', 'art', 'colour', 'strength', 'natural-look', 'durability', 'shine', 'flexibility', 'precision', 'growth', 'chip-free', 'soft-feet'],
  LASHES:     ['volume', 'length', 'definition', 'lift', 'curl', 'dramatic', 'natural-look', 'symmetry', 'longevity', 'mascara-free', 'lightweight'],
  BROWS:      ['definition', 'shape', 'fullness', 'natural', 'bold', 'arched', 'symmetry', 'longevity', 'precision', 'low-maintenance', 'fills-gaps'],
  MUA:        ['glow', 'coverage', 'definition', 'lifted', 'natural-look', 'dramatic', 'longevity', 'radiance', 'flawless-finish', 'camera-ready', 'sweat-proof', 'tear-proof', 'skin-like'],
  AESTHETICS: ['glow', 'firmness', 'smoothness', 'rejuvenation', 'definition', 'hydration', 'reduction', 'lifting', 'even-tone', 'collagen-boost', 'pore-refinement', 'radiance', 'clear-skin', 'fewer-lines', 'contour', 'volume'],
  OTHER:      ['results', 'enhancement', 'maintenance', 'confidence', 'refresh', 'smooth-skin', 'relaxation', 'glow', 'hair-free', 'pain-relief'],
};

// Viral / trend names clients actually search for — now per kind so a lash artist
// never sees "soap-brows" and a nail tech never sees "butterfly-lashes".
export const TREND_NAMES_BY_CATEGORY: Record<CategoryKind, string[]> = {
  HAIR:       ['butterfly-cut', 'money-piece', 'expensive-brunette', 'old-money', 'mob-wife', 'cherry-cola', 'copper', 'lived-in', 'curtain-bangs', 'jellyfish-cut', 'clean-girl-bun', 'wolf-cut', 'chocolate-cherry', 'buttery-blonde',
               'bixie', 'italian-bob', 'french-bob', 'boyfriend-bob', 'octopus-cut', 'hush-cut', 'bottleneck-bangs', '90s-blowout', 'bombshell-blowout', 'glass-hair', 'cowboy-copper', 'teddy-bear-blonde', 'mushroom-brown', 'strawberry-blonde', 'skunk-stripe', 'peekaboo', 'boho-knotless', 'french-curls', 'butterfly-locs', 'island-twists', 'sleek-ponytail', 'genie-ponytail', 'bubble-ponytail', 'scandi-hairline'],
  NAILS:      ['glazed-donut', 'blueberry-milk', 'cherry-cola', 'chrome', 'aura-nails', 'milky-white', 'strawberry-girl', 'velvet', 'lip-gloss', 'jelly-nails', 'cat-eye', 'french-tip-revival', 'mob-wife-nails',
               'micro-french', 'baby-boomer', 'chrome-french', 'mocha-mousse', 'butter-yellow', 'tortoiseshell', 'leopard-print', 'red-nail-theory', 'bubble-nails', 'blooming-gel', 'syrup-nails', 'pearl-nails', 'brown-french', 'coquette-bows', 'quiet-luxury-nails', 'duck-nails', '3d-chrome'],
  LASHES:     ['butterfly-lashes', 'manga-lashes', 'anime-lashes', 'wet-look', 'fox-eye', 'natural-classic', 'kim-k', 'angel-lashes', 'clean-girl-lashes', 'doll-eye', 'colored-tips',
               'wet-set', 'k-pop-lashes', 'mascara-look', 'eyeliner-effect', 'mermaid-lashes', 'squirrel-lashes', 'hybrid-wispy', 'kardashian'],
  BROWS:      ['soap-brows', 'brow-lamination', 'fluffy-brows', 'fox-brows', 'feathered', 'snatched-arch', 'nano-brows', 'skinny-brow-revival', 'laminated-and-tinted',
               'bleached-brows', 'boyish-brows', 'clean-girl-brows', 'brushed-up-brows', 'faux-freckles'],
  MUA:        ['clean-girl', 'latte-makeup', 'strawberry-girl', 'sunburn-blush', 'cold-girl', 'douyin', 'siren-eyes', 'glazed', 'tomato-girl', 'mob-wife-glam', 'espresso-makeup',
               'cloud-skin', 'boyfriend-blush', 'jelly-blush', 'blurred-lips', 'brownie-glazed-lips', '90s-lip', 'cherry-cola-lips', 'bronze-goddess', 'old-money-makeup', 'no-makeup-makeup', 'dolphin-skin', 'sunset-eyes'],
  AESTHETICS: ['glass-skin', 'baby-botox', 'russian-lips', 'lip-flip', 'skinboosters', 'glazed-donut-skin', 'snatched', 'fox-eye-lift', 'preventative-botox', 'liquid-facelift', 'tear-trough-filler',
               'polynucleotides', 'brotox', 'jawline-contouring', 'skin-cycling', 'k-beauty-facial', 'buccal-massage', 'face-sculpting', 'lip-hydration'],
  OTHER:      ['clean-girl', 'old-money', 'that-girl', 'quiet-luxury', 'coastal-grandma', 'mob-wife', 'glass-skin', 'sun-kissed-tan', 'bronzed-glow'],
};

// Pre-built service starting points offered the moment a provider taps "Add
// Service" — pre-fills name + duration so most services are two taps to save.
export interface ServiceTemplate {
  name: string;
  duration: string;
  serviceType?: ServiceTypeValue;
  description?: string;
  styleTags?: string[];
  techniqueTags?: string[];
  outcomeTags?: string[];
  occasionTags?: string[];
  trendNames?: string[];
  /** Always offered as a starting point, regardless of which specific
   *  subcategory is selected — e.g. a consultation. Not filtered out even
   *  when a subcategory's template list is otherwise narrowed. */
  generic?: boolean;
}
export const SERVICE_TEMPLATES_BY_CATEGORY: Record<CategoryKind, ServiceTemplate[]> = {
  HAIR: [
    { name: 'Consultation',          duration: '20 min', serviceType: 'consultation', description: 'A quick chat about what you want before booking in for the full service.', generic: true },
    { name: 'Cut & Blow Dry',        duration: '1 hr',      description: 'A fresh cut finished with a smooth, salon-quality blow dry.', styleTags: ['sleek'], techniqueTags: [], outcomeTags: ['shine', 'definition'] },
    { name: 'Blow Dry',              duration: '45 min',    description: 'Wash and blow dry for a bouncy, salon-fresh finish.', styleTags: ['sleek', 'glam'], outcomeTags: ['volume', 'shine'] },
    { name: 'Full Head Highlights',  duration: '3 hr',       description: 'Dimensional highlights all over for a lighter, sun-kissed look.', techniqueTags: ['highlights', 'colour'], outcomeTags: ['shine', 'definition'], trendNames: ['expensive-brunette', 'money-piece'] },
    { name: 'Balayage',              duration: '3 hr',       description: 'Hand-painted, low-maintenance colour that grows out beautifully.', techniqueTags: ['balayage', 'colour'], outcomeTags: ['shine', 'definition'], trendNames: ['lived-in', 'money-piece', 'expensive-brunette'] },
    { name: 'Root Tint',             duration: '1 hr 30',    description: 'Root touch-up to keep your colour looking fresh between full appointments.', techniqueTags: ['colour'], outcomeTags: ['grey-coverage', 'shine'] },
    { name: 'Toner / Gloss',         duration: '30 min',     description: 'A quick gloss to refresh tone and add mirror-like shine.', techniqueTags: ['colour'], outcomeTags: ['shine'] },
    { name: 'Keratin Treatment',     duration: '2 hr 30',    description: 'Smoothing treatment that cuts frizz and adds long-lasting shine.', techniqueTags: ['keratin'], outcomeTags: ['smoothness', 'shine', 'protection'] },
    { name: 'Knotless Braids',       duration: '5 hr',       description: 'Each braid starts with your own hair and extension hair is fed in as it goes, so there is no knot at the root. Flatter and lighter than box braids, with less pull on the scalp.', techniqueTags: ['knotless', 'braids'], outcomeTags: ['protection', 'low-tension', 'length'] },
    { name: 'Silk Press',            duration: '1 hr 30',    description: 'Natural hair washed, treated and blow-dried, then pressed straight in small sections with a flat iron. No chemicals, so your curls come back when you wash it.', techniqueTags: ['silk-press'], outcomeTags: ['shine', 'smoothness'] },
    { name: 'Wig Install',           duration: '2 hr',       description: 'Your hair braided down, then the wig fitted and secured, with the lace cut, tinted and laid to your hairline and the hair styled.', techniqueTags: ['wig-install'], outcomeTags: ['definition', 'volume'] },
    { name: 'Dry Cut',               duration: '30 min',     description: 'A precision cut with no wash or blow dry — quick shape-up between appointments.', outcomeTags: ['definition'] },
    { name: 'Half Head Highlights',  duration: '2 hr',       description: 'Highlights around the face and crown for a lighter look without going full head.', techniqueTags: ['highlights', 'colour'], outcomeTags: ['shine', 'definition'] },
    { name: 'Cornrows',              duration: '2 hr 30',    description: 'Braids worked close to the scalp, straight back or in a pattern you choose, on your own hair or with extension hair added.', techniqueTags: ['cornrows', 'braids'], outcomeTags: ['protection'] },
    { name: 'Deep Conditioning Treatment', duration: '45 min', description: 'Intensive moisture treatment to restore softness and strength to dry or damaged hair.', outcomeTags: ['smoothness', 'shine', 'growth'] },
    { name: "Men's Haircut",         duration: '30 min',     description: "A tailored men's cut, clippers or scissor work to your preferred style.", outcomeTags: ['definition'] },
    { name: 'Beard Trim',            duration: '20 min',     description: 'Shape and tidy for a sharp, well-defined beard line.', outcomeTags: ['definition'] },
    { name: 'Foilyage',              duration: '2 hr 30',    description: 'Foil-placed balayage for brighter, more blended dimension.', techniqueTags: ['foilyage', 'highlights'], outcomeTags: ['shine', 'colour-vibrancy'], trendNames: ['money-piece'] },
    { name: 'Colour Correction',     duration: '4 hr',       serviceType: 'restorative', description: 'Corrective colour work to fix tone, banding or previous colour gone wrong.', techniqueTags: ['colour-correction'], outcomeTags: ['colour-vibrancy', 'repair'] },
    { name: 'Perm',                  duration: '2 hr',       description: 'Chemical wave treatment for lasting curl or texture.', techniqueTags: ['perm'], outcomeTags: ['texture', 'bounce'] },
    { name: 'Weave Install',         duration: '3 hr',       description: 'Your hair cornrowed flat and wefts sewn onto the braids with a needle and thread, finished with a leave-out or a closure and blended in.', techniqueTags: ['sew-in', 'weave'], outcomeTags: ['length', 'volume'] },
    { name: 'Fringe / Bangs Trim',   duration: '15 min',     description: 'Quick shape-up to keep your fringe fresh between full cuts.', outcomeTags: ['definition'] },
    // Braids, locs, twists, wigs and extensions, one each, so a provider who
    // types the style's own name gets a description that says what it is.
    { name: 'Box Braids',            duration: '5 hr',       description: 'Square-parted braids with extension hair added at the root with a small knot, for a full, defined braid. Done in the size and length you choose.', techniqueTags: ['box-braids', 'braids'], outcomeTags: ['protection', 'length'] },
    { name: 'Boho Knotless Braids',  duration: '6 hr',       description: 'Knotless braids with curly pieces left loose along the length and at the ends, for a soft, undone look. The curls need moisturising to stay defined.', techniqueTags: ['knotless', 'braids'], styleTags: ['boho'], outcomeTags: ['protection', 'low-tension'], trendNames: ['boho-knotless'] },
    { name: 'Goddess Braids',        duration: '5 hr',       description: 'Braids finished with curly ends and a few curly pieces left out along the length. Softer than plain braids, with fewer curls than boho.', techniqueTags: ['goddess-braids', 'braids'], styleTags: ['boho'], outcomeTags: ['protection'] },
    { name: 'French Curl Braids',    duration: '5 hr',       description: 'Braids made with French curl hair, braided part of the way down and left in loose, bouncy curls to the ends.', techniqueTags: ['french-curl-braids', 'braids'], outcomeTags: ['protection', 'bounce'], trendNames: ['french-curls'] },
    { name: 'Fulani Braids',         duration: '4 hr',       description: 'Cornrows braided down the middle and towards the face, with individual braids at the back. Finished with beads, cuffs or rings if you want them.', techniqueTags: ['fulani-braids', 'cornrows', 'braids'], outcomeTags: ['protection'] },
    { name: 'Stitch Braids',         duration: '3 hr',       description: 'Feed-in cornrows with evenly spaced lines pressed into each braid as it goes, for a sharp, ladder-like finish. Straight back or in a design.', techniqueTags: ['stitch-braids', 'cornrows', 'braids'], outcomeTags: ['protection', 'definition'] },
    { name: 'Feed-in Braids',        duration: '2 hr 30',    description: 'Cornrows with extension hair fed in a little at a time, so each one starts slim at the hairline and builds to full. Straight back or in a pattern.', techniqueTags: ['feed-in-braids', 'cornrows', 'braids'], outcomeTags: ['protection', 'low-tension'] },
    { name: 'Lemonade Braids',       duration: '3 hr',       description: 'Feed-in cornrows braided across to one side, so they sweep over and fall down one shoulder.', techniqueTags: ['feed-in-braids', 'cornrows', 'braids'], outcomeTags: ['protection'] },
    { name: 'Micro Braids',          duration: '8 hr',       description: 'Very small braids for a fine, full look that styles almost like loose hair. They take longer to put in and to take out than larger braids.', techniqueTags: ['braids'], outcomeTags: ['protection', 'length'] },
    { name: 'Braided Ponytail',      duration: '2 hr 30',    description: 'Cornrows or a sleek base gathered into a high or low ponytail of braids, with extension hair for length.', techniqueTags: ['ponytail', 'braids'], outcomeTags: ['length', 'protection'] },
    { name: 'Crochet Braids',        duration: '2 hr',       description: 'Your hair cornrowed, then ready-made hair hooked through the cornrows with a crochet needle. Quicker than individual braids and easy to change.', techniqueTags: ['cornrows', 'extensions'], outcomeTags: ['protection', 'volume'] },
    { name: 'Braid Takedown',        duration: '1 hr 30',    description: 'Careful removal of braids, twists or faux locs, detangling as each one comes out.', outcomeTags: ['healthy-hair'] },
    { name: 'Starter Locs',          duration: '2 hr',       description: 'Locs started on your own natural hair with comb coils, two-strand twists or interlocking, depending on your hair\'s length and texture.', techniqueTags: ['starter-locs', 'locs'], outcomeTags: ['growth'] },
    { name: 'Loc Retwist',           duration: '1 hr 30',    description: 'New growth at the roots palm-rolled or twisted to keep your locs neat, then styled if you\'d like. Usually every 4 to 8 weeks.', techniqueTags: ['retwist', 'loc-maintenance', 'locs'], outcomeTags: ['definition'] },
    { name: 'Interlocking',          duration: '2 hr',       description: 'New growth locked by pulling the end of each loc back through the root with a tool. Holds longer between visits than a retwist and stands up well to washing.', techniqueTags: ['interlocking', 'loc-maintenance', 'locs'], outcomeTags: ['definition'] },
    { name: 'Loc Repair',            duration: '1 hr',       description: 'Thin or weak spots strengthened and broken locs reattached, so your locs stay even.', techniqueTags: ['loc-maintenance', 'locs'], outcomeTags: ['repair'] },
    { name: 'Loc Detox',             duration: '1 hr 30',    description: 'A deep soak that lifts build-up, product and lint from inside your locs, then a rinse and condition.', techniqueTags: ['loc-maintenance', 'locs'], outcomeTags: ['healthy-hair'] },
    { name: 'Microlocs',             duration: '8 hr',       description: 'Small, even locs started on a set parting grid. Very versatile to style, and need regular upkeep at the roots.', techniqueTags: ['starter-locs', 'interlocking', 'locs'], outcomeTags: ['growth', 'definition'] },
    { name: 'Instant Locs',          duration: '6 hr',       description: 'Locs made on your own hair in one sitting with a crochet hook, so they look mature from day one.', techniqueTags: ['starter-locs', 'locs'], outcomeTags: ['definition'] },
    { name: 'Loc Styling',           duration: '1 hr',       description: 'A style for your locs, such as an updo, barrel rolls, petals or a bun, after a retwist or on its own.', techniqueTags: ['locs', 'updo'], outcomeTags: ['definition'] },
    { name: 'Barrel Twists',         duration: '2 hr',       description: 'A style for existing locs: locs twisted together in pairs into thick, rope-like twists, usually in rows going back.', techniqueTags: ['barrel-twists', 'twists'], outcomeTags: ['definition'] },
    { name: 'Faux Locs',             duration: '5 hr',       description: 'Locs made with extension hair wrapped or crocheted over your own braided or twisted hair. The look of locs without the commitment.', techniqueTags: ['faux-locs', 'locs'], outcomeTags: ['protection', 'length'] },
    { name: 'Soft Locs',             duration: '5 hr',       description: 'Faux locs wrapped loosely in soft hair for a light, natural-looking finish that moves easily.', techniqueTags: ['faux-locs', 'locs'], outcomeTags: ['protection', 'texture'] },
    { name: 'Butterfly Locs',        duration: '4 hr',       description: 'Faux locs wrapped with small loops left along the length, for a distressed, textured look that sits light.', techniqueTags: ['faux-locs', 'locs'], styleTags: ['boho'], outcomeTags: ['protection', 'texture'], trendNames: ['butterfly-locs'] },
    { name: 'Goddess Locs',          duration: '5 hr',       description: 'Faux locs with curly ends and curly pieces left out along the length, for a softer, boho finish.', techniqueTags: ['faux-locs', 'locs'], styleTags: ['boho'], outcomeTags: ['protection', 'texture'] },
    { name: 'Two-Strand Twists',     duration: '3 hr',       description: 'Hair split into two sections and twisted around each other, on your natural hair or with extension hair added. Can be undone later for a twist-out.', techniqueTags: ['two-strand-twists', 'twists'], outcomeTags: ['protection', 'definition'] },
    { name: 'Passion Twists',        duration: '4 hr',       description: 'Twists made with water-wave hair for a soft, slightly undone, bohemian finish. Light to wear.', techniqueTags: ['passion-twists', 'twists'], styleTags: ['boho'], outcomeTags: ['protection', 'texture'] },
    { name: 'Senegalese Twists',     duration: '5 hr',       description: 'Sleek, rope-like twists made with smooth extension hair, twisted from root to tip.', techniqueTags: ['senegalese-twists', 'twists'], styleTags: ['sleek'], outcomeTags: ['protection', 'length'] },
    { name: 'Marley Twists',         duration: '4 hr',       description: 'Twists made with Marley hair, which has a kinky texture close to natural afro hair, for a fuller, natural-looking finish.', techniqueTags: ['twists'], outcomeTags: ['protection', 'volume'] },
    { name: 'Spring Twists',         duration: '3 hr',       description: 'Bouncy, coily twists made with spring twist hair. Quick to put in and light to wear.', techniqueTags: ['twists'], outcomeTags: ['protection', 'bounce'] },
    { name: 'Island Twists',         duration: '5 hr',       description: 'Small twists made with curly hair for a soft, textured, beachy finish.', techniqueTags: ['twists'], styleTags: ['boho'], outcomeTags: ['protection', 'texture'], trendNames: ['island-twists'] },
    { name: 'Mini Twists',           duration: '3 hr',       description: 'Small two-strand twists on your own natural hair, with no extensions.', techniqueTags: ['two-strand-twists', 'twists'], styleTags: ['natural-hair'], outcomeTags: ['protection', 'growth'] },
    { name: 'Flat Twists',           duration: '1 hr 30',    description: 'Two-strand twists laid flat to the scalp, like a cornrow but twisted. Worn as a style or set for a twist-out.', techniqueTags: ['twists'], outcomeTags: ['protection', 'definition'] },
    { name: 'Twist-Out',             duration: '2 hr',       description: 'Hair twisted while damp and left to set, then unravelled into soft, defined curls.', techniqueTags: ['twists', 'curls'], styleTags: ['natural-hair'], outcomeTags: ['definition', 'texture'] },
    { name: 'Wash & Go',             duration: '1 hr 30',    description: 'Hair washed and conditioned, then styling products worked through to define your natural curls before it\'s diffused or left to dry.', techniqueTags: ['wash-and-go', 'curls'], styleTags: ['natural-hair', 'curly'], outcomeTags: ['definition', 'hydration'] },
    { name: 'Relaxer Retouch',       duration: '2 hr',       description: 'Relaxer applied to the new growth only, with the hair relaxed before protected, then treated and styled.', techniqueTags: ['relaxer'], outcomeTags: ['smoothness'] },
    { name: 'Frontal Wig Install',   duration: '2 hr 30',    description: 'A lace frontal wig fitted ear to ear, with the lace tinted, cut and laid for a natural hairline. Your own hair is braided down underneath.', techniqueTags: ['frontal', 'wig-install'], outcomeTags: ['definition', 'volume'] },
    { name: 'Closure Wig Install',   duration: '2 hr',       description: 'A closure wig fitted with the parting on the lace closure, so your own hair stays braided underneath. Less upkeep than a frontal.', techniqueTags: ['closure', 'wig-install'], outcomeTags: ['definition', 'volume'] },
    { name: 'Glueless Wig Install',  duration: '1 hr 30',    description: 'A wig secured with a band, combs or clips instead of glue, so it\'s easy to take off at home.', techniqueTags: ['wig-install'], outcomeTags: ['edges', 'volume'] },
    { name: 'Wig Customisation',     duration: '1 hr 30',    description: 'Your wig made ready to wear: hairline plucked, knots bleached, lace tinted and the hair cut or styled.', techniqueTags: ['wig-customisation'], outcomeTags: ['definition'] },
    { name: 'Wig Revamp',            duration: '1 hr 30',    description: 'A worn wig brought back to life with a wash, deep condition, detangle and restyle.', techniqueTags: ['wig-customisation'], outcomeTags: ['shine', 'smoothness'] },
    { name: 'Quick Weave',           duration: '2 hr',       description: 'Wefts bonded onto a protective cap over your own hair instead of sewn in. Quicker to put in than a sew-in, and worn for a few weeks.', techniqueTags: ['quick-weave', 'weave'], outcomeTags: ['length', 'volume'] },
    { name: 'Tape-In Extensions',    duration: '1 hr 30',    description: 'Thin wefts with tape that sandwich small sections of your own hair. They sit flat, blend well and are moved up every 6 to 8 weeks.', techniqueTags: ['tape-ins', 'extensions'], outcomeTags: ['length', 'volume'] },
    { name: 'Micro Ring Extensions', duration: '3 hr',       description: 'Strands of extension hair fixed to small sections of your own with tiny rings, with no glue or heat. Refitted as your hair grows.', techniqueTags: ['micro-rings', 'extensions'], outcomeTags: ['length', 'volume'] },
    { name: 'Nano Ring Extensions',  duration: '4 hr',       description: 'Like micro rings, but with much smaller rings that sit close to the root and are hard to see, which suits finer hair.', techniqueTags: ['nano-rings', 'extensions'], outcomeTags: ['length', 'volume'] },
    { name: 'Keratin Bond Extensions', duration: '4 hr',     description: 'Pre-bonded strands fused to your own hair with heated keratin, for extensions that blend closely and last a few months.', techniqueTags: ['extensions'], outcomeTags: ['length', 'volume'] },
    { name: 'Clip-In Fitting',       duration: '1 hr',       description: 'Clip-in extensions colour-matched, cut and blended into your hair, and you\'re shown how to put them in yourself.', techniqueTags: ['clip-ins', 'extensions'], outcomeTags: ['length', 'volume'] },
    { name: 'Sleek Ponytail',        duration: '1 hr 30',    description: 'A slicked-back ponytail, high or low, with extension hair added for length and volume.', techniqueTags: ['ponytail'], styleTags: ['sleek'], outcomeTags: ['length', 'volume'], trendNames: ['sleek-ponytail'] },
  ],
  NAILS: [
    { name: 'Consultation',          duration: '15 min', serviceType: 'consultation', description: 'A quick chat about what you want before booking in for the full service.', generic: true },
    { name: 'Gel Manicure',          duration: '45 min',    description: 'Chip-resistant gel polish with shaping and cuticle care.', techniqueTags: ['gel'], outcomeTags: ['colour', 'durability'] },
    { name: 'BIAB Overlay',          duration: '1 hr',       description: 'Strengthening builder gel overlay for stronger, healthier natural nails.', techniqueTags: ['biab'], outcomeTags: ['strength', 'durability'] },
    { name: 'Acrylic Full Set',      duration: '1 hr 30',    description: 'Full set of acrylic extensions, shaped and finished to your choice of length.', techniqueTags: ['acrylic'], outcomeTags: ['length', 'durability'] },
    { name: 'Gel-X Extensions',      duration: '1 hr 30',    description: 'Lightweight, flexible gel-x tips for a natural-feeling extension.', techniqueTags: ['gel-x'], outcomeTags: ['length', 'natural-look'], trendNames: ['milky-white'] },
    { name: 'Infill',                duration: '1 hr',       description: 'Infill to keep your extensions neat as your natural nail grows through.', techniqueTags: ['acrylic', 'gel'], outcomeTags: ['durability'] },
    { name: 'Soak Off & Removal',    duration: '30 min',     description: 'Gentle removal of gel or acrylic with nail and cuticle care after.', outcomeTags: ['natural-look'] },
    { name: 'Gel Pedicure',          duration: '45 min',     description: 'Full pedicure with long-lasting gel polish and a relaxing soak.', techniqueTags: ['gel'], outcomeTags: ['colour', 'durability'] },
    { name: 'Nail Art (per nail)',   duration: '15 min',     description: 'Custom nail art add-on, priced per nail — hand-painted or with embellishments.', techniqueTags: ['nail-art'], outcomeTags: ['art', 'colour'], trendNames: ['chrome', 'aura-nails'] },
    { name: 'Classic Manicure',      duration: '30 min',     description: 'Shape, cuticle care and regular polish for a clean, natural finish.', outcomeTags: ['natural-look'] },
    { name: 'Classic Pedicure',      duration: '30 min',     description: 'Soak, shape and regular polish with a relaxing foot massage.', outcomeTags: ['natural-look'] },
    { name: 'French Tips',           duration: '45 min',     description: 'The timeless French manicure — clean white tips over a natural base.', techniqueTags: ['french'], outcomeTags: ['art', 'colour'] },
    { name: 'Dip Powder Set',        duration: '1 hr',       description: 'Durable dip powder colour, built up in layers for strength and shine.', techniqueTags: ['dip-powder'], outcomeTags: ['colour', 'durability'] },
    { name: 'Polygel Full Set',      duration: '1 hr 30',    description: 'Lightweight, flexible polygel extensions built up on tips or forms.', techniqueTags: ['polygel'], outcomeTags: ['length', 'flexibility'] },
    { name: 'Cat Eye Gel Manicure',  duration: '1 hr',       description: 'Magnetic cat-eye gel polish for a shimmering, dimensional finish.', techniqueTags: ['cat-eye-gel', 'gel'], outcomeTags: ['colour', 'shine'], trendNames: ['cat-eye'] },
    { name: '3D Nail Art (per nail)', duration: '20 min',    description: 'Sculpted 3D embellishments and charms, priced per nail.', techniqueTags: ['3d-art'], outcomeTags: ['art', 'precision'] },
    { name: 'Encapsulated Nail Art', duration: '1 hr 15',    description: 'Delicate design or foil sealed under a clear gel layer for lasting shine.', techniqueTags: ['encapsulated', 'nail-art'], outcomeTags: ['art', 'durability'] },
    { name: 'Nail Repair (per nail)', duration: '10 min',    description: 'Fixes a broken or lifted nail without a full new set.', outcomeTags: ['strength', 'durability'] },
  ],
  LASHES: [
    { name: 'Consultation',          duration: '15 min', serviceType: 'consultation', description: 'A quick chat about what you want before booking in for the full service.', generic: true },
    { name: 'Classic Full Set',      duration: '1 hr 30',    description: 'One extension per natural lash for a subtle, everyday enhancement.', techniqueTags: ['classic'], outcomeTags: ['length', 'definition'], trendNames: ['natural-classic'] },
    { name: 'Hybrid Full Set',       duration: '2 hr',       description: 'A mix of classic and volume fans for texture with added fullness.', techniqueTags: ['hybrid'], outcomeTags: ['volume', 'definition'] },
    { name: 'Volume Full Set',       duration: '2 hr 30',    description: 'Lightweight fans of fine lashes for a fuller, fluffier look.', techniqueTags: ['volume'], outcomeTags: ['volume', 'dramatic'], trendNames: ['wet-look'] },
    { name: 'Mega Volume',           duration: '2 hr 30',    description: 'Maximum density fans for a bold, glam lash look.', techniqueTags: ['mega-volume'], outcomeTags: ['volume', 'dramatic'], trendNames: ['kim-k'] },
    { name: 'Infill (2–3 weeks)',    duration: '1 hr',       description: 'Top-up on natural lash growth to keep your set full.', outcomeTags: ['volume'] },
    { name: 'Lash Lift & Tint',      duration: '1 hr',       description: 'Curls and tints your natural lashes for an extension-free lift.', techniqueTags: ['lash-lift', 'lash-tint'], outcomeTags: ['curl', 'definition'], trendNames: ['natural-classic'] },
    { name: 'Lash Removal',          duration: '30 min',     description: 'Safe, gentle removal of extensions without damaging natural lashes.' },
    { name: 'Wispy Lash Set',        duration: '2 hr',       description: 'Textured, spiky fans mixed through the set for a fluttery, wispy finish.', techniqueTags: ['wispy'], outcomeTags: ['definition', 'volume'] },
    { name: 'Russian Volume Set',    duration: '2 hr 30',    description: 'Handmade Russian fans for ultra-fluffy, full volume lashes.', techniqueTags: ['russian'], outcomeTags: ['volume', 'dramatic'] },
    { name: 'Lash Tint Only',        duration: '20 min',     description: 'Tints natural lashes darker — no extensions, just definition.', techniqueTags: ['lash-tint'], outcomeTags: ['definition'] },
    { name: 'Mink Full Set',         duration: '2 hr',       description: 'Ultra-soft mink lashes for a naturally glamorous, long-lasting set.', techniqueTags: ['mink'], outcomeTags: ['volume', 'longevity'] },
    { name: 'Faux Mink Full Set',    duration: '2 hr',       description: 'Cruelty-free faux mink lashes with a soft, natural-looking finish.', techniqueTags: ['faux-mink'], outcomeTags: ['volume', 'natural-look'] },
    { name: 'Colored Lash Set',      duration: '2 hr',       description: 'Coloured lash extensions mixed through the set for a fun pop of colour.', techniqueTags: ['colored-lashes'], outcomeTags: ['dramatic', 'definition'], trendNames: ['colored-tips'] },
    { name: 'Bottom Lash Set',       duration: '45 min',     description: 'Fine extensions on the lower lash line to frame the eyes.', techniqueTags: ['bottom-lashes'], outcomeTags: ['definition', 'symmetry'] },
  ],
  BROWS: [
    { name: 'Consultation',          duration: '15 min', serviceType: 'consultation', description: 'A quick chat about what you want before booking in for the full service.', generic: true },
    { name: 'Brow Wax & Tint',       duration: '30 min',    description: 'Shaping wax with tint to define and fill your natural brow.', techniqueTags: ['waxing', 'tinting'], outcomeTags: ['definition', 'shape'] },
    { name: 'Brow Lamination',       duration: '45 min',     description: 'Brushed-up, fluffy brows that hold their shape for weeks.', techniqueTags: ['lamination'], outcomeTags: ['fullness', 'shape'], trendNames: ['soap-brows', 'fluffy-brows'] },
    { name: 'HD Brows',              duration: '45 min',     description: 'Tailored shape using tint, wax and precision trimming for a defined finish.', techniqueTags: ['hd-brows'], outcomeTags: ['definition', 'arched'] },
    { name: 'Microblading',          duration: '2 hr',       serviceType: 'treatment', description: 'Semi-permanent hair-stroke tattoo for naturally fuller-looking brows.', techniqueTags: ['microblading'], outcomeTags: ['fullness', 'natural'] },
    { name: 'Powder / Ombré Brows',  duration: '2 hr',       serviceType: 'treatment', description: 'Soft, powdered semi-permanent makeup finish for defined, filled-in brows.', techniqueTags: ['powder-brow', 'combo-brow'], outcomeTags: ['definition', 'bold'], trendNames: ['snatched-arch'] },
    { name: 'Threading',             duration: '15 min',     description: 'Precise thread shaping for clean, natural brow lines.', techniqueTags: ['threading'], outcomeTags: ['shape', 'natural'] },
    { name: 'Brow Henna',            duration: '30 min',     description: 'Natural henna tint that stains both the hairs and the skin beneath for extra fullness.', techniqueTags: ['tinting'], outcomeTags: ['fullness', 'natural'] },
    { name: 'Combo Brows',           duration: '2 hr',       serviceType: 'treatment', description: 'Microblading strokes with shaded powder underneath for a soft, defined finish.', techniqueTags: ['combo-brow'], outcomeTags: ['definition', 'fullness'] },
    { name: 'Brow Mapping Consultation', duration: '20 min', serviceType: 'consultation', description: 'Measuring and mapping your ideal brow shape before a semi-permanent treatment.' },
    { name: 'Nano Brows',            duration: '2 hr',       serviceType: 'treatment', description: 'Ultra-fine hair-stroke semi-permanent brows for a crisp, natural finish.', techniqueTags: ['nano-brows'], outcomeTags: ['precision', 'fullness'], trendNames: ['nano-brows'] },
    { name: 'Wax & Thread Combo',    duration: '25 min',     description: 'Wax for the bulk of the shape, thread for precision around the brow line.', techniqueTags: ['wax-and-thread'], outcomeTags: ['shape', 'precision'] },
    { name: 'Brow Lamination & Tint', duration: '1 hr',      description: 'Lamination for hold plus a tint for fuller, longer-lasting definition.', techniqueTags: ['lamination', 'tinting'], outcomeTags: ['fullness', 'longevity'], trendNames: ['laminated-and-tinted'] },
  ],
  MUA: [
    { name: 'Consultation',          duration: '15 min', serviceType: 'consultation', description: 'A quick chat about what you want before booking in for the full service.', generic: true },
    { name: 'Full Glam',             duration: '1 hr',       description: 'Full-coverage glam makeup built for photos and a big night out.', styleTags: ['glam'], techniqueTags: ['full-glam'], outcomeTags: ['glow', 'coverage', 'dramatic'] },
    { name: 'Soft Glam',             duration: '1 hr',       description: 'Everyday-wearable glam with soft definition and a lit-from-within glow.', styleTags: ['soft-girl', 'glam'], outcomeTags: ['glow', 'natural-look'], trendNames: ['clean-girl', 'latte-makeup'] },
    { name: 'Bridal Makeup',         duration: '1 hr 30',    description: 'Long-wear bridal makeup designed to look flawless all day and in photos.', styleTags: ['bridal'], techniqueTags: ['bridal'], outcomeTags: ['longevity', 'glow'], occasionTags: ['bridal'] },
    { name: 'Bridal Trial',          duration: '1 hr 30',    description: 'Full trial run of your bridal look ahead of the big day.', styleTags: ['bridal'], techniqueTags: ['bridal'], occasionTags: ['bridal'] },
    { name: 'Everyday Makeup',       duration: '45 min',     description: 'Fresh, skin-like makeup that enhances your features without heavy coverage.', styleTags: ['natural', 'clean-girl'], techniqueTags: ['natural'], outcomeTags: ['natural-look', 'glow'], trendNames: ['clean-girl'] },
    { name: 'No-Makeup Makeup',      duration: '40 min',     description: 'Barely-there base and definition that looks like your skin, just better.', styleTags: ['natural'], techniqueTags: ['natural'], outcomeTags: ['natural-look', 'glow'] },
    { name: 'Natural Glam',          duration: '1 hr',       description: 'Natural-look glam that keeps definition soft without a full-coverage face.', styleTags: ['natural', 'glam'], techniqueTags: ['natural'], outcomeTags: ['glow', 'definition', 'natural-look'] },
    { name: 'Clean Girl Makeup',     duration: '45 min',     description: 'Skin-first, barely-there makeup with glossy lids and soft blush — the clean-girl look.', styleTags: ['clean-girl', 'natural'], techniqueTags: ['natural'], outcomeTags: ['glow', 'natural-look'], trendNames: ['clean-girl', 'latte-makeup'] },
    { name: 'Dewy / Glowy Glam',     duration: '1 hr',       description: 'Luminous, hydrated-looking base built for maximum glow without heavy powder.', styleTags: ['dewy', 'glam'], techniqueTags: ['dewy'], outcomeTags: ['glow', 'radiance'] },
    { name: 'Matte Glam',            duration: '1 hr',       description: 'Full-coverage matte base with softly defined eyes for a shine-free finish that lasts.', styleTags: ['matte', 'glam'], outcomeTags: ['coverage', 'longevity', 'definition'] },
    { name: 'Makeup Lesson',         duration: '2 hr',       description: 'One-to-one lesson to learn techniques tailored to your face and routine.', outcomeTags: ['definition'] },
    { name: 'Airbrush Makeup',       duration: '1 hr 15',    description: 'Lightweight, buildable airbrush foundation for flawless, long-wear coverage.', techniqueTags: ['airbrush'], outcomeTags: ['coverage', 'longevity'] },
    { name: 'Editorial / Photoshoot Makeup', duration: '1 hr 30', description: 'Bold, camera-ready looks designed for photography and editorial shoots.', techniqueTags: ['editorial'], outcomeTags: ['dramatic', 'definition'], occasionTags: ['photoshoot'] },
    { name: 'SFX Makeup',            duration: '2 hr',       description: 'Special-effects makeup for creative, theatrical or costume looks.', techniqueTags: ['sfx'], outcomeTags: ['dramatic'] },
    { name: 'Contour & Highlight Session', duration: '45 min', description: 'Sculpted contour and highlight for a defined, camera-ready glow.', techniqueTags: ['contour-and-highlight'], outcomeTags: ['definition', 'radiance'] },
    { name: 'Strobing Glow Makeup',  duration: '1 hr',       description: 'Dewy, light-reflecting strobing technique for a lit-from-within glow.', techniqueTags: ['strobing'], outcomeTags: ['glow', 'radiance'] },
    { name: 'Graphic Liner Look',    duration: '45 min',     description: 'Bold graphic eyeliner styling for a striking, editorial-ready eye.', techniqueTags: ['graphic-liner'], outcomeTags: ['dramatic', 'definition'] },
    { name: 'Baking & Setting Makeup', duration: '1 hr',     description: 'Baked, set-in-place base makeup built to last all day and photograph flawlessly.', techniqueTags: ['baking'], outcomeTags: ['flawless-finish', 'longevity'] },
  ],
  AESTHETICS: [
    { name: 'Skin Consultation',        duration: '30 min', serviceType: 'consultation', description: 'In-depth skin assessment and a personalised treatment plan.', generic: true },
    { name: 'Anti-Wrinkle (1 area)',    duration: '30 min', serviceType: 'treatment',    description: 'Targeted anti-wrinkle treatment for one area to soften fine lines.', techniqueTags: ['botox'], outcomeTags: ['smoothness'], trendNames: ['baby-botox'] },
    { name: 'Anti-Wrinkle (3 areas)',   duration: '45 min', serviceType: 'treatment',    description: 'Full upper-face anti-wrinkle treatment across three areas.', techniqueTags: ['botox'], outcomeTags: ['smoothness', 'rejuvenation'] },
    { name: 'Lip Filler (0.5ml)',       duration: '45 min', serviceType: 'enhancement',  description: 'Subtle lip enhancement for natural volume and hydration.', techniqueTags: ['filler'], outcomeTags: ['hydration', 'definition'], trendNames: ['lip-flip'] },
    { name: 'Lip Filler (1ml)',         duration: '1 hr',   serviceType: 'enhancement',  description: 'Fuller lip enhancement with balanced, natural-looking volume.', techniqueTags: ['filler'], outcomeTags: ['hydration', 'definition'], trendNames: ['russian-lips'] },
    { name: 'Cheek Filler',             duration: '45 min', serviceType: 'enhancement',  description: 'Contours and lifts the mid-face for a naturally sculpted look.', techniqueTags: ['filler'], outcomeTags: ['lifting', 'definition'], trendNames: ['snatched'] },
    { name: 'Chemical Peel',            duration: '45 min', serviceType: 'treatment',    description: 'Resurfacing peel to brighten tone and refine texture.', techniqueTags: ['chemical-peel'], outcomeTags: ['glow', 'smoothness'], trendNames: ['glass-skin'] },
    { name: 'Microneedling',            duration: '1 hr',   serviceType: 'treatment',    description: 'Collagen-boosting microneedling to improve texture and firmness.', techniqueTags: ['microneedling'], outcomeTags: ['firmness', 'rejuvenation'] },
    { name: 'HydraFacial',              duration: '1 hr',   serviceType: 'treatment',    description: 'Deep cleanse, exfoliation and hydration for an instant glow.', techniqueTags: ['hydrafacial'], outcomeTags: ['glow', 'hydration'], trendNames: ['glass-skin', 'glazed-donut-skin'] },
    { name: 'Dermaplaning',             duration: '45 min', serviceType: 'treatment',    description: 'Gentle exfoliation that removes peach fuzz for smoother, brighter skin.', techniqueTags: ['dermaplaning'], outcomeTags: ['smoothness', 'glow'] },
    { name: 'Skin Booster Treatment',   duration: '45 min', serviceType: 'treatment',    description: 'Micro-injections of hyaluronic acid to deeply hydrate and improve skin quality over a course of sessions.', techniqueTags: ['mesotherapy'], outcomeTags: ['hydration', 'glow'] },
    { name: 'Fat Dissolving Injections', duration: '30 min', serviceType: 'treatment',   description: 'Targeted injections to break down small pockets of stubborn fat.', techniqueTags: ['mesotherapy'], outcomeTags: ['reduction'] },
    { name: 'Thread Lift',              duration: '1 hr',   serviceType: 'treatment',    description: 'Dissolvable threads inserted to lift and tighten sagging skin without surgery.', outcomeTags: ['lifting', 'firmness'] },
    { name: 'HIFU Facial',              duration: '1 hr',   serviceType: 'treatment',    description: 'Ultrasound energy to lift and tighten deeper skin layers, non-invasively.', techniqueTags: ['hifu'], outcomeTags: ['lifting', 'firmness'] },
    { name: 'Laser Skin Treatment',     duration: '30 min', serviceType: 'treatment',    description: 'Laser resurfacing to even tone, reduce pigmentation and refine texture.', techniqueTags: ['laser'], outcomeTags: ['smoothness', 'rejuvenation'] },
    // LED Light Therapy, Radiofrequency, Cryotherapy and Lymphatic Drainage
    // each live under their own subcategory (see SUBCATEGORY_SUGGESTIONS_BY_CATEGORY
    // + SUBCATEGORY_SCOPE below) instead of a single flat entry here, so picking
    // that subcategory shows every type of that treatment, not just one option.
    { name: 'Red Light Therapy (Anti-Ageing)', duration: '30 min', serviceType: 'treatment', description: 'Red/near-infrared light to boost collagen and calm ageing skin.', techniqueTags: ['led-therapy'], outcomeTags: ['radiance', 'collagen-boost'] },
    { name: 'Blue Light Therapy (Acne)', duration: '30 min', serviceType: 'treatment', description: 'Blue light wavelengths to target acne-causing bacteria and even tone.', techniqueTags: ['led-therapy'], outcomeTags: ['even-tone', 'pore-refinement'] },
    { name: 'Combination LED Therapy',  duration: '45 min', serviceType: 'treatment',    description: 'Multi-wavelength LED protocol combining red and blue light for an all-round glow.', techniqueTags: ['led-therapy'], outcomeTags: ['radiance', 'even-tone'] },
    { name: 'Radiofrequency Face Tightening', duration: '45 min', serviceType: 'treatment', description: 'Heat energy to stimulate collagen and firm sagging facial skin.', techniqueTags: ['radiofrequency'], outcomeTags: ['firmness', 'collagen-boost'] },
    { name: 'Radiofrequency Body Contouring', duration: '1 hr', serviceType: 'treatment', description: 'Radiofrequency energy to tighten and contour looser body skin.', techniqueTags: ['radiofrequency'], outcomeTags: ['firmness', 'reduction'] },
    { name: 'Cryotherapy Facial',       duration: '30 min', serviceType: 'treatment',    description: 'Cooling facial treatment to de-puff, tighten pores and boost radiance.', techniqueTags: ['cryotherapy'], outcomeTags: ['radiance', 'pore-refinement'] },
    { name: 'Localised Cryotherapy (Fat Freezing)', duration: '45 min', serviceType: 'treatment', description: 'Targeted cooling to reduce stubborn fat pockets and firm the area.', techniqueTags: ['cryotherapy'], outcomeTags: ['reduction', 'firmness'] },
    { name: 'Facial Lymphatic Drainage Massage', duration: '45 min', serviceType: 'treatment', description: 'Gentle facial massage technique to reduce puffiness and support circulation.', techniqueTags: ['lymphatic-drainage'], outcomeTags: ['reduction', 'glow'] },
    { name: 'Full Body Lymphatic Drainage Massage', duration: '1 hr', serviceType: 'treatment', description: 'Full-body massage technique to ease fluid retention and support circulation.', techniqueTags: ['lymphatic-drainage'], outcomeTags: ['reduction', 'firmness'] },
  ],
  OTHER: [
    { name: 'Consultation',          duration: '30 min', serviceType: 'consultation', description: 'A chance to talk through what you are looking for before booking in.', generic: true },
    { name: 'Standard Appointment',  duration: '1 hr',    description: 'Standard appointment slot — details confirmed with your provider.' },
    { name: 'Group Session',         duration: '2 hr',    description: 'A session booked for a group — details confirmed with your provider.' },
    { name: 'Follow-up Appointment', duration: '30 min',  description: 'A shorter check-in or top-up following a previous appointment.' },
    { name: 'Trial / Sample Session', duration: '30 min', description: 'A low-commitment taster session before booking the full service.', outcomeTags: ['confidence'] },
    { name: 'Refresh / Top-up',      duration: '20 min',  description: 'A quick refresh between full appointments.', outcomeTags: ['refresh'] },
  ],
};

// ─── Suggestions ────────────────────────────────────────────────────────────
// A provider who picks a template gets its tags and description filled in. A
// provider who types their own name ("Volume spikes", "Slick French") used to
// get nothing — which is how 31 of 60 live services ended up with no tags at
// all (2026-10-25). suggestServiceDetails() reads the name and menu heading
// and offers what a template would have: tags (pre-ticked, so the provider
// only removes the wrong ones), who it's for, and the nearest template's
// description. It only ever suggests; the editors show everything it returns.

/** One of the choices under "Who's it for?". A service is for one or more
 *  (services.audiences), and a provider has to pick at least one. */
export type ServiceAudienceKey = 'women' | 'men' | 'they_them' | 'kids';

/** The order the choices are shown and stored in. */
export const SERVICE_AUDIENCE_KEYS: readonly ServiceAudienceKey[] = ['women', 'men', 'they_them', 'kids'];

/** What a service saved as "everyone" now reads as. Everyone was a choice
 *  until 2026-12-29 (owner: removed, every service saved with it gets all
 *  four); an older build on a phone can still send it, and the
 *  services_sync_audiences trigger turns it into the same list. */
const LEGACY_EVERYONE = 'everyone';

function isServiceAudienceKey(value: unknown): value is ServiceAudienceKey {
  return typeof value === 'string' && (SERVICE_AUDIENCE_KEYS as readonly string[]).includes(value);
}

/** A list in the shown order, without repeats or unknown values. */
export function normalizeAudiences(values: readonly unknown[] | null | undefined): ServiceAudienceKey[] {
  if ((values ?? []).includes(LEGACY_EVERYONE)) return [...SERVICE_AUDIENCE_KEYS];
  const known = new Set((values ?? []).filter(isServiceAudienceKey));
  return SERVICE_AUDIENCE_KEYS.filter(key => known.has(key));
}

/** Who a saved service is for. Reads services.audiences, falling back to the
 *  single services.audience a row saved before the list existed carries. */
export function audiencesOfRow(row: { audiences?: readonly string[] | null; audience?: string | null }): ServiceAudienceKey[] {
  if (row.audiences && row.audiences.length > 0) return normalizeAudiences(row.audiences);
  return normalizeAudiences(row.audience ? [row.audience] : []);
}

/** Tapping a "Who's it for?" chip: picks it, or unpicks it if it was picked. */
export function toggleAudience(current: readonly ServiceAudienceKey[], tapped: ServiceAudienceKey): ServiceAudienceKey[] {
  if (current.includes(tapped)) return current.filter(key => key !== tapped);
  return normalizeAudiences([...current, tapped]);
}

export interface ServiceTagGroups {
  styleTags: string[];
  techniqueTags: string[];
  outcomeTags: string[];
  occasionTags: string[];
  trendNames: string[];
}

export interface ServiceSuggestion extends ServiceTagGroups {
  /** Tags read only from the menu heading while the name gave tags of its
   *  own: offered unticked, since a heading can be a misfile ("Dermaplaning"
   *  under "Dermal Fillers"). When the name gives nothing, heading tags are
   *  in the main groups instead ("Pink princess" under "Soft Glam"). */
  alsoConsider: ServiceTagGroups;
  kind: CategoryKind;
  /** Who the name or heading says it's for; empty when neither says. */
  audiences: ServiceAudienceKey[];
  /** The nearest template's description, when the name matches one. */
  description: string | null;
  /** Up to three descriptions to offer, best first: the nearest template's,
   *  then templates sharing a word with the name, then a general line for the
   *  category. Empty until the service has a name. */
  descriptionIdeas: string[];
  templateName: string | null;
}

export const TAG_GROUP_KEYS: (keyof ServiceTagGroups)[] = [
  'techniqueTags', 'styleTags', 'outcomeTags', 'occasionTags', 'trendNames',
];

/** At most this many suggested tags per group, so a long name can't tick a
 *  whole row of chips the provider then has to untick. */
const MAX_SUGGESTED_PER_GROUP = 4;

// Words that say nothing about the service on their own.
const FILLER_WORDS = new Set(['and', 'the', 'a', 'an', 'of', 'per', 'with', 'only', 'or', 'for', 'my', 'your', 'x', 'no', 'service']);

// Words every service in a category shares. They prove nothing about WHICH
// template a name is: "Smokey Makeup" is not "No-Makeup Makeup".
const CATEGORY_WORDS = new Set(['makeup', 'nail', 'nails', 'hair', 'lash', 'lashes', 'brow', 'brows', 'treatment', 'treatments']);

// A provider's own word that names a tag without containing it.
const TAG_HINTS: { words: RegExp; kind: CategoryKind; group: keyof ServiceTagGroups; tag: string }[] = [
  { words: /\b(cut|cuts|chop|bob|pixie|pixi|layers?|layered)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'haircut' },
  { words: /\b(blow ?outs?|blow ?dry)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'blow-dry' },
  { words: /\b(wigs?|units?)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'wig-install' },
  { words: /\b(feet|foot|toes?)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'pedicure' },
  { words: /\b(hands?|mani)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'manicure' },
  { words: /\b(full set|extensions?)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'extensions' },
  { words: /\b(tape|tap) ?ins?\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'tape-ins' },
  { words: /\b(spikes?|spiky)\b/, kind: 'LASHES', group: 'styleTags', tag: 'wispy' },
  { words: /\b(fillers?|lips?)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'filler' },
  { words: /\b(anti ?wrinkle|wrinkles?)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'botox' },
  { words: /\b(smok(e|ey|y))\b/, kind: 'MUA', group: 'techniqueTags', tag: 'smokey-eye' },
  { words: /\b(glam)\b/, kind: 'MUA', group: 'styleTags', tag: 'glam' },
  // Added 2026-11-09 from live names that came back with no tags ("Wash & Go",
  // "Layered") and Search's own misses ("deep conditioning", "short french tip").
  { words: /\bwash (n |and )?go\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'wash-and-go' },
  { words: /\b(layers?|layered|layred)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'layers' },
  { words: /\b(pixie|pixi)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'pixie-cut' },
  { words: /\b(condition|conditioning|hydrating|hair mask)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'deep-conditioning' },
  { words: /\b(olaplex|k18|bond|bonds|plex)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'bond-repair' },
  { words: /\b(line ?up|shape ?up|edge ?up)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'line-up' },
  { words: /\b(skin fade|bald fade)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'skin-fade' },
  { words: /\b(frontal|closure|lace)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'wig-install' },
  { words: /\b(knotless|box braids?|fulani|goddess|stitch|cornrows?|feed ins?)\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'braids' },
  { words: /\b(barrel|two strand|passion|senegalese|kinky) twists?\b/, kind: 'HAIR', group: 'techniqueTags', tag: 'twists' },
  { words: /\b(shellac|gel polish|gel colour|gel color)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'gel-polish' },
  { words: /\b(builder|structured|structure|biab)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'builder-gel' },
  { words: /\b(freestyle|free style|design|designs)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'nail-art' },
  { words: /\b(short|shorties|natural length)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'short-nails' },
  { words: /\b(long|xl|xxl|extra long)\b/, kind: 'NAILS', group: 'techniqueTags', tag: 'long-nails' },
  { words: /\b(clusters?)\b/, kind: 'LASHES', group: 'techniqueTags', tag: 'cluster-lashes' },
  { words: /\b(lift)\b/, kind: 'LASHES', group: 'techniqueTags', tag: 'lash-lift' },
  { words: /\b(tint)\b/, kind: 'LASHES', group: 'techniqueTags', tag: 'lash-tint' },
  { words: /\b(refills?|top ?ups?|fill)\b/, kind: 'LASHES', group: 'techniqueTags', tag: 'infill' },
  { words: /\b(wax|waxing)\b/, kind: 'BROWS', group: 'techniqueTags', tag: 'waxing' },
  { words: /\b(thread|threaded)\b/, kind: 'BROWS', group: 'techniqueTags', tag: 'threading' },
  { words: /\b(lami|laminate|laminated)\b/, kind: 'BROWS', group: 'techniqueTags', tag: 'lamination' },
  { words: /\b(tint|tinted)\b/, kind: 'BROWS', group: 'techniqueTags', tag: 'tinting' },
  { words: /\b(ombre|powder|pmu|semi permanent)\b/, kind: 'BROWS', group: 'techniqueTags', tag: 'powder-brow' },
  { words: /\b(bride|brides|wedding)\b/, kind: 'MUA', group: 'occasionTags', tag: 'bridal' },
  { words: /\b(bridesmaids?)\b/, kind: 'MUA', group: 'occasionTags', tag: 'bridesmaid' },
  { words: /\b(photo ?shoots?|shoot|headshots?)\b/, kind: 'MUA', group: 'occasionTags', tag: 'photoshoot' },
  { words: /\b(nikkah|nikah|mehndi|mehendi|walima|asian bridal)\b/, kind: 'MUA', group: 'techniqueTags', tag: 'asian-bridal' },
  { words: /\b(gele)\b/, kind: 'MUA', group: 'techniqueTags', tag: 'gele-tying' },
  { words: /\b(no makeup|natural)\b/, kind: 'MUA', group: 'styleTags', tag: 'natural' },
  { words: /\b(jaw|jawline)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'jawline-filler' },
  { words: /\b(tear ?trough|under eye)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'tear-trough' },
  { words: /\b(hydra ?facial)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'hydrafacial' },
  { words: /\b(peels?)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'peel' },
  { words: /\b(profhilo|skin ?boosters?|seventy hyal)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'skin-booster' },
  { words: /\b(polys?|polynucleotides?|salmon)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'polynucleotides' },
  { words: /\b(wax|waxing|brazilian|hollywood)\b/, kind: 'AESTHETICS', group: 'techniqueTags', tag: 'waxing' },
  { words: /\b(wax|waxing|brazilian|hollywood)\b/, kind: 'OTHER', group: 'techniqueTags', tag: 'waxing' },
  { words: /\b(tan|tanning|spray tan)\b/, kind: 'OTHER', group: 'techniqueTags', tag: 'spray-tan' },
  { words: /\b(massage|massages)\b/, kind: 'OTHER', group: 'techniqueTags', tag: 'massage' },
];

// Tags that usually go with a technique, offered unticked when the name or
// heading gives that technique: knotless braids are a protective, low-tension
// style; a lash lift means no mascara. Only ever offered (alsoConsider), so a
// provider ticks what's true for them instead of unticking what isn't.
type RelatedGroups = Partial<Record<'styleTags' | 'outcomeTags' | 'occasionTags', string[]>>;
export const RELATED_TAGS_BY_CATEGORY: Partial<Record<CategoryKind, Record<string, RelatedGroups>>> = {
  HAIR: {
    'braids':             { styleTags: ['protective'], outcomeTags: ['protection'] },
    'knotless':           { styleTags: ['protective'], outcomeTags: ['low-tension', 'edges'] },
    'box-braids':         { styleTags: ['protective'], outcomeTags: ['protection', 'length'] },
    'cornrows':           { styleTags: ['protective', 'sleek-back'], outcomeTags: ['protection'] },
    'feed-in-braids':     { styleTags: ['protective', 'sleek-back'], outcomeTags: ['low-tension'] },
    'locs':               { styleTags: ['natural-hair', 'protective'], outcomeTags: ['growth'] },
    'faux-locs':          { styleTags: ['protective', 'boho'], outcomeTags: ['protection', 'length'] },
    'retwist':            { styleTags: ['natural-hair'], outcomeTags: ['definition', 'healthy-hair'] },
    'interlocking':       { styleTags: ['natural-hair', 'low-maintenance'], outcomeTags: ['definition'] },
    'twists':             { styleTags: ['protective'], outcomeTags: ['protection', 'definition'] },
    'passion-twists':     { styleTags: ['boho', 'protective'], outcomeTags: ['texture'] },
    'wig-install':        { styleTags: ['protective', 'glam'], outcomeTags: ['volume', 'edges'] },
    'frontal':            { styleTags: ['glam'], outcomeTags: ['definition'] },
    'sew-in':             { styleTags: ['protective'], outcomeTags: ['length', 'volume'] },
    'weave':              { styleTags: ['protective'], outcomeTags: ['length', 'volume'] },
    'extensions':         { outcomeTags: ['length', 'volume'] },
    'silk-press':         { styleTags: ['sleek', 'polished'], outcomeTags: ['shine', 'smoothness'] },
    'blow-dry':           { styleTags: ['polished', 'glam'], outcomeTags: ['volume', 'bounce'] },
    'balayage':           { styleTags: ['lived-in', 'low-maintenance'], outcomeTags: ['colour-vibrancy', 'shine'] },
    'highlights':         { styleTags: ['lived-in'], outcomeTags: ['colour-vibrancy', 'shine'] },
    'colour':             { outcomeTags: ['colour-vibrancy', 'grey-coverage'] },
    'keratin':            { styleTags: ['sleek', 'low-maintenance'], outcomeTags: ['frizz-free', 'smoothness'] },
    'wash-and-go':        { styleTags: ['curly', 'natural-hair'], outcomeTags: ['definition', 'hydration'] },
    'deep-conditioning':  { outcomeTags: ['hydration', 'healthy-hair', 'repair'] },
    'bond-repair':        { outcomeTags: ['repair', 'healthy-hair'] },
    'haircut':            { outcomeTags: ['definition', 'healthy-hair'] },
    'updo':               { styleTags: ['romantic', 'polished'], occasionTags: ['bridal', 'wedding-guest', 'prom'] },
  },
  NAILS: {
    'gel-polish':         { outcomeTags: ['chip-free', 'shine'] },
    'gel':                { outcomeTags: ['chip-free', 'shine'] },
    'biab':               { styleTags: ['natural', 'clean-girl'], outcomeTags: ['strength', 'growth'] },
    'builder-gel':        { styleTags: ['natural', 'clean-girl'], outcomeTags: ['strength', 'growth'] },
    'acrylic':            { outcomeTags: ['length', 'durability'] },
    'french':             { styleTags: ['french-inspired', 'minimalist'] },
    'french-tip':         { styleTags: ['french-inspired', 'minimalist'] },
    'chrome':             { styleTags: ['chrome'], outcomeTags: ['shine'] },
    'nail-art':           { styleTags: ['abstract', 'bold'], outcomeTags: ['art'] },
    'pedicure':           { outcomeTags: ['soft-feet'] },
    'russian-manicure':   { styleTags: ['clean-girl', 'quiet-luxury'], outcomeTags: ['precision'] },
  },
  LASHES: {
    'classic':            { styleTags: ['natural', 'everyday'], outcomeTags: ['natural-look', 'length'] },
    'hybrid':             { styleTags: ['textured', 'soft-glam'], outcomeTags: ['volume', 'definition'] },
    'volume':             { styleTags: ['fluffy', 'glam'], outcomeTags: ['volume', 'dramatic'] },
    'mega-volume':        { styleTags: ['dramatic', 'baddie'], outcomeTags: ['volume', 'dramatic'] },
    'wispy':              { styleTags: ['wispy', 'textured'], outcomeTags: ['definition'] },
    'lash-lift':          { styleTags: ['natural', 'open-eye'], outcomeTags: ['lift', 'curl', 'mascara-free'] },
    'lash-tint':          { outcomeTags: ['definition', 'mascara-free'] },
    'infill':             { outcomeTags: ['longevity'] },
  },
  BROWS: {
    'lamination':         { styleTags: ['fluffy', 'brushed-up'], outcomeTags: ['fullness', 'shape'] },
    'microblading':       { styleTags: ['natural', 'feathered'], outcomeTags: ['fills-gaps', 'longevity'] },
    'nano-brows':         { styleTags: ['natural', 'feathered'], outcomeTags: ['fills-gaps', 'precision'] },
    'powder-brow':        { styleTags: ['defined', 'bold'], outcomeTags: ['definition', 'longevity'] },
    'combo-brow':         { styleTags: ['defined'], outcomeTags: ['fills-gaps', 'definition'] },
    'threading':          { styleTags: ['defined', 'classic'], outcomeTags: ['precision', 'shape'] },
    'waxing':             { styleTags: ['defined'], outcomeTags: ['shape'] },
    'tinting':            { outcomeTags: ['definition', 'fullness'] },
    'hd-brows':           { styleTags: ['defined', 'sculpted'], outcomeTags: ['definition', 'shape'] },
  },
  MUA: {
    'bridal':             { styleTags: ['bridal'], outcomeTags: ['longevity', 'camera-ready', 'tear-proof'], occasionTags: ['bridal', 'engagement'] },
    'asian-bridal':       { outcomeTags: ['longevity', 'camera-ready'], occasionTags: ['nikah', 'mehndi', 'walima'] },
    'african-bridal':     { outcomeTags: ['longevity', 'camera-ready'], occasionTags: ['traditional-wedding', 'engagement'] },
    'gele-tying':         { occasionTags: ['traditional-wedding', 'party'] },
    'full-glam':          { styleTags: ['glam', 'full-glam'], outcomeTags: ['coverage', 'camera-ready'], occasionTags: ['party', 'birthday', 'prom'] },
    'soft-glam':          { styleTags: ['soft-glam'], outcomeTags: ['glow', 'skin-like'], occasionTags: ['date-night', 'wedding-guest'] },
    'natural':            { styleTags: ['natural', 'no-makeup'], outcomeTags: ['skin-like', 'natural-look'], occasionTags: ['everyday', 'headshots'] },
    'editorial':          { styleTags: ['editorial'], outcomeTags: ['camera-ready'], occasionTags: ['photoshoot', 'content-shoot'] },
    'airbrush':           { outcomeTags: ['flawless-finish', 'sweat-proof', 'longevity'] },
    'prom-makeup':        { occasionTags: ['prom', 'graduation'] },
  },
  AESTHETICS: {
    'botox':              { styleTags: ['subtle', 'preventative'], outcomeTags: ['fewer-lines', 'smoothness'] },
    'anti-wrinkle':       { styleTags: ['subtle', 'preventative'], outcomeTags: ['fewer-lines', 'smoothness'] },
    'filler':             { styleTags: ['subtle', 'natural-enhancement'], outcomeTags: ['volume', 'contour'] },
    'lip-filler':         { styleTags: ['subtle', 'natural-enhancement'], outcomeTags: ['volume', 'hydration'] },
    'hydrafacial':        { styleTags: ['glow-up'], outcomeTags: ['glow', 'hydration', 'clear-skin'], occasionTags: ['event-prep'] },
    'chemical-peel':      { styleTags: ['rejuvenating'], outcomeTags: ['even-tone', 'clear-skin'] },
    'peel':               { styleTags: ['rejuvenating'], outcomeTags: ['even-tone', 'clear-skin'] },
    'microneedling':      { styleTags: ['rejuvenating'], outcomeTags: ['collagen-boost', 'smoothness'] },
    'skin-booster':       { styleTags: ['glow-up'], outcomeTags: ['hydration', 'glow'] },
    'profhilo':           { styleTags: ['glow-up'], outcomeTags: ['hydration', 'glow'] },
    'dermaplaning':       { outcomeTags: ['smoothness', 'glow'], occasionTags: ['event-prep'] },
    'acne-treatment':     { outcomeTags: ['clear-skin', 'pore-refinement'] },
  },
};

/** At most this many related tags offered per group. */
const MAX_RELATED_PER_GROUP = 4;

const AUDIENCE_PATTERNS: { audience: ServiceAudienceKey; words: RegExp }[] = [
  { audience: 'men', words: /\b(men|mens|male|gents?|gentlemen|barber|beard|boys? cut)\b/ },
  { audience: 'kids', words: /\b(kids?|children|childrens|child|toddler|junior|teens?)\b/ },
  { audience: 'women', words: /\b(women|womens|ladies|female)\b/ },
  { audience: 'they_them', words: /\b(non ?binary|enby|they ?them|gender ?neutral|genderless)\b/ },
];

function words(text: string): string[] {
  return tokenize(text).filter(w => !FILLER_WORDS.has(w) && !/^\d/.test(w));
}

/** The same word, allowing a plural or -ing/-ed ending, or one typo in a word
 *  of 5+ letters. Stricter than the Search filter's matcher on purpose: a
 *  suggestion is a tag ticked FOR the provider, so "hair" must not count as
 *  "haircut" and "twist" must not count as "retwist". */
const WORD_ENDINGS = new Set(['s', 'es', 'd', 'ed', 'ing', 'er', 'ers']);

function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  if (short.length >= 4 && long.startsWith(short)) return WORD_ENDINGS.has(long.slice(short.length));
  return short.length >= 5 && editDistance(a, b) <= 1;
}

function hasWord(haystack: string[], word: string): boolean {
  return haystack.some(h => sameWord(h, word));
}

// A general line per category, offered when no template fits the name well.
// Describes the appointment, never a price or a charge.
const CATEGORY_DESCRIPTION_LINES: Record<CategoryKind, string> = {
  HAIR: 'Starts with a quick chat about the look you want, then the full service, finished and styled.',
  NAILS: 'Includes prep, shaping and cuticle care, finished with the colour or design you choose.',
  LASHES: 'Lashes matched to your eye shape and the look you want, with aftercare advice to help them last.',
  BROWS: 'Brows shaped to suit your face, with aftercare advice to keep them looking their best.',
  MUA: 'Skin prep and a full look matched to your occasion, built to last all day.',
  AESTHETICS: 'Starts with a consultation to check the treatment is right for you, with aftercare advice afterwards.',
  OTHER: 'An appointment tailored to what you need, with time to ask any questions first.',
};

const MAX_DESCRIPTION_IDEAS = 3;

function descriptionIdeasFor(kind: CategoryKind, nameWords: string[], nearest: ServiceTemplate | null): string[] {
  const ownWords = nameWords.filter(w => !CATEGORY_WORDS.has(w));
  if (ownWords.length === 0) return [];
  const ideas: string[] = [];
  if (nearest?.description) ideas.push(nearest.description);
  const related = (SERVICE_TEMPLATES_BY_CATEGORY[kind] ?? [])
    .filter(t => t !== nearest && t.description && !t.generic)
    .map(t => ({ t, shared: ownWords.filter(w => hasWord(words(t.name), w)).length }))
    .filter(r => r.shared > 0)
    .sort((a, b) => b.shared - a.shared);
  for (const { t } of related) if (!ideas.includes(t.description!)) ideas.push(t.description!);
  ideas.push(CATEGORY_DESCRIPTION_LINES[kind]);
  return ideas.slice(0, MAX_DESCRIPTION_IDEAS);
}

const optionsFor = (kind: CategoryKind) => ({
  techniqueTags: TECHNIQUE_TAGS_BY_CATEGORY[kind] ?? [],
  styleTags: STYLE_TAGS_BY_CATEGORY[kind] ?? [],
  outcomeTags: OUTCOME_TAGS_BY_CATEGORY[kind] ?? [],
  occasionTags: OCCASION_TAGS_BY_CATEGORY[kind] ?? OCCASION_TAGS_DEFAULT,
  trendNames: TREND_NAMES_BY_CATEGORY[kind] ?? [],
});

/** The template a service name is most plausibly a version of, or null.
 *  "Full set acrylic" → Acrylic Full Set; "Lip Fillers (2ml)" → Lip Filler
 *  (1ml). Needs most of the template's words AND most of the name's, and
 *  at least one word of the name itself. */
function nearestTemplate(kind: CategoryKind, nameWords: string[], headingWords: string[]): ServiceTemplate | null {
  let best: { template: ServiceTemplate; score: number } | null = null;
  for (const template of SERVICE_TEMPLATES_BY_CATEGORY[kind] ?? []) {
    const templateWords = [...new Set(words(template.name).filter(w => !CATEGORY_WORDS.has(w)))];
    const ownWords = nameWords.filter(w => !CATEGORY_WORDS.has(w));
    if (templateWords.length === 0 || ownWords.length === 0) continue;
    const shared = ownWords.filter(w => hasWord(templateWords, w)).length;
    // The name itself has to share a word: a "Consultation" under a "Bridal
    // Makeup" heading is not the Bridal Makeup template.
    if (shared === 0) continue;
    const covered = templateWords.filter(w => hasWord([...ownWords, ...headingWords], w)).length / templateWords.length;
    const nameCovered = shared / ownWords.length;
    // All of the template's words, or most of both sides with 2+ in common.
    // One shared word isn't enough: "Volume spikes" is not "Mega Volume".
    if (covered < 1 && !(covered >= 0.5 && nameCovered >= 0.5 && shared >= 2)) continue;
    const score = covered + nameCovered;
    if (!best || score > best.score) best = { template, score };
  }
  return best?.template ?? null;
}

/**
 * Tags, audience and a description to offer for a service, read from its name
 * and the menu heading it sits under. `fallbackKind` is the business-level
 * category (providers.service_category), used when the heading's own name
 * doesn't say ("French tips" is NAILS only because the business is).
 */
export function suggestServiceDetails(input: {
  name: string;
  categoryName: string;
  fallbackKind?: string | null | undefined;
}): ServiceSuggestion {
  const kind = inferCategoryKind(input.categoryName, input.fallbackKind ?? 'OTHER');
  const nameWords = words(input.name);
  const headingWords = words(input.categoryName);
  const plain = normalizeTerm(`${input.name} ${input.categoryName}`);

  const groups = emptyTagGroups();
  const alsoConsider = emptyTagGroups();
  let target = groups;
  // One tag in one group: "bridal" is a style, a technique AND an occasion
  // option, and ticking it three times is noise.
  const add = (group: keyof ServiceTagGroups, tag: string) => {
    if (TAG_GROUP_KEYS.some(g => groups[g].includes(tag) || alsoConsider[g].includes(tag))) return;
    if (target[group].length < MAX_SUGGESTED_PER_GROUP) target[group].push(tag);
  };
  const options = optionsFor(kind);
  const readWords = (from: string[], text: string) => {
    // 1. Any tag whose every word is there: "Slick French" → french, "Boho
    //    Braids" → braids + boho, "Butterfly cut" → butterfly-cut.
    for (const group of TAG_GROUP_KEYS) {
      for (const tag of options[group]) {
        const tagWords = tag.split('-').filter(Boolean);
        if (tagWords.length > 0 && tagWords.every(w => hasWord(from, w))) add(group, tag);
      }
    }
    // 2. Words that mean a tag without containing it ("Pixi Cut" → haircut).
    for (const hint of TAG_HINTS) {
      if (hint.kind === kind && hint.words.test(text)) add(hint.group, hint.tag);
    }
  };

  // The name first. The heading's tags are ticked only when the name gives
  // none: "Pink princess" under "Soft Glam" is soft glam, but "Dermaplaning"
  // under "Dermal Fillers" is not a filler, so there it's only offered.
  readWords(nameWords, normalizeTerm(input.name));
  const nameSaidSomething = !hasNoTags(groups);

  // 3. The nearest template's own tags and description.
  const template = nearestTemplate(kind, nameWords, headingWords);
  if (template) {
    for (const tag of template.techniqueTags ?? []) add('techniqueTags', tag);
    for (const tag of template.styleTags ?? []) add('styleTags', tag);
    for (const tag of template.outcomeTags ?? []) add('outcomeTags', tag);
    for (const tag of template.occasionTags ?? []) add('occasionTags', tag);
    for (const tag of template.trendNames ?? []) add('trendNames', tag);
  }

  if (nameSaidSomething) target = alsoConsider;
  readWords(headingWords, normalizeTerm(input.categoryName));

  // 4. What usually goes with the techniques found, offered unticked.
  const related = RELATED_TAGS_BY_CATEGORY[kind] ?? {};
  for (const technique of [...groups.techniqueTags, ...alsoConsider.techniqueTags]) {
    for (const [group, list] of Object.entries(related[technique] ?? {}) as [keyof RelatedGroups, string[]][]) {
      for (const tag of list) {
        if (TAG_GROUP_KEYS.some(g => groups[g].includes(tag) || alsoConsider[g].includes(tag))) continue;
        if (alsoConsider[group].length < MAX_RELATED_PER_GROUP) alsoConsider[group].push(tag);
      }
    }
  }

  const audiences = normalizeAudiences(AUDIENCE_PATTERNS.filter(a => a.words.test(plain)).map(a => a.audience));

  return {
    ...groups,
    alsoConsider,
    kind,
    audiences,
    description: template?.description ?? null,
    descriptionIdeas: descriptionIdeasFor(kind, nameWords, template),
    templateName: template?.name ?? null,
  };
}

export function emptyTagGroups(): ServiceTagGroups {
  return { styleTags: [], techniqueTags: [], outcomeTags: [], occasionTags: [], trendNames: [] };
}

/** True when a service carries no tag in any group. */
export function hasNoTags(service: Partial<Record<keyof ServiceTagGroups, string[] | null | undefined>>): boolean {
  return TAG_GROUP_KEYS.every(group => (service[group]?.length ?? 0) === 0);
}

// ─── Typed tags ─────────────────────────────────────────────────────────────

/** How a tag reads on a chip: "date-night" → "date night". Only the label
 *  changes; the stored form stays hyphenated like every preset. */
export function tagLabel(tag: string): string {
  return tag.replace(/-/g, ' ');
}

/** Most characters a typed tag keeps. Anything longer is a sentence, and
 *  sentences belong in the description. */
export const MAX_TAG_LENGTH = 30;

/** A typed tag in the form every preset is stored in: lower case, words joined
 *  by hyphens, no stray punctuation. So "Box Braids" is the same tag as the
 *  preset "box-braids" (ticking it rather than adding a near-copy), and Explore's
 *  exact tag matching sees one word, not two spellings of it. Accented Latin
 *  letters are kept; Search strips accents itself. */
export function normalizeTag(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[\s_/.,;:+|]+/g, '-')
    .replace(/[^-a-z0-9À-ɏ]/g, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_TAG_LENGTH)
    .replace(/-+$/, '');
}

/** What a provider typed into a tag box → the tags it means. Commas or new
 *  lines separate several ("box braids, knotless"); blanks and repeats drop. */
export function parseTypedTags(raw: string): string[] {
  const out: string[] = [];
  for (const part of raw.split(/[,\n]+/)) {
    const tag = normalizeTag(part);
    if (tag && !out.includes(tag)) out.push(tag);
  }
  return out;
}

// What providers type for a chip that's spelt another way.
const TYPED_TAG_SYNONYMS: Record<string, string> = {
  'bohemian': 'boho',
  'protective-style': 'protective',
  'protective-styles': 'protective',
  'slicked-back': 'sleek-back',
  'slick-back': 'sleek-back',
  'slick': 'sleek',
  'no-make-up': 'no-makeup',
  'natural-makeup': 'natural',
  'color': 'colour',
  'color-correction': 'colour-correction',
  'coloured-lashes': 'colored-lashes',
  'wedding': 'bridal',
  'bride': 'bridal',
  'brides': 'bridal',
  'wig-installation': 'wig-install',
  'sew-in-weave': 'sew-in',
  'retwists': 'retwist',
  're-twist': 'retwist',
  'loc-retwist': 'retwist',
  'shellac': 'gel-polish',
  'builder': 'builder-gel',
  'anti-wrinkle-injections': 'anti-wrinkle',
  'baby-botox': 'botox',
  'lip-fillers': 'lip-filler',
};

/** A typed tag as the chip it means, when one of `options` is that tag spelt
 *  differently ("box braid", "bohemian", "Slicked back"); otherwise as typed. */
export function matchTypedTag(tag: string, options: readonly string[]): string {
  if (options.includes(tag)) return tag;
  const synonym = TYPED_TAG_SYNONYMS[tag];
  if (synonym && options.includes(synonym)) return synonym;
  const typedWords = tag.split('-').filter(Boolean);
  const same = options.find(option => {
    const optionWords = option.split('-').filter(Boolean);
    return optionWords.length === typedWords.length && optionWords.every((w, i) => sameWord(w, typedWords[i]!));
  });
  return same ?? tag;
}

/** The chips a section shows, with what the name suggested first and every
 *  other option after in its usual order. Suggested tags that aren't one of
 *  the options (a template's tag under a narrowed heading) are kept. */
export function suggestedFirst(options: readonly string[], suggested: readonly string[]): string[] {
  const first = [...new Set(suggested)];
  return [...first, ...options.filter(option => !first.includes(option))];
}

/** Which section a typed tag belongs in for this kind of service: the group
 *  whose chips include it (after matching its spelling), or Style. */
export function placeTypedTag(raw: string, kind: CategoryKind): { group: keyof ServiceTagGroups; tag: string } {
  const options = optionsFor(kind);
  for (const group of ['techniqueTags', 'styleTags', 'outcomeTags', 'occasionTags', 'trendNames'] as const) {
    const tag = matchTypedTag(raw, options[group]);
    if (options[group].includes(tag)) return { group, tag };
  }
  return { group: 'styleTags', tag: raw };
}

/** Every tag in `extra` not already in `base`, group by group. */
export function mergeTagGroups(base: ServiceTagGroups, extra: ServiceTagGroups): ServiceTagGroups {
  const out = { ...base };
  for (const group of TAG_GROUP_KEYS) {
    out[group] = [...base[group], ...extra[group].filter(t => !base[group].includes(t))];
  }
  return out;
}

// ─── Description quality ────────────────────────────────────────────────────

export type DescriptionProblem = 'missing' | 'too-short' | 'repeats-name' | 'looks-like-typing' | null;

/** Shorter than this reads as a label, not a description ("Any colour"). */
export const MIN_DESCRIPTION_LENGTH = 20;

const VOWELS = /[aeiouy]/;

/** A word nobody typed on purpose: 8+ letters with 5+ consonants in a row, or
 *  barely any vowels ("Atzgzgkstkk…", "uyfujmklvjmlkjv"). Real words max out
 *  around four ("lengths", "strengthening"). */
function isKeyboardMash(word: string): boolean {
  if (word.length < 8 || /\d/.test(word)) return false;
  let run = 0;
  let longest = 0;
  let vowels = 0;
  for (const ch of word) {
    if (VOWELS.test(ch)) { vowels++; run = 0; } else { run++; longest = Math.max(longest, run); }
  }
  return longest >= 5 || vowels / word.length < 0.2;
}

/**
 * What, if anything, stops a description doing its job: telling a client what
 * they're booking, and giving Search words beyond the name. Null = fine.
 */
export function descriptionProblem(description: string | null | undefined, name: string): DescriptionProblem {
  const text = (description ?? '').trim();
  if (!text) return 'missing';
  if (tokenize(text).some(isKeyboardMash)) return 'looks-like-typing';
  const nameWords = words(name);
  const descWords = words(text);
  if (descWords.length > 0 && descWords.every(w => hasWord(nameWords, w))) return 'repeats-name';
  if (text.length < MIN_DESCRIPTION_LENGTH) return 'too-short';
  return null;
}

/** What to tell the provider, per problem. Written for the provider, not as
 *  an error code: these show inline under the description field. */
export const DESCRIPTION_PROBLEM_COPY: Record<Exclude<DescriptionProblem, null>, string> = {
  'missing': 'Add a short description. It’s what clients read before booking, and what Search reads too.',
  'too-short': 'Say a little more in the description — a sentence about what’s included.',
  'repeats-name': 'The description only repeats the name. Say what’s included or what to expect.',
  'looks-like-typing': 'The description looks like stray typing. Write a sentence about what’s included.',
};
