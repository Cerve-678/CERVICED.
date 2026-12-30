// src/features/providers/heroes/PinstripeHero.tsx
//
// The Pinstripe page style, after the "Tresses by J'adore" Acuity booking
// policy page the owner sent on 2026-12-19 (design canvas "Page styles: round
// five", artboard Pinstripe; references in .claude/handoffs/round5/). The
// owner asked for it "not overlapping", then for the script "next to" the
// capitals "in same line": it sits beside them, never across them, and on
// 2026-12-20 "slightly closer, almost overlap": its first loop all but
// reaches the last capital.
//
// One plain page (barePage) with fine pinstripes down it (pagePattern
// 'pinstripes'), opening greige with a warm grey (ownColours). The top (hero
// 'pinstripeTop'): one of their photos washed pale behind "WELCOME TO", the
// name up to "by" in tall thin serif capitals and the rest in a long-tailed
// signature script beside them, what they do and where, and a dashed Book
// pill. Under the top, a strip of their colour: "PLEASE READ ALL INFO BEFORE
// BOOKING" (flag `pinstripePage`). Titles (heading 'pinstripePair') are the
// capitals beside a script word ("BOOKING Policies"). Policies (policies
// 'pinstripeBoxes') are three outlined boxes across, and any more go under
// "FINAL Policies" as centred italic lines. Additional information is a band
// of their colour with centred italic lines; services (serviceLayout
// 'pinstripeRows') are outlined boxes with the name in spaced capitals and a
// dashed Book (buttonShape 'pinstripeDashed'); hours and contact are two
// outlined boxes side by side; and the page ends "THANK YOU for Reading"
// over one of their photos fading up, with their Instagram.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Image } from "expo-image";
import { HeroPhoto } from "../HeroPhoto";
import { PagePattern } from "../pageParts";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { nameAtBy } from "./afterglowType";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { NameText } from "./NameText";

export const PINSTRIPE_CAPS = "BodoniModa-Regular";
export const PINSTRIPE_SCRIPT = "MonsieurLaDoulaise-Regular";
export const PINSTRIPE_BODY = "Jost-Regular";
export const PINSTRIPE_MEDIUM = "Jost-Medium";
export const PINSTRIPE_ITALIC = "Jost-LightItalic";

/** The page it's after: greige with a warm grey. */
export const PINSTRIPE_PAGE = "#ECEAE6";
export const PINSTRIPE_GREY = "#4A4644";

/** The capitals are drawn this narrow, as the reference's tall thin serif. */
export const PINSTRIPE_SQUEEZE = 0.8;
// Bodoni Moda's capitals are about 0.76 of their size across, before the squeeze.
const CAPS_ADVANCE = 0.76;
// Monsieur La Doulaise's letters are about 0.34 of their size across.
const SCRIPT_ADVANCE = 0.34;
/** The band's words: a warm cream. */
const ON_BAND = "#F4F1EE";

const HEX = /^#[0-9a-f]{6}$/i;

export interface PinstripeColours {
  ground: string;
  dark: boolean;
  /** Words on the page. */
  ink: string;
  /** Softer words: lengths, a box's words. */
  soft: string;
  /** The script words. */
  script: string;
  /** Inside a box. */
  card: string;
  /** A box's outline. */
  line: string;
  /** The strip and the band: their colour, deep enough for cream words on it. */
  band: string;
  onBand: string;
  /** The pale wash over a photo. */
  wash: string;
}

/** Pinstripe's colours from their colour and the page's. The words are near
 *  black (near white on a dark page); their colour is the strip and the band. */
export function pinstripeColours(accent: string, page: string): PinstripeColours {
  const ground = HEX.test(page) ? page : PINSTRIPE_PAGE;
  const theirs = HEX.test(accent) ? accent : PINSTRIPE_GREY;
  const dark = isDarkColor(ground);
  const ink = dark ? "#EEEBE7" : "#1E1C1B";
  const band = accentOnSheet(theirs, ON_BAND, 4.5);
  return {
    ground,
    dark,
    ink,
    soft: dark ? "#C4BFBA" : "#4E4A47",
    script: dark ? "#FFFFFF" : "#141312",
    card: blend(ground, "#FFFFFF", dark ? 0.05 : 0.55),
    line: withAlpha(ink, dark ? 0.34 : 0.38),
    band,
    onBand: ON_BAND,
    wash: withAlpha(ground, dark ? 0.66 : 0.6),
  };
}

/** The name as Pinstripe sets it: up to "by" in capitals, who it's by in the
 *  script beside them ("Braids by Temi" → "Braids by" / "Temi"; "minksbyfifii"
 *  → "minks by" / "fifii"), as Afterglow finds a "by" however it's typed. With
 *  no "by" the whole name is in the capitals, so a person's own name stays whole. */
export function pinstripeName(name: string): { caps: string; script: string } {
  const by = nameAtBy(name);
  if (by) return { caps: by.before ? `${by.before} by` : "by", script: by.who };
  return { caps: name.trim().replace(/\s+/g, " "), script: "" };
}

/** The capitals' size: up to `most`, smaller so the longest line fits `room`.
 *  Two lines at most: a long name wraps at the space nearest its middle. */
export function pinstripeCapsType(text: string, room: number, most: number): { lines: string[]; size: number } {
  const upper = text.toUpperCase().trim();
  const fit = (line: string) => Math.floor(room / Math.max(1, line.length * CAPS_ADVANCE));
  const one = Math.min(most, fit(upper));
  const spaces = [...upper.matchAll(/ /g)].map(m => m.index ?? 0);
  if (one >= most * 0.7 || spaces.length === 0) return { lines: [upper], size: Math.max(18, one) };
  const middle = upper.length / 2;
  const cut = spaces.reduce((best, at) => (Math.abs(at - middle) < Math.abs(best - middle) ? at : best), spaces[0]!);
  const lines = [upper.slice(0, cut), upper.slice(cut + 1)];
  return { lines, size: Math.max(18, Math.min(most, ...lines.map(fit))) };
}

/** The script's size: up to `most`, smaller so it fits `room` on one line. */
export function pinstripeScriptSize(text: string, room: number, most: number): number {
  if (!text) return most;
  return Math.max(26, Math.min(most, Math.floor(room / (text.length * SCRIPT_ADVANCE))));
}

function capsType(size: number): TextStyle {
  return { fontSize: size, lineHeight: Math.round(size * 1.12), transform: [{ scaleX: PINSTRIPE_SQUEEZE }] };
}

/** The words in Pinstripe's capitals, as pinstripeCapsType sets them on two lines. */
const capitals = (text: string) => text.toUpperCase().trim();

/** How much bigger the script is than the capitals beside it. */
const SCRIPT_OVER_CAPS = 1.35;
/** How far the script tucks back towards the capitals on one line, as a share
 *  of its size: its first loop almost reaches the last capital (owner,
 *  2026-12-20: "slightly closer, almost overlap"), without crossing it. */
const PAIR_TUCK = 0.05;

/** The capitals and the script on one line (owner, 2026-12-19: the script
 *  "next to" the capitals, "in same line"): the size the capitals take so the
 *  two fit `room` together, up to `capsMost`, or null when that would be
 *  smaller than `least`, and the pair goes on two lines instead. */
export function pinstripeOneLine(caps: string, script: string, room: number, capsMost: number, least: number): { caps: number; script: number } | null {
  const across = caps.trim().length * CAPS_ADVANCE * PINSTRIPE_SQUEEZE + script.trim().length * SCRIPT_ADVANCE * SCRIPT_OVER_CAPS;
  if (across <= 0) return null;
  // withScriptRoom pads the script 6pt either side for its loops. The tuck
  // is left in the room, so a pair that fits never runs to the edge.
  const size = Math.min(capsMost, Math.floor((room - 12) / across));
  return size >= least ? { caps: size, script: Math.round(size * SCRIPT_OVER_CAPS) } : null;
}

/** The capitals with the script beside them on the same line, never across
 *  them. A name too long for one line puts the capitals on their lines and
 *  the script centred under them, still clear of them. */
function CapsAndScript({ caps, script, room, capsMost, scriptMost, least, colours, pickedFont = null, dropCap = false }: {
  /** The business name (not a section title): takes the drop cap when it's picked. */
  dropCap?: boolean;
  /** The picked Business Name Font, drawn in the room the pair was measured
   *  for in Pinstripe's own capitals and script. */
  pickedFont?: string | null;
  caps: string;
  script: string;
  room: number;
  capsMost: number;
  scriptMost: number;
  /** The smallest the capitals may be with the script beside them. */
  least: number;
  colours: PinstripeColours;
}) {
  // The squeeze is drawn, not laid out: the capitals' box stays its full
  // width, so the space it leaves either side is taken back once measured.
  const [capsWidth, setCapsWidth] = useState(0);
  const squeezeRoom = -Math.round((capsWidth * (1 - PINSTRIPE_SQUEEZE)) / 2);
  const face = pickedFaceOnly(pickedFont);
  const fitCaps = (size: number, lines: readonly string[]) => pickedFitSize(size, lines, pickedFont, PINSTRIPE_CAPS);
  const fitScript = (size: number) => pickedFitSize(size, [script], pickedFont, PINSTRIPE_SCRIPT);
  const one = script ? pinstripeOneLine(caps, script, room, capsMost, least) : null;
  if (one) {
    return (
      <View style={styles.row}>
        <NameText dropCap={dropCap}
          onLayout={e => setCapsWidth(Math.round(e.nativeEvent.layout.width))}
          style={withScriptRoom([styles.caps, capsType(fitCaps(one.caps, [capitals(caps)])), { color: colours.ink, marginHorizontal: squeezeRoom }, face])}
        >
          {capitals(caps)}
        </NameText>
        <Text
          style={withScriptRoom([styles.script, {
            color: colours.script,
            fontSize: fitScript(one.script),
            lineHeight: Math.round(fitScript(one.script) * 1.3),
            marginLeft: -Math.round(one.script * PAIR_TUCK),
          }, face])}
        >
          {script}
        </Text>
      </View>
    );
  }
  // Fitted to the room as laid out (the squeeze doesn't narrow the box), so
  // no line wraps again on its own.
  const { lines, size: capsSize } = pinstripeCapsType(caps, room, capsMost);
  const size = fitCaps(capsSize, lines);
  const scriptSize = fitScript(pinstripeScriptSize(script, room - 12, scriptMost));
  return (
    <View style={styles.pair}>
      {lines.map(line => (
        <NameText dropCap={dropCap && line === lines[0]} key={line} style={withScriptRoom([styles.caps, capsType(size), { color: colours.ink }, face])}>{line}</NameText>
      ))}
      {script ? (
        <Text
          style={withScriptRoom([styles.script, {
            color: colours.script,
            fontSize: scriptSize,
            lineHeight: Math.round(scriptSize * 1.3),
            // Centred under the capitals, its loops clear of them.
            marginTop: lines.length > 0 ? Math.round(size * 0.08) : 0,
          }, face])}
        >
          {script}
        </Text>
      ) : null}
    </View>
  );
}

export function PinstripeHero({
  pickedFont = null,
  name,
  phrase,
  location,
  accent,
  page,
  photoUri,
  onOpenPhoto,
  onBookNow,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do as a phrase ("Knotless braids & cornrows"). */
  phrase: string;
  location: string;
  accent: string;
  page: string;
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  /** Left out where nothing can be booked here (a link-only page). */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = pinstripeColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const room = (width > 0 ? width : 390) - 40;
  const { caps, script } = pinstripeName(name);
  const scriptWord = script ? letterName(script, "asWritten", nameCase) : "";
  const place = [phrase, location.trim()].filter(Boolean).join(" · ");
  const words = (
    <View style={styles.words} accessible accessibilityRole="header" accessibilityLabel={name}>
      <Text style={[styles.welcome, { color: colours.ink }]}>{tr("discover.page.pinstripeWelcome").toUpperCase()}</Text>
      <View style={styles.name}>
        <CapsAndScript caps={caps} script={scriptWord} room={room} capsMost={64} scriptMost={88} least={30} colours={colours} pickedFont={pickedFont} dropCap />
      </View>
      {place || tick ? (
        <View style={styles.place}>
          <Text style={[styles.placeText, { color: colours.soft }]}>{place}</Text>
          {tick}
        </View>
      ) : null}
    </View>
  );
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      {/* The stripes run behind the whole top, its details too, as down the rest of the page. */}
      <PagePattern pattern="pinstripes" accent={accent} onDark={colours.dark} />
      <View style={styles.stage}>
        {photoUri ? (
          <TouchableOpacity
            activeOpacity={0.95}
            disabled={!onOpenPhoto}
            onPress={onOpenPhoto}
            accessibilityRole="imagebutton"
            accessibilityLabel={tr("discover.page.featuredWork", { name })}
            style={StyleSheet.absoluteFill}
          >
            <HeroPhoto uri={photoUri} />
            <View style={[StyleSheet.absoluteFill, { backgroundColor: colours.wash }]} pointerEvents="none" />
            <LinearGradient colors={[withAlpha(colours.ground, 0), colours.ground]} style={styles.photoFoot} pointerEvents="none" />
          </TouchableOpacity>
        ) : null}
        <View pointerEvents="box-none">
          {words}
          {onBookNow ? (
            <TouchableOpacity
              onPress={onBookNow}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={tr("discover.page.bookNowGoToServices")}
              style={[styles.book, { borderColor: colours.ink, backgroundColor: colours.card }]}
            >
              <Text style={[styles.bookText, { color: colours.ink }]}>{tr("discover.page.book").toUpperCase()}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** The strip under the top: "PLEASE READ ALL INFO BEFORE BOOKING". */
export function PinstripeReadFirst({ colours }: { colours: PinstripeColours }) {
  useTranslation();
  return (
    <View style={[styles.strip, { backgroundColor: colours.band }]}>
      <Text style={[styles.stripText, { color: colours.onBand }]}>{tr("discover.page.pinstripeReadFirst").toUpperCase()}</Text>
    </View>
  );
}

/** Pinstripe's titles: the capitals, then the script beside them. A Custom
 *  section's own name has its last word in the script. */
export const PINSTRIPE_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["About", "me"],
  policies: ["Booking", "Policies"],
  services: ["Services", "Menu"],
  reviews: ["Kind", "Words"],
  hours: ["Opening", "Hours"],
  contact: ["Get in", "Touch"],
  info: ["Good to", "Know"],
  portfolio: ["Recent", "Work"],
  specialities: ["My", "Specialities"],
  policyPages: ["Full", "Policy"],
  keyInfo: ["Important", "Info"],
  faq: ["Your", "Questions"],
  aftercare: ["After", "Care"],
  custom: ["", ""],
  disclaimer: ["Please", "Note"],
};

/** The two parts of a Pinstripe title. A one-word name of their own is in the capitals alone. */
export function pinstripeTitleParts(section: PageSectionKey, custom: string | null): [string, string] {
  if (!custom) return PINSTRIPE_TITLES[section];
  const words = custom.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return [custom.trim(), ""];
  return [words.slice(0, -1).join(" "), words[words.length - 1]!];
}

/** A Pinstripe title, centred. `small` is the hours and contact boxes' size;
 *  `onBand` draws it in the band's cream. */
export function PinstripeTitle({ section, custom, title, colours, small = false, onBand = false }: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  colours: PinstripeColours;
  small?: boolean;
  onBand?: boolean;
}) {
  const [caps, script] = pinstripeTitleParts(section, custom);
  return <PinstripeWords caps={caps} script={script} label={title} colours={colours} small={small} onBand={onBand} />;
}

/** Any capitals-over-script pair used as a heading. */
function PinstripeWords({ caps, script, label, colours, small = false, onBand = false, big = false }: {
  caps: string;
  script: string;
  label: string;
  colours: PinstripeColours;
  small?: boolean;
  onBand?: boolean;
  big?: boolean;
}) {
  const ink = onBand ? { ...colours, ink: colours.onBand, script: colours.onBand } : colours;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={label} style={small ? styles.titleSmall : styles.title}>
      <CapsAndScript caps={caps} script={script} room={small ? 150 : 330} capsMost={small ? 22 : big ? 56 : 50} scriptMost={small ? 34 : big ? 70 : 60} least={small ? 14 : 24} colours={ink} />
    </View>
  );
}

export interface PinstripePolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

/** How many policies go in the boxes; the rest go under "FINAL Policies". */
export const PINSTRIPE_BOXED = 3;

/** The first three policies as outlined boxes three across; any more under
 *  "FINAL Policies" as centred italic lines. With fewer than three, the boxes
 *  share the row. */
export function PinstripePolicies({ rows, colours }: { rows: readonly PinstripePolicyRow[]; colours: PinstripeColours }) {
  useTranslation();
  const boxed = rows.slice(0, PINSTRIPE_BOXED);
  const rest = rows.slice(PINSTRIPE_BOXED);
  return (
    <View>
      <View style={styles.boxes}>
        {boxed.map(row => (
          <View key={row.label} style={[styles.box, { backgroundColor: colours.card, borderColor: colours.line }]}>
            <Text style={[styles.boxTitle, { color: colours.ink }]}>{row.label.toUpperCase()}</Text>
            <Text style={[styles.boxText, { color: colours.soft }]}>{row.value}</Text>
            {row.notes?.map(note => <Text key={note} style={[styles.boxText, { color: colours.soft }]}>{note}</Text>)}
            {row.tag ? <Text style={[styles.boxText, styles.boxTag, { color: colours.ink }]}>{row.tag}</Text> : null}
          </View>
        ))}
      </View>
      {rest.length > 0 ? (
        <View style={styles.final}>
          <PinstripeWords caps={tr("discover.page.pinstripeFinal")} script={tr("discover.page.pinstripeFinalPolicies")} label={`${tr("discover.page.pinstripeFinal")} ${tr("discover.page.pinstripeFinalPolicies")}`} colours={colours} />
          {rest.map(row => (
            <Text key={row.label} style={[styles.italicLine, { color: colours.ink }]}>
              {`• ${row.label}: ${[row.value, ...(row.notes ?? []), row.tag ?? ""].filter(Boolean).join(" ")}`}
            </Text>
          ))}
        </View>
      ) : null}
    </View>
  );
}

/** Additional information on a band of their colour, the width of the page,
 *  each line centred in italic. */
export function PinstripeBand({ title, colours, lines, children }: {
  title: React.ReactNode;
  colours: PinstripeColours;
  lines: readonly string[];
  children?: React.ReactNode;
}) {
  return (
    <View style={[styles.band, { backgroundColor: colours.band }]}>
      {title}
      {lines.map(line => (
        <Text key={line} style={[styles.italicLine, { color: colours.onBand }]}>{`• ${line}`}</Text>
      ))}
      {children}
    </View>
  );
}

/** One outlined box with a small title, for the hours and the contact. */
export function PinstripeBox({ children, colours }: { children: React.ReactNode; colours: PinstripeColours }) {
  return <View style={[styles.infoBox, { backgroundColor: colours.card, borderColor: colours.line }]}>{children}</View>;
}

/** The foot: "THANK YOU / for Reading" over one of their photos fading up,
 *  and with their Instagram, their handle. */
export function PinstripeThankYou({ photoUri, handle, colours, onInstagram }: {
  photoUri: string | null | undefined;
  handle: string;
  colours: PinstripeColours;
  onInstagram: () => void;
}) {
  useTranslation();
  const thank = tr("discover.page.pinstripeThankYou");
  const reading = tr("discover.page.pinstripeForReading");
  return (
    <View style={styles.thanks}>
      {photoUri ? (
        <View style={styles.thanksPhoto} pointerEvents="none">
          <Image source={{ uri: photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={photoUri} />
          <LinearGradient colors={[colours.ground, withAlpha(colours.ground, 0.3), withAlpha(colours.ground, 0.72)]} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
      <PinstripeWords caps={thank} script={reading} label={`${thank} ${reading}`} colours={colours} big />
      {handle ? (
        <TouchableOpacity onPress={onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`} style={[styles.handle, photoUri ? styles.handleOnPhoto : null]}>
          <Ionicons name="logo-instagram" size={18} color={colours.ink} />
          <Text style={[styles.handleText, { color: colours.ink }]}>{`@${handle}`}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  stage: { minHeight: 340, overflow: "hidden" },
  photoFoot: { position: "absolute", left: 0, right: 0, bottom: 0, height: 90 },
  words: { alignItems: "center", paddingHorizontal: 20, paddingTop: 56 },
  welcome: { fontFamily: PINSTRIPE_CAPS, fontSize: 11, lineHeight: 16, letterSpacing: 2.6, textAlign: "center" },
  name: { alignSelf: "stretch", marginTop: 14 },
  pair: { alignItems: "center" },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "center" },
  caps: { fontFamily: PINSTRIPE_CAPS, textAlign: "center" },
  script: { fontFamily: PINSTRIPE_SCRIPT, paddingHorizontal: 6, textAlign: "center" },
  place: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 10 },
  placeText: { flexShrink: 1, fontFamily: PINSTRIPE_BODY, fontSize: 13, lineHeight: 19, letterSpacing: 0.4, textAlign: "center" },
  book: { alignSelf: "center", minHeight: 44, marginTop: 22, marginBottom: 36, paddingHorizontal: 34, borderWidth: 1.5, borderStyle: "dashed", borderRadius: 999, alignItems: "center", justifyContent: "center" },
  bookText: { fontFamily: PINSTRIPE_MEDIUM, fontSize: 13, lineHeight: 18, letterSpacing: 2 },
  details: { paddingHorizontal: 18, paddingTop: 10, alignItems: "center" },
  // Flush under the top: the sheet's own 20pt of padding is taken back.
  strip: { marginHorizontal: -20, marginTop: -20, marginBottom: 30, paddingVertical: 10, paddingHorizontal: 16 },
  stripText: { fontFamily: PINSTRIPE_CAPS, fontSize: 10, lineHeight: 14, letterSpacing: 2.2, textAlign: "center" },
  title: { alignItems: "center", marginBottom: 16 },
  titleSmall: { alignItems: "center", marginBottom: 8 },
  boxes: { flexDirection: "row", gap: 8 },
  box: { flex: 1, minWidth: 0, borderWidth: 1, paddingHorizontal: 7, paddingTop: 12, paddingBottom: 14, alignItems: "center" },
  boxTitle: { fontFamily: PINSTRIPE_MEDIUM, fontSize: 10, lineHeight: 13, letterSpacing: 0.6, textAlign: "center", marginBottom: 8 },
  boxText: { fontFamily: PINSTRIPE_BODY, fontSize: 11, lineHeight: 16, textAlign: "center" },
  boxTag: { marginTop: 4, fontFamily: PINSTRIPE_MEDIUM },
  final: { marginTop: 34 },
  italicLine: { fontFamily: PINSTRIPE_ITALIC, fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 8, paddingHorizontal: 8 },
  band: { marginHorizontal: -20, paddingHorizontal: 26, paddingTop: 26, paddingBottom: 30, marginBottom: 34 },
  infoBox: { flex: 1, minWidth: 0, borderWidth: 1, paddingHorizontal: 10, paddingTop: 14, paddingBottom: 16, alignItems: "center" },
  thanks: { marginHorizontal: -20, paddingTop: 30, paddingBottom: 40, alignItems: "center", minHeight: 300, justifyContent: "flex-start" },
  thanksPhoto: { position: "absolute", left: 0, right: 0, bottom: 0, height: 220 },
  handle: { flexDirection: "row", alignItems: "center", gap: 7, minHeight: 44, marginTop: 8 },
  handleOnPhoto: { marginTop: 110 },
  handleText: { fontFamily: PINSTRIPE_BODY, fontSize: 14, lineHeight: 20 },
});
