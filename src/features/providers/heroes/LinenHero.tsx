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
// their logo over it all, the stars and years, and a glossy Book pill in their
// colour with an arrow. Services (serviceLayout 'linenSwipe') are a wheel of
// their photos that turns under a finger, the middle one's name big under it,
// the length and price in one capsule and its own Book pill. Policies (policies 'linenFolds') and
// their Questions are numbered rows that open. Reviews sit on sand cards, the
// work has a caption under each photo (photoLayout 'linenCaptions'), and the
// page ends on a sand card asking if they're ready, then the name large in
// lowercase.

import React, { useState } from "react";
import { Image as RNImage, Pressable, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import ReAnimated, { FadeIn, runOnJS, useAnimatedStyle, useSharedValue, withSpring, type SharedValue } from "react-native-reanimated";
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
  /** Their logo, drawn at the size given (the hero's renderLogo). The top
   *  shows no photos of theirs (owner, 2026-12-24: "provider images
   *  shouldn't be at the top, maybe logo"). */
  logo: (size: number) => React.ReactNode;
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
  const room = (width > 0 ? width : 390) - SIDE * 2;
  // Their own lettering pick wins; with none, the name is in small capitals.
  const asPicked = picked && picked !== "upper" ? letterName(name, "asWritten", picked) : null;
  const halves = linenNameHalves(asPicked ?? name);
  const widest = Math.max(linenSmallCapsWidth(halves.opening), halves.close ? linenSmallCapsWidth(halves.close) : 0, 0.3);
  const size = Math.max(30, Math.min(52, Math.floor(room / widest)));
  const place = [phrase, location.trim()].filter(Boolean).join(" · ");
  // Their picked name font keeps this top's size and small capitals.
  const face = pickedFaceOnly(pickedFont);
  return (
    <View onLayout={onLayout} style={styles.top}>
      <View style={styles.logo}>{logo(LOGO_SIZE)}</View>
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
      {onBookNow ? (
        <View style={styles.topBook}>
          <LinenPill label={tr("discover.page.book")} accessibilityLabel={tr("discover.page.bookNowGoToServices")} onPress={onBookNow} colours={colours} wide />
        </View>
      ) : null}
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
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
// The services: a wheel of their photos
// ---------------------------------------------------------------------------

/** Each side of the middle photo, where the next ones round the wheel show. */
export const LINEN_SIDE_ROOM = 34;
/** The middle photo, height to width. */
export const LINEN_PHOTO_RATIO = 1.25;
/** The frame round each photo. */
export const LINEN_FRAME = 5;
/** Past this many services the dots would run too wide, so it counts instead. */
const MAX_DOTS = 8;
/** How far round the wheel one photo is from the next. */
const WHEEL_STEP_DEG = 18;
/** The wheel's radius, in middle-photo widths: the next photo's middle sits
 *  0.82 of a photo across, so a good part of it shows past the edge. */
const WHEEL_RADIUS = 2.65;
/** How small the photos either side are drawn, against the middle one. */
const WHEEL_SIDE_SCALE = 0.86;
/** The most photos one drag or flick turns. */
const WHEEL_MOST_TURN = 2;
/** Photos drawn each side of the middle: more than a drag can bring in. */
const WHEEL_DRAWN = WHEEL_MOST_TURN + 1;
const WHEEL_SPRING = { damping: 20, stiffness: 170, mass: 0.9 };

/** How far one photo's middle sits from the wheel's, and its tilt, at `d`
 *  photos round from the middle (a fraction while it turns). */
export function linenWheelPlace(d: number, photoWidth: number): { x: number; y: number; deg: number; scale: number; opacity: number } {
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
    // Gone by the second photo round, which is past the page's edge anyway.
    opacity: far <= 1 ? 1 : Math.max(0, 2 - far),
  };
}

/** Which service the wheel's photo `k` steps round shows: it comes back round. */
export function linenWheelService(k: number, count: number): number {
  return ((k % count) + count) % count;
}

export interface LinenWheelPhoto {
  /** The service's first photo, or null for a plain card with its initial. */
  source: React.ComponentProps<typeof Image>["source"] | null;
  name: string;
}

/**
 * The services' wheel: every service's photo on the rim of a wheel, the one
 * at the top upright and in the middle, the ones round from it lower, smaller
 * and tilted away. A drag turns the whole wheel with the finger and it settles
 * on the nearest photo; a flick turns it further. Under it is the middle
 * service's card (name, capsule and Book, the list's own card, so booking
 * works as everywhere else), round arrows over the photo's middle and dots.
 * Tapping a photo either side turns to it; the middle one opens its photos.
 */
export function LinenWheel({
  count,
  index,
  onTurn,
  photos,
  photoWidth,
  bleed = 0,
  onOpenPhotos,
  colours,
  children,
}: {
  count: number;
  index: number;
  /** The service now in the middle. Past either end it comes round to the other. */
  onTurn: (index: number) => void;
  /** Each service's photo, in the list's order. */
  photos: readonly LinenWheelPhoto[];
  photoWidth: number;
  /** How far the wheel may reach past the list into the page's sides, so
   *  the photos round from the middle one show more than a sliver. */
  bleed?: number;
  /** Opens the middle service's photos full size. */
  onOpenPhotos: (index: number) => void;
  colours: LinenColours;
  children: React.ReactNode;
}) {
  useTranslation();
  const photoHeight = Math.round(photoWidth * LINEN_PHOTO_RATIO);
  // Where the wheel has turned to, in photos: it never wraps, so turning past
  // the last service comes round to the first without a jump back.
  const [turned, setTurned] = useState(index);
  const position = useSharedValue(index);
  const start = useSharedValue(index);
  const settle = (to: number) => {
    if (to !== turned) Haptics.selectionAsync().catch(() => {});
    setTurned(to);
    onTurn(linenWheelService(to, count));
  };
  const spin = (step: number) => {
    const to = turned + step;
    position.value = withSpring(to, WHEEL_SPRING);
    settle(to);
  };
  const slot = Math.max(1, photoWidth * WHEEL_RADIUS * Math.sin((WHEEL_STEP_DEG * Math.PI) / 180));
  const pan = Gesture.Pan()
    .enabled(count > 1)
    // Sideways only: an up-or-down drag is left to the page, so it still scrolls.
    .activeOffsetX([-12, 12])
    .failOffsetY([-12, 12])
    .onBegin(() => {
      start.value = Math.round(position.value);
    })
    .onUpdate(e => {
      const most = WHEEL_MOST_TURN + 0.4;
      position.value = start.value + Math.max(-most, Math.min(most, -e.translationX / slot));
    })
    .onEnd(e => {
      // Where a flick would carry it, then the nearest photo to that.
      const carried = position.value - (e.velocityX / slot) * 0.18;
      const to = start.value + Math.max(-WHEEL_MOST_TURN, Math.min(WHEEL_MOST_TURN, Math.round(carried - start.value)));
      position.value = withSpring(to, { ...WHEEL_SPRING, velocity: -e.velocityX / slot });
      runOnJS(settle)(to);
    });
  const drawn: number[] = [];
  if (count > 1) {
    for (let k = turned - WHEEL_DRAWN; k <= turned + WHEEL_DRAWN; k++) drawn.push(k);
  } else {
    drawn.push(turned);
  }
  // The rim drops below the middle photo: room for the next ones' lower edge.
  const rimDrop = Math.ceil(linenWheelPlace(1, photoWidth).y) + 12;
  return (
    <View>
      <GestureDetector gesture={pan} touchAction="pan-y">
        <View style={[styles.wheel, { height: photoHeight + rimDrop, marginHorizontal: -bleed }]}>
          {drawn.map(k => {
            const service = linenWheelService(k, count);
            return (
              <WheelPhoto
                // Each spot round the wheel keeps its photo as the wheel turns.
                key={k}
                k={k}
                position={position}
                photo={photos[service] ?? { source: null, name: "" }}
                width={photoWidth}
                height={photoHeight}
                colours={colours}
                middle={k === turned}
                onPress={() => (k === turned ? onOpenPhotos(service) : spin(k - turned))}
              />
            );
          })}
          {count > 1 ? (
            <>
              <RoundArrow side="left" top={photoHeight / 2 - 22} inset={bleed + 8} colours={colours} onPress={() => spin(-1)} />
              <RoundArrow side="right" top={photoHeight / 2 - 22} inset={bleed + 8} colours={colours} onPress={() => spin(1)} />
            </>
          ) : null}
        </View>
      </GestureDetector>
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
      <ReAnimated.View key={index} entering={FadeIn.duration(220)} style={styles.wheelCard}>{children}</ReAnimated.View>
    </View>
  );
}

/** One photo on the wheel's rim, placed by how far round the wheel has turned. */
function WheelPhoto({ k, position, photo, width, height, colours, middle, onPress }: {
  k: number;
  position: SharedValue<number>;
  photo: LinenWheelPhoto;
  width: number;
  height: number;
  colours: LinenColours;
  middle: boolean;
  onPress: () => void;
}) {
  const placed = useAnimatedStyle(() => {
    const d = k - position.value;
    const at = linenWheelPlace(d, width);
    return {
      opacity: at.opacity,
      zIndex: 10 - Math.round(Math.abs(d) * 3),
      transform: [{ translateX: at.x }, { translateY: at.y }, { rotate: `${at.deg}deg` }, { scale: at.scale }],
    };
  });
  return (
    <ReAnimated.View style={[styles.wheelPhoto, { width, height, marginLeft: -width / 2 }, placed]}>
      <Pressable
        onPress={onPress}
        accessible={middle}
        accessibilityRole="imagebutton"
        accessibilityLabel={photo.name}
        importantForAccessibility={middle ? "auto" : "no-hide-descendants"}
        style={[styles.wheelFrame, { borderColor: colours.frame, backgroundColor: colours.frame }]}
      >
        {photo.source ? (
          <Image source={photo.source} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} cachePolicy="memory-disk" />
        ) : (
          <View style={styles.wheelBlank}>
            <Text style={[styles.serif, styles.wheelInitial, { color: colours.title }]}>{photo.name.trim().slice(0, 1).toUpperCase()}</Text>
          </View>
        )}
      </Pressable>
    </ReAnimated.View>
  );
}

function RoundArrow({ side, top, inset, colours, onPress }: { side: "left" | "right"; top: number; inset: number; colours: LinenColours; onPress: () => void }) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={tr(side === "left" ? "discover.page.deckPrevious" : "discover.page.deckNext")}
      style={[styles.arrow, side === "left" ? { left: inset } : { right: inset }, { top, backgroundColor: colours.ground, borderColor: colours.line }]}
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
  name: { marginTop: 20, alignItems: "center" },
  tick: { marginTop: 8 },
  logo: { marginBottom: 18 },
  topBook: { marginTop: 24 },
  details: { marginTop: 18, alignItems: "center" },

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

  // Clipped at the band's edges, so the photos round the wheel never widen the page.
  wheel: { overflow: "hidden" },
  wheelPhoto: { position: "absolute", top: 0, left: "50%", borderRadius: 22, shadowColor: "#261C16", shadowOpacity: 0.16, shadowRadius: 14, shadowOffset: { width: 0, height: 10 }, elevation: 4 },
  wheelFrame: { flex: 1, borderRadius: 22, borderWidth: LINEN_FRAME, overflow: "hidden" },
  wheelBlank: { flex: 1, alignItems: "center", justifyContent: "center" },
  wheelInitial: { fontSize: 64, lineHeight: 78 },
  wheelCard: { marginTop: 4 },
  // Above every photo on the wheel (theirs go up to 10).
  arrow: { position: "absolute", zIndex: 20, width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center", shadowColor: "#261C16", shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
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
