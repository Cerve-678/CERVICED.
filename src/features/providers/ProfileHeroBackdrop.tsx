// src/features/providers/ProfileHeroBackdrop.tsx
// The colour behind the top of a provider's profile when there's no photo,
// drawn in the hero finish they picked in Branding & Style. One component so
// the client profile, My Profile, the InfoReg preview and Branding's own
// preview can never draw the same finish differently.
import React, { useId, useState } from 'react';
import { Image, StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, Defs, Path, Pattern, RadialGradient, Rect, Stop } from 'react-native-svg';
import { blend, contrastRatio, isDarkColor, SHEET_OPTIONS, type HeroFinish, type HeroMotion } from '../../constants/providerThemes';
import type { PageStyle } from '../../constants/pageStyles';
import ProfileHeroMotion from './ProfileHeroMotion';
import { ovalGradient } from './ovalGradient';

/** Where Split's hard edge falls along the diagonal. */
const SPLIT_AT = 0.58;

/** How tall the part of the backdrop that shows as the hero is, against its
 *  width. On the profiles the backdrop fills the whole screen but only the
 *  top shows above the content cards, so Split and Sheen are laid out over
 *  that top part. Drawn over the full height, their edge and band landed
 *  behind the cards. Branding's swatches and preview are no taller than this,
 *  so they are drawn over their whole height as before. */
const HERO_HEIGHT_PER_WIDTH = 1.25;

/** The share of the backdrop's height that Split and Sheen are laid out
 *  over. Past it the gradient holds its last colour, which is the colour
 *  each finish ends on, so there is no seam. */
export function finishHeightShare(width: number, height: number): number {
  if (width <= 0 || height <= 0) return 1;
  return Math.min(1, (width * HERO_HEIGHT_PER_WIDTH) / height);
}

/** How far Sheen lifts the second colour toward white for its band of light.
 *  Less on a dark hero, where a strong white band reads as a glare. Taken
 *  down a little from 0.6 / 0.25 on 2026-11-09 (owner: "slightly reduced"). */
const SHEEN_LIGHT_ON_PALE = 0.45;
const SHEEN_LIGHT_ON_DARK = 0.18;

/** How strong Glow's second colour is at the top corner it spreads from.
 *  Was full strength until 2026-11-09 (owner: "slightly reduced"). */
const GLOW_STRENGTH = 0.8;

/** How far Sheen lifts the lead colour for its band when the second colour is
 *  only the content area (owner, 2026-11-13: "for custom colours the sheen is
 *  too much"). A soft band of light across their own colour, not a stripe of
 *  the pale content colour. */
const SHEEN_SELF_EDGE = 0.07;
const SHEEN_SELF_LIGHT_ON_PALE = 0.26;
const SHEEN_SELF_LIGHT_ON_DARK = 0.16;

/** True when the hero's second colour is just a content-area colour: a custom
 *  set (saved as backdrop → content area) or a set without a two-tone
 *  gradient of its own. Those have one real colour, not two. The page's own
 *  content area counts whatever it is, now that Custom can pick any colour
 *  for it (2026-12-20) and not only a swatch from the list. */
function secondColourIsContentArea(to: string, contentArea?: string): boolean {
  const hex = to.toUpperCase();
  return hex === contentArea?.toUpperCase() || SHEET_OPTIONS.some(option => option.color.toUpperCase() === hex);
}

/** Sheen's colours: the first colour at both corners, the second either side
 *  of a lighter band through the middle. When the second colour is only the
 *  content area, the band runs across the first colour instead, lifted a
 *  little toward white. Exported so the test can pin it. */
export function sheenColors(from: string, to: string, contentArea?: string): [string, string, string, string, string] {
  const dark = isDarkColor(from);
  if (secondColourIsContentArea(to, contentArea) && from.toUpperCase() !== to.toUpperCase()) {
    const edge = blend(from, '#FFFFFF', SHEEN_SELF_EDGE);
    const light = blend(from, '#FFFFFF', dark ? SHEEN_SELF_LIGHT_ON_DARK : SHEEN_SELF_LIGHT_ON_PALE);
    return [from, edge, light, edge, from];
  }
  const light = blend(to, '#FFFFFF', dark ? SHEEN_LIGHT_ON_DARK : SHEEN_LIGHT_ON_PALE);
  return [from, to, light, to, from];
}

/** The second colour the newer finishes draw with. When the hero's second
 *  colour is only the content area (a custom set, or no saved gradient) or
 *  the same as the first, a stripe, band or half of the pale page colour
 *  would sit under the name, so they use the first colour lifted toward
 *  white instead, the way Sheen does. Exported so the test can pin it. */
export function finishSecondColour(from: string, to: string, contentArea?: string): string {
  const same = from.toUpperCase() === to.toUpperCase();
  if (!same && !secondColourIsContentArea(to, contentArea)) return to;
  return blend(from, '#FFFFFF', isDarkColor(from) ? 0.3 : 0.4);
}

/** The light the newer finishes draw with: the second colour lifted toward
 *  white, less on a dark hero (like Sheen) so it doesn't read as a glare. */
export function finishLight(from: string, to: string): string {
  return blend(to, '#FFFFFF', isDarkColor(from) ? 0.22 : 0.5);
}

/** Shade Range and Swatches: five even steps from the first colour to the
 *  second. Exported so the test can pin it. */
export function shadeSteps(from: string, to: string): string[] {
  return [0, 0.25, 0.5, 0.75, 1].map(t => blend(from, to, t));
}

/** Pearl's shimmer: pink into lilac into blue into mint, lighter on a dark
 *  hero where a strong wash reads as a film over it. */
function pearlShimmer(from: string): [string, string, string, string, string, string] {
  const a = isDarkColor(from) ? 0.16 : 0.34;
  return [
    'rgba(255,214,232,0)',
    `rgba(255,206,228,${a})`,
    `rgba(226,214,255,${a})`,
    `rgba(204,232,255,${a * 0.9})`,
    `rgba(214,255,238,${a * 0.6})`,
    'rgba(255,255,255,0)',
  ];
}

/** Into the Page: the first colour held over the top of the hero, then
 *  fading into the content area by the bottom of it, held there below. */
export function intoPageColors(from: string, contentArea: string): [string, string, string, string] {
  return [from, from, contentArea, contentArea];
}

/** Where Into the Page's fade starts and ends, as shares of the backdrop. */
export function intoPageLocations(share: number): [number, number, number, number] {
  return [0, INTO_PAGE_FROM * share, INTO_PAGE_TO * share, 1];
}

/** Into the Page fades between these shares of the hero's height: below
 *  the name, rating and buttons, which sit in white or dark ink on the first
 *  colour, so the fade only shows in the strip just above the page. Started
 *  at 0.3 in the options page; on the real profile that put white text on
 *  the pale page colour. */
const INTO_PAGE_FROM = 0.76;
const INTO_PAGE_TO = 1;

/** Where Horizon's line falls, as a share of the part of the top that
 *  shows. Just over halfway: on Classic that is the gap between the logo and
 *  the name, where the options page had it. At 0.62 of a top guessed from the
 *  width it ran through the name on the profile and sat behind the sheet on
 *  My Profile (owner, 2026-12-07: "slightly too low or you can't really see
 *  it"). */
export const HORIZON_AT = 0.55;
const HORIZON_LINE = 2;

/** Horizon's line: light on a dark top, a deeper shade of the first colour on
 *  a pale one, where a white line between two pale colours didn't show.
 *  Exported so the test can pin it. */
export function horizonLine(from: string, second: string): string {
  return isDarkColor(from) ? blend(second, '#FFFFFF', 0.5) : blend(from, '#000000', 0.18);
}

const GRAIN = require('../../../assets/images/hero-grain.png');

/** A soft elliptical glow, drawn in its own box so the ellipse comes out the
 *  same on iPhone, Android and the web page (the web ignores a radial
 *  gradient's rx/ry). */
function SoftGlow({ id, cx, cy, rx, ry, color, opacity }: {
  id: string; cx: number; cy: number; rx: number; ry: number; color: string; opacity: number;
}) {
  return (
    <Svg
      style={{ position: 'absolute', left: cx - rx, top: cy - ry, width: rx * 2, height: ry * 2 }}
      width={rx * 2}
      height={ry * 2}
      pointerEvents="none"
    >
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

/** The cartoons that stay in one spot on the edge of the page, clear of the
 *  row of buttons: Sleepy Cat, Polish and Powder Puff. Behind the page they
 *  were covered on every style whose top has a block of its own at the
 *  bottom (Lounge, Neon, Latte, Calling Card, Boutique, Duet, Stripes) and on
 *  every page with no content area (user, 2026-12-11: "they either get
 *  blocked"). Bird and Snail aren't here: they cross the page, over the
 *  buttons and the name, so they stay behind it. */
const EDGE_CARTOONS_IN_FRONT: readonly HeroMotion[] = ['cat', 'polish', 'puff'];

/** How strongly a moving background shows when it goes over a top that
 *  paints its own solid block (pageStyles topHidesMotion: Calling Card,
 *  Boutique, Lounge, Neon Sign, Latte). Behind the block it didn't show at
 *  all; over it at full strength it would cover the name, so it goes over
 *  faded (owner, 2026-12-31: "soft, over the block"). */
export const MOTION_OVER_TOP_OPACITY = 0.45;

/** The page style parts the moving background and the finish depend on. */
export type HeroLayerStyle = Partial<Pick<PageStyle, 'barePage' | 'topHidesMotion' | 'hazePage' | 'satinPage'>>;

/** The moving backgrounds that go over the top of the page rather than
 *  behind it. The butterfly rests beside the logo, where a big logo, a name
 *  or Boutique's product card covered it (user, 2026-12-09); the cartoons
 *  that sit on the edge were covered by the page's own blocks. On a top with
 *  a solid block of its own (topHidesMotion) every one goes in front, faded
 *  (MOTION_OVER_TOP_OPACITY). The client profile draws these in front with
 *  ProfileHeroFrontMotion. The rest fill the whole top, so the page sitting
 *  over parts of them is fine. */
export function motionDrawsInFront(motion: HeroMotion | undefined, topHidesMotion = false): boolean {
  if (!motion || motion === 'none') return false;
  return topHidesMotion || motion === 'butterfly' || EDGE_CARTOONS_IN_FRONT.includes(motion);
}

/** How strongly a moving background drawn in front shows: in full for the
 *  ones that always go in front, faded for the rest over a solid top.
 *  Exported for the test. */
export function frontMotionOpacity(motion: HeroMotion, topHidesMotion = false): number {
  return motionDrawsInFront(motion) ? 1 : topHidesMotion ? MOTION_OVER_TOP_OPACITY : 1;
}

/** A page with no content area (pageStyles barePage: Typeset, Blur, Arc,
 *  Maison and the rest) draws its own colour over the whole backdrop, which
 *  hid every moving background drawn with the finish. There the screen draws
 *  the ones that stay behind the page over that colour instead, with
 *  ProfileHeroPageMotion. Exported for the test. */
export function motionDrawsOverPage(motion: HeroMotion | undefined, barePage: boolean): boolean {
  return barePage && !!motion && motion !== 'none' && !motionDrawsInFront(motion);
}

/** The finishes that are just the page colour on a page with no content
 *  area, as it has always looked there: Blend and Solid. Into the Page fades
 *  into a content area that page doesn't have. */
const FINISHES_FLAT_ON_BARE_PAGE: readonly HeroFinish[] = ['blend', 'solid', 'intopage'];

/** On a page with no content area the page's own colour hid the finish, so
 *  the screen draws the finish in place of that colour, behind the whole
 *  page, with BarePageFinish (owner, 2026-12-31: "should be all the way
 *  down"). Not on Spotlight and Haze, whose page has a background of its own
 *  all the way down (satin, a blurred photo) that the finish would cover.
 *  Exported for the test. */
export function finishDrawsOverPage(finish: HeroFinish, style: HeroLayerStyle): boolean {
  return !!style.barePage && !style.hazePage && !style.satinPage && !FINISHES_FLAT_ON_BARE_PAGE.includes(finish);
}

/** Whether picking this finish changes the page in this style. Branding
 *  greys out the rest. Every finish shows on a page with a content area;
 *  on one without, all but Into the Page do, and on Spotlight and Haze only
 *  the plain page colour does. */
export function finishShowsOnStyle(finish: HeroFinish, style: HeroLayerStyle): boolean {
  if (!style.barePage || finish === 'blend' || finish === 'solid') return true;
  return finishDrawsOverPage(finish, style);
}

/** The backdrop with the moving background the provider picked, if any, on
 *  top of the finish. */
export default function ProfileHeroBackdrop({
  motion,
  ground,
  cartoonsLeft,
  frontMotionDrawnSeparately = false,
  barePage = false,
  topHidesMotion = false,
  ...props
}: React.ComponentProps<typeof FinishBackdrop> & {
  /** Branding's moving background; still when left out. */
  motion?: HeroMotion;
  /** The screen draws a motion that goes in front (motionDrawsInFront) over
   *  the page itself with ProfileHeroFrontMotion, so it's left out here. */
  frontMotionDrawnSeparately?: boolean;
  /** The page style draws its own colour over this backdrop (barePage), so
   *  the moving background is left out here and the screen draws it over
   *  that colour with ProfileHeroPageMotion. */
  barePage?: boolean;
  /** The page style's top paints its own solid block (topHidesMotion), so
   *  the screen draws every moving background in front of it, faded. */
  topHidesMotion?: boolean;
  /** How far down the content sheet starts, as the screen measured it. The
   *  finish and the moving background are laid out over the part above it,
   *  and the cartoons on the edge stand on it. Left out, a guess from the
   *  width, which on a screen with a short top (My Profile) puts them behind
   *  the sheet. */
  ground?: number | undefined;
  /** Where the free space starts on a small card with its own words in the
   *  bottom-left (Branding's preview): the cartoons get the part to the right
   *  of it, in proportion, rather than the whole card at page size. */
  cartoonsLeft?: number | undefined;
}) {
  if (
    !motion
    || motion === 'none'
    || (frontMotionDrawnSeparately && motionDrawsInFront(motion, topHidesMotion))
    || motionDrawsOverPage(motion, barePage)
  ) {
    return <FinishBackdrop {...props} ground={ground} />;
  }
  const from = props.colors[0] ?? '#000000';
  const second = finishSecondColour(from, props.colors[1] ?? from, props.contentArea);
  return (
    <View style={[props.style, styles.clip]}>
      <FinishBackdrop {...props} ground={ground} style={StyleSheet.absoluteFill} />
      <ProfileHeroMotion motion={motion} from={from} second={second} light={finishLight(from, second)} ground={ground} cartoonsLeft={cartoonsLeft} />
    </View>
  );
}

/** A moving background that goes in front (motionDrawsInFront), drawn over
 *  the top of the page down to where the sheet starts. Put it in the scroll
 *  view straight after the page's top, so it scrolls away with it and the
 *  sheet still covers it. It never takes a tap. Draws nothing for the other
 *  motions, or before the sheet has been measured. */
export function ProfileHeroFrontMotion({ colors, motion, ground, below = 0, pageColour, contentArea, topHidesMotion = false }: {
  /** The same colours the backdrop is drawn in. */
  colors: readonly string[];
  /** The saved content-area colour, as the backdrop is given. */
  contentArea: string;
  /** The page's own colour where it covers the backdrop (barePage): the
   *  cartoons take their outline and their Zs from what's behind them. */
  pageColour?: string | undefined;
  motion: HeroMotion | undefined;
  /** Where the content sheet starts (useSheetTop). */
  ground: number | undefined;
  /** Where the buttons over the page end, so the flight is laid out under
   *  them and fades out there rather than flying behind them. On a short
   *  top (Typeset) it rested right behind the bookmark button (user,
   *  2026-12-09). Left out where nothing sits over the page. */
  below?: number | undefined;
  /** The page style's top paints its own solid block: every moving
   *  background goes in front of it, faded. */
  topHidesMotion?: boolean | undefined;
}) {
  if (!motion || !motionDrawsInFront(motion, topHidesMotion) || ground === undefined) return null;
  const band = ground - below;
  if (band <= 0) return null;
  const from = colors[0] ?? '#000000';
  const second = finishSecondColour(from, colors[1] ?? from, contentArea);
  return (
    <View style={[styles.front, { top: below, height: band, opacity: frontMotionOpacity(motion, topHidesMotion) }]} pointerEvents="none">
      <ProfileHeroMotion motion={motion} from={from} second={second} light={finishLight(from, second)} ground={band} inkOn={pageColour} />
    </View>
  );
}

/** On a page with no content area (barePage), the moving backgrounds that
 *  stay behind the page, drawn over the page's own colour rather than under
 *  it. Put it in the scroll view straight BEFORE the page's top, so the top
 *  is drawn over it and it scrolls away with it: with no sheet to cover it,
 *  a motion fixed behind the page would carry on behind every section.
 *  Draws nothing on any other page, for a motion that goes in front, or
 *  before the sheet has been measured. */
export function ProfileHeroPageMotion({ colors, motion, ground, barePage, pageColour, contentArea }: {
  /** The same colours the backdrop is drawn in. */
  colors: readonly string[];
  /** The saved content-area colour, as the backdrop is given. */
  contentArea: string;
  motion: HeroMotion | undefined;
  /** Where the content sheet starts (useSheetTop). */
  ground: number | undefined;
  barePage: boolean;
  /** The page's own colour: the cartoons take their outline from it. */
  pageColour: string;
}) {
  if (!motionDrawsOverPage(motion, barePage) || !motion || ground === undefined || ground <= 0) return null;
  const from = colors[0] ?? '#000000';
  const second = finishSecondColour(from, colors[1] ?? from, contentArea);
  return (
    <View style={[styles.front, { height: ground }]} pointerEvents="none">
      <ProfileHeroMotion motion={motion} from={from} second={second} light={finishLight(from, second)} ground={ground} inkOn={pageColour} />
    </View>
  );
}

/** The ink sections are written in straight on a page of this colour, as
 *  sheetInk picks it (ProfilePageStyle): the soft ink, or full white or
 *  black where the soft one doesn't read. */
function pageInk(page: string): string {
  const dark = isDarkColor(page);
  const soft = dark ? '#F2EDEA' : '#26201E';
  return contrastRatio(soft, page) < 4.5 ? (dark ? '#FFFFFF' : '#000000') : soft;
}

/** The second colour a finish behind a whole page with no content area
 *  draws with. The sections sit straight on the finish there, in the ink
 *  picked for the page colour, so the second colour is pulled toward the
 *  page colour until that ink reads on it as well as it does on the page
 *  (up to 4.5:1). Most second colours are a shade of the page colour already
 *  and come back unchanged. The light drawn from it isn't held to this: it
 *  only shows in the top (Bloom, Pebble, Satin), as on every other style.
 *  Exported for the test. */
export function readableSecondColour(page: string, second: string): string {
  const ink = pageInk(page);
  const need = Math.min(4.5, contrastRatio(ink, page));
  if (contrastRatio(ink, second) >= need) return second;
  for (const k of [0.85, 0.7, 0.55, 0.4, 0.25, 0.1]) {
    const s = blend(page, second, k);
    if (contrastRatio(ink, s) >= need) return s;
  }
  return page;
}

/** On a page with no content area, the finish the provider picked, drawn
 *  in place of the page's flat colour (BarePageWash) behind the whole page,
 *  still while the page scrolls over it. It's laid out over the top as on
 *  any other style, so the top looks the same, and carries on down the
 *  screen from there. It leads with the page colour, and its second colour
 *  stays readable under the sections (readableSecondColour). Use it only
 *  where finishDrawsOverPage says so. */
export function BarePageFinish({ colors, finish, pageColour, ground, style }: {
  /** The saved hero gradient; its second colour is the finish's second. */
  colors: readonly string[];
  finish: HeroFinish;
  /** The page's own colour. */
  pageColour: string;
  /** Where the sections start (useSheetTop): the top the finish is laid out over. */
  ground: number | undefined;
  style?: StyleProp<ViewStyle>;
}) {
  const second = readableSecondColour(pageColour, finishSecondColour(pageColour, colors[1] ?? pageColour));
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: pageColour }, style]}>
      <FinishBackdrop colors={[pageColour, second]} finish={finish} secondColour={second} ground={ground} style={StyleSheet.absoluteFill} />
    </View>
  );
}

function FinishBackdrop({
  colors,
  finish,
  contentArea,
  ground,
  secondColour,
  style,
}: {
  /** The saved hero gradient; the first colour leads in every finish. */
  colors: readonly string[];
  finish: HeroFinish;
  /** The page's content-area colour, which Into the Page fades into. Falls
   *  back to the second colour, which is the content area when there's no
   *  saved gradient. */
  contentArea?: string;
  /** How far down the content sheet starts, when the screen has measured
   *  it: the finishes are laid out over the part above it, the part that
   *  shows. Left out, a guess from the width. */
  ground?: number | undefined;
  /** The second colour to draw with, worked out already (BarePageFinish),
   *  in place of finishSecondColour. */
  secondColour?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const from = colors[0] ?? '#000000';
  const to = colors[1] ?? from;

  // Until it has been measured, assume the full screen, which is how the
  // profiles draw it, so they get it right from the first frame.
  const window = useWindowDimensions();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size?.width || height !== size?.height) setSize({ width, height });
  };
  const W = size?.width ?? window.width;
  const H = size?.height ?? window.height;
  const share = ground !== undefined && ground > 0 && H > 0 ? Math.min(1, ground / H) : finishHeightShare(W, H);
  // The height that shows as the hero, which the newer finishes are laid out over.
  const HH = H * share;
  // Svg ids are global on the web page, and the Branding row draws many of these.
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const second = secondColour ?? finishSecondColour(from, to, contentArea);
  const light = finishLight(from, second);
  // Drawn in measured points, stretched to fit until the first layout.
  const svgBox = { width: '100%', height: '100%', viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none' } as const;

  if (finish === 'solid') {
    return <View style={[style, { backgroundColor: from }]} />;
  }

  if (finish === 'glow') {
    return (
      <View style={[style, { backgroundColor: from }]}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
          <Defs>
            <RadialGradient id="heroGlow" {...ovalGradient({ cx: 0.85, cy: 0.08, rx: 0.9, ry: 0.7 })}>
              <Stop offset="0" stopColor={to} stopOpacity={GLOW_STRENGTH} />
              <Stop offset="1" stopColor={to} stopOpacity={0} />
            </RadialGradient>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill="url(#heroGlow)" />
        </Svg>
      </View>
    );
  }

  if (finish === 'sheen') {
    return (
      <LinearGradient
        colors={sheenColors(from, to, contentArea)}
        locations={[0, 0.36, 0.5, 0.64, 1]}
        start={{ x: 0, y: 0.15 * share }}
        end={{ x: 1, y: 0.85 * share }}
        style={style}
        onLayout={onLayout}
      />
    );
  }

  if (finish === 'split') {
    return (
      <LinearGradient
        colors={[from, from, to, to]}
        locations={[0, SPLIT_AT, SPLIT_AT, 1]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: share }}
        style={style}
        onLayout={onLayout}
      />
    );
  }

  if (finish === 'bloom') {
    return (
      <View style={[style, styles.clip, { backgroundColor: from }]} onLayout={onLayout}>
        <SoftGlow id={`${uid}a`} cx={W * 0.08} cy={HH * 0.04} rx={W * 0.9} ry={HH * 0.55} color={second} opacity={0.85} />
        <SoftGlow id={`${uid}b`} cx={W} cy={HH * 0.78} rx={W * 0.9} ry={HH * 0.6} color={light} opacity={0.8} />
      </View>
    );
  }

  if (finish === 'wave') {
    const y = HH * 0.6;
    return (
      <View style={[style, { backgroundColor: second }]} onLayout={onLayout}>
        <Svg style={StyleSheet.absoluteFill} {...svgBox}>
          <Path
            d={`M0 0 H${W} V${y - HH * 0.06} C ${W * 0.62} ${y + HH * 0.14}, ${W * 0.3} ${y - HH * 0.16}, 0 ${y} Z`}
            fill={from}
          />
        </Svg>
      </View>
    );
  }

  if (finish === 'horizon') {
    const y = HH * HORIZON_AT;
    const line = horizonLine(from, second);
    return (
      <View style={[style, { backgroundColor: second }]} onLayout={onLayout}>
        <Svg style={StyleSheet.absoluteFill} {...svgBox}>
          <Rect x="0" y="0" width={W} height={y} fill={from} />
          <Rect x="0" y={y - HORIZON_LINE / 2} width={W} height={HORIZON_LINE} fill={line} />
        </Svg>
      </View>
    );
  }

  if (finish === 'pebble') {
    return (
      <View style={[style, { backgroundColor: from }]} onLayout={onLayout}>
        <Svg style={StyleSheet.absoluteFill} {...svgBox}>
          <Path
            d={`M${W * 0.55} ${-HH * 0.02} C ${W * 0.5} ${HH * 0.18}, ${W * 0.72} ${HH * 0.36}, ${W * 0.95} ${HH * 0.3} C ${W * 1.12} ${HH * 0.26}, ${W * 1.1} ${HH * 0.02}, ${W} ${-HH * 0.02} Z`}
            fill={second}
          />
          <Path
            d={`M${-W * 0.08} ${HH * 0.62} C ${W * 0.12} ${HH * 0.55}, ${W * 0.34} ${HH * 0.66}, ${W * 0.32} ${HH * 0.8} C ${W * 0.3} ${HH * 0.95}, ${W * 0.05} ${HH}, ${-W * 0.08} ${HH * 0.95} Z`}
            fill={light}
            fillOpacity={0.7}
          />
        </Svg>
      </View>
    );
  }

  if (finish === 'satin') {
    const mid = blend(from, second, 0.5);
    const deep = blend(from, '#000000', 0.12);
    return (
      <LinearGradient
        colors={[deep, from, light, mid, deep, second, light, from, mid, from]}
        locations={[0, 0.12, 0.22, 0.3, 0.42, 0.54, 0.62, 0.74, 0.86, 1]}
        start={{ x: 0, y: 0.1 * share }}
        end={{ x: 1, y: 0.9 * share }}
        style={style}
        onLayout={onLayout}
      />
    );
  }

  if (finish === 'pearl') {
    return (
      <LinearGradient colors={[from, second]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: share }} style={style} onLayout={onLayout}>
        <LinearGradient
          colors={pearlShimmer(from)}
          locations={[0.08, 0.28, 0.44, 0.58, 0.72, 0.9]}
          start={{ x: 0, y: 0.1 * share }}
          end={{ x: 1, y: 0.9 * share }}
          style={StyleSheet.absoluteFill}
        />
      </LinearGradient>
    );
  }

  if (finish === 'grain') {
    return (
      <LinearGradient colors={[from, second]} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={[style, styles.clip]}>
        <Image
          source={GRAIN}
          resizeMode="repeat"
          fadeDuration={0}
          style={[StyleSheet.absoluteFill, { width: '100%', height: '100%', opacity: isDarkColor(from) ? 0.55 : 0.7 }]}
        />
      </LinearGradient>
    );
  }

  if (finish === 'pinstripe' || finish === 'gingham' || finish === 'dots') {
    // Patterns are drawn in real points, not stretched, so the spacing stays even.
    const pattern = `${uid}p`;
    let tile: React.ReactNode;
    let tileSize: number;
    if (finish === 'pinstripe') {
      tileSize = Math.max(5, W * 0.032);
      tile = <Rect x="0" y="0" width={1} height={tileSize} fill={second} fillOpacity={0.6} />;
    } else if (finish === 'gingham') {
      const g = Math.max(7, W * 0.045);
      tileSize = g * 2;
      tile = (
        <>
          <Rect x="0" y="0" width={g * 2} height={g} fill={second} fillOpacity={0.42} />
          <Rect x="0" y="0" width={g} height={g * 2} fill={second} fillOpacity={0.42} />
        </>
      );
    } else {
      tileSize = Math.max(8, W * 0.05);
      tile = <Circle cx={tileSize / 2} cy={tileSize / 2} r={tileSize * 0.13} fill={second} fillOpacity={0.8} />;
    }
    return (
      <View style={[style, { backgroundColor: from }]} onLayout={onLayout}>
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
          <Defs>
            <Pattern id={pattern} x="0" y="0" width={tileSize} height={tileSize} patternUnits="userSpaceOnUse">
              {tile}
            </Pattern>
          </Defs>
          <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${pattern})`} />
        </Svg>
      </View>
    );
  }

  if (finish === 'shaderange' || finish === 'swatches') {
    const steps = shadeSteps(from, second);
    const across = finish === 'swatches';
    const band = across ? W / 5 : HH / 5;
    return (
      <View style={[style, { backgroundColor: second }]} onLayout={onLayout}>
        <Svg style={StyleSheet.absoluteFill} {...svgBox}>
          {steps.map((color, i) =>
            across ? (
              <Rect key={i} x={i * band} y="0" width={band + 0.5} height={H} fill={color} />
            ) : (
              <Rect key={i} x="0" y={i * band} width={W} height={i === 4 ? H - i * band : band + 0.5} fill={color} />
            ),
          )}
        </Svg>
      </View>
    );
  }

  if (finish === 'duo') {
    return (
      <View style={[style, styles.row]}>
        <View style={[styles.half, { backgroundColor: from }]} />
        <View style={[styles.half, { backgroundColor: second }]} />
      </View>
    );
  }

  if (finish === 'intopage') {
    return (
      <LinearGradient
        colors={intoPageColors(from, contentArea ?? to)}
        locations={intoPageLocations(share)}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={style}
        onLayout={onLayout}
      />
    );
  }

  return (
    <LinearGradient
      colors={colors.length >= 2 ? (colors as [string, string, ...string[]]) : [from, to]}
      start={{ x: 0, y: 0 }}
      end={{ x: 0, y: 1 }}
      style={style}
    />
  );
}

const styles = StyleSheet.create({
  clip: { overflow: 'hidden' },
  front: { position: 'absolute', top: 0, left: 0, right: 0 },
  row: { flexDirection: 'row' },
  half: { flex: 1 },
});
