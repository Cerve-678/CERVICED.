// src/features/providers/heroes/GlazeHero.tsx
//
// The Glaze page style, after a glossy pink haircare shop page the owner sent
// on 2026-12-17 ("let me get a desig inspired by tjis"; mockup on the design
// canvas "Page style: Glaze", copy in .claude/handoffs/glaze/, picked whole:
// "build enure accuracy"). A plain page (barePage) in a blush of the
// provider's colour, where their colour is the one ink (a deep wine when it
// opens in its own colours) and every part sits on a soft rounded card.
//
// The top (hero 'glazeTop'): their name as a giant soft wordmark tinted from
// their colour, their cut-out (when they've added one) standing at its foot, a floating white pill
// with their next free time (the reference's "just landed" product), what
// they do and where, and a Book now pill that drips. Titles (heading
// 'glazeTitle') are thin and sentence case, a word in italic. The menu
// (serviceLayout 'glazeRail') sits in an outlined panel: thin category tabs
// with ° marks, a row of small white cards that swipes, each with a round +,
// and "The full menu" pill. Their About is a blush card of words only, then
// a card that flicks through their categories. Their work (photoLayout
// 'glazeBoard') is a moodboard of taped
// polaroids; reviews swipe as white cards; "Tag me" and a band with the next
// free time; the policies (policies 'glazeRows') as label and value rows; and
// the page ends on a card of ways in, hours and area, a Message box and the
// name very big in the ink (the flag `glazePage`).

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import {
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import Animated, { useAnimatedStyle, useReducedMotion, withTiming } from "react-native-reanimated";
import * as Haptics from "expo-haptics";
import Svg, { ClipPath, Defs, LinearGradient, Path, Rect, Stop, Text as SvgText, TSpan } from "react-native-svg";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import type { OpeningHoursRun } from "../page/groupOpeningHours";
import { aboutPreview } from "../aboutPreview";
import { useDynamicTranslation } from "../../../i18n/useDynamicTranslation";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { GLAZE_SPACING, GLAZE_WORD_DESCENT, GLAZE_WORD_PITCH, glazeMenuWordType, glazeWordAscent, glazeWordHeight, glazeWordType, type GlazeWordSpacing } from "./glazeType";
import { familyFitSize, nameFontInk, nameLineEdges, nameTextUnits, pickedFamily } from "./pickedFace";
import { dropCapParts } from "./NameText";

/** The faces: Fraunces Soft Black for the name (the reference's soft heavy
 *  serif), Jost for everything else, mostly Light with an italic for the
 *  words it leans on. */
export const GLAZE_NAME = "Fraunces-SoftBlack";
export const GLAZE_LIGHT = "Jost-Light";
export const GLAZE_ITALIC = "Jost-LightItalic";
export const GLAZE_REGULAR = "Jost-Regular";
export const GLAZE_MEDIUM = "Jost-Medium";

/** The reference's soft corners. */
export const GLAZE_RADIUS = 22;

/** The cream that sits on the deep tile. */
const CREAM = "#FFF3F6";

export interface GlazeColours {
  page: string;
  /** The pale panels: the menu's, the reviews', the policies', the foot's. */
  card: string;
  /** The deeper blush: About, the moodboard, Tag me. */
  tile: string;
  /** The white of the service cards, polaroids, pills and the review cards. */
  white: string;
  /** Every word, the pills, the name at the foot. */
  ink: string;
  /** Smaller words under the ink: lengths, labels. */
  soft: string;
  /** The category tabs that aren't picked: large, so 3:1. */
  faint: string;
  /** Outlines and rules. */
  line: string;
  /** The deep tile with one service's price, and the words on it. */
  strong: string;
  onStrong: string;
  /** The wordmark's gradient, top to foot. */
  wordTop: string;
  wordFoot: string;
}

/**
 * Glaze's colours from the provider's accent and page colour. The reference
 * is a blush page with a deep wine ink and white cards; here the provider's
 * colour is the ink, moved until it reads at 4.5:1 on the cards, and the
 * panels are steps of the page towards white (or, on a dark page, towards
 * the accent).
 */
export function glazeColours(accent: string, page: string): GlazeColours {
  const dark = isDarkColor(page);
  // What the cards are tinted from: their colour, or, when it's the page's
  // own (black on black, white on white), the far end, so they still show.
  const tint = contrastRatio(accent, page) < 1.3 ? (dark ? "#FFFFFF" : "#000000") : accent;
  // On a light page the cards step up towards white; a page already white
  // steps the other way, a breath of the tint.
  const card = dark
    ? blend(page, tint, 0.14)
    : contrastRatio(page, "#FFFFFF") < 1.08 ? blend(page, tint, 0.05) : blend(page, "#FFFFFF", 0.62);
  const tile = dark ? blend(page, tint, 0.28) : blend(page, tint, 0.1);
  const white = dark ? blend(page, "#FFFFFF", 0.1) : "#FFFFFF";
  // Their colour moved until it reads at 4.5:1 on every surface it sits on.
  let ink = accentOnSheet(accent, tile, 4.5);
  for (let pass = 0; pass < 3; pass += 1) {
    const short = [tile, card, white].find(ground => contrastRatio(ink, ground) < 4.5);
    if (!short) break;
    ink = accentOnSheet(ink, short, 4.6);
  }
  const softTry = blend(ink, card, 0.22);
  const soft = [card, tile, white].every(ground => contrastRatio(softTry, ground) >= 4.5) ? softTry : ink;
  const faintTry = blend(ink, card, 0.5);
  const faint = contrastRatio(faintTry, card) >= 3 ? faintTry : soft;
  const strong = accentOnSheet(dark ? blend(accent, "#E07A9C", 0.2) : accent, CREAM, 4.5);
  return {
    page,
    card,
    tile,
    white,
    ink,
    soft,
    faint,
    line: blend(ink, card, 0.7),
    strong,
    onStrong: CREAM,
    wordTop: dark ? blend(accent, "#FFFFFF", 0.8) : blend(page, accent, 0.22),
    wordFoot: dark ? blend(accent, "#FFFFFF", 0.42) : blend(accent, "#F2B5C6", 0.3),
  };
}

/** Their photo of them when it's a cut-out (a PNG, kept only for one with
 *  see-through parts), or null: any other photo isn't drawn as one. */
export function glazeCutout(uri: string | null | undefined): string | null {
  return uri && /\.png(\?.*)?$/i.test(uri) ? uri : null;
}

/** "LASHES · BROWS" and "Peckham" → "Lashes & brows, Peckham." */
export function glazeTagline(kicker: string, location: string): string {
  const parts = kicker.split("·").map(part => part.trim().toLowerCase()).filter(Boolean);
  const what = parts.length < 2 ? parts[0] ?? "" : `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1]}`;
  const said = what ? what.charAt(0).toUpperCase() + what.slice(1) : "";
  const place = location.trim();
  const line = said && place ? `${said}, ${place}` : said || place;
  return line ? `${line}.` : "";
}

/** "Saffi Lash Studio" → "Saffi". */
export function glazeFirstName(name: string): string {
  return name.trim().split(/\s+/)[0] ?? "";
}

/** Glaze's own letters, top to foot: from the tallest to the lowest. */
const GLAZE_OWN_INK = 0.78 + GLAZE_WORD_DESCENT;
/** How much higher an accent stands over a letter than the letter's own top. */
const ACCENT_RISE = 0.18;

/** The wordmark as it's drawn: its lines, size, where the first baseline sits
 *  (ascent), the step to the next line (pitch), and the box's height. */
export type GlazeNameSet = { lines: string[]; size: number; ascent: number; pitch: number; height: number };

/**
 * The name set for the wordmark in `face`: Glaze's own lettering as measured,
 * or a picked Business Name Font in the room Glaze's own took, no wider ink to
 * ink, and inside the box at both ends, in a box as tall as the font's
 * letters reach. Bubbly was drawn in Fraunces' room and box and ran off the
 * sides, its tails cut off (owner, 2026-12-24: "goes of the sides too big and
 * some of the letter etc cuts of still").
 */
export function glazeNameSet(
  text: string,
  width: number,
  max: number,
  face: string = GLAZE_NAME,
  spacing: GlazeWordSpacing = GLAZE_SPACING,
): GlazeNameSet {
  const { lines, size: ownSize } = glazeWordType(text, width, max, spacing);
  const ink = face === GLAZE_NAME ? null : nameFontInk(face);
  if (!ink || lines.length === 0) {
    const ownAscent = glazeWordAscent(text);
    return { lines, size: ownSize, ascent: ownAscent, pitch: GLAZE_WORD_PITCH, height: glazeWordHeight(ownSize, lines.length, text) };
  }
  // Ink to ink, no wider than Glaze's own letters were.
  let size = familyFitSize(ownSize, lines, face, GLAZE_NAME, spacing.tracking);
  // And centred in the box with nothing past either end: half the line and
  // the further-reaching end letter on each side of the middle.
  for (const line of lines) {
    const advance = nameTextUnits(face, line);
    const edges = nameLineEdges(face, line);
    if (advance === null || !edges) continue;
    const across = advance + spacing.tracking * Math.max(0, Array.from(line).length - 1) + 2 * Math.max(edges.lead, edges.trail);
    if (across > 0 && size * across > width) size = Math.floor(width / across);
  }
  const accented = /[\u00C0-\uFFFF]/.test(text);
  const ascent = Math.max(glazeWordAscent(text), ink.top + (accented ? ACCENT_RISE : 0));
  const descent = Math.max(GLAZE_WORD_DESCENT, ink.bottom);
  // Lines as close as Glaze's own, for the font's own height.
  const pitch = GLAZE_WORD_PITCH * Math.max(1, (ink.top + ink.bottom) / GLAZE_OWN_INK);
  const height = size > 0 ? Math.ceil(size * (ascent + descent + pitch * (lines.length - 1))) : 0;
  return { lines, size, ascent, pitch, height };
}

/** The name as a giant soft wordmark, tinted top to foot. */
export function GlazeWordmark({
  text,
  width,
  max,
  top,
  foot,
  solid,
  face = GLAZE_NAME,
  dropCap = false,
}: {
  /** The face: Glaze's own, or their picked Business Name Font. */
  face?: string;
  /** The business name (not a title): takes the drop cap when it's picked. */
  dropCap?: boolean;
  text: string;
  width: number;
  /** The biggest it may be set. */
  max: number;
  /** The gradient's colours, top to foot; or one solid colour. */
  top?: string;
  foot?: string;
  solid?: string;
}) {
  const id = `glaze-word-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const capped = useHeroNameCase() === "dropCap" && dropCap;
  // A picked font takes the room Glaze's own lettering was measured for, in a
  // box as tall as its own letters reach.
  const set = glazeNameSet(text, width, max, face);
  if (set.lines.length === 0 || set.size <= 0) return null;
  const { lines, ascent, pitch } = set;
  // The drop cap (heroes/NameText): the first letter twice as tall, the rest
  // drawn smaller so the first line is no wider, and the box taller by the
  // big letter's reach above the line.
  const cap = capped ? glazeDropCap(lines[0] ?? "", face, set.size) : null;
  const size = cap ? cap.restSize : set.size;
  const above = cap ? Math.ceil((cap.capSize - cap.restSize) * ascent) : 0;
  const height = cap ? Math.ceil(set.height * (cap.restSize / set.size)) + above : set.height;
  // On the website the spacing after the last letter counts towards the line's
  // middle, so the letters themselves are centred by moving on half of it.
  const middle = Platform.OS === "web" ? width / 2 + (GLAZE_SPACING.tracking * size) / 2 : width / 2;
  // Safari slices the first and last letters flat when letters are filled with
  // a gradient: it paints only inside the line's measured box, and these
  // letters reach past it. So the website paints the gradient on a block the
  // size of the whole drawing and shows it through the letters.
  const throughLetters = Platform.OS === "web" && !solid;
  const gradient = `url(#${id})`;
  // The name is a heading, which browsers make bold. This font is already its
  // heaviest cut, so they fattened it: the letters touched, and Safari's
  // reached past the line's box. The app has no such default.
  const ownWeight = Platform.OS === "web" ? { fontWeight: "normal" as const } : null;
  const letters = (
    <SvgText
      x={middle}
      y={Math.round(size * ascent) + above}
      textAnchor="middle"
      fontFamily={face}
      fontSize={size}
      {...ownWeight}
      letterSpacing={GLAZE_SPACING.tracking * size}
      fill={solid ?? (throughLetters ? "#000" : gradient)}
    >
      {lines.map((line, index) => (
        <TSpan key={`${index}-${line}`} x={middle} dy={index === 0 ? 0 : Math.round(size * pitch)}>
          {index === 0 && cap ? (
            <>
              {cap.lead}
              <TSpan fontSize={cap.capSize}>{cap.first}</TSpan>
              {cap.rest}
            </>
          ) : line}
        </TSpan>
      ))}
    </SvgText>
  );
  return (
    <Svg width={width} height={height} pointerEvents="none">
      {solid ? null : (
        <Defs>
          <LinearGradient id={id} x1="0" y1="0" x2="0.3" y2="1">
            <Stop offset="0" stopColor={top ?? "#000"} />
            <Stop offset="1" stopColor={foot ?? top ?? "#000"} />
          </LinearGradient>
          {throughLetters ? <ClipPath id={`${id}-letters`}>{letters}</ClipPath> : null}
        </Defs>
      )}
      {throughLetters ? (
        <Rect x={0} y={0} width={width} height={height} fill={gradient} clipPath={`url(#${id}-letters)`} />
      ) : letters}
    </Svg>
  );
}

/** The drop cap's parts and sizes for Glaze's drawn wordmark, from the same
 *  measure as every other top's (NameText's dropCapParts). */
function glazeDropCap(line: string, face: string, size: number): { lead: string; first: string; rest: string; restSize: number; capSize: number } | null {
  const parts = dropCapParts(line, { fontFamily: face, fontSize: size });
  if (!parts) return null;
  const restSize = typeof parts.lineStyle.fontSize === "number" ? parts.lineStyle.fontSize : size;
  const capSize = typeof parts.capStyle.fontSize === "number" ? parts.capStyle.fontSize : size;
  return { lead: parts.lead, first: parts.first, rest: parts.rest, restSize, capSize };
}

/** Honey drips hanging off a pill's foot, in the pill's colour. */
export function GlazeDrip({ colour, width = 34, style }: { colour: string; width?: number; style?: StyleProp<ViewStyle> }) {
  return (
    <View pointerEvents="none" style={[styles.drip, style]}>
      <Svg width={width} height={(width * 12) / 34} viewBox="0 0 34 12">
        <Path
          d="M0 0H34C29 0 28 2 28 4.5C28 7 26.5 9 24.5 9C22.5 9 21 7 21 4.5C21 2 19.5 0 16 0H11C9 0 8.5 1.5 8.5 3C8.5 4.5 7.5 5.5 6.5 5.5C5.5 5.5 4.5 4.5 4.5 3C4.5 1.5 3.5 0 2 0Z"
          fill={colour}
        />
      </Svg>
    </View>
  );
}

/** A filled pill in the ink with drips off its foot: the reference's only button. */
export function GlazePill({
  label,
  sub,
  colours,
  onPress,
  a11y,
  arrow = false,
  wrapLabel = false,
}: {
  label: string;
  /** A smaller second line ("14 treatments"). */
  sub?: string;
  colours: Pick<GlazeColours, "ink" | "page">;
  onPress?: (() => void) | undefined;
  a11y?: string;
  /** A round arrow at its end. */
  arrow?: boolean;
  /** Let the hero button grow when its label needs more than one line. */
  wrapLabel?: boolean;
}) {
  const on = isDarkColor(colours.ink) ? CREAM : "#2A0E1A";
  return (
    <TouchableOpacity
      onPress={onPress}
      disabled={!onPress}
      activeOpacity={0.8}
      accessibilityRole="button"
      accessibilityLabel={a11y ?? (sub ? `${label}, ${sub}` : label)}
      style={[styles.pill, arrow && styles.pillArrow, wrapLabel && styles.pillWrap, { backgroundColor: colours.ink }]}
    >
      <View style={wrapLabel && styles.pillWordsWrap}>
        <Text style={[styles.pillText, wrapLabel && styles.pillTextWrap, { color: on }]} numberOfLines={wrapLabel ? undefined : 1}>{label}</Text>
        {sub ? <Text style={[styles.pillSub, { color: on }]} numberOfLines={1}>{sub}</Text> : null}
      </View>
      {arrow ? (
        <View style={[styles.pillRound, { backgroundColor: on }]}>
          <Ionicons name="arrow-forward" size={14} color={colours.ink} />
        </View>
      ) : null}
      <GlazeDrip colour={colours.ink} style={arrow ? styles.dripArrow : undefined} />
    </TouchableOpacity>
  );
}

/** The top's floating pill: their next free time, as the reference's "just landed" product. */
export interface GlazeNext {
  /** "Tomorrow, 2:30pm". */
  when: string;
  /** "Lash lift · £45". */
  service: string;
  /** The service's photo, else one of theirs. */
  uri: string | null;
  onPress?: (() => void) | undefined;
}

/** How much of the page's width a cut-out takes, and the tallest it may
 *  stand as a share of the width (a very thin picture is held to that). */
const GLAZE_CUTOUT_SHARE = 0.64;
const GLAZE_CUTOUT_MAX_TALL = 1.25;
/** The shape (width ÷ height) a cut-out's frame starts at, before the
 *  picture has loaded and said its own: about a head-and-shoulders portrait. */
const GLAZE_CUTOUT_FIRST_SHAPE = 0.85;

/** The next free pill's width, and the row it takes when there's no cut-out. */
const NEXT_WIDTH = 186;
const NEXT_ROW = 74;

/** On the web the page is 480 wide, wider than a phone, and everything in
 *  the top is sized from its width, so the name stood a fifth bigger than in
 *  the app (owner, 2026-12-18: "too big in web… doesn't look the same"). The
 *  web draws the top at a standard iPhone's width, centred, as the app does. */
export const GLAZE_WEB_TOP_WIDTH = 393;

/** The space either side of the name: 6 in the app, 12 on the website, where
 *  it ran to the edge (owner, 2026-12-19). */
const WORD_SIDE = Platform.OS === "web" ? 12 : 6;

/** The wordmark's biggest size, as a share of the width (168 on 390). */
const WORD_MAX_SHARE = 168 / 390;

export function GlazeHero({
  pickedFont = null,
  name,
  kicker,
  location,
  accent,
  page,
  cutoutUri = null,
  onBookNow,
  next,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do, its parts split by "·". */
  kicker: string;
  location: string;
  accent: string;
  /** The page colour the top sits on. */
  page: string;
  /** Their cut-out (a see-through PNG of them, from Branding → A cut-out of
   *  you), standing in front of the name, its head over the lower letters.
   *  Without one the top is the name alone: no photo goes over it. */
  cutoutUri?: string | null | undefined;
  /** Book now: jumps to the menu. Left out for a link-only provider. */
  onBookNow?: (() => void) | undefined;
  next: GlazeNext | null;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const colours = glazeColours(accent, page);
  const tagline = glazeTagline(kicker, location);
  const [width, setWidth] = useState(0);
  const onLayout = useCallback((e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width)), []);
  const word = letterName(name.trim(), "lower", nameCase);
  const face = pickedFamily(pickedFont, GLAZE_NAME);
  const type = width > 0 ? glazeNameSet(word, width - WORD_SIDE * 2, width * WORD_MAX_SHARE, face) : null;
  const wordHeight = type?.height ?? 0;
  const cutout = glazeCutout(cutoutUri);
  // With no cut-out the next free time gets its own row under the name, so it
  // never sits on what they do and Book now.
  const height = wordHeight + 190 + (next ? NEXT_ROW : 0);
  // The cut-out's head rises into the name, as the reference's model does:
  // over the lower part of the letters on one line, over the top of the
  // second line on two, so most of the name still reads round it (owner,
  // 2026-12-18: "move up on top of text but not too much").
  const cutoutTop = Math.round(18 + wordHeight * ((type?.lines.length ?? 1) > 1 ? 0.6 : 0.5));
  // The picture's own shape (width ÷ height), once loaded: its frame is sized
  // from it, so the top of their head lands on cutoutTop whatever the shape,
  // standing on the foot of the top and never wider than most of the page.
  const [cutoutShape, setCutoutShape] = useState<number | null>(null);
  // Their picture fills that much of the width, and the top grows or shrinks
  // to stand it on its foot, so the head always lands on cutoutTop.
  const cutoutWidth = Math.round(width * GLAZE_CUTOUT_SHARE);
  // Until the picture says its shape, a typical portrait's: the frame must
  // have a size from the start, or iPhone never loads the picture into it.
  const shape = cutoutShape ?? GLAZE_CUTOUT_FIRST_SHAPE;
  const cutoutHeight = Math.round(Math.min(cutoutWidth / shape, width * GLAZE_CUTOUT_MAX_TALL));
  // With a cut-out the top is as tall as it stands; without, the name and a row under it.
  const stageHeight = cutout ? cutoutTop + cutoutHeight : height;
  return (
    <View style={styles.wrap}>
      <View style={[styles.stage, Platform.OS === "web" && styles.stageWeb, width > 0 && { height: stageHeight }]} onLayout={onLayout}>
        <View style={styles.word} accessible accessibilityRole="header" accessibilityLabel={name}>
          {type ? <GlazeWordmark text={word} width={width - WORD_SIDE * 2} max={width * WORD_MAX_SHARE} top={colours.wordTop} foot={colours.wordFoot} face={face} dropCap /> : null}
        </View>
        {cutout && width > 0 ? (
          <View
            accessible
            accessibilityRole="image"
            accessibilityLabel={name}
            pointerEvents="none"
            style={[styles.cutout, { height: cutoutHeight, width: cutoutWidth, left: Math.round((width - cutoutWidth) / 2) }]}
          >
            <Image
              source={{ uri: cutout }}
              style={StyleSheet.absoluteFill}
              contentFit="contain"
              contentPosition="bottom"
              transition={0}
              recyclingKey={cutout}
              onLoad={e => {
                const { width: w, height: h } = e.source;
                if (w > 0 && h > 0) setCutoutShape(w / h);
              }}
            />
          </View>
        ) : null}
        {next ? (
          <TouchableOpacity
            onPress={next.onPress}
            disabled={!next.onPress}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${tr("discover.page.glazeNextFree")}: ${next.when}. ${next.service}`}
            style={[styles.next, !cutout && width > 0 && { top: Math.round(18 + wordHeight + 16), bottom: "auto", left: Math.round((width - NEXT_WIDTH) / 2) }, { backgroundColor: colours.white }]}
          >
            <View style={[styles.nextThumb, { backgroundColor: colours.tile }]}>
              {next.uri ? <Image source={{ uri: next.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} /> : null}
            </View>
            <View style={styles.nextWords}>
              <Text style={[styles.nextLabel, { color: colours.soft }]} numberOfLines={1}>{tr("discover.page.glazeNextFree")}</Text>
              <Text style={[styles.nextWhen, { color: colours.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}>{next.when}</Text>
              <Text style={[styles.nextService, { color: colours.soft }]} numberOfLines={1}>{next.service}</Text>
            </View>
          </TouchableOpacity>
        ) : null}
        <View style={[styles.side, !cutout && styles.sideAlone]}>
          {tick ? <View style={styles.tick}>{tick}</View> : null}
          {tagline ? (
            // On a soft chip, as the reference's floating labels, so it reads where it crosses the photo.
            <View style={[styles.taglineChip, { backgroundColor: colours.card }, !cutout && styles.taglineChipAlone]}>
              <Text style={[styles.tagline, { color: colours.ink }, !cutout && styles.taglineAlone]}>{tagline}</Text>
            </View>
          ) : null}
          {onBookNow ? (
            <View style={styles.sideBook}>
              <GlazePill label={tr("discover.page.glazeBookNow")} a11y={tr("discover.page.bookNowGoToServices")} colours={colours} onPress={onBookNow} wrapLabel />
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** A title's words: plain, then a part in italic (either may be empty). */
type TitleWords = readonly [string, string];

/** Glaze's titles, sentence case, a word in italic where the mockup leant on one. */
export const GLAZE_TITLES: Record<PageSectionKey, TitleWords> = {
  about: ["About me", ""],
  policies: ["Before you book", ""],
  services: ["The menu", ""],
  reviews: ["what", "they said"],
  hours: ["Hours", ""],
  contact: ["Contact", ""],
  info: ["Good to", "know"],
  portfolio: ["", "the moodboard"],
  specialities: ["Specialities", ""],
  policyPages: ["The full", "policy"],
  keyInfo: ["Key information", ""],
  faq: ["Questions", ""],
  aftercare: ["Aftercare", ""],
  custom: ["More", ""],
  disclaimer: ["The small", "print"],
};

/** A section's title as Glaze sets it: thin, on the left, a word leaning in italic. */
export function GlazeTitle({ section, custom, title, ink }: { section: PageSectionKey; custom: string | null; title: string; ink: string }) {
  const words: TitleWords = custom ? [custom, ""] : GLAZE_TITLES[section] ?? [title, ""];
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text style={[styles.title, { color: ink }]} numberOfLines={2}>
        {words[0]}
        {words[0] && words[1] ? " " : ""}
        {words[1] ? <Text style={styles.titleItalic}>{words[1]}</Text> : null}
      </Text>
    </View>
  );
}

/** A soft card in one of Glaze's colours. */
export function GlazeCard({ colour, style, children }: { colour: string; style?: StyleProp<ViewStyle>; children: React.ReactNode }) {
  return <View style={[styles.card, { backgroundColor: colour }, style]}>{children}</View>;
}

/** The menu's panel: the pale card with a fine outline, as the reference's shop shelf. */
export function GlazePanel({ colours, style, label, children }: { colours: GlazeColours; style?: StyleProp<ViewStyle>; label?: string; children: React.ReactNode }) {
  return (
    <View style={[styles.panel, { backgroundColor: colours.card, borderColor: colours.line }, style]}>
      {/* Its tabs stand in for a title, so screen readers hear the section's name here. */}
      <View accessible accessibilityRole="header" accessibilityLabel={label ?? PAGE_SECTION_TITLES.services} style={styles.panelTitle} />
      {children}
    </View>
  );
}

/** The category tabs: thin words with a ° mark, the picked one in the ink. */
export function GlazeTabs({
  categories,
  selected,
  onSelect,
  colours,
}: {
  categories: readonly string[];
  selected: string;
  onSelect: (category: string) => void;
  colours: GlazeColours;
}) {
  return (
    <FlatList
      data={categories}
      horizontal
      showsHorizontalScrollIndicator={false}
      nestedScrollEnabled
      keyExtractor={category => `tab-${category}`}
      contentContainerStyle={styles.tabs}
      renderItem={({ item }) => {
        const on = item === selected;
        return (
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onSelect(item);
            }}
            activeOpacity={0.7}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={item}
            style={styles.tab}
          >
            <Text style={[styles.tabText, { color: on ? colours.ink : colours.faint }]} numberOfLines={1}>{item}</Text>
            <Text style={[styles.tabDegree, { color: on ? colours.ink : colours.faint }]}>°</Text>
          </TouchableOpacity>
        );
      }}
    />
  );
}

/** The dots under the menu's row, the one it rests on long. */
export function GlazeDots({ count, index, colours }: { count: number; index: number; colours: Pick<GlazeColours, "ink" | "faint"> }) {
  if (count < 2) return null;
  return (
    <View style={styles.dots} accessible accessibilityLabel={`${index + 1} / ${count}`}>
      {Array.from({ length: Math.min(count, 8) }, (_, i) => (
        <View key={i} style={[styles.dot, i === Math.min(index, 7) ? [styles.dotOn, { backgroundColor: colours.ink }] : { backgroundColor: colours.faint }]} />
      ))}
    </View>
  );
}

/** The About's words with one of their photos set in after the first
 *  sentence, folding behind Read more when long, translated when that's on. */
export function GlazeAboutText({
  text,
  colours,
  onCollapse,
}: {
  text: string;
  colours: GlazeColours;
  onCollapse?: (() => void) | undefined;
}) {
  const translated = useDynamicTranslation(text.trim());
  const [open, setOpen] = useState(false);
  const { isLong, collapsed } = aboutPreview(translated);
  const shown = isLong && open ? translated : collapsed;
  const toggle = () => {
    Haptics.selectionAsync().catch(() => {});
    if (open) onCollapse?.();
    setOpen(!open);
  };
  return (
    <View>
      <Text style={[styles.aboutText, { color: colours.ink }]}>{shown}</Text>
      {isLong ? (
        <TouchableOpacity onPress={toggle} activeOpacity={0.6} accessibilityRole="button" hitSlop={8} style={styles.aboutMore}>
          <Text style={[styles.aboutMoreText, { color: colours.ink }]}>{open ? tr("common.showLess") : tr("common.readMore")}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

/** Their About on the blush card: the title and the words, no picture beside them. */
export function GlazeAbout({
  colours,
  title = null,
  children,
}: {
  colours: GlazeColours;
  /** Their own name for the section (Branding → Layout), or null for "About me". */
  title?: string | null;
  children: React.ReactNode;
}) {
  return (
    <GlazeCard colour={colours.tile} style={styles.about}>
      <GlazeTitle section="about" custom={title} title={title ?? PAGE_SECTION_TITLES.about} ink={colours.ink} />
      {children}
    </GlazeCard>
  );
}

/** A photo tile, filled when there's a photo and a soft blush when there isn't. */
function PhotoTile({ uri, colour, style, onPress }: { uri: string | undefined; colour: string; style?: StyleProp<ViewStyle>; onPress?: (() => void) | undefined }) {
  return (
    <TouchableOpacity
      activeOpacity={0.9}
      disabled={!onPress || !uri}
      onPress={onPress}
      accessibilityRole={uri ? "imagebutton" : undefined}
      style={[styles.tilePhoto, { backgroundColor: colour }, style]}
    >
      {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} /> : null}
    </TouchableOpacity>
  );
}

export interface GlazeCategory {
  name: string;
  /** "from £45". */
  from: string;
  count: number;
  uri: string | null;
}

/** A phone standing beside the menu card, one of their photos on its screen. */
export function GlazePhone({ uri, colours }: { uri: string; colours: Pick<GlazeColours, "tile"> }) {
  return (
    <View style={styles.phone} accessible={false} importantForAccessibility="no-hide-descendants">
      <View style={[styles.phoneScreen, { backgroundColor: colours.tile }]}>
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={200} recyclingKey={uri} />
        <View style={styles.phoneIsland} />
        <View style={styles.phoneHome} />
      </View>
    </View>
  );
}

/** "The menu": a card that flicks through their categories, beside a tall photo of theirs. */
export function GlazeMenuCard({
  categories,
  photoUris,
  onSelect,
  colours,
}: {
  categories: readonly GlazeCategory[];
  /** Their work photos for the phone beside the card; it shows the next as the card moves on. */
  photoUris: readonly string[];
  /** Picks the category in the menu above and goes to it. */
  onSelect?: ((category: string) => void) | undefined;
  colours: GlazeColours;
}) {
  const [at, setAt] = useState(0);
  const [bodyWidth, setBodyWidth] = useState(0);
  const onBody = useCallback((e: LayoutChangeEvent) => setBodyWidth(Math.round(e.nativeEvent.layout.width)), []);
  if (categories.length === 0) return null;
  const index = Math.min(at, categories.length - 1);
  const category = categories[index]!;
  const word = glazeMenuWordType(category.name, bodyWidth);
  const go = (step: number) => {
    Haptics.selectionAsync().catch(() => {});
    setAt((index + step + categories.length) % categories.length);
  };
  return (
    <View style={styles.menuRow}>
      {photoUris.length > 0 ? <GlazePhone uri={photoUris[index % photoUris.length]!} colours={colours} /> : null}
      <View style={[styles.menuCard, { backgroundColor: colours.card }]}>
        <View style={styles.menuHead}>
          <Text style={[styles.menuLabel, { color: colours.ink }]}>{tr("discover.page.glazeTheMenu")}</Text>
          {categories.length > 1 ? <Text style={[styles.menuCount, { color: colours.soft }]}>{`${index + 1} / ${categories.length}`}</Text> : null}
        </View>
        <TouchableOpacity
          activeOpacity={0.85}
          disabled={!onSelect}
          onPress={onSelect ? () => onSelect(category.name) : undefined}
          accessibilityRole="button"
          accessibilityLabel={`${category.name}, ${category.from}`}
          style={styles.menuBody}
        >
          <View style={[styles.menuArt, { backgroundColor: colours.tile }]}>
            {category.uri ? <Image source={{ uri: category.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} /> : null}
          </View>
          <Text
            style={[styles.menuWord, { color: colours.ink, fontSize: word.size, lineHeight: word.lineHeight }, bodyWidth === 0 && styles.menuWordWaiting]}
            numberOfLines={Math.max(1, word.lines.length)}
            // Stretched across the card, so its width is the room the name has.
            onLayout={onBody}
          >
            {word.lines.join("\n")}
          </Text>
          <Text style={[styles.menuFrom, { color: colours.soft }]} numberOfLines={1}>
            {`${category.from} · ${tr(category.count === 1 ? "discover.page.glazeTreatmentOne" : "discover.page.glazeTreatments", { count: category.count })}`}
          </Text>
        </TouchableOpacity>
        {categories.length > 1 ? (
          <>
            <TouchableOpacity onPress={() => go(-1)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr("common.back")} hitSlop={6} style={[styles.menuArrow, styles.menuArrowLeft, { borderColor: colours.line }]}>
              <Ionicons name="chevron-back" size={15} color={colours.ink} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => go(1)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr("common.next")} hitSlop={6} style={[styles.menuArrow, styles.menuArrowRight, { backgroundColor: colours.ink, borderColor: colours.ink }]}>
              <Ionicons name="chevron-forward" size={15} color={colours.page} />
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </View>
  );
}

export interface GlazeLook {
  id: string;
  uri: string;
  /** The treatment it was tagged with, else its caption, else nothing. */
  label: string;
  /** Books its treatment, when it's tagged with one that can be booked. */
  onBook?: (() => void) | undefined;
}

/** The most looks the board pins up; See all opens the rest. */
export const GLAZE_BOARD_LIMIT = 7;

/** Where each polaroid sits on the board, as shares of its width (the
 *  mockup's board was 370 wide): left, top, width, height, turn. */
const BOARD_SLOTS: readonly (readonly [number, number, number, number, number])[] = [
  [0.04, 0.0, 0.335, 0.405, -6],
  [0.36, -0.03, 0.25, 0.3, 5],
  [0.62, 0.0, 0.32, 0.455, 4],
  [0.06, 0.47, 0.3, 0.37, 3],
  [0.66, 0.5, 0.29, 0.355, -5],
  [0.19, 0.88, 0.355, 0.3, -3],
  [0.58, 0.9, 0.325, 0.28, 6],
];
/** The note in the middle of the board. */
const BOARD_NOTE = [0.36, 0.44, 0.34, 0.34, -2] as const;

/** Their work as the reference's moodboard: taped polaroids around a note. */
export function GlazeBoard({
  name,
  looks,
  colours,
  onOpen,
  bookable,
  title = null,
}: {
  name: string;
  /** Their own name for the section, or null for "the moodboard". */
  title?: string | null;
  looks: readonly GlazeLook[];
  colours: GlazeColours;
  onOpen?: ((index: number) => void) | undefined;
  /** "Tap a look to book it" when some of the looks can be booked. */
  bookable: boolean;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const shown = looks.slice(0, Math.min(GLAZE_BOARD_LIMIT, BOARD_SLOTS.length));
  const slots = BOARD_SLOTS.slice(0, shown.length);
  const foot = slots.reduce((low, [, top, , h]) => Math.max(low, top + h), BOARD_NOTE[1] + BOARD_NOTE[3]);
  const height = Math.round(width * (foot + 0.06)) + 20;
  const first = glazeFirstName(name);
  return (
    <GlazeCard colour={colours.tile} style={styles.board}>
      <View style={styles.boardHead}>
        <Text accessibilityRole="header" accessibilityLabel={title ?? PAGE_SECTION_TITLES.portfolio} style={[styles.boardTitle, { color: colours.ink }]}>{title ?? tr("discover.page.glazeMoodboard")}</Text>
        {first ? (
          <Text style={[styles.boardSub, { color: colours.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {tr("discover.page.glazeLooksBy")} <Text style={styles.titleItalic}>{first}</Text>
          </Text>
        ) : null}
      </View>
      <View testID="glaze-board" style={[styles.boardArea, width > 0 && { height }]} onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))}>
        {width > 0 ? (
          <>
            <View
              style={[
                styles.note,
                {
                  left: width * BOARD_NOTE[0],
                  top: 20 + width * BOARD_NOTE[1],
                  width: width * BOARD_NOTE[2],
                  height: width * BOARD_NOTE[3],
                  transform: [{ rotate: `${BOARD_NOTE[4]}deg` }],
                  backgroundColor: colours.white,
                },
              ]}
            >
              <View style={styles.tape} />
              {bookable ? <Text style={[styles.noteText, { color: colours.ink }]}>{tr("discover.page.glazeTapToBook")}</Text> : null}
              <Text style={[styles.noteName, { color: colours.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                {letterName(first || name, "lower", nameCase)}
              </Text>
            </View>
            {shown.map((look, index) => {
              const [left, top, w, h, turn] = slots[index]!;
              const press = look.onBook ?? (onOpen ? () => onOpen(index) : undefined);
              return (
                <TouchableOpacity
                  key={look.id}
                  activeOpacity={0.9}
                  disabled={!press}
                  onPress={press}
                  accessibilityRole={look.onBook ? "button" : "imagebutton"}
                  accessibilityLabel={look.onBook ? `${tr("discover.page.maisonBookThisLook")}: ${look.label}` : look.label || `Portfolio photo ${index + 1} of ${shown.length}`}
                  style={[
                    styles.polaroid,
                    {
                      left: width * left,
                      top: 20 + width * top,
                      width: width * w,
                      height: width * h,
                      transform: [{ rotate: `${turn}deg` }],
                      backgroundColor: colours.white,
                    },
                  ]}
                >
                  {index % 2 === 0 ? <View style={styles.tape} /> : null}
                  <View style={[styles.polaroidPhoto, { backgroundColor: colours.card }]}>
                    <Image source={{ uri: look.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={look.id} />
                  </View>
                  <Text style={[styles.polaroidLabel, { color: colours.ink }]} numberOfLines={1}>{look.label.toLowerCase()}</Text>
                </TouchableOpacity>
              );
            })}
          </>
        ) : null}
      </View>
    </GlazeCard>
  );
}

export interface GlazeReview {
  id: string | number;
  name: string;
  rating: number;
  comment: string;
  date: string;
}

const REVIEW_WIDTH = 168;
const REVIEW_GAP = 8;

/** Their reviews as white cards that swipe, with two round arrows. */
export function GlazeReviews({
  reviews,
  loading,
  colours,
  onSeeAll,
  title = null,
}: {
  reviews: readonly GlazeReview[];
  loading: boolean;
  colours: GlazeColours;
  onSeeAll: () => void;
  /** Their own name for the section, or null for "what they said". */
  title?: string | null;
}) {
  const list = useRef<FlatList<GlazeReview>>(null);
  const [at, setAt] = useState(0);
  const shown = useMemo(() => reviews.slice(0, 8), [reviews]);
  const go = (step: number) => {
    const next = Math.max(0, Math.min(shown.length - 1, at + step));
    setAt(next);
    list.current?.scrollToOffset({ offset: next * (REVIEW_WIDTH + REVIEW_GAP), animated: true });
  };
  return (
    <GlazeCard colour={colours.card} style={styles.reviews}>
      <View style={styles.reviewsHead}>
        <GlazeTitle section="reviews" custom={title} title={title ?? PAGE_SECTION_TITLES.reviews} ink={colours.ink} />
        {shown.length > 1 ? (
          <View style={styles.reviewsArrows}>
            <TouchableOpacity onPress={() => go(-1)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr("common.back")} hitSlop={6} style={[styles.round, { borderColor: colours.line }]}>
              <Ionicons name="chevron-back" size={14} color={colours.ink} />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => go(1)} activeOpacity={0.7} accessibilityRole="button" accessibilityLabel={tr("common.next")} hitSlop={6} style={[styles.round, { backgroundColor: colours.ink, borderColor: colours.ink }]}>
              <Ionicons name="chevron-forward" size={14} color={colours.page} />
            </TouchableOpacity>
          </View>
        ) : null}
      </View>
      {shown.length === 0 ? (
        <Text style={[styles.reviewsEmpty, { color: colours.soft }]}>
          {loading ? tr("discover.profile.loadingReviews") : tr("discover.profile.noReviews")}
        </Text>
      ) : (
        <FlatList
          ref={list}
          data={shown}
          horizontal
          showsHorizontalScrollIndicator={false}
          nestedScrollEnabled
          keyExtractor={review => String(review.id)}
          contentContainerStyle={styles.reviewsRow}
          snapToInterval={REVIEW_WIDTH + REVIEW_GAP}
          decelerationRate="fast"
          onMomentumScrollEnd={e => setAt(Math.max(0, Math.round(e.nativeEvent.contentOffset.x / (REVIEW_WIDTH + REVIEW_GAP))))}
          renderItem={({ item }) => (
            <View style={[styles.review, { backgroundColor: colours.white }]}>
              <View style={styles.reviewTop}>
                <Text style={[styles.reviewName, { color: colours.ink }]} numberOfLines={1}>{item.name}</Text>
                <Text style={[styles.reviewStars, { color: colours.ink }]} accessibilityLabel={`${item.rating} / 5`}>
                  {"★".repeat(Math.max(0, Math.min(5, Math.round(item.rating))))}
                </Text>
              </View>
              {item.comment ? <Text style={[styles.reviewText, { color: colours.ink }]} numberOfLines={6}>{item.comment}</Text> : null}
              <Text style={[styles.reviewDate, { color: colours.soft }]} numberOfLines={1}>{item.date}</Text>
            </View>
          )}
        />
      )}
      {shown.length > 0 ? (
        <TouchableOpacity onPress={onSeeAll} activeOpacity={0.6} accessibilityRole="button" style={styles.reviewsAll}>
          <Text style={[styles.reviewsAllText, { color: colours.ink }]}>{tr("discover.profile.seeAllReviews")}</Text>
        </TouchableOpacity>
      ) : null}
    </GlazeCard>
  );
}

/** "Tag me." and their Instagram beside a photo of their work. */
export function GlazeTagMe({
  handle,
  photoUri,
  colours,
  onOpen,
}: {
  handle: string;
  photoUri: string | undefined;
  colours: GlazeColours;
  onOpen: () => void;
}) {
  return (
    <View style={styles.grid}>
      <TouchableOpacity
        onPress={onOpen}
        activeOpacity={0.85}
        accessibilityRole="link"
        accessibilityLabel={`${tr("discover.page.glazeTagMe")} @${handle}`}
        style={[styles.tagTile, { backgroundColor: colours.tile }]}
      >
        <Text style={[styles.tagTitle, { color: colours.ink }]}>{tr("discover.page.glazeTagMe")}</Text>
        <Text style={[styles.tagHandle, { color: colours.ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{`@${handle}`}</Text>
        <Text style={[styles.tagWords, { color: colours.soft }]}>{tr("discover.page.glazeTagMeWords")}</Text>
      </TouchableOpacity>
      <PhotoTile uri={photoUri} colour={colours.tile} style={styles.tagPhoto} />
    </View>
  );
}

/** How long each of the band's photos shows before the next fades in, and the fade. */
export const GLAZE_BAND_HOLD_MS = 3500;
const GLAZE_BAND_FADE_MS = 700;
/** The most photos the band takes turns between. */
export const GLAZE_BAND_LIMIT = 5;

/** One of the band's photos, faded in while it's the one showing. */
function BandPhoto({ uri, showing, still }: { uri: string; showing: boolean; still: boolean }) {
  const look = useAnimatedStyle(() => ({
    opacity: still ? (showing ? 1 : 0) : withTiming(showing ? 1 : 0, { duration: GLAZE_BAND_FADE_MS }),
  }), [showing, still]);
  return (
    <Animated.View style={[StyleSheet.absoluteFill, look]} pointerEvents="none">
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={uri} />
    </Animated.View>
  );
}

/** The full-bleed band: their photos taking turns, a service and its next free time big over them, and Book. */
export function GlazeBand({
  photoUris,
  service,
  when,
  detail,
  price,
  onBook,
  colours,
}: {
  /** The service's photos, then theirs; more than one and they take turns. */
  photoUris: readonly string[];
  service: string;
  /** "Tomorrow, 2:30pm"; with none, the service alone. */
  when: string | null;
  /** "2 hrs with Saffi · Peckham" */
  detail: string;
  price: string;
  onBook?: (() => void) | undefined;
  colours: GlazeColours;
}) {
  const still = useReducedMotion();
  const photos = photoUris.slice(0, GLAZE_BAND_LIMIT);
  const count = photos.length;
  const [showing, setShowing] = useState(0);
  useEffect(() => {
    if (still || count < 2) { setShowing(0); return; }
    const timer = setInterval(() => setShowing(index => (index + 1) % count), GLAZE_BAND_HOLD_MS);
    return () => clearInterval(timer);
  }, [still, count]);
  const current = showing < count ? showing : 0;
  return (
    <View style={[styles.band, { backgroundColor: colours.tile }]}>
      {photos.map((uri, index) => (
        <BandPhoto key={`${index}-${uri}`} uri={uri} showing={index === current} still={!!still} />
      ))}
      <View style={styles.bandShade} pointerEvents="none" />
      <View style={styles.bandWords}>
        <Text style={styles.bandService} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>{`${service}.`}</Text>
        {when ? <Text style={[styles.bandService, styles.bandWhen]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{`${when}.`}</Text> : null}
        {detail ? <Text style={styles.bandDetail}>{detail}</Text> : null}
        {onBook ? (
          <TouchableOpacity
            onPress={onBook}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`${tr("discover.page.book")} ${service}, ${price}`}
            style={styles.bandBook}
          >
            <Text style={[styles.bandBookText, { color: colours.strong }]} numberOfLines={1}>{`${tr("discover.page.book")}  |  ${price} →`}</Text>
          </TouchableOpacity>
        ) : null}
        {count > 1 ? (
          <View style={styles.bandDots} pointerEvents="none">
            {photos.map((uri, index) => (
              <View key={`dot-${index}-${uri}`} style={[styles.bandDot, index === current && styles.bandDotOn]} />
            ))}
          </View>
        ) : null}
      </View>
    </View>
  );
}

export interface GlazeFootLink {
  key: string;
  label: string;
  a11y: string;
  onPress: () => void;
}

/** How big the foot's name may be, as a share of the card's width (172 on 354). */
const FOOT_WORD_SHARE = 172 / 354;

/** The page's foot on a card: the ways in, hours and area in columns, a Message box, and the name very big. */
export function GlazeFoot({
  name,
  location,
  links,
  hours,
  colours,
  onMessage,
  contactTitle = null,
  hoursTitle = null,
}: {
  name: string;
  location: string;
  links: readonly GlazeFootLink[];
  hours: readonly OpeningHoursRun[];
  colours: GlazeColours;
  onMessage: () => void;
  /** Their own names for Contact and Hours, or null for the style's. */
  contactTitle?: string | null;
  hoursTitle?: string | null;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const place = location.trim();
  const first = glazeFirstName(name);
  const word = letterName(name.trim(), "lower", nameCase);
  return (
    <GlazeCard colour={colours.card} style={styles.foot}>
      <GlazeTitle section="contact" custom={contactTitle} title={contactTitle ?? tr("discover.page.tonalContact")} ink={colours.ink} />
      <View style={styles.footCols}>
        {links.length > 0 ? (
          <View style={styles.footCol}>
            {links.map(link => (
              <TouchableOpacity key={link.key} onPress={link.onPress} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={link.a11y} hitSlop={4}>
                <Text style={[styles.footLine, { color: colours.ink }]}>{link.label}</Text>
              </TouchableOpacity>
            ))}
          </View>
        ) : null}
        {hours.length > 0 ? (
          <View style={styles.footCol}>
            <Text style={[styles.footHead, { color: colours.ink }]}>{hoursTitle ?? tr("discover.page.tonalHours")}</Text>
            {hours.map(run => (
              <Text key={run.label} style={[styles.footLine, { color: colours.ink }]}>
                {`${run.label}\n${run.isOpen ? run.hours : tr("discover.profile.closed")}`}
              </Text>
            ))}
          </View>
        ) : null}
        {place ? (
          <View style={styles.footCol}>
            <Text style={[styles.footHead, { color: colours.ink }]}>{tr("discover.page.maisonBasedIn")}</Text>
            <Text style={[styles.footLine, { color: colours.ink }]}>{place}</Text>
          </View>
        ) : null}
      </View>
      <Text style={[styles.askLabel, { color: colours.soft }]}>
        {first ? tr("discover.page.tonalAskAnything", { name: first }) : tr("discover.page.messageLabel")}
      </Text>
      <View style={styles.askRow}>
        <TouchableOpacity
          onPress={onMessage}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={tr("discover.page.messageLabel")}
          style={[styles.askBox, { backgroundColor: colours.white, borderColor: colours.line }]}
        >
          <Text style={[styles.askHint, { color: colours.soft }]} numberOfLines={1}>{tr("discover.page.glazeYourMessage")}</Text>
        </TouchableOpacity>
        <GlazePill label={tr("discover.page.glazeSend")} colours={colours} onPress={onMessage} a11y={tr("discover.page.messageLabel")} />
      </View>
      <View style={styles.footWord} onLayout={e => setWidth(Math.round(e.nativeEvent.layout.width))} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {width > 0 ? <GlazeWordmark text={word} width={width} max={width * FOOT_WORD_SHARE} solid={colours.ink} /> : null}
      </View>
    </GlazeCard>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  stage: { width: "100%", minHeight: 240 },
  stageWeb: { maxWidth: GLAZE_WEB_TOP_WIDTH, alignSelf: "center" },
  word: { position: "absolute", left: WORD_SIDE, right: WORD_SIDE, top: 18, alignItems: "center" },
  cutout: { position: "absolute", bottom: 0 },
  next: {
    position: "absolute", left: 14, bottom: 26, width: NEXT_WIDTH, flexDirection: "row", alignItems: "center", gap: 9,
    paddingVertical: 7, paddingLeft: 7, paddingRight: 12, borderRadius: 999,
    shadowColor: "#501428", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.16, shadowRadius: 12, elevation: 4,
  },
  nextThumb: { width: 44, height: 44, borderRadius: 22, overflow: "hidden" },
  nextWords: { flex: 1 },
  nextLabel: { fontFamily: GLAZE_ITALIC, fontSize: 11.5, lineHeight: 17 },
  nextWhen: { fontFamily: GLAZE_MEDIUM, fontSize: 12.5, lineHeight: 19 },
  nextService: { fontFamily: GLAZE_LIGHT, fontSize: 12, lineHeight: 18 },
  side: { position: "absolute", right: 16, bottom: 30, width: 150, alignItems: "flex-end" },
  sideAlone: { left: 16, width: "auto", alignItems: "center" },
  tick: { marginBottom: 6 },
  tagline: { fontFamily: GLAZE_REGULAR, fontSize: 15, lineHeight: 22, textAlign: "right", marginBottom: 0 },
  taglineChip: { alignSelf: "flex-end", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7, marginBottom: 12 },
  taglineChipAlone: { alignSelf: "center" },
  taglineAlone: { textAlign: "center" },
  sideBook: { width: 150, paddingBottom: 10 },
  details: { paddingHorizontal: 18, paddingTop: 16, alignItems: "center" },
  drip: { position: "absolute", left: 14, top: "100%", marginTop: -1 },
  dripArrow: { left: 20 },
  pill: { flexDirection: "row", alignItems: "center", alignSelf: "flex-start", gap: 12, minHeight: 36, paddingVertical: 8, paddingHorizontal: 18, borderRadius: 999 },
  pillWrap: { alignSelf: "stretch", justifyContent: "center" },
  pillWordsWrap: { flexShrink: 1 },
  pillArrow: { paddingVertical: 6, paddingLeft: 18, paddingRight: 6 },
  pillText: { fontFamily: GLAZE_MEDIUM, fontSize: 13.5, lineHeight: 20 },
  pillTextWrap: { textAlign: "center" },
  pillSub: { fontFamily: GLAZE_LIGHT, fontSize: 11.5, lineHeight: 17, opacity: 0.85 },
  pillRound: { width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  titleWrap: { alignSelf: "stretch", paddingBottom: 12 },
  title: { fontFamily: GLAZE_LIGHT, fontSize: 26, lineHeight: 38 },
  titleItalic: { fontFamily: GLAZE_ITALIC },
  card: { borderRadius: GLAZE_RADIUS, overflow: "hidden" },
  panelTitle: { position: "absolute", width: 1, height: 1, opacity: 0 },
  panel: { borderRadius: 26, borderWidth: 1, paddingTop: 22, paddingBottom: 26, overflow: "hidden" },
  tabs: { paddingHorizontal: 18, gap: 16 },
  tab: { flexDirection: "row", alignItems: "flex-start", minHeight: 44 },
  tabText: { fontFamily: GLAZE_LIGHT, fontSize: 27, lineHeight: 40 },
  tabDegree: { fontFamily: GLAZE_LIGHT, fontSize: 13, lineHeight: 19, marginLeft: 1, marginTop: 2 },
  dots: { flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 5, marginTop: 16 },
  dot: { width: 5, height: 5, borderRadius: 2.5 },
  dotOn: { width: 16 },
  about: { paddingHorizontal: 18, paddingVertical: 22 },
  aboutText: { fontFamily: GLAZE_LIGHT, fontSize: 14.5, lineHeight: 22.5 },
  aboutMore: { alignSelf: "flex-start", marginTop: 10 },
  aboutMoreText: { fontFamily: GLAZE_MEDIUM, fontSize: 13, textDecorationLine: "underline" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tilePhoto: { flexBasis: "48%", flexGrow: 1, height: 210, borderRadius: 18, overflow: "hidden" },
  menuRow: { flexDirection: "row", gap: 6 },
  phone: { width: 128, height: 300, borderRadius: 30, padding: 5, backgroundColor: "#1E0F16", shadowColor: "#501428", shadowOffset: { width: 0, height: 10 }, shadowOpacity: 0.18, shadowRadius: 14, elevation: 5 },
  phoneScreen: { flex: 1, borderRadius: 25, overflow: "hidden", alignItems: "center", justifyContent: "space-between", paddingTop: 8, paddingBottom: 6 },
  phoneIsland: { width: 40, height: 11, borderRadius: 6, backgroundColor: "#0B0508" },
  phoneHome: { width: 44, height: 4, borderRadius: 2, backgroundColor: "rgba(255,255,255,0.8)" },
  menuCard: { flex: 1, height: 300, borderRadius: 18, padding: 16 },
  menuHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  menuLabel: { fontFamily: GLAZE_REGULAR, fontSize: 15, lineHeight: 22 },
  menuCount: { fontFamily: GLAZE_LIGHT, fontSize: 12.5, lineHeight: 19 },
  menuBody: { flex: 1, alignItems: "center", justifyContent: "flex-end" },
  menuArt: { width: 92, height: 120, borderTopLeftRadius: 46, borderTopRightRadius: 46, borderBottomLeftRadius: 14, borderBottomRightRadius: 14, overflow: "hidden" },
  menuWord: { fontFamily: GLAZE_LIGHT, letterSpacing: -0.8, marginTop: 10, alignSelf: "stretch", textAlign: "center" },
  // Held unseen until the card's width is known, so it never shows at the wrong size.
  menuWordWaiting: { opacity: 0 },
  menuFrom: { fontFamily: GLAZE_LIGHT, fontSize: 13, lineHeight: 19, marginTop: 2 },
  menuArrow: { position: "absolute", top: 132, width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  menuArrowLeft: { left: 10 },
  menuArrowRight: { right: 10 },
  board: { paddingTop: 22 },
  boardHead: { paddingHorizontal: 18 },
  boardTitle: { fontFamily: GLAZE_ITALIC, fontSize: 28, lineHeight: 41 },
  boardSub: { fontFamily: GLAZE_REGULAR, fontSize: 22, lineHeight: 32 },
  boardArea: { marginHorizontal: 10, minHeight: 160 },
  note: { position: "absolute", alignItems: "center", justifyContent: "center", paddingHorizontal: 8, shadowColor: "#3C141E", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.14, shadowRadius: 10, elevation: 3 },
  noteText: { fontFamily: GLAZE_REGULAR, fontSize: 17, lineHeight: 25, textAlign: "center" },
  noteName: { fontFamily: GLAZE_NAME, fontSize: 18, lineHeight: 24, marginTop: 6, letterSpacing: -0.6 },
  tape: { position: "absolute", top: -9, alignSelf: "center", width: 46, height: 16, backgroundColor: "rgba(255,255,255,0.6)", transform: [{ rotate: "-4deg" }], zIndex: 2 },
  polaroid: { position: "absolute", paddingTop: 7, paddingHorizontal: 7, paddingBottom: 24, shadowColor: "#3C141E", shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.18, shadowRadius: 10, elevation: 4 },
  polaroidPhoto: { flex: 1, overflow: "hidden" },
  polaroidLabel: { position: "absolute", left: 9, right: 9, bottom: 5, fontFamily: GLAZE_ITALIC, fontSize: 13, lineHeight: 19 },
  reviews: { paddingTop: 22, paddingBottom: 18 },
  reviewsHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", paddingHorizontal: 18 },
  reviewsArrows: { flexDirection: "row", gap: 6, paddingTop: 2 },
  round: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  reviewsEmpty: { fontFamily: GLAZE_LIGHT, fontSize: 14, lineHeight: 21, paddingHorizontal: 18 },
  reviewsRow: { paddingHorizontal: 14, gap: REVIEW_GAP },
  review: { width: REVIEW_WIDTH, borderRadius: 16, padding: 12, minHeight: 150 },
  reviewTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 6 },
  reviewName: { flex: 1, fontFamily: GLAZE_MEDIUM, fontSize: 13, lineHeight: 19 },
  reviewStars: { fontSize: 11, letterSpacing: 1 },
  reviewText: { fontFamily: GLAZE_LIGHT, fontSize: 13.5, lineHeight: 20, marginTop: 6 },
  reviewDate: { fontFamily: GLAZE_LIGHT, fontSize: 12, lineHeight: 18, marginTop: "auto", paddingTop: 8 },
  reviewsAll: { alignSelf: "flex-start", marginTop: 14, marginLeft: 18, paddingVertical: 4 },
  reviewsAllText: { fontFamily: GLAZE_MEDIUM, fontSize: 13, textDecorationLine: "underline" },
  tagTile: { flexBasis: "48%", flexGrow: 1, height: 250, borderRadius: 18, padding: 16 },
  tagTitle: { fontFamily: GLAZE_REGULAR, fontSize: 22, lineHeight: 32 },
  tagHandle: { fontFamily: GLAZE_ITALIC, fontSize: 22, lineHeight: 32 },
  tagWords: { fontFamily: GLAZE_LIGHT, fontSize: 12.5, lineHeight: 19, marginTop: "auto" },
  tagPhoto: { height: 250 },
  band: { height: 380, borderRadius: GLAZE_RADIUS, overflow: "hidden", justifyContent: "flex-end" },
  bandShade: { ...StyleSheet.absoluteFill, backgroundColor: "rgba(70,15,35,0.28)" },
  bandWords: { paddingHorizontal: 18, paddingBottom: 22 },
  bandService: { fontFamily: GLAZE_LIGHT, fontSize: 38, lineHeight: 56, color: "#FFFFFF" },
  bandWhen: { fontFamily: GLAZE_ITALIC },
  bandDetail: { fontFamily: GLAZE_REGULAR, fontSize: 13.5, lineHeight: 20, color: "#FFFFFF", marginTop: 10 },
  bandBook: { alignSelf: "flex-start", marginTop: 14, backgroundColor: "#FFFFFF", borderRadius: 999, paddingVertical: 9, paddingHorizontal: 16, minHeight: 36, justifyContent: "center" },
  bandBookText: { fontFamily: GLAZE_MEDIUM, fontSize: 13, lineHeight: 19 },
  bandDots: { flexDirection: "row", gap: 5, marginTop: 16 },
  bandDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.5)" },
  bandDotOn: { width: 16, backgroundColor: "#FFFFFF" },
  foot: { paddingTop: 22, paddingHorizontal: 18 },
  footCols: { flexDirection: "row", flexWrap: "wrap", rowGap: 14, columnGap: 10 },
  footCol: { flexBasis: "30%", flexGrow: 1 },
  footHead: { fontFamily: GLAZE_MEDIUM, fontSize: 12.5, lineHeight: 19, marginBottom: 2 },
  footLine: { fontFamily: GLAZE_LIGHT, fontSize: 12.5, lineHeight: 19, marginBottom: 4 },
  askLabel: { fontFamily: GLAZE_LIGHT, fontSize: 13, lineHeight: 19, marginTop: 22, marginBottom: 8 },
  askRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  askBox: { flex: 1, height: 42, borderRadius: 999, borderWidth: 1, justifyContent: "center", paddingHorizontal: 16 },
  askHint: { fontFamily: GLAZE_LIGHT, fontSize: 15 },
  footWord: { marginTop: 30, marginBottom: 18 },
});

