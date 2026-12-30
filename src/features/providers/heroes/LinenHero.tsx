// src/features/providers/heroes/LinenHero.tsx
//
// The Linen page style (owner, 2026-12-24: "a branding template inspired by"
// an ivory nail-studio site; design canvas "Page style: Linen", references in
// .claude/handoffs/linen/). An ivory page with sand bands under the services
// and the work (the band is drawn by pourPalette, as Billboard's), espresso
// words, and each title a small spaced label over two lines of Cormorant
// Garamond, the second line in their colour.
//
// The top (hero 'linenTop'): what they do and where in small spaced capitals,
// the name in Cormorant small capitals with its second half in their colour,
// their logo over it all, two of their photos as little tilted cards at the
// edges, their photo, the stars and years, and a glossy Book pill in their
// colour with an arrow. Services (serviceLayout 'linenSwipe') are one photo
// at a time with the next leaning in either side, swinging round under a
// finger, the middle one's name big under it,
// the length and price in one capsule and its own Book pill. Policies (policies 'linenFolds') and
// their Questions are numbered rows (the policies all open, the Questions open on a tap). Reviews sit on sand cards, the
// work has a caption under each photo (photoLayout 'linenCaptions'), and the
// page ends on a sand card asking if they're ready, then the name large in
// lowercase.

import React, { useState } from "react";
import { Image as RNImage, Pressable, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import ReAnimated, { runOnJS, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
// Cormorant Garamond Light's capitals, measured for Parlour, which uses the same face.
import { parlourWidth } from "./ParlourHero";
import { NameText } from "./NameText";

export const LINEN_SERIF = "CormorantGaramond-Light";
export const LINEN_SANS = "Jost-Regular";
export const LINEN_SANS_MEDIUM = "Jost-Medium";
export const LINEN_SANS_LIGHT = "Jost-Light";

/** Opens on ivory with a warm taupe, as the site it's after. */
export const LINEN_IVORY = "#FBF9F4";
export const LINEN_TAUPE = "#7A6351";

const HEX = /^#[0-9a-f]{6}$/i;

export interface LinenColours {
  ground: string;
  dark: boolean;
  /** The sand band under the services and the work, and the review cards. */
  band: string;
  ink: string;
  soft: string;
  /** Fine rules, outlines and the dots that aren't on. */
  line: string;
  /** The second line of each title, in their colour: large, so 3:1. */
  title: string;
  /** Stars and small words in their colour: 4.5:1. */
  accent: string;
  /** The frame round a photo card. */
  frame: string;
  /** The glossy pill, top to foot, and its words. */
  button: readonly [string, string];
  onButton: string;
  /** The pill's fine rim. */
  rim: string;
}

/** The pill's lit top: their colour lifted toward white, only as far as
 *  the word on it still reads (4.5:1). */
function linenGloss(fill: string, word: string): string {
  for (const lift of [0.18, 0.12, 0.06]) {
    const top = blend(fill, "#FFFFFF", lift);
    if (contrastRatio(word, top) >= 4.5) return top;
  }
  return fill;
}

/** Linen's colours from their colour and the page's. */
export function linenColours(accent: string, page: string): LinenColours {
  const ground = HEX.test(page) ? page : LINEN_IVORY;
  const theirs = HEX.test(accent) ? accent : LINEN_TAUPE;
  const dark = isDarkColor(ground);
  const ink = dark ? "#F2EDE4" : "#261C16";
  const band = dark ? blend(ground, "#FFFFFF", 0.06) : blend(ground, theirs, 0.08);
  const onButton = contrastRatio("#FBF9F4", theirs) >= contrastRatio("#261C16", theirs) ? "#FBF9F4" : "#261C16";
  return {
    ground,
    dark,
    band,
    ink,
    soft: dark ? "#C4B4A4" : "#5F574D",
    line: withAlpha(ink, dark ? 0.2 : 0.15),
    title: accentOnSheet(theirs, band, 3),
    accent: accentOnSheet(theirs, band, 4.5),
    frame: dark ? blend(ground, "#FFFFFF", 0.14) : blend(ground, theirs, 0.22),
    // Book is their colour exactly as picked, lit from the top, as every
    // style's Book is the accent (owner, 2026-12-20; filled as picked, 12-23).
    button: [linenGloss(theirs, onButton), theirs],
    onButton,
    rim: dark ? "rgba(255,255,255,0.55)" : "rgba(170,160,150,0.75)",
  };
}

// ---------------------------------------------------------------------------
// The name in small capitals
// ---------------------------------------------------------------------------

/** The small capitals' size, as a share of a word's first capital. */
const SMALL = 0.78;
const TRACKING = 0.01;

/** How wide a run of words is in Linen's small capitals, as a share of the size. */
export function linenSmallCapsWidth(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const gaps = Math.max(0, words.length - 1) * 0.23;
  return gaps + words.reduce((sum, word) => {
    const first = word.slice(0, 1);
    const rest = word.slice(1);
    return sum + parlourWidth(first) + (rest ? parlourWidth(rest) * SMALL : 0) + word.length * TRACKING;
  }, 0);
}

/** The name in two halves: up to "by", or all but its last word, then the
 *  rest in their colour. One word stays whole, in the ink. */
export function linenNameHalves(text: string): { opening: string; close: string | null } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { opening: words.join(" "), close: null };
  const by = words.findIndex((word, index) => index > 0 && /^by$/i.test(word));
  // "Halo Lash & Brow" breaks before "Lash & Brow", never leaving "&" at a line's end.
  const joined = words.length > 2 && /^(&|and|\+)$/i.test(words[words.length - 2]!);
  const cut = by > 0 ? by : joined ? Math.max(1, words.length - 3) : words.length - 1;
  return { opening: words.slice(0, cut).join(" "), close: words.slice(cut).join(" ") };
}

/** One line of the small capitals: each word's first letter full size, the
 *  rest a step smaller, all capitals. */
function SmallCapsLine({ text, size, colour, face }: { text: string; size: number; colour: string; face: TextStyle | null }) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return (
    <Text style={withScriptRoom([styles.serif, { color: colour, fontSize: size, lineHeight: Math.round(size * 1.2), letterSpacing: size * TRACKING }, face])}>
      {words.map((word, index) => (
        <Text key={`${index}-${word}`}>
          {index > 0 ? " " : ""}
          {word.slice(0, 1).toUpperCase()}
          <Text style={{ fontSize: Math.round(size * SMALL) }}>{word.slice(1).toUpperCase()}</Text>
        </Text>
      ))}
    </Text>
  );
}

// ---------------------------------------------------------------------------
// The glossy pill
// ---------------------------------------------------------------------------

/** The glossy pill in their colour with an arrow up and out, as on the site. */
export function LinenPill({
  label,
  onPress,
  colours,
  accessibilityLabel,
  wide = false,
  disabled = false,
}: {
  label: string;
  onPress?: (() => void) | undefined;
  colours: LinenColours;
  accessibilityLabel?: string;
  /** At least 200pt across, for the top and the end card. */
  wide?: boolean;
  disabled?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={disabled || !onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: disabled || !onPress }}
      style={[styles.pill, wide && styles.pillWide, { borderColor: colours.rim, opacity: disabled ? 0.5 : 1 }]}
    >
      <LinearGradient colors={colours.button} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />
      <View pointerEvents="none" style={[styles.pillShine, { backgroundColor: withAlpha("#FFFFFF", colours.dark ? 0.5 : 0.18) }]} />
      <Text style={[styles.pillText, { color: colours.onButton }]} numberOfLines={1}>{label}</Text>
      <Feather name="arrow-up-right" size={16} color={colours.onButton} />
    </TouchableOpacity>
  );
}

// ---------------------------------------------------------------------------
// The top
// ---------------------------------------------------------------------------

/** How far in from the page's sides the top's words sit. */
const SIDE = 22;
/** Room kept clear each side for the tilted photo cards. */
const CARD_ROOM = 52;
/** The logo's size at the top. */
const LOGO_SIZE = 92;

export function LinenHero({
  pickedFont = null,
  name,
  phrase,
  location,
  accent,
  page,
  logo,
  portraitUri,
  photoUris,
  onOpenPhoto,
  onBookNow,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do as a phrase ("Nail artist"). */
  phrase: string;
  location: string;
  accent: string;
  page: string;
  /** Their logo at the size given (the hero's renderLogo), over everything
   *  (owner, 2026-12-24: the logo as well as the photos). */
  logo: (size: number) => React.ReactNode;
  portraitUri: string | null | undefined;
  /** Up to two of their photos, for the little tilted cards. */
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Left out where nothing can be booked here (a link-only page). */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const picked = useHeroNameCase();
  const colours = linenColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const photos = photoUris.slice(0, 2);
  const room = (width > 0 ? width : 390) - SIDE * 2 - (photos.length > 0 ? CARD_ROOM * 2 : 0);
  // Their own lettering pick wins; with none, the name is in small capitals.
  const asPicked = picked && picked !== "upper" ? letterName(name, "asWritten", picked) : null;
  const halves = linenNameHalves(asPicked ?? name);
  const widest = Math.max(linenSmallCapsWidth(halves.opening), halves.close ? linenSmallCapsWidth(halves.close) : 0, 0.3);
  const ownSize = Math.max(30, Math.min(52, Math.floor(room / widest)));
  const place = [phrase, location.trim()].filter(Boolean).join(" · ");
  // Their picked name font keeps this top's small capitals, in the room the
  // serif's were measured for.
  const face = pickedFaceOnly(pickedFont);
  const measured = [halves.opening, halves.close ?? ""].map(line => (asPicked ? line : line.toUpperCase()));
  const size = pickedFitSize(ownSize, measured, pickedFont, LINEN_SERIF);
  return (
    <View onLayout={onLayout} style={[styles.top, photos.length > 1 && styles.topWithCards]}>
      {photos[0] ? <TiltedPhoto uri={photos[0]} side="right" colours={colours} onPress={onOpenPhoto ? () => onOpenPhoto(0) : undefined} /> : null}
      {photos[1] ? <TiltedPhoto uri={photos[1]} side="left" colours={colours} onPress={onOpenPhoto ? () => onOpenPhoto(1) : undefined} /> : null}
      <View style={styles.logo}>{logo(LOGO_SIZE)}</View>
      {place ? <Text style={[styles.label, styles.centred, { color: colours.ink }]}>{place}</Text> : null}
      <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.name}>
        {asPicked ? (
          <>
            <NameText style={withScriptRoom([styles.serif, styles.centred, { color: colours.ink, fontSize: size, lineHeight: Math.round(size * 1.2) }, face])}>{halves.opening}</NameText>
            {halves.close ? <Text style={withScriptRoom([styles.serif, styles.centred, { color: colours.title, fontSize: size, lineHeight: Math.round(size * 1.2) }, face])}>{halves.close}</Text> : null}
          </>
        ) : (
          <>
            <SmallCapsLine text={halves.opening} size={size} colour={colours.ink} face={face} />
            {halves.close ? <SmallCapsLine text={halves.close} size={size} colour={colours.title} face={face} /> : null}
          </>
        )}
      </View>
      {tick ? <View style={styles.tick}>{tick}</View> : null}
      {portraitUri ? (
        <RNImage
          source={{ uri: portraitUri }}
          style={[styles.portrait, { borderColor: colours.title }]}
          fadeDuration={0}
          accessible
          accessibilityRole="image"
          accessibilityLabel={`Photo of ${name}`}
        />
      ) : null}
      {onBookNow ? (
        <View style={styles.topBook}>
          <LinenPill label={tr("discover.page.book")} accessibilityLabel={tr("discover.page.bookNowGoToServices")} onPress={onBookNow} colours={colours} wide />
        </View>
      ) : null}
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** One of the little photo cards tilted at the top's edges. */
function TiltedPhoto({ uri, side, colours, onPress }: { uri: string; side: "left" | "right"; colours: LinenColours; onPress?: (() => void) | undefined }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={tr("discover.page.linenTopPhoto")}
      style={[styles.tilted, side === "right" ? styles.tiltedRight : styles.tiltedLeft, { borderColor: colours.ground }]}
    >
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Titles
// ---------------------------------------------------------------------------

/** Linen's two lines under each section's label, the second in their colour
 *  (owner approved the wording on the canvas, 2026-12-24). A section that
 *  isn't here has its own title in the serif instead. */
export const LINEN_LINES: Partial<Record<PageSectionKey, readonly [string, string]>> = {
  services: ["Pick your", "next look."],
  about: ["The hands behind", "every look."],
  reviews: ["In their", "own words."],
  portfolio: ["Saw it. Saved it.", "Booked it."],
  policies: ["Before", "you book."],
  faq: ["Good", "to know."],
};

/** A Linen title: the section's name as a small spaced label over the two
 *  serif lines; or, for a section without lines, its name in the serif.
 *  `small` is the label alone, for the two columns of hours and contact. */
export function LinenTitle({ section, custom, title, colours, small = false }: {
  section: PageSectionKey;
  /** The name the provider gave the section, if they did. */
  custom: string | null;
  /** The usual title. */
  title: string;
  colours: LinenColours;
  small?: boolean;
}) {
  const words = custom ?? title;
  const lines = small ? undefined : LINEN_LINES[section];
  if (small) {
    return <Text accessibilityRole="header" accessibilityLabel={words} style={[styles.label, styles.titleSmall, { color: colours.ink }]}>{words}</Text>;
  }
  if (!lines) {
    return <Text accessibilityRole="header" accessibilityLabel={words} style={[styles.serif, styles.titleOnly, { color: colours.ink }]}>{words}</Text>;
  }
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={words} style={styles.title}>
      <Text style={[styles.label, { color: colours.ink }]}>{words}</Text>
      <Text style={[styles.serif, styles.titleLines, { color: colours.ink }]}>
        {lines[0]}
        {"\n"}
        <Text style={{ color: colours.title }}>{lines[1]}</Text>
      </Text>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Numbered rows that open: the policies and the questions
// ---------------------------------------------------------------------------

export interface LinenFold {
  key: string;
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

/** Rows numbered 01, 02…, each opening to its words; the first starts open. */
export function LinenFolds({ rows, colours, allOpen = false }: {
  rows: readonly LinenFold[];
  colours: LinenColours;
  /** Every row shown open, with no plus or minus: the policies (owner,
   *  2026-12-24: "I just want them on show"). The Questions still fold. */
  allOpen?: boolean;
}) {
  const [open, setOpen] = useState<string | null>(rows[0]?.key ?? null);
  return (
    <View style={[styles.folds, { borderTopColor: colours.line }]}>
      {rows.map((row, index) => {
        const isOpen = allOpen || open === row.key;
        const number = <Text style={[styles.foldNumber, { color: colours.soft }]}>{String(index + 1).padStart(2, "0")}</Text>;
        const label = <Text style={[styles.foldLabel, { color: colours.ink }]}>{row.label}</Text>;
        return (
          <View key={row.key} style={[styles.fold, { borderBottomColor: colours.line }]}>
            {allOpen ? (
              <View accessible accessibilityRole="header" accessibilityLabel={row.label} style={styles.foldHead}>
                {number}
                {label}
              </View>
            ) : (
            <TouchableOpacity
              onPress={() => setOpen(isOpen ? null : row.key)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={row.label}
              accessibilityState={{ expanded: isOpen }}
              style={styles.foldHead}
            >
              {number}
              {label}
              <Ionicons name={isOpen ? "remove" : "add"} size={22} color={colours.ink} />
            </TouchableOpacity>
            )}
            {isOpen ? (
              <View style={styles.foldBody}>
                {row.value ? <Text style={[styles.foldText, { color: colours.soft }]}>{row.value}</Text> : null}
                {row.notes?.map((note, noteIndex) => <Text key={`${noteIndex}-${note}`} style={[styles.foldText, { color: colours.soft }]}>{note}</Text>)}
                {row.tag ? <Text style={[styles.foldText, { color: colours.accent }]}>{row.tag}</Text> : null}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The services: one photo in front, the next ones behind it either side
// ---------------------------------------------------------------------------

/** Each side of the middle photo, where the next ones show from behind it
 *  (owner, 2026-12-24: "i should see the image at the side more"). */
export const LINEN_SIDE_ROOM = 44;
/** The same room beside the Photo Wheel's middle photo, whose next ones
 *  stand on the rim rather than behind. */
export const PHOTO_WHEEL_SIDE_ROOM = 34;
/** The middle photo, height to width. */
export const LINEN_PHOTO_RATIO = 1.25;
/** The frame round each photo. */
export const LINEN_FRAME = 5;
/** Past this many services the dots would run too wide, so it counts instead. */
const MAX_DOTS = 8;
/** How small the photos behind are drawn, and how much darker. */
const SIDE_SCALE = 0.86;
const SIDE_SHADE = 0.22;
/** How far into the page's sides a photo behind may show: a little short
 *  of the screen's edge, so it still reads as a photo. */
const EDGE_GAP = 6;
/** How far out the two photos swing as they swap, in photo widths, so a
 *  turn reads as one being dealt out and the next brought in, under the
 *  finger (owner, 2026-12-24: "the switch should be a bit bigger, like a drag"). */
const SWAP_SWING = 0.3;
/** The most photos one drag or flick turns. */
const MOST_TURN = 2;
/** Photos drawn each side of the middle: more than a drag can bring in. */
const DRAWN = MOST_TURN + 1;
const TURN_SPRING = { damping: 20, stiffness: 170, mass: 0.9 };

/** How far across the next photo's middle sits: it's tucked behind the
 *  middle photo with only a strip showing past its edge (owner, 2026-12-24:
 *  "a behind situation", peeking out both sides). */
function sideOffset(photoWidth: number, strip: number): number {
  "worklet";
  return photoWidth / 2 + strip - (photoWidth / 2) * SIDE_SCALE;
}

/** How much of a photo behind shows past the middle one's edge: the room
 *  beside it, and whatever of the page's sides the photos may reach into. */
export function linenBehindStrip(bleed: number): number {
  "worklet";
  return LINEN_SIDE_ROOM + Math.max(0, bleed - EDGE_GAP);
}

/** Where a photo sits `d` photos from the middle (a fraction while it turns):
 *  the middle one in front and full size, the next ones behind it either
 *  side, smaller and darker, the ones past them gone. A turn swaps them: the
 *  front one swings out to its side and back behind as the one behind swings
 *  out the other way and comes forward. */
export function linenCarouselPlace(d: number, photoWidth: number, strip: number = LINEN_SIDE_ROOM): TurnPlace {
  "worklet";
  const far = Math.abs(d);
  const near = Math.min(far, 1);
  const side = d < 0 ? -1 : d > 0 ? 1 : 0;
  const across = sideOffset(photoWidth, strip);
  // Out and back over one turn: nothing at rest, the most halfway.
  const swing = photoWidth * SWAP_SWING * Math.sin(Math.PI * near);
  return {
    x: side * (across * far + swing),
    y: 0,
    deg: 0,
    scale: 1 - (1 - SIDE_SCALE) * near,
    opacity: far <= 1 ? 1 : Math.max(0, 1 - (far - 1) * 2),
    shade: SIDE_SHADE * near,
  };
}

/** Where a photo turns to, `d` photos from the middle. `deg` is a lean away
 *  (round the upright) for "lean", a tilt (in the screen's plane) for "wheel". */
export interface TurnPlace {
  x: number; y: number; deg: number; scale: number; opacity: number;
  /** How much darker it's drawn (Linen's photos behind). */
  shade?: number;
}

/** The photos in the order they're drawn: furthest first, the middle one
 *  last. A view drawn later sits on top, and that holds on every phone,
 *  whereas an animated zIndex doesn't reorder views on iOS, which left the
 *  right-hand photo drawn over the middle one. */
export function linenDrawOrder(turned: number, ks: readonly number[]): number[] {
  return [...ks].sort((a, b) => Math.abs(b - turned) - Math.abs(a - turned) || a - b);
}

/** The Photo Wheel (Custom's services, owner 2026-12-24: "I did like this
 *  previous look"): how far round the wheel one photo is from the next, and
 *  the wheel's radius in middle-photo widths, so the next photo's middle sits
 *  0.82 of a photo across and a good part of it shows past the edge. */
const WHEEL_STEP_DEG = 18;
const WHEEL_RADIUS = 2.65;
const WHEEL_SIDE_SCALE = 0.86;

/** On the wheel: the middle photo upright, the ones round from it lower,
 *  smaller and tilted away, gone by the second round. */
export function photoWheelPlace(d: number, photoWidth: number): TurnPlace {
  "worklet";
  const deg = d * WHEEL_STEP_DEG;
  const rad = (deg * Math.PI) / 180;
  const radius = photoWidth * WHEEL_RADIUS;
  const far = Math.abs(d);
  return {
    x: radius * Math.sin(rad),
    y: radius * (1 - Math.cos(rad)),
    deg,
    scale: 1 - (1 - WHEEL_SIDE_SCALE) * Math.min(far, 1),
    opacity: far <= 1 ? 1 : Math.max(0, 2 - far),
  };
}

/** The two ways the photos turn: Linen's leaning row, or Custom's wheel. */
export type PhotoTurnShape = "lean" | "wheel";

/** Whether the photos come back round past the last. With two services that
 *  would show the other one on both sides at once (owner, 2026-12-24: "if
 *  there's only 2 there's only 2"), so two, like one, stop at the ends. */
export function linenCarouselLoops(count: number): boolean {
  return count >= 3;
}

/** Which photos to draw with `turned` in the middle: a few either side when
 *  they come back round, otherwise each service once, in its own place. */
export function linenCarouselDrawn(turned: number, count: number): number[] {
  const drawn: number[] = [];
  if (linenCarouselLoops(count)) {
    for (let k = turned - DRAWN; k <= turned + DRAWN; k++) drawn.push(k);
  } else {
    for (let k = 0; k < count; k++) drawn.push(k);
  }
  return drawn;
}

/** Which service the photo `k` turns from the first shows: it comes back round. */
export function linenCarouselService(k: number, count: number): number {
  return ((k % count) + count) % count;
}

export interface LinenCarouselPhoto {
  /** The service's first photo, or null for a plain card with its initial. */
  source: React.ComponentProps<typeof Image>["source"] | null;
  name: string;
}

/**
 * The services, one photo at a time (owner, 2026-12-24: the old look, but the
 * switch rotating): the middle service's photo flat, the next ones leaning in
 * either side. A drag swings them all round with the finger, the next photo
 * turning in to the middle as this one turns out to the side, and it settles
 * on the nearest; a flick turns further. Under it is the middle service's
 * card (name, capsule and Book, the list's own card, so booking works as
 * everywhere else) and dots. A tap on a photo either side turns to it; the
 * middle one opens its photos. No arrows (owner, 2026-12-24).
 */
export function LinenCarousel({
  count,
  index,
  onTurn,
  photos,
  photoWidth,
  bleed = 0,
  shape = "lean",
  onOpenPhotos,
  colours,
  children,
}: {
  count: number;
  index: number;
  /** The service now in the middle. With three or more, past either end it
   *  comes round to the other; two stop at the ends. */
  onTurn: (index: number) => void;
  /** Each service's photo, in the list's order. */
  photos: readonly LinenCarouselPhoto[];
  photoWidth: number;
  /** How far it may reach past the list into the page's sides, so the
   *  leaning photos show more than a sliver. */
  bleed?: number;
  /** Linen's leaning row ("lean"), or the Photo Wheel ("wheel"), whose card
   *  stays centred and still while the photos turn. */
  shape?: PhotoTurnShape;
  /** Opens the middle service's photos full size. */
  onOpenPhotos: (index: number) => void;
  colours: LinenColours;
  children: React.ReactNode;
}) {
  useTranslation();
  const photoHeight = Math.round(photoWidth * LINEN_PHOTO_RATIO);
  // How far it has turned, in photos: it never wraps, so turning past
  // the last service comes round to the first without a jump back.
  const [turned, setTurned] = useState(index);
  // The photo nearest the middle, drawn on top. It changes halfway through a
  // drag, where the two photos swap places, not only when it settles.
  const [front, setFront] = useState(index);
  const position = useSharedValue(index);
  const start = useSharedValue(index);
  const settle = (to: number) => {
    if (to !== turned) Haptics.selectionAsync().catch(() => {});
    setTurned(to);
    onTurn(linenCarouselService(to, count));
  };
  const loops = linenCarouselLoops(count);
  const spin = (step: number) => {
    // Two stop at the ends: a turn past one goes back to the other.
    const to = loops ? turned + step : ((turned + step) % count + count) % count;
    position.value = withSpring(to, TURN_SPRING);
    settle(to);
  };
  useAnimatedReaction(
    () => Math.round(position.value),
    (now, before) => {
      if (now !== before) runOnJS(setFront)(now);
    },
  );
  const wheel = shape === "wheel";
  const strip = linenBehindStrip(bleed);
  // A drag of one photo's spacing turns the wheel one. Linen's front photo
  // swings out under the finger as it goes, so there a turn takes as far as
  // it swings.
  const slot = Math.max(1, wheel ? photoWheelPlace(1, photoWidth).x : linenCarouselPlace(0.5, photoWidth, strip).x * 1.6);
  // The wheel's rim drops below the middle photo: room for the next ones' lower edge.
  const drop = wheel ? Math.ceil(photoWheelPlace(1, photoWidth).y) + 12 : 8;
  const pan = Gesture.Pan()
    .enabled(count > 1)
    // Sideways only: an up-or-down drag is left to the page, so it still scrolls.
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      start.value = Math.round(position.value);
    })
    .onUpdate(e => {
      const most = MOST_TURN + 0.4;
      const dragged = start.value + Math.max(-most, Math.min(most, -e.translationX / slot));
      // Two stop at the ends, giving a little past them, then springing back.
      position.value = loops ? dragged : Math.max(-0.2, Math.min(count - 0.8, dragged));
    })
    .onEnd((e, success) => {
      if (!success) {
        // An interrupted drag must return to the service still shown below.
        position.value = withSpring(turned, TURN_SPRING);
        return;
      }
      // Where a flick would carry it, then the nearest photo to that.
      const carried = position.value - (e.velocityX / slot) * 0.18;
      const turnedTo = start.value + Math.max(-MOST_TURN, Math.min(MOST_TURN, Math.round(carried - start.value)));
      const to = loops ? turnedTo : Math.max(0, Math.min(count - 1, turnedTo));
      position.value = withSpring(to, { ...TURN_SPRING, velocity: -e.velocityX / slot });
      runOnJS(settle)(to);
    });
  const drawn = linenCarouselDrawn(turned, count);
  return (
    <View>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <View style={[styles.carousel, { height: photoHeight + drop, marginHorizontal: -bleed }]}>
          {linenDrawOrder(front, drawn).map(k => {
            const service = linenCarouselService(k, count);
            return (
              <CarouselPhoto
                // Each spot keeps its photo as they turn, so none is drawn again.
                key={k}
                k={k}
                position={position}
                photo={photos[service] ?? { source: null, name: "" }}
                width={photoWidth}
                height={photoHeight}
                colours={colours}
                middle={k === turned}
                // Only the middle photo and the two leaning in can be tapped:
                // the ones past them are see-through but would still catch it.
                showing={Math.abs(k - turned) <= 1}
                wheel={wheel}
                strip={strip}
                onPress={() => (k === turned ? onOpenPhotos(service) : spin(k - turned))}
              />
            );
          })}
        </View>
      </GestureDetector>
      {count > 1 ? (
        // No arrows (owner, 2026-12-24): a screen reader turns it here,
        // swiping up or down on where it's at.
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel={`${index + 1} / ${count}`}
          accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
          onAccessibilityAction={e => spin(e.nativeEvent.actionName === "decrement" ? -1 : 1)}
        >
          {count > MAX_DOTS ? (
            <Text style={[styles.swipeCount, { color: colours.ink }]}>{`${index + 1} / ${count}`}</Text>
          ) : (
            <View style={styles.dots}>
              {Array.from({ length: count }, (_, i) => (
                <View key={i} style={[styles.dot, i === index ? [styles.dotOn, { backgroundColor: colours.ink }] : { backgroundColor: withAlpha(colours.ink, 0.35) }]} />
              ))}
            </View>
          )}
        </View>
      ) : null}
      {/* Only the photos turn. Keep one stable, full-width area for the service. */}
      <View style={styles.carouselCard}>{children}</View>
    </View>
  );
}

/** One service's photo, placed by how far the photos have turned. */
function CarouselPhoto({ k, position, photo, width, height, colours, middle, showing, wheel, strip, onPress }: {
  k: number;
  position: SharedValue<number>;
  photo: LinenCarouselPhoto;
  width: number;
  height: number;
  colours: LinenColours;
  middle: boolean;
  showing: boolean;
  wheel: boolean;
  strip: number;
  onPress: () => void;
}) {
  const placed = useAnimatedStyle(() => {
    const d = k - position.value;
    const at = wheel ? photoWheelPlace(d, width) : linenCarouselPlace(d, width, strip);
    return {
      opacity: at.opacity,
      transform: wheel
        ? [{ translateX: at.x }, { translateY: at.y }, { rotate: `${at.deg}deg` }, { scale: at.scale }]
        : [{ translateX: at.x }, { scale: at.scale }],
    };
  });
  const shaded = useAnimatedStyle(() => {
    const d = k - position.value;
    return { opacity: wheel ? 0 : linenCarouselPlace(d, width, strip).shade ?? 0 };
  });
  return (
    <ReAnimated.View pointerEvents={showing ? "auto" : "none"} style={[styles.carouselPhoto, { width, height, marginLeft: -width / 2 }, placed]}>
      <Pressable
        onPress={onPress}
        accessible={middle}
        accessibilityRole="imagebutton"
        accessibilityLabel={photo.name}
        importantForAccessibility={middle ? "auto" : "no-hide-descendants"}
        style={[styles.carouselFrame, { borderColor: colours.frame, backgroundColor: colours.frame }]}
      >
        {photo.source ? (
          <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} cachePolicy="memory-disk" />
        ) : (
          <View style={styles.carouselBlank}>
            <Text style={[styles.serif, styles.carouselInitial, { color: colours.title }]}>{photo.name.trim().slice(0, 1).toUpperCase()}</Text>
          </View>
        )}
        {/* The photos behind are a little darker, so the front one reads as in front. */}
        <ReAnimated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.carouselShade, shaded]} />
      </Pressable>
    </ReAnimated.View>
  );
}

// ---------------------------------------------------------------------------
// Reviews, About, the foot
// ---------------------------------------------------------------------------

/** One review on a sand card: the stars, their words, a round initial, the name and when. */
export function LinenReviewCard({ name, date, stars, comment, colours }: {
  name: string;
  date: string;
  stars: number;
  comment: string | null | undefined;
  colours: LinenColours;
}) {
  const initial = name.trim().slice(0, 1).toUpperCase() || "·";
  return (
    <View style={[styles.review, { backgroundColor: colours.band, borderColor: colours.line }]}>
      <Text style={[styles.stars, { color: colours.accent }]} accessibilityLabel={tr("discover.page.ratedA11y", { rating: String(stars) })}>
        {"★".repeat(Math.max(0, Math.min(5, Math.round(stars))))}
      </Text>
      {comment ? <Text style={[styles.body, styles.reviewWords, { color: colours.ink }]}>{comment}</Text> : null}
      <View style={styles.reviewer}>
        <View style={[styles.initial, { backgroundColor: colours.frame }]}>
          <Text style={[styles.initialText, { color: colours.ink }]}>{initial}</Text>
        </View>
        <View style={styles.reviewerWords}>
          <Text style={[styles.reviewerName, { color: colours.ink }]} numberOfLines={1}>{name}</Text>
          <Text style={[styles.small, { color: colours.soft }]} numberOfLines={1}>{date}</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * Which two photos sit above Linen's About. Picked ones come first: the first
 * pick is the big photo, the second goes over its corner (else their first
 * work photo that isn't the big one). With none picked, the big one is their
 * own photo with their first work photo over it, or that work photo alone.
 */
export function linenAboutPair(
  picks: readonly string[],
  portraitUri: string | null | undefined,
  usual: readonly string[],
): { main: string | null; second: string | null } {
  if (picks[0]) {
    return { main: picks[0], second: picks[1] ?? usual.find(uri => uri !== picks[0]) ?? null };
  }
  if (portraitUri) return { main: portraitUri, second: usual[0] ?? null };
  return { main: usual[0] ?? null, second: null };
}

/** The About's photos: a big rounded one, a second over its corner (linenAboutPair). */
export function LinenAboutPhotos({ main, second, name, colours }: {
  main: string | null;
  second: string | null;
  name: string;
  colours: LinenColours;
}) {
  if (!main) return null;
  return (
    <View style={[styles.aboutPhotos, !second && styles.aboutPhotosAlone]}>
      <RNImage
        source={{ uri: main }}
        style={[styles.aboutMain, { backgroundColor: colours.band }]}
        fadeDuration={0}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Photo of ${name}`}
      />
      {second ? (
        <RNImage
          source={{ uri: second }}
          style={[styles.aboutSecond, { borderColor: colours.ground, backgroundColor: colours.band }]}
          fadeDuration={0}
          accessible={false}
        />
      ) : null}
    </View>
  );
}

/** The foot: a sand card asking if they're ready, with Book; then the name
 *  large in lowercase, their Instagram and "Thank you for choosing me". */
export function LinenFoot({ name, handle, colours, onBook, onInstagram }: {
  name: string;
  handle: string;
  colours: LinenColours;
  /** Back up to the services; left out on a link-only page, and so is the card. */
  onBook?: (() => void) | undefined;
  onInstagram: () => void;
}) {
  useTranslation();
  const picked = useHeroNameCase();
  return (
    <View style={styles.foot}>
      {onBook ? (
        <View style={[styles.endCard, { backgroundColor: colours.band }]}>
          <Text style={[styles.label, styles.centred, { color: colours.ink }]}>{tr("discover.page.linenEndLabel")}</Text>
          <Text style={[styles.endLines, { color: colours.ink }]}>
            {tr("discover.page.linenEndFirst")}
            {"\n"}
            <Text style={{ color: colours.title }}>{tr("discover.page.linenEndSecond")}</Text>
          </Text>
          <View style={styles.endBook}>
            <LinenPill label={tr("discover.page.book")} accessibilityLabel={tr("discover.page.bookNowGoToServices")} onPress={onBook} colours={colours} wide />
          </View>
        </View>
      ) : null}
      <Text style={[styles.serif, styles.footName, { color: colours.ink }]} accessibilityRole="header">{letterName(name, "lower", picked)}</Text>
      {handle ? (
        <TouchableOpacity onPress={onInstagram} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`}>
          <Text style={[styles.body, styles.centred, { color: colours.soft }]}>{`@${handle}`}</Text>
        </TouchableOpacity>
      ) : null}
      <Text style={[styles.small, styles.centred, styles.thanks, { color: colours.soft }]}>{tr("discover.page.parlourThankYou")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  serif: { fontFamily: LINEN_SERIF, fontWeight: "400" },
  centred: { textAlign: "center" },
  label: { fontFamily: LINEN_SANS_MEDIUM, fontWeight: "400", fontSize: 12, lineHeight: 16, letterSpacing: 2.6, textTransform: "uppercase" },
  body: { fontFamily: LINEN_SANS, fontWeight: "400", fontSize: 15, lineHeight: 25 },
  small: { fontFamily: LINEN_SANS, fontWeight: "400", fontSize: 13, lineHeight: 18 },

  top: { width: "100%", paddingTop: 6, paddingBottom: 40, paddingHorizontal: SIDE, alignItems: "center" },
  // Tall enough that the lower tilted card never hangs over the services.
  topWithCards: { minHeight: 480 },
  name: { marginTop: 20, alignItems: "center" },
  tick: { marginTop: 8 },
  logo: { marginBottom: 18 },
  portrait: { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, marginTop: 20 },
  topBook: { marginTop: 24 },
  details: { marginTop: 18, alignItems: "center" },
  tilted: { position: "absolute", width: 86, height: 112, borderRadius: 14, borderWidth: 3, overflow: "hidden", opacity: 0.9, shadowColor: "#261C16", shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
  tiltedRight: { top: 150, right: -22, transform: [{ rotate: "6deg" }] },
  tiltedLeft: { top: 330, left: -18, transform: [{ rotate: "-7deg" }] },

  pill: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, minHeight: 52, paddingHorizontal: 26, borderRadius: 26, borderWidth: 1, overflow: "hidden", shadowColor: "#261C16", shadowOpacity: 0.22, shadowRadius: 12, shadowOffset: { width: 0, height: 8 }, elevation: 4 },
  pillWide: { minWidth: 200 },
  pillShine: { position: "absolute", top: 0, left: 14, right: 14, height: 1 },
  pillText: { fontFamily: LINEN_SANS_MEDIUM, fontWeight: "400", fontSize: 16, lineHeight: 21 },

  title: { marginBottom: 22 },
  titleLines: { marginTop: 14, fontSize: 40, lineHeight: 48 },
  titleOnly: { fontSize: 36, lineHeight: 44, marginBottom: 16 },
  titleSmall: { marginBottom: 12 },

  folds: { borderTopWidth: StyleSheet.hairlineWidth },
  fold: { borderBottomWidth: StyleSheet.hairlineWidth },
  foldHead: { flexDirection: "row", alignItems: "center", gap: 16, minHeight: 60, paddingVertical: 14 },
  foldNumber: { width: 22, fontFamily: LINEN_SANS, fontSize: 13, lineHeight: 18 },
  foldLabel: { flex: 1, minWidth: 0, fontFamily: LINEN_SANS, fontSize: 16, lineHeight: 22 },
  foldBody: { paddingLeft: 38, paddingBottom: 18, gap: 6 },
  foldText: { fontFamily: LINEN_SANS, fontSize: 15, lineHeight: 23 },

  // Clipped at the band's edges, so the leaning photos never widen the page.
  carousel: { overflow: "hidden" },
  carouselPhoto: { position: "absolute", top: 4, left: "50%", borderRadius: 22, shadowColor: "#261C16", shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 4 },
  carouselFrame: { flex: 1, borderRadius: 22, borderWidth: LINEN_FRAME, overflow: "hidden" },
  carouselShade: { backgroundColor: "#000" },
  carouselBlank: { flex: 1, alignItems: "center", justifyContent: "center" },
  carouselInitial: { fontSize: 64, lineHeight: 78 },
  carouselCard: { alignSelf: "stretch", marginTop: 4 },
  dots: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 7, marginTop: 20 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotOn: { width: 24 },
  swipeCount: { marginTop: 20, textAlign: "center", fontFamily: LINEN_SANS_MEDIUM, fontSize: 13, letterSpacing: 0.6 },

  review: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 22, marginBottom: 14 },
  stars: { fontSize: 15, lineHeight: 20, letterSpacing: 2 },
  reviewWords: { marginTop: 10 },
  reviewer: { flexDirection: "row", alignItems: "center", gap: 12, marginTop: 16 },
  initial: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center" },
  initialText: { fontFamily: LINEN_SANS_MEDIUM, fontSize: 14 },
  reviewerWords: { flex: 1, minWidth: 0 },
  reviewerName: { fontFamily: LINEN_SANS_MEDIUM, fontWeight: "400", fontSize: 15, lineHeight: 20 },

  aboutPhotos: { height: 300, marginBottom: 30 },
  aboutPhotosAlone: { height: 270 },
  aboutMain: { position: "absolute", top: 0, left: 0, width: "76%", height: 260, borderTopLeftRadius: 26, borderTopRightRadius: 26, borderBottomRightRadius: 26, borderBottomLeftRadius: 40 },
  aboutSecond: { position: "absolute", bottom: 0, right: 0, width: "46%", height: 130, borderRadius: 18, borderWidth: 6 },

  foot: { alignItems: "center", paddingTop: 10, paddingBottom: 10 },
  endCard: { alignSelf: "stretch", alignItems: "center", borderRadius: 28, paddingVertical: 44, paddingHorizontal: 20, marginBottom: 50 },
  endLines: { marginTop: 22, fontFamily: LINEN_SANS_LIGHT, fontWeight: "400", fontSize: 21, lineHeight: 32, letterSpacing: 4, textAlign: "center", textTransform: "uppercase" },
  endBook: { marginTop: 26 },
  footName: { fontSize: 52, lineHeight: 63, textAlign: "center" },
  thanks: { marginTop: 14 },
});
