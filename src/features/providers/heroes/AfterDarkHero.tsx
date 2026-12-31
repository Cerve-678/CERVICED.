// src/features/providers/heroes/AfterDarkHero.tsx
//
// The After Dark page style, after the dark "LASHED by …" Acuity template
// with a glowing script name the owner sent on 2026-12-17 (round four,
// design canvas "Page styles: round four", artboard Noir; Noir was taken, so
// After Dark).
//
// One plain page (barePage), opening near-black with a warm white glow
// (ownColours). The top (hero 'afterDarkTop'): their photo across the page,
// darkened at the top and fading into the page at its foot, "WELCOME TO MY
// PAGE" in small spaced capitals, the part of the name up to "by" in light
// serif capitals ("LASHED BY") and the rest in a glowing script ("Nia
// Grace", in Mea Culpa); with no "by", the whole name is in the script.
// A provider with a logo of their own has it small above the welcome line
// (owner, 2026-12-31); without one the top stays as it was, no initials.
// Titles (heading 'afterDarkPair') are a serif word beside a glowing script
// one ("BOOKING Policy"). The About (flag `afterDarkPage`) is "INTRODUCING
// YOUR" and what they do in the glowing script, beside two of their photos as
// taped prints.
// Hours and contact are two columns split by a fine rule; policies
// (policies 'afterDarkGrid') are two across, split by fine rules, each with
// its icon in a fine circle, over one of their photos faded into the page;
// services (serviceLayout 'afterDarkArches') are Storefront's arches drawn as
// fine outlines with an underlined BOOK (buttonShape 'afterDarkLine'); and the
// page ends with a taped photo beside a glowing "Tag me".

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom, withScriptRoomOnLine } from "./scriptRoom";

export const AFTER_DARK_SERIF = "CormorantGaramond-Light";
// Mea Culpa, for its big looping capitals (owner, 2026-12-20; it was Allura).
export const AFTER_DARK_SCRIPT = "MeaCulpa-Regular";
export const AFTER_DARK_SMALL = "Jost-Regular";
export const AFTER_DARK_SMALL_MEDIUM = "Jost-Medium";

/** The page it's after: near-black with a warm white glow. */
export const AFTER_DARK_PAGE = "#0A0909";
export const AFTER_DARK_GLOW = "#FFF4E8";

/** The white border of a taped print, and its tape. */
const PRINT = "#F5F1EC";
const TAPE = "rgba(240,232,222,0.7)";

const HEX = /^#[0-9a-f]{6}$/i;

export interface AfterDarkColours {
  /** The page. */
  ground: string;
  /** Words on the page. */
  ink: string;
  /** Softer words: the About, the policies' words, lengths and prices. */
  soft: string;
  /** The script words. */
  script: string;
  /** The glow round the script: their colour on a dark page, none on a pale one. */
  glow: string;
  /** Fine rules and outlines. */
  rule: string;
}

/** After Dark's colours from their colour and the page's. On a dark page the
 *  script is white and glows in their colour; on a pale one it's their
 *  colour, readable on the page, with no glow (as the mockup's light version). */
export function afterDarkColours(accent: string, page: string): AfterDarkColours {
  const ground = HEX.test(page) ? page : AFTER_DARK_PAGE;
  const glowColour = HEX.test(accent) ? accent : AFTER_DARK_GLOW;
  const dark = isDarkColor(ground);
  const ink = dark ? "#F5F1EC" : "#191514";
  return {
    ground,
    ink,
    soft: dark ? "#BDB2AB" : "#544A45",
    script: dark ? "#FFFFFF" : accentOnSheet(glowColour, ground, 4.5),
    glow: dark ? glowColour : "transparent",
    rule: withAlpha(ink, dark ? 0.35 : 0.3),
  };
}

/** The name as After Dark sets it: up to "by" in serif capitals, the rest in
 *  the script ("Lashed by Nia Grace" → "Lashed by" / "Nia Grace"). With no
 *  "by" the whole name is the script. */
export function afterDarkName(name: string): { lead: string; script: string } {
  const trimmed = name.trim();
  const by = /^(.*?\bby)\s+(.+)$/i.exec(trimmed);
  if (by?.[1] && by[2]) return { lead: by[1].trim(), script: by[2].trim() };
  return { lead: "", script: trimmed };
}

/** What they do as the About's script ("Lashes" → "Lash Artist"), from the
 *  first part of what they do; "Artist" when that's more than one word. */
export function afterDarkTrade(kicker: string): string {
  const first = (kicker.split("·")[0] ?? "").trim();
  if (!first || /\s/.test(first)) return tr("discover.page.afterDarkArtist");
  const one = /shes$/i.test(first) ? first.slice(0, -2) : /[^s]s$/i.test(first) ? first.slice(0, -1) : first;
  return tr("discover.page.afterDarkTrade", { trade: one.charAt(0).toUpperCase() + one.slice(1).toLowerCase() });
}

// Mea Culpa's advance widths, as a share of its size, read from the font file
// (assets/fonts/MeaCulpa-Regular.ttf, 1000 units to the em). Its capitals are
// about three times its small letters (M 1.21, a 0.32), so a name's width is
// added up letter by letter: an average let "Mwamba Wairimu" run onto two lines.
const MEA_CULPA_ADVANCE: Readonly<Record<string, number>> = {
  a: 0.317, b: 0.278, c: 0.231, d: 0.319, e: 0.23, f: 0.212, g: 0.299, h: 0.302, i: 0.221, j: 0.142, k: 0.287, l: 0.189, m: 0.488,
  n: 0.355, o: 0.248, p: 0.36, q: 0.318, r: 0.244, s: 0.263, t: 0.164, u: 0.382, v: 0.318, w: 0.511, x: 0.287, y: 0.357, z: 0.318,
  A: 0.917, B: 0.907, C: 0.69, D: 0.979, E: 0.731, F: 0.918, G: 0.953, H: 1.08, I: 0.826, J: 0.926, K: 0.983, L: 0.808, M: 1.207,
  N: 0.853, O: 0.925, P: 1.044, Q: 0.869, R: 0.973, S: 0.787, T: 0.956, U: 0.796, V: 1.067, W: 1.078, X: 0.8, Y: 0.822, Z: 1.1,
  "0": 0.463, "1": 0.294, "2": 0.505, "3": 0.478, "4": 0.439, "5": 0.472, "6": 0.482, "7": 0.432, "8": 0.407, "9": 0.424,
  " ": 0.22, "'": 0.122, "’": 0.316, "&": 0.613, "-": 0.355, ".": 0.225,
};
// Any other letter, and every letter of a Business Name Font they picked
// instead, which wasn't measured: a little wider than Mea Culpa's average.
const SCRIPT_ADVANCE = 0.4;
// Cormorant's light capitals, spaced, about 0.72.
const SERIF_ADVANCE = 0.72;
/** A name of up to this many letters stays on one line, however small that
 *  makes it (owner, 2026-12-20, as Afterglow and Glaze). */
export const AFTER_DARK_LINE_LETTERS = 11;
/** The script's own padding either side (styles.script). */
const SCRIPT_PADDING = 16;
/** The blue tick and the gap before it, when it sits beside the name. */
const TICK_ROOM = 28;

/** The width of `text` in the script at size 1. */
export function afterDarkScriptWidth(text: string, font: string = AFTER_DARK_SCRIPT): number {
  const measured = font === AFTER_DARK_SCRIPT;
  return [...text].reduce((sum, letter) => sum + (measured ? MEA_CULPA_ADVANCE[letter] ?? SCRIPT_ADVANCE : SCRIPT_ADVANCE), 0);
}

/** The script name's size: up to 80, smaller so a name of up to 11 letters
 *  stays on one line, and a longer one on a line or two. */
export function afterDarkScriptSize(text: string, width: number, { font = AFTER_DARK_SCRIPT, tick = false }: { font?: string; tick?: boolean } = {}): number {
  const room = Math.max(0, width - 28 - SCRIPT_PADDING - (tick ? TICK_ROOM : 0));
  if (!text || room <= 0) return 80;
  const whole = Math.floor(room / Math.max(0.2, afterDarkScriptWidth(text, font)));
  if (text.replace(/\s/g, "").length <= AFTER_DARK_LINE_LETTERS) return Math.min(80, whole);
  // A long name wraps at 40, but one word longer than the line comes down to it.
  const longest = Math.max(...text.split(/\s+/).map(word => afterDarkScriptWidth(word, font)));
  const least = Math.min(40, Math.floor(room / Math.max(0.2, longest)));
  return Math.max(least, Math.min(80, whole));
}

/** The serif lead's size: up to 42, smaller for a long one. */
export function afterDarkLeadSize(text: string, width: number): number {
  const room = Math.max(0, width - 28);
  if (!text || room <= 0) return 42;
  return Math.max(22, Math.min(42, Math.floor(room / (text.length * SERIF_ADVANCE))));
}

/** A shadow of `colour` round words, the glow. */
function glowShadow(colour: string, radius: number): TextStyle {
  return colour === "transparent"
    ? {}
    : { textShadowColor: colour, textShadowOffset: { width: 0, height: 0 }, textShadowRadius: radius };
}

/** Script words with a double glow: a wide soft one behind a tight one, as
 *  the mockup's layered shadows. */
function GlowWords({ text, style, glow }: { text: string; style: StyleProp<TextStyle>; glow: string }) {
  // Shrinks to the line, so a long name wraps instead of running off both
  // sides (the website drew "Faiesha Mohammed Beauty Studio" on one line).
  return (
    <View style={styles.glowWrap}>
      {glow !== "transparent" ? (
        <Text style={[style, styles.glowBehind, glowShadow(glow, 22)]} accessibilityElementsHidden importantForAccessibility="no">
          {text}
        </Text>
      ) : null}
      <Text style={[style, glowShadow(glow, 8)]}>{text}</Text>
    </View>
  );
}

const PHOTO_HEIGHT = 400;

/** Their logo above the welcome line: small, so the name stays the star. */
export const AFTER_DARK_LOGO_SIZE = 64;

export function AfterDarkHero({
  name,
  accent,
  page,
  photoUri,
  onOpenPhoto,
  tick,
  details,
  pickedNameStyle,
  logo = null,
}: {
  name: string;
  accent: string;
  /** The page's colour, which the photo fades into. */
  page: string;
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** The Business Name Font they picked, which the script is then written in. */
  pickedNameStyle: TextStyle | null;
  /** Their logo, drawn only when they have one of their own. */
  logo?: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = afterDarkColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { lead, script } = afterDarkName(name);
  const leadWord = lead ? letterName(lead, "upper", nameCase) : "";
  const scriptWord = letterName(script, "asWritten", nameCase);
  const scriptFont = typeof pickedNameStyle?.fontFamily === "string" ? pickedNameStyle.fontFamily : AFTER_DARK_SCRIPT;
  const scriptSize = afterDarkScriptSize(scriptWord, width, { font: scriptFont, tick: !!tick });
  const leadSize = afterDarkLeadSize(leadWord, width);
  // Over the photo the words are white and glow in their colour; with no
  // photo they're the page's own.
  const onPhoto = !!photoUri;
  const ink = onPhoto ? "#FFFFFF" : colours.ink;
  const scriptInk = onPhoto ? "#FFFFFF" : colours.script;
  const glow = onPhoto ? (HEX.test(accent) ? accent : AFTER_DARK_GLOW) : colours.glow;
  const words = (
    <View style={[styles.words, onPhoto && styles.wordsOnPhoto]}>
      {logo ? <View style={styles.logo}>{logo}</View> : null}
      <View style={styles.wordsInner} accessible accessibilityRole="header" accessibilityLabel={name}>
      <Text style={[styles.welcome, { color: ink }]}>{tr("discover.page.afterDarkWelcome").toUpperCase()}</Text>
      {leadWord ? (
        <Text style={[styles.lead, { color: ink, fontSize: leadSize, lineHeight: Math.round(leadSize * 1.2), letterSpacing: leadSize * 0.08 }]} numberOfLines={2}>
          {leadWord}
        </Text>
      ) : null}
      <View style={[styles.scriptRow, { marginTop: onPhoto && leadWord ? 64 : 10 }]}>
        <GlowWords
          text={scriptWord}
          glow={glow}
          style={withScriptRoom([styles.script, { color: scriptInk, fontFamily: scriptFont, fontSize: scriptSize, lineHeight: Math.round(scriptSize * 1.25) }])}
        />
        {tick}
      </View>
      </View>
    </View>
  );
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {onPhoto ? (
        <TouchableOpacity
          activeOpacity={0.95}
          disabled={!onOpenPhoto}
          onPress={onOpenPhoto}
          accessibilityRole="imagebutton"
          accessibilityLabel={tr("discover.page.featuredWork", { name })}
          style={[styles.stage, { backgroundColor: colours.ground }]}
        >
          <HeroPhoto uri={photoUri!} />
          <LinearGradient
            colors={["rgba(0,0,0,0.6)", "rgba(0,0,0,0.1)", "rgba(0,0,0,0.25)", colours.ground]}
            locations={[0, 0.38, 0.62, 1]}
            style={StyleSheet.absoluteFill}
            pointerEvents="none"
          />
          {words}
        </TouchableOpacity>
      ) : words}
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** After Dark's titles: a serif word, then a glowing script one. A Custom
 *  section's own name has its last word in the script. */
export const AFTER_DARK_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["About", "Me"],
  policies: ["Booking", "Policy"],
  services: ["Signature", "Services"],
  reviews: ["Kind", "Words"],
  hours: ["Working", "Hours"],
  contact: ["Find", "Me"],
  info: ["Good to", "Know"],
  portfolio: ["Recent", "Work"],
  specialities: ["My", "Specialities"],
  policyPages: ["Before you", "Book"],
  keyInfo: ["Key", "Information"],
  faq: ["Your", "Questions"],
  aftercare: ["Your", "Aftercare"],
  custom: ["", ""],
  disclaimer: ["The", "Small Print"],
};

/** Titles whose script word stands a little apart instead of running over
 *  the word before it: Mea Culpa's capital M reaches back into "Find"
 *  (owner, 2026-12-20). */
const AFTER_DARK_SPACED: ReadonlySet<PageSectionKey> = new Set(["contact"]);

/** The two parts of an After Dark title. */
export function afterDarkTitleParts(section: PageSectionKey, custom: string | null): [string, string] {
  if (!custom) return AFTER_DARK_TITLES[section];
  const words = custom.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return ["", custom.trim()];
  return [words.slice(0, -1).join(" "), words[words.length - 1]!];
}

/** An After Dark title: a serif word beside a glowing script one, on one
 *  baseline. `small` is the hours and contact columns' size, its serif not
 *  in capitals. */
export function AfterDarkTitle({
  section,
  custom,
  title,
  colours,
  small = false,
  align = "center",
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  colours: AfterDarkColours;
  small?: boolean;
  align?: "center" | "left";
}) {
  const [serif, script] = afterDarkTitleParts(section, custom);
  return (
    <View
      accessible
      accessibilityRole="header"
      accessibilityLabel={title}
      style={[styles.title, small && styles.titleSmall, { justifyContent: align === "center" ? "center" : "flex-start" }]}
    >
      {serif ? (
        <Text style={[small ? styles.titleSerifSmall : styles.titleSerif, { color: colours.ink }, !custom && AFTER_DARK_SPACED.has(section) && styles.titleSerifSpaced]}>{small ? serif : serif.toUpperCase()}</Text>
      ) : null}
      {script ? (
        <Text style={withScriptRoomOnLine([small ? styles.titleScriptSmall : styles.titleScript, { color: colours.script }, glowShadow(colours.glow, 8)])}>{script}</Text>
      ) : null}
    </View>
  );
}

/** One white-bordered print held on by a strip of tape. */
function TapedPrint({
  uri,
  style,
  tapeStyle,
  colours,
}: {
  uri: string | null | undefined;
  style: StyleProp<ViewStyle>;
  tapeStyle: StyleProp<ViewStyle>;
  colours: AfterDarkColours;
}) {
  return (
    <>
      <View style={[styles.print, style]}>
        {uri ? (
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={uri} />
        ) : (
          <View style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colours.ink, 0.12) }]} />
        )}
      </View>
      <View style={[styles.tape, tapeStyle]} />
    </>
  );
}

/** The About: "INTRODUCING YOUR" and what they do in the glowing script over
 *  their words, beside two of their photos as taped prints. With no photos
 *  the words take the whole row. */
export function AfterDarkAbout({
  kicker,
  photos,
  colours,
  children,
}: {
  kicker: string;
  /** Up to two of their photos. */
  photos: readonly string[];
  colours: AfterDarkColours;
  children: React.ReactNode;
}) {
  useTranslation();
  const trade = afterDarkTrade(kicker);
  return (
    <View style={styles.aboutRow}>
      <View style={styles.aboutSide}>
        <Text accessibilityRole="header" style={[styles.introducing, { color: colours.ink }]}>
          {tr("discover.page.afterDarkIntroducing").toUpperCase()}
        </Text>
        <Text style={withScriptRoom([styles.trade, { color: colours.script }, glowShadow(colours.glow, 8)])}>{trade}</Text>
        <View style={styles.aboutText}>{children}</View>
      </View>
      {photos.length > 0 ? (
        <View style={styles.prints} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <TapedPrint uri={photos[0]} style={styles.printBack} tapeStyle={styles.tapeBack} colours={colours} />
          {photos[1] ? <TapedPrint uri={photos[1]} style={styles.printFront} tapeStyle={styles.tapeFront} colours={colours} /> : null}
        </View>
      ) : null}
    </View>
  );
}

export interface AfterDarkPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

/** The policies two across, split by fine rules, each icon in a fine circle
 *  over its name in small capitals and its words in soft capitals. */
export function AfterDarkGrid({ rows, colours: drawn, fill }: { rows: readonly AfterDarkPolicyRow[]; colours: AfterDarkColours; fill?: string | null | undefined }) {
  const lastRowStart = rows.length - (rows.length % 2 === 0 ? 2 : 1);
  // Make-your-own colours: the panel is their card colour, its words and lines read on it.
  const onFill = fill ? (isDarkColor(fill) ? "#FFFFFF" : "#1E1A18") : null;
  const colours = fill && onFill ? { ...drawn, ink: onFill, soft: isDarkColor(fill) ? "#D9D2CD" : "#4A423E", rule: withAlpha(onFill, 0.3) } : drawn;
  return (
    <View style={[styles.grid, { backgroundColor: fill ?? withAlpha(colours.ground, isDarkColor(colours.ground) ? 0.35 : 0.6) }]}>
      {rows.map((row, index) => (
        <View
          key={row.label}
          style={[
            styles.gridCell,
            index % 2 === 0 && index < rows.length - 1 && { borderRightWidth: 1, borderRightColor: colours.rule },
            index < lastRowStart && { borderBottomWidth: 1, borderBottomColor: colours.rule },
          ]}
        >
          <View style={[styles.gridMark, { borderColor: colours.ink }]}>
            <Ionicons name={row.icon} size={15} color={colours.ink} />
          </View>
          <Text style={[styles.gridLabel, { color: colours.ink }]}>{row.label.toUpperCase()}</Text>
          <Text style={[styles.gridValue, { color: colours.soft }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.gridValue, { color: colours.soft }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.gridValue, styles.gridTag, { color: colours.ink }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Behind the policies: one of their photos faded into the page at its top
 *  and foot. */
export function AfterDarkBackdrop({ uri, colours, children }: { uri: string | null | undefined; colours: AfterDarkColours; children: React.ReactNode }) {
  return (
    <View style={styles.backdrop}>
      {uri ? (
        <View style={[StyleSheet.absoluteFill, styles.backdropPhoto]} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Image source={{ uri }} style={[StyleSheet.absoluteFill, { opacity: isDarkColor(colours.ground) ? 0.55 : 0.25 }]} contentFit="cover" transition={0} recyclingKey={uri} />
          <LinearGradient
            colors={[colours.ground, withAlpha(colours.ground, 0), withAlpha(colours.ground, 0), colours.ground]}
            locations={[0, 0.22, 0.78, 1]}
            style={StyleSheet.absoluteFill}
          />
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** The foot: one of their photos as a taped print beside a glowing "Tag me",
 *  "in your selfies" and their Instagram. */
export function AfterDarkTagMe({
  photoUri,
  handle,
  colours,
  onInstagram,
}: {
  photoUri: string | null | undefined;
  handle: string;
  colours: AfterDarkColours;
  onInstagram: () => void;
}) {
  useTranslation();
  return (
    <View style={styles.tag}>
      <View style={styles.tagArt} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <TapedPrint uri={photoUri} style={styles.tagPrint} tapeStyle={styles.tagTape} colours={colours} />
      </View>
      <TouchableOpacity style={styles.tagWords} onPress={onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`}>
        <Text style={withScriptRoom([styles.tagTitle, { color: colours.script }, glowShadow(colours.glow, 8)])}>{tr("discover.page.afterDarkTagMe")}</Text>
        <Text style={[styles.tagLine, { color: colours.ink }]}>{tr("discover.page.afterDarkInYourSelfies").toUpperCase()}</Text>
        <Text style={[styles.tagHandle, { color: colours.soft }]} numberOfLines={1}>{`@${handle}`.toUpperCase()}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  stage: { minHeight: PHOTO_HEIGHT, overflow: "hidden" },
  words: { alignItems: "center", paddingHorizontal: 14, paddingTop: 8, paddingBottom: 12 },
  wordsOnPhoto: { paddingTop: 44, paddingBottom: 70 },
  wordsInner: { alignItems: "center", alignSelf: "stretch" },
  logo: { marginBottom: 14 },
  welcome: { fontFamily: AFTER_DARK_SMALL, fontSize: 8.5, lineHeight: 12, letterSpacing: 4.2, textAlign: "center" },
  lead: { marginTop: 10, fontFamily: AFTER_DARK_SERIF, textAlign: "center" },
  scriptRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 6 },
  script: { paddingHorizontal: 8, textAlign: "center" },
  glowWrap: { flexShrink: 1 },
  glowBehind: { position: "absolute", left: 0, right: 0, top: 0 },
  details: { paddingHorizontal: 18, paddingTop: 10, alignItems: "center" },
  title: { flexDirection: "row", flexWrap: "wrap", alignItems: "baseline", columnGap: 6, marginBottom: 18 },
  titleSmall: { columnGap: 4, marginBottom: 12 },
  // Pulled in so the script runs over the end of the word (owner, 2026-12-20).
  // On the serif word, not the script: a long title that wraps keeps its
  // script inside the page.
  titleSerif: { fontFamily: AFTER_DARK_SERIF, fontSize: 30, lineHeight: 40, letterSpacing: 1.2, marginRight: -16 },
  titleScript: { fontFamily: AFTER_DARK_SCRIPT, fontSize: 42, lineHeight: 52, paddingHorizontal: 4 },
  titleSerifSmall: { fontFamily: AFTER_DARK_SERIF, fontSize: 24, lineHeight: 32, marginRight: -12 },
  titleSerifSpaced: { marginRight: 4 },
  titleScriptSmall: { fontFamily: AFTER_DARK_SCRIPT, fontSize: 32, lineHeight: 40, paddingHorizontal: 3 },
  aboutRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  aboutSide: { flex: 1, minWidth: 0, alignItems: "center" },
  introducing: { fontFamily: AFTER_DARK_SERIF, fontSize: 15, lineHeight: 20, letterSpacing: 1.5, textAlign: "center" },
  trade: { marginTop: 2, fontFamily: AFTER_DARK_SCRIPT, fontSize: 44, lineHeight: 54, paddingHorizontal: 6, textAlign: "center" },
  aboutText: { marginTop: 4, alignSelf: "stretch" },
  prints: { width: 150, height: 214 },
  print: { position: "absolute", width: 98, height: 118, borderWidth: 4, borderColor: PRINT, overflow: "hidden" },
  printBack: { left: 0, top: 18, transform: [{ rotate: "-5deg" }] },
  printFront: { left: 48, top: 82, transform: [{ rotate: "4deg" }] },
  tape: { position: "absolute", backgroundColor: TAPE },
  tapeBack: { left: 30, top: 8, width: 46, height: 16, transform: [{ rotate: "-12deg" }] },
  tapeFront: { left: 104, top: 74, width: 44, height: 15, transform: [{ rotate: "18deg" }] },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  gridCell: { width: "50%", paddingHorizontal: 12, paddingVertical: 16, alignItems: "center" },
  gridMark: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  gridLabel: { marginTop: 8, marginBottom: 5, fontFamily: AFTER_DARK_SMALL_MEDIUM, fontSize: 9.5, lineHeight: 13, letterSpacing: 1.1, textAlign: "center" },
  gridValue: { fontFamily: AFTER_DARK_SMALL, fontSize: 9.5, lineHeight: 14, letterSpacing: 0.4, textAlign: "center", textTransform: "uppercase" },
  gridTag: { marginTop: 4 },
  backdrop: { marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 46, paddingBottom: 50, marginBottom: 20 },
  backdropPhoto: { overflow: "hidden" },
  tag: { flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 36, paddingBottom: 40 },
  tagArt: { width: 120, height: 144 },
  tagPrint: { left: 6, top: 12, width: 104, height: 124, transform: [{ rotate: "-4deg" }] },
  tagTape: { left: 36, top: 2, width: 48, height: 16, transform: [{ rotate: "-6deg" }] },
  tagWords: { flex: 1, alignItems: "center" },
  tagTitle: { fontFamily: AFTER_DARK_SCRIPT, fontSize: 48, lineHeight: 60, paddingHorizontal: 8, textAlign: "center" },
  tagLine: { marginTop: 2, fontFamily: AFTER_DARK_SERIF, fontSize: 14, lineHeight: 19, letterSpacing: 1.1, textAlign: "center" },
  tagHandle: { marginTop: 8, fontFamily: AFTER_DARK_SMALL, fontSize: 9, lineHeight: 13, letterSpacing: 1.1, textAlign: "center" },
});
