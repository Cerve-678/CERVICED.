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
// two of their photos as little tilted cards at the edges, their photo, the
// stars and years, and a glossy Book pill in their colour with an arrow. Services
// (serviceLayout 'linenSwipe') are one photo card at a time with the ones
// either side leaning away, the name big under it, the length and price in
// one capsule and its own Book pill. Policies (policies 'linenFolds') and
// their Questions are numbered rows that open. Reviews sit on sand cards, the
// work has a caption under each photo (photoLayout 'linenCaptions'), and the
// page ends on a sand card asking if they're ready, then the name large in
// lowercase.

import React, { useEffect, useState } from "react";
import { Image as RNImage, Pressable, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import ReAnimated, { runOnJS, useAnimatedStyle, useSharedValue, withSpring } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFaceOnly } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
// Cormorant Garamond Light's capitals, measured for Parlour, which uses the same face.
import { parlourWidth } from "./ParlourHero";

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

export function LinenHero({
  pickedFont = null,
  name,
  phrase,
  location,
  accent,
  page,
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
  const size = Math.max(30, Math.min(52, Math.floor(room / widest)));
  const place = [phrase, location.trim()].filter(Boolean).join(" · ");
  // Their picked name font keeps this top's size and small capitals.
  const face = pickedFaceOnly(pickedFont);
  return (
    <View onLayout={onLayout} style={[styles.top, photos.length > 1 && styles.topWithCards]}>
      {photos[0] ? <TiltedPhoto uri={photos[0]} side="right" colours={colours} onPress={onOpenPhoto ? () => onOpenPhoto(0) : undefined} /> : null}
      {photos[1] ? <TiltedPhoto uri={photos[1]} side="left" colours={colours} onPress={onOpenPhoto ? () => onOpenPhoto(1) : undefined} /> : null}
      {place ? <Text style={[styles.label, styles.centred, { color: colours.ink }]}>{place}</Text> : null}
      <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.name}>
        {asPicked ? (
          <>
            <Text style={withScriptRoom([styles.serif, styles.centred, { color: colours.ink, fontSize: size, lineHeight: Math.round(size * 1.2) }, face])}>{halves.opening}</Text>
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
export function LinenFolds({ rows, colours }: { rows: readonly LinenFold[]; colours: LinenColours }) {
  const [open, setOpen] = useState<string | null>(rows[0]?.key ?? null);
  return (
    <View style={[styles.folds, { borderTopColor: colours.line }]}>
      {rows.map((row, index) => {
        const isOpen = open === row.key;
        return (
          <View key={row.key} style={[styles.fold, { borderBottomColor: colours.line }]}>
            <TouchableOpacity
              onPress={() => setOpen(isOpen ? null : row.key)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={row.label}
              accessibilityState={{ expanded: isOpen }}
              style={styles.foldHead}
            >
              <Text style={[styles.foldNumber, { color: colours.soft }]}>{String(index + 1).padStart(2, "0")}</Text>
              <Text style={[styles.foldLabel, { color: colours.ink }]}>{row.label}</Text>
              <Ionicons name={isOpen ? "remove" : "add"} size={22} color={colours.ink} />
            </TouchableOpacity>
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
// The services: one photo card at a time
// ---------------------------------------------------------------------------

/** Each side of the card, left for the photos either side to lean in from. */
export const LINEN_SIDE_ROOM = 34;
/** The card's photo, height to width. */
export const LINEN_PHOTO_RATIO = 1.25;
/** The frame round the card's photo. */
export const LINEN_FRAME = 5;
/** Past this many services the dots would run too wide, so it counts instead. */
const MAX_DOTS = 8;
/** How far a drag has to go to turn, in points; or how fast a flick. */
const TURN_DRAG = 60;
const TURN_FLICK = 600;

/**
 * The swipe: the service's own card in the middle (its photo, name, capsule
 * and Book are the list's card, so booking works as everywhere else), the
 * photos of the ones either side leaning away behind it, round arrows over
 * the photo's middle and dots under it. A sideways drag turns it.
 */
export function LinenSwipe({
  count,
  index,
  onTurn,
  photoHeight,
  neighbours,
  colours,
  children,
}: {
  count: number;
  index: number;
  /** Turns to that card. Past either end it comes round to the other. */
  onTurn: (index: number) => void;
  /** The card's photo's height, frame included, so the arrows sit at its middle. */
  photoHeight: number;
  /** The photos of the cards before and after, when they have one. */
  neighbours: { before: string | null; after: string | null };
  colours: LinenColours;
  children: React.ReactNode;
}) {
  useTranslation();
  const x = useSharedValue(0);
  const turn = (step: 1 | -1) => {
    Haptics.selectionAsync().catch(() => {});
    onTurn((index + step + count) % count);
  };
  useEffect(() => {
    x.value = 0;
  }, [index, x]);
  const pan = Gesture.Pan()
    .enabled(count > 1)
    // Sideways only: an up-or-down drag is left to the page, so it still scrolls.
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onUpdate(e => {
      x.value = e.translationX * 0.6;
    })
    .onEnd(e => {
      const far = Math.abs(e.translationX) > TURN_DRAG || Math.abs(e.velocityX) > TURN_FLICK;
      if (far) runOnJS(turn)(e.translationX < 0 ? 1 : -1);
      else x.value = withSpring(0, { damping: 18, stiffness: 220 });
    });
  const cardStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const sideHeight = Math.round(photoHeight * 0.8);
  const sideTop = Math.round((photoHeight - sideHeight) / 2);
  return (
    <View>
      <View>
        {count > 1 ? (
          <>
            <SidePhoto uri={neighbours.before} side="left" top={sideTop} height={sideHeight} colours={colours} />
            <SidePhoto uri={neighbours.after} side="right" top={sideTop} height={sideHeight} colours={colours} />
          </>
        ) : null}
        <GestureDetector gesture={pan} touchAction="pan-y">
          <ReAnimated.View style={[styles.swipeCard, cardStyle]}>{children}</ReAnimated.View>
        </GestureDetector>
        {count > 1 ? (
          <>
            <RoundArrow side="left" top={photoHeight / 2 - 22} colours={colours} onPress={() => turn(-1)} />
            <RoundArrow side="right" top={photoHeight / 2 - 22} colours={colours} onPress={() => turn(1)} />
          </>
        ) : null}
      </View>
      {count > 1 ? (
        count > MAX_DOTS ? (
          <Text style={[styles.swipeCount, { color: colours.ink }]}>{`${index + 1} / ${count}`}</Text>
        ) : (
          <View style={styles.dots} accessible accessibilityLabel={`${index + 1} / ${count}`}>
            {Array.from({ length: count }, (_, i) => (
              <View key={i} style={[styles.dot, i === index ? [styles.dotOn, { backgroundColor: colours.ink }] : { backgroundColor: withAlpha(colours.ink, 0.35) }]} />
            ))}
          </View>
        )
      ) : null}
    </View>
  );
}

/** A photo either side of the card, leaning away. A service with no photo leaves a plain card of the frame. */
function SidePhoto({ uri, side, top, height, colours }: { uri: string | null; side: "left" | "right"; top: number; height: number; colours: LinenColours }) {
  return (
    <View
      pointerEvents="none"
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[
        styles.side,
        side === "left" ? styles.sideLeft : styles.sideRight,
        { top, height, borderColor: colours.frame, backgroundColor: colours.frame },
      ]}
    >
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} cachePolicy="memory-disk" /> : null}
    </View>
  );
}

function RoundArrow({ side, top, colours, onPress }: { side: "left" | "right"; top: number; colours: LinenColours; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={tr(side === "left" ? "discover.page.deckPrevious" : "discover.page.deckNext")}
      style={[styles.arrow, side === "left" ? styles.arrowLeft : styles.arrowRight, { top, backgroundColor: colours.ground, borderColor: colours.line }]}
    >
      <Ionicons name={side === "left" ? "chevron-back" : "chevron-forward"} size={20} color={colours.ink} />
    </TouchableOpacity>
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

/** The About's photos: a big rounded one of them, a second of their work over its corner. */
export function LinenAboutPhotos({ portraitUri, secondUri, name, colours }: {
  portraitUri: string | null | undefined;
  secondUri: string | null | undefined;
  name: string;
  colours: LinenColours;
}) {
  if (!portraitUri && !secondUri) return null;
  const main = portraitUri ?? secondUri;
  const second = portraitUri ? secondUri : null;
  return (
    <View style={[styles.aboutPhotos, !second && styles.aboutPhotosAlone]}>
      <RNImage
        source={{ uri: main! }}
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
  topWithCards: { minHeight: 390 },
  name: { marginTop: 20, alignItems: "center" },
  tick: { marginTop: 8 },
  portrait: { width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, marginTop: 20 },
  topBook: { marginTop: 24 },
  details: { marginTop: 18, alignItems: "center" },
  tilted: { position: "absolute", width: 86, height: 112, borderRadius: 14, borderWidth: 3, overflow: "hidden", opacity: 0.9, shadowColor: "#261C16", shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 3 },
  tiltedRight: { top: 64, right: -22, transform: [{ rotate: "6deg" }] },
  tiltedLeft: { top: 250, left: -18, transform: [{ rotate: "-7deg" }] },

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

  swipeCard: { marginHorizontal: LINEN_SIDE_ROOM },
  side: { position: "absolute", width: LINEN_SIDE_ROOM + 40, borderRadius: 16, borderWidth: LINEN_FRAME, overflow: "hidden" },
  sideLeft: { left: -4, transform: [{ perspective: 700 }, { rotateY: "28deg" }] },
  sideRight: { right: -4, transform: [{ perspective: 700 }, { rotateY: "-28deg" }] },
  arrow: { position: "absolute", width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center", shadowColor: "#261C16", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
  arrowLeft: { left: 8 },
  arrowRight: { right: 8 },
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
