// src/features/providers/heroes/ZineHero.tsx
//
// The Zine page style, after the birthday-sale collage poster the owner sent
// on 2026-12-19 (design canvas "Page styles: round five", artboard Zine;
// references in .claude/handoffs/round5/).
//
// One plain page (barePage) of charcoal chalk (pagePattern 'chalk'), opening
// charcoal with a cyan (ownColours). The top (hero 'zineTop'): a halftone
// burst in a second colour, "WELCOME TO" in heavy white capitals and the
// whole name in their colour, where they are, and a tilted Book now with a
// white edge; then a collage: torn newsprint, a torn piece of their colour,
// their cut-out (Branding → A cut-out of you) with a white sticker edge, or
// else one of their photos in a white-edged arch, star doodles, what they do
// in felt-tip and "the artist" with an arrow. Titles (heading 'zineCaps') are
// heavy capitals with the last word in their colour ("THE MENU"). Services
// (serviceLayout 'zineStrips') are torn paper strips, tilting in turn, with a
// round sticker to book (buttonShape 'zineSticker'). Policies (policies
// 'zineNotes') are notes two across, outlined, each taped on with a felt-tip
// title. With flag `zinePage`: their About in an outlined round box, hours and
// contact on a torn newsprint panel, and "TAG ME in your selfies" at the foot.
//
// The second colour is their colour turned round the colour wheel (a cyan
// gives a pink), so the poster's two inks come from the one colour they pick.

import React, { useId, useMemo, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import Svg, { Circle, Defs, G, Path, Pattern, Polygon, Rect } from "react-native-svg";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, fromHsl, isDarkColor, saturation, toHsl, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { glazeCutout } from "./GlazeHero";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

export const ZINE_HEAVY = "Anton-Regular";
export const ZINE_MARKER = "PermanentMarker-Regular";
export const ZINE_BODY = "Jost-Regular";
export const ZINE_MEDIUM = "Jost-Medium";

/** The page it's after: charcoal chalk with a cyan. */
export const ZINE_PAGE = "#29292B";
export const ZINE_CYAN = "#5FE1E8";
/** The paper the strips, the newsprint and the panel are cut from. */
export const ZINE_PAPER = "#F2F0EA";
export const ZINE_PAPER_INK = "#151517";
/** The felt-tip: a deep plum, edged in white like a sticker. */
export const ZINE_MARKER_INK = "#2A1D3B";
/** The second colour when theirs has no hue to turn (a grey, black or white). */
const ZINE_SECOND_FALLBACK = "#EE8AD8";
/** How far round the colour wheel the second colour sits: a cyan gives a pink. */
const SECOND_TURN = 130 / 360;

// Anton's capitals are about half their size across.
const HEAVY_ADVANCE = 0.5;
/** iOS cuts the tops off Anton's capitals below this line height (#1181). */
const HEAVY_LINE = 1.2;

const HEX = /^#[0-9a-f]{6}$/i;

export interface ZineColours {
  ground: string;
  dark: boolean;
  /** Words on the page. */
  ink: string;
  /** The heavy capitals. */
  heavy: string;
  soft: string;
  /** Their colour, readable on the page for the heavy words. */
  accent: string;
  /** Words on their colour. */
  onAccent: string;
  /** The halftone, the sticker to book: their colour turned round the wheel. */
  second: string;
  onSecond: string;
  /** The drop under the big words. */
  shadow: string;
  /** Outlines: the About box, the notes, the handle. */
  line: string;
  tape: string;
  /** The newsprint's lines. */
  news: string;
  newsFaint: string;
}

/** Their colour turned round the colour wheel (a cyan gives a pink). */
export function zineSecond(accent: string): string {
  if (!HEX.test(accent) || saturation(accent) < 0.12) return ZINE_SECOND_FALLBACK;
  const [h, s, l] = toHsl(accent);
  return fromHsl((h + SECOND_TURN) % 1, s, l);
}

const inkOn = (fill: string) => (isDarkColor(fill) ? "#FFFFFF" : "#121214");

/** Zine's colours from their colour and the page's. */
export function zineColours(accent: string, page: string): ZineColours {
  const ground = HEX.test(page) ? page : ZINE_PAGE;
  const theirs = HEX.test(accent) ? accent : ZINE_CYAN;
  const dark = isDarkColor(ground);
  const second = zineSecond(theirs);
  return {
    ground,
    dark,
    ink: dark ? "#F4F3F1" : "#19191B",
    heavy: dark ? "#FFFFFF" : "#19191B",
    soft: dark ? "#C9C7C4" : "#4A494C",
    accent: accentOnSheet(theirs, ground, 3),
    onAccent: inkOn(theirs),
    second,
    onSecond: inkOn(second),
    shadow: dark ? "rgba(0,0,0,0.45)" : "rgba(0,0,0,0.12)",
    line: dark ? withAlpha("#FFFFFF", 0.85) : "#19191B",
    tape: dark ? withAlpha("#F4F2EE", 0.75) : withAlpha("#FFFFFF", 0.85),
    news: withAlpha(theirs, 0.53),
    newsFaint: withAlpha(theirs, 0.33),
  };
}

/** Heavy capitals in lines and the one size they share: up to `most`, smaller
 *  so the longest word fits `room`, then filled line by line; three lines at
 *  most for a long name. A word is never broken. */
export function zineHeavyLines(text: string, room: number, most: number): { lines: string[]; size: number } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: [], size: most };
  const longest = Math.max(...words.map(word => word.length));
  const wrap = (size: number) => {
    const fits = Math.max(1, Math.floor(room / (size * HEAVY_ADVANCE)));
    const lines: string[] = [];
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (!line || next.length <= fits) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
    return lines;
  };
  let size = Math.max(24, Math.min(most, Math.floor(room / (longest * HEAVY_ADVANCE))));
  let lines = wrap(size);
  while (lines.length > 3 && size > 34) {
    size -= 4;
    lines = wrap(size);
  }
  return { lines, size };
}

/** Heavy capitals, a line at a time, close together as on the poster. Each
 *  line keeps its own room above the capitals, so none is cut off. */
function HeavyLines({ lines, size, colour, shadow, align = "left", face = null }: {
  /** The picked Business Name Font's face only: the lines are measured to fit. */
  face?: Pick<TextStyle, "fontFamily"> | null;
  lines: string[];
  size: number;
  colour: string;
  shadow?: string | undefined;
  align?: "left" | "center";
}) {
  return (
    <>
      {lines.map((line, index) => (
        <NameText dropCap={index === 0}
          key={`${index}-${line}`}
          style={withScriptRoom([
            styles.heavy,
            { color: colour, fontSize: size, lineHeight: Math.round(size * HEAVY_LINE), textAlign: align },
            index > 0 && { marginTop: -Math.round(size * 0.24) },
            shadow ? { textShadowColor: shadow, textShadowOffset: { width: 0, height: 3 }, textShadowRadius: 0 } : null,
            face,
          ])}
        >
          {line}
        </NameText>
      ))}
    </>
  );
}

const MARKER_EDGE: readonly [number, number][] = [[-1.6, 0], [1.6, 0], [0, -1.6], [0, 1.6], [-1.2, -1.2], [1.2, 1.2], [1.2, -1.2], [-1.2, 1.2]];

/** Felt-tip words in the plum, edged in white like a sticker. */
export function ZineMarker({ text, size, colour = ZINE_MARKER_INK, style, align = "left" }: {
  text: string;
  size: number;
  colour?: string;
  style?: StyleProp<ViewStyle>;
  align?: "left" | "center";
}) {
  const type: TextStyle = { fontFamily: ZINE_MARKER, fontSize: size, lineHeight: Math.round(size * 1.4), textAlign: align };
  return (
    <View style={style}>
      {MARKER_EDGE.map(([x, y]) => (
        <Text
          key={`${x},${y}`}
          accessibilityElementsHidden
          importantForAccessibility="no"
          style={[type, styles.markerEdge, { color: "#FFFFFF", transform: [{ translateX: x }, { translateY: y }] }]}
        >
          {text}
        </Text>
      ))}
      <Text style={[type, { color: colour }]}>{text}</Text>
    </View>
  );
}

/** Where a torn edge's corners sit, in per cent across and down. */
const TORN: readonly [number, number][] = [
  [0, 4], [6, 0], [13, 5], [21, 1], [30, 4], [38, 0], [47, 3], [55, 0], [63, 4], [72, 1], [80, 5], [88, 0], [96, 4], [100, 1],
  [100, 96], [93, 100], [85, 95], [76, 99], [68, 96], [59, 100], [50, 96], [41, 100], [33, 95], [24, 99], [15, 96], [7, 100], [0, 97],
];
/** A strip torn down its sides, its top and foot nearly straight. */
const STRIP: readonly [number, number][] = [[1, 0], [99, 2], [100, 20], [98.5, 40], [100, 62], [99, 82], [100, 100], [0, 98], [1.5, 78], [0, 56], [1.2, 34], [0, 14]];

/** The torn shape's points at a size. The top and foot tear by at most 12pt. */
export function tornPoints(shape: "torn" | "strip", width: number, height: number): string {
  const corners = shape === "torn" ? TORN : STRIP;
  const down = shape === "torn" ? Math.min(height, 300) : height;
  return corners
    .map(([x, y]) => {
      const atY = y <= 50 ? (y / 100) * down : height - ((100 - y) / 100) * down;
      return `${((x / 100) * width).toFixed(1)},${atY.toFixed(1)}`;
    })
    .join(" ");
}

/** A piece of torn paper filling its parent, with ruled lines when it's newsprint. */
export function TornPaper({ shape, fill, lines, opacity = 1 }: {
  shape: "torn" | "strip";
  fill: string;
  lines?: { colour: string; every: number; thick: number } | undefined;
  opacity?: number;
}) {
  const id = `zine${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (!size || Math.round(width) !== size.width || Math.round(height) !== size.height) setSize({ width: Math.round(width), height: Math.round(height) });
  };
  return (
    <View style={StyleSheet.absoluteFill} onLayout={onLayout} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {size && size.width > 0 && size.height > 0 ? (
        <Svg width={size.width} height={size.height} opacity={opacity}>
          {lines ? (
            <Defs>
              <Pattern id={id} patternUnits="userSpaceOnUse" width={size.width} height={lines.every}>
                <Rect x={0} y={0} width={size.width} height={lines.thick} fill={lines.colour} />
              </Pattern>
            </Defs>
          ) : null}
          <Polygon points={tornPoints(shape, size.width, size.height)} fill={fill} />
          {lines ? <Polygon points={tornPoints(shape, size.width, size.height)} fill={`url(#${id})`} /> : null}
        </Svg>
      ) : null}
    </View>
  );
}

export interface HalftoneDot { x: number; y: number; r: number }

/** A halftone burst: a grid of dots, biggest round (cx, cy) and shrinking to
 *  nothing towards the edge, as the poster's printed dots fade out. */
export function halftoneDots(width: number, height: number, cx: number, cy: number, step: number): HalftoneDot[] {
  const far = Math.max(Math.hypot(cx, cy), Math.hypot(width - cx, cy), Math.hypot(cx, height - cy), Math.hypot(width - cx, height - cy));
  const most = step * 0.46;
  const dots: HalftoneDot[] = [];
  for (let y = step / 2; y < height; y += step) {
    for (let x = step / 2; x < width; x += step) {
      const d = Math.hypot(x - cx, y - cy) / far;
      const t = d <= 0.18 ? 1 : d >= 0.68 ? 0 : (0.68 - d) / 0.5;
      const r = most * t;
      if (r >= 0.6) dots.push({ x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, r: Math.round(r * 100) / 100 });
    }
  }
  return dots;
}

function Halftone({ colour, width, height, cx, cy, step, style }: {
  colour: string;
  width: number;
  height: number;
  cx: number;
  cy: number;
  step: number;
  style: StyleProp<ViewStyle>;
}) {
  const dots = useMemo(() => halftoneDots(width, height, cx, cy, step), [width, height, cx, cy, step]);
  return (
    <View style={[{ position: "absolute", width, height }, style]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Svg width={width} height={height}>
        <G fill={colour}>
          {dots.map(dot => <Circle key={`${dot.x},${dot.y}`} cx={dot.x} cy={dot.y} r={dot.r} />)}
        </G>
      </Svg>
    </View>
  );
}

/** Three stars drawn in one stroke each, as the poster's doodles. */
function Stars({ colour, scale }: { colour: string; scale: number }) {
  return (
    <Svg width={92 * scale} height={78 * scale} viewBox="0 0 92 78">
      <G fill="none" stroke={colour} strokeWidth={3} strokeLinejoin="round">
        <Path d="M30 6 L36 24 L54 25 L40 36 L45 54 L30 43 L15 54 L20 36 L6 25 L24 24 Z" />
        <Path d="M66 30 L70 41 L81 41 L72 48 L75 59 L66 52 L57 59 L60 48 L51 41 L62 41 Z" />
        <Path d="M44 58 L46 64 L52 64 L47 68 L49 74 L44 70 L39 74 L41 68 L36 64 L42 64 Z" />
      </G>
    </Svg>
  );
}

/** A white arrow curving down to the left, at "the artist". */
function Arrow({ scale }: { scale: number }) {
  return (
    <Svg width={80 * scale} height={60 * scale} viewBox="0 0 80 60">
      <G fill="none" stroke="#FFFFFF" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
        <Path d="M70 4 C 66 30, 46 44, 10 44" />
        <Path d="M24 32 L 9 44 L 24 54" />
      </G>
    </Svg>
  );
}

/** The cut-out's white sticker edge: the picture drawn white a step out all round. */
const STICKER_EDGE: readonly [number, number][] = [[-1, 0], [1, 0], [0, -1], [0, 1], [-0.7, -0.7], [0.7, 0.7], [0.7, -0.7], [-0.7, 0.7]];

/** The poster's own width; the collage is laid out on it and scaled to the page. */
const DESIGN_WIDTH = 390;

export function ZineHero({
  pickedFont = null,
  name,
  phrase,
  location,
  accent,
  page,
  cutoutUri,
  photoUri,
  onOpenPhoto,
  onBookNow,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  accent: string;
  page: string;
  /** Their cut-out (Branding → A cut-out of you), stuck on with a white edge. */
  cutoutUri?: string | null | undefined;
  /** Without a cut-out, one of their photos in a white-edged arch. */
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  /** Left out where nothing can be booked here (a link-only page). */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = zineColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const full = width > 0 ? width : DESIGN_WIDTH;
  const room = full - 40;
  const k = full / DESIGN_WIDTH;
  const welcome = zineHeavyLines(tr("discover.page.zineWelcome").toUpperCase(), room, 62);
  const named = zineHeavyLines(letterName(name, "upper", nameCase), room, 78);
  const town = location.trim();
  const said = phrase.trim().toLowerCase();
  const cutout = glazeCutout(cutoutUri);
  const photo = cutout ? null : photoUri ?? null;
  const pictured = !!(cutout || photo);
  // The picture's spot on the poster: 220 by 330, 70 in and 40 down.
  const spot = { left: 70 * k, top: 40 * k, width: 220 * k, height: 330 * k };
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <Halftone colour={colours.second} width={300 * k} height={330 * k} cx={186 * k} cy={125 * k} step={11} style={{ right: -70 * k, top: -40 * k }} />
      <View style={styles.words} accessible accessibilityRole="header" accessibilityLabel={name}>
        <HeavyLines lines={welcome.lines} size={welcome.size} colour={colours.heavy} shadow={colours.shadow} />
        <View style={{ marginTop: 4 - Math.round(named.size * 0.2) }}>
          {/* A picked font takes the room Anton was measured for. */}
          <HeavyLines lines={named.lines} size={pickedFitSize(named.size, named.lines, pickedFont, ZINE_HEAVY)} colour={colours.accent} shadow={colours.shadow} face={pickedFaceOnly(pickedFont)} />
        </View>
      </View>
      <View style={styles.place}>
        <Text style={[styles.placeBig, { color: colours.ink }]}>{town ? `${town.toLowerCase()}.` : said}</Text>
        {tick}
      </View>
      {onBookNow ? (
        <TouchableOpacity
          onPress={onBookNow}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={tr("discover.page.bookNowGoToServices")}
          style={[styles.book, { backgroundColor: accent }]}
        >
          <Text style={[styles.bookText, { color: colours.onAccent }]}>{tr("maintenance.countdown.bookNow").toUpperCase()}</Text>
        </TouchableOpacity>
      ) : null}
      {/* With nothing to stick on, the paper is shorter, so the collage
          stays clear of the details under it. */}
      <View style={[styles.collage, { height: (pictured ? 460 : 330) * k }]}>
        <View style={[styles.piece, { left: -20 * k, top: (pictured ? 70 : 40) * k, width: 330 * k, height: (pictured ? 300 : 250) * k, transform: [{ rotate: "-9deg" }] }]}>
          <TornPaper shape="torn" fill={ZINE_PAPER} lines={{ colour: colours.news, every: 7, thick: 2 }} />
        </View>
        <View style={[styles.piece, { right: -30 * k, top: (pictured ? 254 : 124) * k, width: 200 * k, height: 170 * k, transform: [{ rotate: "14deg" }] }]}>
          <TornPaper shape="torn" fill={accent} opacity={0.9} />
        </View>
        {cutout ? (
          <View style={[styles.piece, spot]} accessible accessibilityRole="image" accessibilityLabel={name} pointerEvents="none">
            {STICKER_EDGE.map(([x, y]) => (
              <Image
                key={`${x},${y}`}
                source={{ uri: cutout }}
                tintColor="#FFFFFF"
                style={[StyleSheet.absoluteFill, { transform: [{ translateX: x * 6 }, { translateY: y * 6 }] }]}
                contentFit="contain"
                contentPosition="bottom"
                transition={0}
                recyclingKey={`${cutout}-edge`}
              />
            ))}
            <Image source={{ uri: cutout }} style={StyleSheet.absoluteFill} contentFit="contain" contentPosition="bottom" transition={0} recyclingKey={cutout} />
          </View>
        ) : photo ? (
          <TouchableOpacity
            activeOpacity={0.95}
            disabled={!onOpenPhoto}
            onPress={onOpenPhoto}
            accessibilityRole="imagebutton"
            accessibilityLabel={tr("discover.page.featuredWork", { name })}
            style={[styles.piece, styles.arch, spot, { borderTopLeftRadius: 110 * k, borderTopRightRadius: 110 * k, borderBottomLeftRadius: 30 * k, borderBottomRightRadius: 30 * k }]}
          >
            <View style={[styles.archInner, { borderTopLeftRadius: 110 * k - 8, borderTopRightRadius: 110 * k - 8, borderBottomLeftRadius: 30 * k - 8, borderBottomRightRadius: 30 * k - 8 }]}>
              <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={photo} />
            </View>
          </TouchableOpacity>
        ) : null}
        <View style={[styles.piece, { left: 230 * k, top: 22 * k }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Stars colour={colours.accent} scale={k} />
        </View>
        {town && said ? (
          <ZineMarker text={said} size={19} style={[styles.piece, { left: 14 * k, top: 8 * k, maxWidth: 220 * k, transform: [{ rotate: "-11deg" }] }]} />
        ) : null}
        {pictured ? (
          <>
            <ZineMarker text={tr("discover.page.zineTheArtist")} size={20} style={[styles.piece, { right: 12 * k, top: 176 * k, transform: [{ rotate: "6deg" }] }]} />
            <View style={[styles.piece, { right: 30 * k, top: 210 * k }]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
              <Arrow scale={k} />
            </View>
          </>
        ) : null}
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Zine's titles: the last word in their colour ("THE" / "MENU"). */
export const ZINE_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["About", "me"],
  policies: ["The", "Rules"],
  services: ["The", "Menu"],
  reviews: ["Kind", "Words"],
  hours: ["Opening", "Hours"],
  contact: ["Find", "me"],
  info: ["Good to", "Know"],
  portfolio: ["Recent", "Work"],
  specialities: ["My", "Specialities"],
  policyPages: ["The full", "Policy"],
  keyInfo: ["Before you", "come"],
  faq: ["Your", "Questions"],
  aftercare: ["After", "Care"],
  custom: ["", ""],
  disclaimer: ["Please", "Note"],
};

/** The two parts of a Zine title. A one-word name of their own is all in their colour. */
export function zineTitleParts(section: PageSectionKey, custom: string | null): [string, string] {
  if (!custom) return ZINE_TITLES[section];
  const words = custom.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return ["", custom.trim()];
  return [words.slice(0, -1).join(" "), words[words.length - 1]!];
}

/** A Zine title: heavy capitals, the last word in their colour. `small` is the
 *  hours and contact panel's size, in the paper's ink. */
export function ZineTitle({ section, custom, title, colours, small = false, room = 350 }: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  colours: ZineColours;
  small?: boolean;
  room?: number;
}) {
  const [first, last] = zineTitleParts(section, custom);
  const text = [first, last].filter(Boolean).join(" ").toUpperCase();
  const { size } = zineHeavyLines(text, room, small ? 26 : 52);
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel={title}
      style={[styles.heavy, small ? styles.titleSmall : styles.title, { fontSize: size, lineHeight: Math.round(size * HEAVY_LINE), color: small ? ZINE_PAPER_INK : colours.heavy }]}
    >
      {first ? `${first.toUpperCase()} ` : ""}
      <Text style={{ color: small ? ZINE_PAPER_INK : colours.accent }}>{last.toUpperCase()}</Text>
    </Text>
  );
}

export interface ZinePolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

const TAPE_TILTS = ["-4deg", "3deg", "5deg", "-2deg"] as const;

/** The policies as notes two across, outlined and taped on, each with its
 *  name in felt-tip over its words. */
export function ZineNotes({ rows, colours }: { rows: readonly ZinePolicyRow[]; colours: ZineColours }) {
  return (
    <View style={styles.notes}>
      {rows.map((row, index) => (
        <View key={row.label} style={[styles.note, { borderColor: colours.line }]}>
          <View style={[styles.tape, { backgroundColor: colours.tape, transform: [{ rotate: TAPE_TILTS[index % TAPE_TILTS.length]! }] }]} />
          <ZineMarker text={row.label} size={16} />
          <Text style={[styles.noteText, { color: colours.ink }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.noteText, { color: colours.soft }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.noteText, styles.noteTag, { color: colours.ink }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Their About in an outlined round box, with no title above. */
export function ZineAbout({ colours, children }: { colours: ZineColours; children: React.ReactNode }) {
  return <View style={[styles.about, { borderColor: colours.line }]}>{children}</View>;
}

/** The hours and contact: a torn panel of newsprint, tilted a little. */
export function ZinePanel({ colours, children }: { colours: ZineColours; children: React.ReactNode }) {
  return (
    <View style={styles.panel}>
      <TornPaper shape="torn" fill={ZINE_PAPER} lines={{ colour: colours.newsFaint, every: 6, thick: 1 }} />
      <View style={styles.panelBody}>{children}</View>
    </View>
  );
}

/** The foot: "TAG ME", "in your selfies" in felt-tip, and their handle in an
 *  outlined pill. Only with an Instagram to tag. */
export function ZineTagMe({ handle, colours, onInstagram }: { handle: string; colours: ZineColours; onInstagram: () => void }) {
  useTranslation();
  const tag = zineHeavyLines(tr("discover.page.zineTagMe").toUpperCase(), 350, 92);
  return (
    <View style={styles.tagMe}>
      <View accessible accessibilityRole="header" accessibilityLabel={`${tr("discover.page.zineTagMe")} ${tr("discover.page.zineInYourSelfies")}`}>
        <HeavyLines lines={tag.lines} size={tag.size} colour={colours.heavy} shadow={colours.shadow} align="center" />
        <ZineMarker text={tr("discover.page.zineInYourSelfies")} size={24} align="center" style={styles.selfies} />
      </View>
      <TouchableOpacity onPress={onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`} style={[styles.handle, { borderColor: colours.line }]}>
        <Ionicons name="logo-instagram" size={16} color={colours.ink} />
        <Text style={[styles.handleText, { color: colours.ink }]}>{`@${handle}`}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", overflow: "hidden" },
  words: { paddingHorizontal: 20, paddingTop: 62 },
  heavy: { fontFamily: ZINE_HEAVY, fontWeight: "400" },
  place: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6, paddingHorizontal: 20, marginTop: 6 },
  placeBig: { flexShrink: 1, fontFamily: ZINE_BODY, fontSize: 26, lineHeight: 34, letterSpacing: -0.2 },
  book: {
    alignSelf: "flex-start", minHeight: 46, marginTop: 18, marginLeft: 20, paddingHorizontal: 26,
    borderWidth: 3, borderColor: "#FFFFFF", borderRadius: 6, alignItems: "center", justifyContent: "center",
    transform: [{ rotate: "-2deg" }],
    shadowColor: "#000000", shadowOpacity: 0.3, shadowRadius: 7, shadowOffset: { width: 0, height: 6 }, elevation: 6,
  },
  bookText: { fontFamily: ZINE_HEAVY, fontSize: 20, lineHeight: 26, letterSpacing: 0.8 },
  collage: { marginTop: 12 },
  piece: { position: "absolute" },
  arch: { backgroundColor: "#FFFFFF", padding: 8, shadowColor: "#000000", shadowOpacity: 0.35, shadowRadius: 12, shadowOffset: { width: 0, height: 10 }, elevation: 8 },
  archInner: { flex: 1, overflow: "hidden", backgroundColor: "#55524F" },
  markerEdge: { position: "absolute", left: 0, right: 0, top: 0 },
  details: { paddingHorizontal: 18, paddingTop: 10, alignItems: "center" },
  title: { marginBottom: 18 },
  titleSmall: { marginBottom: 6 },
  notes: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 22, paddingTop: 10 },
  note: { width: "48%", borderWidth: 2, borderRadius: 18, paddingTop: 22, paddingHorizontal: 14, paddingBottom: 16 },
  tape: { position: "absolute", left: "50%", top: -9, width: 54, height: 18, marginLeft: -27 },
  noteText: { fontFamily: ZINE_BODY, fontSize: 12, lineHeight: 17, marginTop: 8 },
  noteTag: { fontFamily: ZINE_MEDIUM },
  about: { borderWidth: 2, borderRadius: 30, paddingVertical: 16, paddingHorizontal: 22 },
  panel: { marginHorizontal: -8, marginTop: 10, marginBottom: 40, transform: [{ rotate: "-1.2deg" }] },
  panelBody: { paddingTop: 30, paddingHorizontal: 22, paddingBottom: 28 },
  tagMe: { alignItems: "center", paddingTop: 40, paddingBottom: 30 },
  selfies: { marginTop: -6, transform: [{ rotate: "-4deg" }] },
  handle: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44, marginTop: 18, paddingHorizontal: 22, borderWidth: 2, borderRadius: 999 },
  handleText: { fontFamily: ZINE_BODY, fontSize: 13, lineHeight: 18 },
});
