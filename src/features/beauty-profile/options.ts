// src/features/beauty-profile/options.ts
//
// The Beauty Profile's chip vocabularies. Moved verbatim out of
// BeautyProfileScreen.tsx when it was split; the values are what's stored in
// the users row, so changing a string here changes what providers read.
//
// Skin concerns and treatment history end in 'None' — the same value sign-up
// stores — because both are required (utils/beautyProfileTodo.ts): without it
// a client with nothing to declare couldn't finish the profile honestly.

import type { Gender } from '../../types/beautyProfile';
import type { TranslationKey } from '../../i18n/types';
import { hairTypeLabel, hasHairFamily } from '../../constants/hairTypes';
import { skinToneLabel } from '../../constants/skinTones';

// Scalp, treatment history and skin concerns were widened 2026-11-17 so the
// answers can follow the client's hair and skin (tailoredOptions.ts): a 4C
// client gets the scalp, edge and protective-style answers that fit them.
export const SCALP_CONDITIONS = [
  'Healthy', 'Dry', 'Oily', 'Sensitive', 'Flaky', 'Itchy', 'Product build-up', 'Thinning edges', 'Tension from styles',
  // Added 2026-11-18 (owner: "add more to all the sections").
  'Dandruff', 'Shedding / hair loss', 'Tender / sore',
];
// Porosity, thickness, undertone, eye shape and lash curl were added
// 2026-11-27 (owner: "add things like lash map … low porosity, high porosity"),
// from what people search on Pinterest about themselves: "low porosity hair",
// "hair porosity test", "fine hair", "skin undertone", "lash map for hooded
// eyes", "lash curl types". Single picks, except eye shape. 'Not sure' is a
// real answer where a provider can check it at the appointment.
export const HAIR_POROSITY    = ['Low porosity', 'Medium porosity', 'High porosity', 'Not sure'];
export const HAIR_THICKNESS   = ['Fine', 'Medium', 'Thick / coarse'];
// Hair goals. The first six are the originals; the rest were added
// 2026-11-09 so the profile can tell, say, a 4C client who wants length
// retention and protective styles from someone after volume and highlights
// (suitedIdeas.ts reads them). Shown in an order that fits the client's hair
// type, see hairGoalsFor.
export const HAIR_GOALS       = [
  'Length retention', 'Volume', 'Colour / highlights', 'Moisture', 'Definition', 'Protective styling',
  'Healthy ends', 'Silk press / sleek looks', 'Heat-free styling', 'Growing out a relaxer',
  'Starting or keeping locs', 'Low-maintenance styles', 'Frizz control', 'Shine & gloss', 'Scalp care',
  // Added 2026-11-18.
  'Repairing damage', 'Covering or blending greys', 'Going lighter', 'Thicker-looking hair', 'Growing out colour',
];

/** Goals that lead for coily and curly hair. */
const TEXTURED_GOALS_FIRST = [
  'Length retention', 'Moisture', 'Protective styling', 'Healthy ends', 'Definition',
  'Silk press / sleek looks', 'Heat-free styling', 'Growing out a relaxer', 'Starting or keeping locs',
  'Low-maintenance styles', 'Scalp care',
];
/** Goals that lead for straight and wavy hair. */
const SMOOTH_GOALS_FIRST = [
  'Volume', 'Colour / highlights', 'Shine & gloss', 'Frizz control', 'Healthy ends',
  'Low-maintenance styles', 'Definition', 'Moisture',
];

/**
 * Every hair goal, with the ones that usually fit this hair type first. Nothing
 * is hidden: anyone can pick any goal, it's only the order that changes.
 */
export function hairGoalsFor(hairTypes: readonly string[]): string[] {
  const textured = hasHairFamily(hairTypes, 'Curly') || hasHairFamily(hairTypes, 'Coily');
  const smooth = !textured && (hasHairFamily(hairTypes, 'Straight') || hasHairFamily(hairTypes, 'Wavy'));
  const lead = textured ? TEXTURED_GOALS_FIRST : smooth ? SMOOTH_GOALS_FIRST : [];
  return [...lead, ...HAIR_GOALS.filter(g => !lead.includes(g))];
}
export const SKIN_UNDERTONES  = ['Cool', 'Warm', 'Neutral', 'Olive', 'Yellow', 'Not sure'];
// Sign-up shows SKIN_TYPES too. 'Dehydrated' and 'Mature' added 2026-11-18.
export const SKIN_TYPES       = ['Normal', 'Oily', 'Dry', 'Combination', 'Sensitive', 'Dehydrated', 'Mature'];

// Widened 2026-11-18; 'None' stays last.
export const SKIN_CONCERNS    = [
  'Acne prone', 'Hyperpigmentation', 'Rosacea', 'Eczema',
  'Psoriasis', 'Fine lines', 'Dark circles', 'Dry patches', 'Oiliness',
  'Redness', 'Enlarged pores', 'Dullness', 'Uneven texture',
  'Blackheads', 'Acne scarring', 'Melasma', 'Sun damage', 'Loss of firmness',
  'Ingrown hairs', 'Milia', 'Puffiness', 'Hormonal acne', 'None',
];
export const SENSITIVE_AREAS  = [
  'Face', 'Upper lip', 'Brows', 'Underarms', 'Arms', 'Legs', 'Back', 'Chest', 'Stomach', 'Bikini / Brazilian', 'Scalp', 'None',
];
// Always shared with providers. Keep these values stable because they are
// stored on the client's users row and shown to providers.
export const ALLERGENS        = [
  'Latex', 'Fragrances', 'Dyes / PPD', 'Nuts', 'Nickel',
  'Sulfates', 'Parabens', 'Lanolin', 'Shellfish', 'Gluten',
  'Lash glue (cyanoacrylate)', 'Gel & acrylic (acrylates / HEMA)', 'Numbing cream (lidocaine)',
  'Wax / rosin', 'Formaldehyde', 'Essential oils', 'Henna',
  'Hair bleach (persulfates)', 'Hydrogen peroxide', 'Adhesive / medical tape',
  'Beeswax / propolis', 'Coconut', 'Soy', 'Aloe vera',
  'Preservatives (MI / MCI)', 'Chlorhexidine',
  'Cobalt', 'Chromium', 'Cocamidopropyl betaine', 'Propylene glycol',
  'Balsam of Peru', 'Sunscreen filters', 'Chemical peel acids',
  'Other allergy (describe in medical notes)', 'None known',
];
// Nails, lashes, brows and makeup were widened 2026-11-09 to the names UK
// clients book under (BIAB-era nail menus, lash sets by style). Only the
// Beauty Profile editor shows these; sign-up doesn't ask them.
export const NAIL_LENGTHS     = ['Natural / bare', 'Short', 'Medium', 'Long', 'Extra long'];
export const NAIL_SHAPES      = ['Round', 'Square', 'Squoval', 'Oval', 'Almond', 'Coffin', 'Ballerina', 'Stiletto', 'Lipstick', 'Flare', 'Edge'];
// Added 2026-11-17 (owner: "nails should have better questions"). Asked in
// this order: what their own nails are like, what they get done, then length,
// shape, looks and colours, each leading the next (tailoredOptions.ts).
export const NAIL_CONDITIONS  = [
  'Strong & healthy', 'Weak / peeling', 'Brittle / break easily', 'Bitten', 'Ridged', 'Short nail beds', 'Damaged from extensions',
  'Thin / bendy', 'Splitting', 'Dry cuticles', 'Wide nail beds',
];
export const NAIL_SERVICES    = [
  'Gel polish', 'BIAB / builder gel', 'Acrylic', 'Gel extensions (Gel-X)', 'Hard gel', 'Natural manicure', 'Press-ons', 'Pedicure',
  'Polygel', 'Dip powder', 'Russian manicure', 'Japanese manicure', 'Gel pedicure',
];
export const NAIL_STYLES      = [
  'Plain colour', 'French tip', 'Micro French', 'Chrome', 'Ombré', 'Nail art', 'Glitter', 'Minimal / negative space', '3D / charms', 'Milky / jelly',
  'Cat eye / velvet', 'Aura', 'Baby boomer', 'Marble', 'Tortoiseshell', 'Gems', 'Matte',
];
export const NAIL_COLOURS     = [
  'Nudes', 'Milky white', 'Pinks', 'Reds', 'Darks', 'Pastels', 'Brights / neons', 'Seasonal',
  'Browns / earthy', 'Metallics', 'Blues & greens', 'Purples', 'Black & white',
];
export const LASH_STYLES      = [
  'Natural', 'Classic', 'Wispy', 'Hybrid', 'Wet look', 'Cat eye', 'Doll eye',
  'Dramatic', 'Russian volume', 'Mega volume', 'Lifted natural lashes',
  'Anime / spiky', 'Fox eye', 'Open eye', 'Coloured lashes',
  // Lash maps added 2026-11-27, the ones Pinterest's lash map searches name.
  'Squirrel', 'Kitten',
];
/** What a lash map is built around. A client can pick two, like hooded and almond. */
export const EYE_SHAPES       = [
  'Almond', 'Round', 'Hooded', 'Monolid', 'Downturned', 'Upturned', 'Deep-set', 'Close-set', 'Wide-set',
];
/**
 * A lash map: one length in mm for each of five zones, inner corner to outer
 * corner, the way a lash tech writes it (8 · 10 · 12 · 14 · 12). Each start
 * shape is the usual map for that style, which the client can then change.
 */
export const LASH_MAP_ZONES = 5;
export const LASH_MAP_MIN_MM = 6;
export const LASH_MAP_MAX_MM = 16;
export const LASH_MAP_PRESETS: readonly { name: string; map: readonly number[] }[] = [
  { name: 'Natural', map: [8, 9, 10, 11, 10] },
  { name: 'Doll eye', map: [9, 11, 13, 11, 9] },
  { name: 'Open eye', map: [9, 11, 13, 12, 10] },
  { name: 'Cat eye', map: [8, 9, 11, 13, 15] },
  { name: 'Kitten', map: [8, 9, 10, 12, 13] },
  { name: 'Squirrel', map: [8, 10, 12, 14, 12] },
  { name: 'Fox eye', map: [7, 8, 10, 13, 15] },
];
/** "8 · 10 · 12 · 14 · 12mm", or '' when no map is set. */
export function formatLashMap(map: readonly number[]): string {
  return map.length ? `${map.join(' · ')}mm` : '';
}
export const LASH_CURLS       = [
  'J (subtle)', 'B (soft)', 'C (natural lift)', 'CC (curled)', 'D (dramatic)',
  'L / M (lifts hooded or straight lashes)', 'Let my tech decide',
];
export const LASH_STATUS      = [
  'Currently have extensions', 'Growing out', 'Lash lift & tint', 'Lash tint only', 'Wear strip lashes',
  'Wear cluster lashes', 'Extensions for events', 'No extensions',
];
export const BROW_STYLES      = [
  'Natural', 'Soft arch', 'Defined', 'Bold', 'Laminated', 'Fluffy', 'Feathered', 'Ombré / powder', 'Microbladed',
  'Straight', 'Thin / 90s', 'Tinted', 'Henna brows', 'Hybrid (powder & strokes)',
];
export const BROW_CONDITIONS  = [
  'Full', 'Sparse', 'Uneven', 'Overplucked', 'Unruly', 'Light / barely there',
  'Thinning', 'Grey / white hairs', 'Old tattoo / fading PMU',
];
// Face shape, eye colour and blush placement added 2026-11-27, from Pinterest:
// "blush placement oval face", "haircut for round face", "brown eyes
// eyeshadow". Face shape also helps brows and haircuts, so it's shared with
// those providers too.
export const FACE_SHAPES      = ['Oval', 'Round', 'Square', 'Heart', 'Diamond', 'Oblong / long', 'Triangle', 'Not sure'];
export const EYE_COLOURS      = ['Dark brown', 'Brown', 'Hazel', 'Green', 'Blue', 'Grey'];
export const BLUSH_STYLES     = [
  'Classic (on the apples)', 'Lifted (up the cheekbones)', 'Sunkissed (across the nose)',
  'Igari (under the eyes)', 'Draped (cheek to temple)',
];
export const MAKEUP_COVERAGE  = ['Bare skin', 'Sheer / natural', 'Skin tint', 'Medium coverage', 'Full coverage', 'Full glam', 'Airbrush'];
export const MAKEUP_FINISH    = ['Matte', 'Soft matte', 'Satin', 'Dewy', 'Glowy', 'Skin-like', 'Velvet'];
export const MAKEUP_EYES      = [
  'Subtle', 'Defined', 'Smoky', 'Cut crease', 'Graphic liner', 'Glitter / sparkle', 'Bold / dramatic',
  'Winged liner', 'Soft brown', 'Halo', 'Siren eyes', 'Colourful',
];
export const MAKEUP_LIPS      = [
  'Nude', 'Gloss', 'Brown / 90s liner', 'Berry / wine', 'Coral / peach', 'Classic red', 'Bold colour',
  'Lip oil / balm', 'Blurred / ombré', 'Pinks', 'Dark / vampy',
  // Added 2026-11-27 (Pinterest "lip combo").
  'Cherry cola', 'Liner & gloss combo',
];
// Sign-up shows STYLE_VIBES too. The last five were added 2026-11-18.
export const STYLE_VIBES      = [
  'Natural', 'Glam', 'Bold', 'Classic', 'Editorial', 'Low-maintenance', 'Experimental',
  'Polished', 'Romantic', 'Edgy', 'Sporty', 'Effortless',
];

// Style & vibe, added 2026-11-17 (owner: "add more to style and vibe so it's
// not just pills"). Picked as cards, each with a line saying what it looks like.
export interface DescribedOption { name: string; line: string }
export const STYLE_AESTHETICS: readonly DescribedOption[] = [
  { name: 'Clean girl', line: 'Slick bun, dewy skin, brushed-up brows' },
  { name: 'Soft glam', line: 'Soft eyes, fluttery lashes, a glowy base' },
  { name: 'Old money', line: 'Polished blow-dry, neat nails, quiet luxury' },
  { name: 'Y2K', line: 'Gloss, frosty shades, playful nails' },
  { name: 'Coquette', line: 'Bows, blush pinks, soft curls' },
  { name: 'Baddie', line: 'Sharp lashes, sculpted brows, long nails' },
  { name: 'Streetwear', line: 'Fresh cuts, braids, clean nails' },
  { name: 'Boho', line: 'Loose waves, bronzed skin, earthy tones' },
  { name: 'Minimalist', line: 'Bare skin, natural nails, little fuss' },
  { name: 'Editorial', line: 'Bold colour, graphic lines, statement hair' },
  // Added 2026-11-18.
  { name: 'Natural crown', line: 'Afros, locs and twists, texture celebrated' },
  { name: 'Latte', line: 'Warm browns, bronzed skin, caramel tones' },
  { name: 'Vanilla girl', line: 'Creamy shades, glossy lips, sleek hair' },
  { name: 'K-beauty', line: 'Glass skin, gradient lips, straight brows' },
  { name: 'Mob wife', line: 'Big blow-dry, dark nails, a bold lip' },
  { name: 'Grunge', line: 'Smudged liner, dark nails, undone hair' },
  { name: 'Sporty', line: 'Sleek ponytail, fresh skin, short nails' },
  { name: 'Bridal', line: 'Soft, timeless and made to last all day' },
  // Added 2026-11-27.
  { name: 'Douyin', line: 'Igari blush, sparkly under-eyes, soft gradient lips' },
];
export const STYLE_OCCASIONS  = [
  'Everyday', 'Work', 'Date nights', 'Nights out', 'Weddings', 'Holidays', 'Special events', 'Photoshoots',
  'Birthdays', 'Festivals', 'Prom & graduation', 'Religious & cultural events', 'Interviews', 'Content creation',
];
// The names are what's stored; the lines say how long, so the question reads
// plainly (owner, 2026-11-18: "word it better").
export const STYLE_ROUTINES: readonly DescribedOption[] = [
  { name: 'Quick & easy', line: 'Under 15 minutes, then out the door' },
  { name: 'A bit of effort', line: 'About 15 to 30 minutes most days' },
  { name: 'Full routine', line: 'Up to an hour or more, I love the process' },
  { name: 'Depends on the day', line: 'Quick in the week, more for going out' },
];
export const PERSONALITY_TYPES: readonly DescribedOption[] = [
  { name: 'Type A · The planner', line: 'Organised, proactive, detail-oriented, structured and likes being in control.' },
  { name: 'Type B · The free spirit', line: 'Relaxed, spontaneous, flexible and takes things as they come.' },
  { name: 'Type C · The organised chaos', line: "A mixture of A and B. Loves having a plan but doesn't necessarily follow it. Organised in some areas, spontaneous in others." },
];
export const BEAUTY_ERAS = [
  'My maintenance era', 'My soft life era', 'My reinvention era', 'My natural beauty era',
  'My budget-conscious era', 'My experimental era', 'My self-care era', 'My luxury era',
];
export const BEAUTY_MEANINGS = [
  'A form of self-expression.', 'A confidence boost.', 'A moment to myself.',
  'Part of my everyday lifestyle.', 'A creative outlet.',
  'A professional necessity.', 'Something I enjoy on special occasions.',
];
export const MUSIC_TASTES = [
  'Pop', 'R&B', 'Hip-hop', 'Afrobeats', 'Amapiano', 'Dancehall', 'House', 'Garage',
  'Rap & drill', 'Soul', 'Indie & rock', 'Gospel', 'Podcasts', 'A bit of everything',
];
/** "Your appointment, your way" (owner, 2026-12-24): different things for
 *  different people. Each "none" answer clears the rest when picked. */
export const APPOINTMENT_LISTENING = [
  'My playlist', 'A podcast', 'An audiobook', 'A show or film', "Whatever's on", 'Peace and quiet',
];
export const APPOINTMENT_LISTENING_NONE = 'Peace and quiet';
export const APPOINTMENT_DRINKS = [
  'Tea', 'Coffee', 'Water', 'Something cold', 'I bring my own', 'Nothing, thanks',
];
export const APPOINTMENT_SNACKS = ['Something sweet', 'Something savoury', 'Fruit', 'Nothing, thanks'];
export const APPOINTMENT_NOTHING = 'Nothing, thanks';
export const APPOINTMENT_CHAT = ['Love a chat', 'A bit of both', 'Quiet time'];
/** The aesthetics that usually go with each vibe, shown first. */
export const AESTHETICS_BY_VIBE: Record<string, readonly string[]> = {
  Natural: ['Clean girl', 'Minimalist', 'Boho'],
  'Low-maintenance': ['Minimalist', 'Clean girl'],
  Classic: ['Old money', 'Clean girl'],
  Glam: ['Soft glam', 'Baddie', 'Old money'],
  Bold: ['Baddie', 'Y2K', 'Editorial'],
  Editorial: ['Editorial', 'Y2K'],
  Experimental: ['Y2K', 'Editorial', 'Streetwear', 'Grunge'],
  Polished: ['Old money', 'Vanilla girl', 'Clean girl'],
  Romantic: ['Coquette', 'Soft glam', 'Bridal'],
  Edgy: ['Grunge', 'Baddie', 'Streetwear'],
  Sporty: ['Sporty', 'Clean girl', 'Streetwear'],
  Effortless: ['Clean girl', 'Latte', 'Boho', 'Minimalist'],
};
// Shown under Hair. 'Lash extensions' was here until 2026-11-09; lashes have
// their own status in Lashes & Brows ('Currently have extensions').
export const TREATMENT_HISTORY = [
  'Virgin hair', 'Natural (never relaxed)', 'Coloured', 'Bleached / lightened', 'Relaxed / permed', 'Texturised',
  'Silk pressed', 'Keratin / smoothing', 'Locs', 'Braids / twists', 'Wigs / units', 'Hair extensions',
  'Microblading', 'Fillers / Botox', 'Chemical peels',
  // Added 2026-11-18.
  'Box dye at home', 'Henna', 'Bond repair treatment', 'None',
];

/**
 * Treatment history as shown under Hair. Older profiles (and sign-up, which
 * asks across every category) can hold 'Lash extensions'; it stays stored —
 * maintenance suggestions read it — but isn't a hair answer, so Hair skips it.
 */
export function hairTreatmentHistory(history: string[]): string[] {
  return history.filter(v => v !== 'Lash extensions');
}

export const GENDER_LABELS: Record<Gender, string> = {
  female: 'Female',
  male: 'Male',
  'non-binary': 'Non-binary',
  'prefer-not-to-say': 'Prefer not to say',
};

/**
 * Display labels for the stored answers above. The English strings are what
 * the users row holds (and what providers read), so they are never
 * translated themselves — only shown through this map at render.
 *
 * ALLERGENS and SENSITIVE_AREAS are health-safety answers and are HELD IN
 * ENGLISH, so they have no entries and show as stored.
 */
const OPTION_LABEL_KEYS: Readonly<Record<string, TranslationKey>> = {
  Healthy: 'clientAccount.option.healthy',
  Dry: 'clientAccount.option.dry',
  Oily: 'clientAccount.option.oily',
  Sensitive: 'clientAccount.option.sensitive',
  Flaky: 'clientAccount.option.flaky',
  'Length retention': 'clientAccount.option.lengthRetention',
  Volume: 'clientAccount.option.volume',
  'Colour / highlights': 'clientAccount.option.colourHighlights',
  Moisture: 'clientAccount.option.moisture',
  Definition: 'clientAccount.option.definition',
  'Protective styling': 'clientAccount.option.protectiveStyling',
  Normal: 'clientAccount.option.normal',
  Combination: 'clientAccount.option.combination',
  'Acne prone': 'clientAccount.option.acneProne',
  Hyperpigmentation: 'clientAccount.option.hyperpigmentation',
  Rosacea: 'clientAccount.option.rosacea',
  Eczema: 'clientAccount.option.eczema',
  Psoriasis: 'clientAccount.option.psoriasis',
  'Fine lines': 'clientAccount.option.fineLines',
  'Dark circles': 'clientAccount.option.darkCircles',
  'Dry patches': 'clientAccount.option.dryPatches',
  Oiliness: 'clientAccount.option.oiliness',
  Short: 'clientAccount.option.short',
  Medium: 'clientAccount.option.medium',
  Long: 'clientAccount.option.long',
  'Extra long': 'clientAccount.option.extraLong',
  Round: 'clientAccount.option.round',
  Square: 'clientAccount.option.square',
  Oval: 'clientAccount.option.oval',
  Coffin: 'clientAccount.option.coffin',
  Almond: 'clientAccount.option.almond',
  Stiletto: 'clientAccount.option.stiletto',
  Natural: 'clientAccount.option.natural',
  Wispy: 'clientAccount.option.wispy',
  Dramatic: 'clientAccount.option.dramatic',
  'Mega volume': 'clientAccount.option.megaVolume',
  'Currently have extensions': 'clientAccount.option.currentlyHaveExtensions',
  'Growing out': 'clientAccount.option.growingOut',
  'No extensions': 'clientAccount.option.noExtensions',
  Defined: 'clientAccount.option.defined',
  Laminated: 'clientAccount.option.laminated',
  Fluffy: 'clientAccount.option.fluffy',
  Feathered: 'clientAccount.option.feathered',
  Full: 'clientAccount.option.full',
  Sparse: 'clientAccount.option.sparse',
  Uneven: 'clientAccount.option.uneven',
  Overplucked: 'clientAccount.option.overplucked',
  'Sheer / natural': 'clientAccount.option.sheerNatural',
  'Medium coverage': 'clientAccount.option.mediumCoverage',
  'Full glam': 'clientAccount.option.fullGlam',
  Matte: 'clientAccount.option.matte',
  Dewy: 'clientAccount.option.dewy',
  Satin: 'clientAccount.option.satin',
  Subtle: 'clientAccount.option.subtle',
  'Bold / dramatic': 'clientAccount.option.boldDramatic',
  Nude: 'clientAccount.option.nude',
  'Berry / wine': 'clientAccount.option.berryWine',
  'Coral / peach': 'clientAccount.option.coralPeach',
  'Classic red': 'clientAccount.option.classicRed',
  'Bold colour': 'clientAccount.option.boldColour',
  Glam: 'clientAccount.option.glam',
  Bold: 'clientAccount.option.bold',
  Classic: 'clientAccount.option.classic',
  Editorial: 'clientAccount.option.editorial',
  'Low-maintenance': 'clientAccount.option.lowMaintenance',
  Experimental: 'clientAccount.option.experimental',
  'Virgin hair': 'clientAccount.option.virginHair',
  Coloured: 'clientAccount.option.coloured',
  'Bleached / lightened': 'clientAccount.option.bleachedLightened',
  'Relaxed / permed': 'clientAccount.option.relaxedPermed',
  'Hair extensions': 'clientAccount.option.hairExtensions',
  'Lash extensions': 'clientAccount.option.lashExtensions',
  Microblading: 'clientAccount.option.microblading',
  'Fillers / Botox': 'clientAccount.option.fillersBotox',
  'Chemical peels': 'clientAccount.option.chemicalPeels',
  Female: 'clientAccount.option.female',
  Male: 'clientAccount.option.male',
  'Non-binary': 'clientAccount.option.nonBinary',
  'Prefer not to say': 'clientAccount.option.preferNotToSay',
};

/** The label to show for any stored Beauty Profile answer (including hair
 *  type and skin tone), in the current language. Unknown values — held
 *  health answers, or anything written by an older build — show as stored. */
export function beautyOptionLabel(value: string, t: (key: TranslationKey) => string): string {
  const key = OPTION_LABEL_KEYS[value];
  if (key) return t(key);
  const hair = hairTypeLabel(value, t);
  return hair !== value ? hair : skinToneLabel(value, t);
}
