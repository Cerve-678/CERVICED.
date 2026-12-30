// src/features/providers/heroes/ZebraHero.tsx
//
// The Zebra page style, after the greige esthetician Acuity templates with
// zebra print the owner sent on 2026-12-17 (round four, design canvas "Page
// styles: round four", artboard Zebra).
//
// One plain page (barePage), opening greige with a near-black ink
// (ownColours). The top (hero 'zebraTop'): zebra stripes across the page
// with a paper card on them holding "WELCOME TO MY BOOKING PAGE" on a tag of
// their colour, the first word of the name huge in heavy capitals, the rest
// in a script under it, and where they are beside a pin. Titles (heading
// 'zebraScript') are in the script, the services' in heavy capitals. The
// About (flag `zebraPage`) is "MEET YOUR" in heavy capitals over what they
// do in the script, beside their portrait in an arch. Hours and contact sit
// in two boxes, the hours on tags of their colour; policies (policies
// 'zebraBoxes') are boxes two across, each with its icon on a small square
// of their colour; their own short lists are boxes two across; questions
// open and close under fine rules; services (serviceLayout 'zebraRows') are
// outlined rows with an arrow (buttonShape 'zebraArrow'); and the page ends
// with a tilted photo beside "THANK YOU for booking with me".

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Path } from "react-native-svg";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { afterDarkTrade } from "./AfterDarkHero";
import { NameText } from "./NameText";

export const ZEBRA_HEAVY = "Archivo-ExtraBold";
export const ZEBRA_SCRIPT = "Italianno-Regular";
export const ZEBRA_BODY = "Montserrat-Medium";

/** The page it's after: greige with a near-black ink. */
export const ZEBRA_PAGE = "#ECEAE7";
export const ZEBRA_INK = "#141312";

const HEX = /^#[0-9a-f]{6}$/i;

export interface ZebraColours {
  /** The page. */
  ground: string;
  /** The paper card, the boxes and the rows. */
  card: string;
  /** Words. */
  ink: string;
  /** Softer words. */
  soft: string;
  /** Box outlines and rules. */
  line: string;
  /** The tags and icon squares: their colour, or the ink where theirs wouldn't show. */
  tag: string;
  /** Words on a tag. */
  onTag: string;
  /** Behind the stripes. */
  zebraGround: string;
  /** The stripes. */
  stripe: string;
}

/** The ink of the two that reads best on `colour`. */
function inkOn(colour: string, light: string, dark: string): string {
  return contrastRatio(colour, light) >= contrastRatio(colour, dark) ? light : dark;
}

/** Zebra's colours from their colour and the page's. */
export function zebraColours(accent: string, page: string): ZebraColours {
  const ground = HEX.test(page) ? page : ZEBRA_PAGE;
  const theirs = HEX.test(accent) ? accent : ZEBRA_INK;
  const dark = isDarkColor(ground);
  const ink = dark ? "#F1EFEC" : ZEBRA_INK;
  const card = dark ? blend(ground, "#FFFFFF", 0.06) : blend(ground, "#FFFFFF", 0.6);
  const tag = contrastRatio(theirs, card) >= 3 ? theirs : ink;
  // The stripes: their colour when it's dark enough to read as zebra on a
  // pale page, else the ink; on a dark page, darker than the page.
  const stripeBase = !dark && contrastRatio(theirs, ground) >= 4.5 ? theirs : ink;
  return {
    ground,
    card,
    ink,
    soft: dark ? "#BDB8B2" : "#4F4A45",
    line: dark ? "#4A4643" : "#B9B4AE",
    tag,
    onTag: inkOn(tag, "#FFFFFF", ZEBRA_INK),
    zebraGround: dark ? blend(ground, "#FFFFFF", 0.04) : blend(ground, "#FFFFFF", 0.45),
    stripe: dark ? blend(ground, "#000000", 0.5) : blend(stripeBase, ground, 0.18),
  };
}

/** The name as Zebra sets it: the first word in heavy capitals, the rest in the script. */
export function zebraName(name: string): { heavy: string; script: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { heavy: words[0] ?? "", script: words.slice(1).join(" ") };
}

// Archivo's heavy capitals are about 0.66 of their size across; Italianno about 0.3.
const HEAVY_ADVANCE = 0.66;
const SCRIPT_ADVANCE = 0.3;

/** The heavy word's size: up to 74, smaller so it fits the card. */
export function zebraHeavySize(word: string, width: number): number {
  if (!word || width <= 0) return 74;
  return Math.max(30, Math.min(74, Math.floor(width / (word.length * HEAVY_ADVANCE))));
}

/** The script's size: up to 50, smaller for a long name. */
export function zebraScriptSize(text: string, width: number): number {
  if (!text || width <= 0) return 50;
  return Math.max(30, Math.min(50, Math.floor(width / (text.length * SCRIPT_ADVANCE))));
}

const STRIPES: readonly [string, number][] = [
  ["M-20 14 C 50 -6, 110 44, 190 18 S 320 -14, 420 26", 15],
  ["M-20 54 C 40 34, 90 84, 170 58 S 300 30, 420 70", 11],
  ["M60 74 C 90 92, 120 96, 150 86", 7],
  ["M-20 100 C 60 76, 130 130, 210 98 S 330 74, 420 112", 18],
  ["M-20 146 C 30 128, 100 170, 180 146 S 320 116, 420 156", 10],
  ["M250 128 C 280 140, 310 136, 340 122", 6],
  ["M-20 190 C 70 166, 140 220, 230 186 S 340 166, 420 200", 16],
  ["M-20 236 C 50 214, 110 258, 190 232 S 310 206, 420 246", 12],
  ["M40 256 C 70 270, 100 272, 128 262", 6],
  ["M-20 280 C 60 256, 140 310, 220 276 S 340 254, 420 290", 17],
  ["M-20 326 C 40 306, 100 348, 180 322 S 320 296, 420 336", 11],
  ["M-20 366 C 70 344, 140 392, 230 360 S 340 344, 420 372", 15],
];

/** The zebra print: wavy stripes of uneven weight across the whole area. */
export function ZebraStripes({ colour }: { colour: string }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 390 372" preserveAspectRatio="none" style={StyleSheet.absoluteFill} pointerEvents="none">
      {STRIPES.map(([d, width]) => (
        <Path key={d} d={d} fill="none" stroke={colour} strokeWidth={width} strokeLinecap="round" />
      ))}
    </Svg>
  );
}

/** A small tag of their colour, its words in spaced capitals. */
function Tag({ text, colours, outlined = false, style }: { text: string; colours: ZebraColours; outlined?: boolean; style?: TextStyle }) {
  return (
    <View style={[styles.tag, outlined ? { borderWidth: 1, borderColor: colours.ink } : { backgroundColor: colours.tag }]}>
      <Text style={[styles.tagText, { color: outlined ? colours.ink : colours.onTag }, style]}>{text.toUpperCase()}</Text>
    </View>
  );
}

export function ZebraHero({
  name,
  location,
  accent,
  page,
  tick,
  details,
  pickedNameStyle,
}: {
  name: string;
  location: string;
  accent: string;
  /** The page's colour, which the stripes and card are made from. */
  page: string;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** The Business Name Font they picked, which the heavy word is then written in. */
  pickedNameStyle: TextStyle | null;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = zebraColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { heavy, script } = zebraName(name);
  const heavyWord = letterName(heavy, "upper", nameCase);
  const scriptWords = letterName(script, "asWritten", nameCase);
  const heavySize = zebraHeavySize(heavyWord, width);
  const scriptSize = zebraScriptSize(scriptWords, width);
  const place = location.trim();
  return (
    <View style={styles.wrap}>
      <View style={[styles.print, { backgroundColor: colours.zebraGround }]}>
        <ZebraStripes colour={colours.stripe} />
        <View style={[styles.card, { backgroundColor: colours.card }]}>
          <Tag text={tr("discover.page.zebraWelcome")} colours={colours} />
          <View style={styles.name} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
            <NameText
              style={withScriptRoom([styles.heavy, { color: colours.ink, fontSize: heavySize, lineHeight: Math.round(heavySize * 1.05), letterSpacing: -heavySize * 0.04 }, typeof pickedNameStyle?.fontFamily === "string" && { fontFamily: pickedNameStyle.fontFamily }])}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.5}
            >
              {heavyWord}
            </NameText>
            {scriptWords || tick ? (
              <View style={[styles.scriptRow, { marginTop: -Math.round(scriptSize * 0.24) }]}>
                {scriptWords ? (
                  <Text style={withScriptRoom([styles.script, { color: colours.ink, fontSize: scriptSize, lineHeight: Math.round(scriptSize * 1.2) }])}>{scriptWords}</Text>
                ) : null}
                {tick}
              </View>
            ) : null}
          </View>
          {place ? (
            <View style={styles.place}>
              <Ionicons name="location-sharp" size={11} color={colours.ink} />
              <Text style={[styles.placeText, { color: colours.ink }]} numberOfLines={2}>{place}</Text>
            </View>
          ) : null}
        </View>
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Zebra's titles, in the mockup's words; a renamed section keeps its own name. */
export const ZEBRA_TITLES: Record<PageSectionKey, string> = {
  about: "About Me",
  policies: "Booking Policies",
  services: "Book your service",
  reviews: "Kind Words",
  hours: "Opening Hours",
  contact: "Contact Info",
  info: "Good to Know",
  portfolio: "My Work",
  specialities: "My Specialities",
  policyPages: "Before You Book",
  keyInfo: "Prepare For Appointment",
  faq: "Questions",
  aftercare: "Aftercare",
  custom: "",
  disclaimer: "The Small Print",
};

/** A Zebra title: centred in the script; Services' in heavy capitals. */
export function ZebraTitle({
  section,
  custom,
  title,
  ink,
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
}) {
  const words = custom ?? ZEBRA_TITLES[section];
  if (section === "services") {
    return <Text accessibilityRole="header" accessibilityLabel={title} style={[styles.titleHeavy, { color: ink }]}>{words.toUpperCase()}</Text>;
  }
  return <Text accessibilityRole="header" accessibilityLabel={title} style={withScriptRoom([styles.titleScript, { color: ink }])}>{words}</Text>;
}

/** The About: "MEET YOUR" over what they do in the script and their words,
 *  beside their portrait in an arch. With no portrait the words take the row. */
export function ZebraAbout({
  uri,
  name,
  kicker,
  colours,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  kicker: string;
  colours: ZebraColours;
  children: React.ReactNode;
}) {
  useTranslation();
  return (
    <View style={styles.aboutRow}>
      <View style={styles.aboutSide}>
        <Text accessibilityRole="header" style={[styles.meet, { color: colours.ink }]}>{tr("discover.page.zebraMeetYour").toUpperCase()}</Text>
        <Text style={withScriptRoom([styles.trade, { color: colours.ink }])}>{afterDarkTrade(kicker)}</Text>
        <View style={styles.aboutText}>{children}</View>
      </View>
      {uri ? (
        <Image source={{ uri }} style={[styles.portrait, { backgroundColor: withAlpha(colours.ink, 0.1) }]} contentFit="cover" transition={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
      ) : null}
    </View>
  );
}

/** One of the hours: its times on a tag of their colour (or "Closed"
 *  outlined), the days in heavy small capitals under it. */
export function ZebraHoursRun({ days, hours, colours }: { days: string; hours: string | null; colours: ZebraColours }) {
  return (
    <View style={styles.run}>
      <Tag text={hours ?? tr("discover.profile.closed")} colours={colours} outlined={!hours} style={styles.runTag} />
      <Text style={[styles.runDays, { color: colours.ink }]}>{days.toUpperCase()}</Text>
    </View>
  );
}

export interface ZebraPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

/** The policies as boxes two across, each with its icon on a small square of their colour. */
export function ZebraBoxes({ rows, colours }: { rows: readonly ZebraPolicyRow[]; colours: ZebraColours }) {
  return (
    <View style={styles.boxes}>
      {rows.map(row => (
        <View key={row.label} style={[styles.box, { borderColor: colours.line, backgroundColor: colours.card }]}>
          <View style={styles.boxHead}>
            <View style={[styles.boxMark, { backgroundColor: colours.tag }]}>
              <Ionicons name={row.icon} size={11} color={colours.onTag} />
            </View>
            <Text style={[styles.boxLabel, { color: colours.ink }]}>{row.label.toUpperCase()}</Text>
          </View>
          <Text style={[styles.boxValue, { color: colours.soft }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.boxValue, { color: colours.soft }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.boxValue, styles.boxTag, { color: colours.ink }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** Their own short list as outlined boxes two across, the words centred. */
export function ZebraPrep({ items, colours }: { items: readonly string[]; colours: ZebraColours }) {
  return (
    <View style={styles.boxes}>
      {items.map(item => (
        <View key={item} style={[styles.prep, { borderColor: colours.line }]}>
          <Text style={[styles.prepText, { color: colours.soft }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/** Their questions under fine rules, each opening with a + to its answer;
 *  the first starts open. */
export function ZebraQuestions({ items, colours }: { items: readonly { question: string; answer: string }[]; colours: ZebraColours }) {
  const [open, setOpen] = useState(0);
  return (
    <View style={[styles.questions, { borderTopColor: colours.line }]}>
      {items.map((item, index) => {
        const isOpen = open === index;
        return (
          // No ids to key by: the list only changes when the provider saves.
          <View key={`${index}-${item.question}`} style={[styles.question, { borderBottomColor: colours.line }]}>
            <TouchableOpacity
              style={styles.questionRow}
              onPress={() => setOpen(isOpen ? -1 : index)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
            >
              <Text style={[styles.questionText, { color: colours.ink }]}>{item.question}</Text>
              <Text style={[styles.questionSign, { color: colours.ink }]}>{isOpen ? "−" : "+"}</Text>
            </TouchableOpacity>
            {isOpen ? <Text style={[styles.answer, { color: colours.soft }]}>{item.answer}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

/** The foot: one of their photos, tilted, beside "THANK YOU for booking
 *  with me" and, with their Instagram, a tag asking to be tagged. */
export function ZebraThankYou({
  photoUri,
  handle,
  colours,
  onInstagram,
}: {
  photoUri: string | null | undefined;
  handle: string;
  colours: ZebraColours;
  onInstagram: () => void;
}) {
  useTranslation();
  return (
    <View style={styles.thanks}>
      {photoUri ? (
        <Image source={{ uri: photoUri }} style={styles.thanksPhoto} contentFit="cover" transition={0} accessibilityElementsHidden importantForAccessibility="no" />
      ) : null}
      <View style={styles.thanksWords}>
        <Text style={[styles.thanksHeavy, { color: colours.ink }]}>{tr("discover.page.zebraThankYou").toUpperCase()}</Text>
        <Text style={withScriptRoom([styles.thanksScript, { color: colours.ink }])}>{tr("discover.page.zebraForBooking")}</Text>
        {handle ? (
          <TouchableOpacity onPress={onInstagram} activeOpacity={0.75} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`} style={[styles.thanksTag, { backgroundColor: colours.tag }]}>
            <Text style={[styles.thanksTagText, { color: colours.onTag }]}>{tr("discover.page.zebraTagMe").toUpperCase()}</Text>
            <Text style={[styles.thanksTagText, { color: colours.onTag }]}>{`@${handle}`.toUpperCase()}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  print: { paddingTop: 64, paddingBottom: 56, paddingHorizontal: 44, overflow: "hidden" },
  card: { paddingTop: 22, paddingBottom: 20, paddingHorizontal: 18, alignItems: "center", shadowColor: "#000000", shadowOpacity: 0.18, shadowRadius: 15, shadowOffset: { width: 0, height: 10 }, elevation: 6 },
  tag: { alignSelf: "flex-start", borderRadius: 3, paddingHorizontal: 8, paddingVertical: 4 },
  tagText: { fontFamily: ZEBRA_BODY, fontSize: 7.5, lineHeight: 10, letterSpacing: 0.7 },
  name: { alignSelf: "stretch", alignItems: "center", marginTop: 12 },
  heavy: { fontFamily: ZEBRA_HEAVY, textAlign: "center" },
  scriptRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 6, paddingLeft: 36 },
  script: { fontFamily: ZEBRA_SCRIPT, paddingHorizontal: 6, textAlign: "center" },
  place: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, marginTop: 6 },
  placeText: { flexShrink: 1, fontFamily: ZEBRA_BODY, fontSize: 10, lineHeight: 14 },
  details: { paddingHorizontal: 18, paddingTop: 16, alignItems: "center" },
  // Archivo's space is narrow: no tightening on words that have one.
  titleHeavy: { fontFamily: ZEBRA_HEAVY, fontSize: 22, lineHeight: 28, letterSpacing: 0.4, textAlign: "center", marginBottom: 12 },
  titleScript: { fontFamily: ZEBRA_SCRIPT, fontSize: 50, lineHeight: 58, paddingHorizontal: 8, textAlign: "center", marginBottom: 10 },
  aboutRow: { flexDirection: "row", alignItems: "center", gap: 14 },
  aboutSide: { flex: 1, minWidth: 0 },
  meet: { fontFamily: ZEBRA_HEAVY, fontSize: 30, lineHeight: 33, letterSpacing: 0.3 },
  trade: { marginTop: -8, marginLeft: 6, fontFamily: ZEBRA_SCRIPT, fontSize: 46, lineHeight: 56, paddingHorizontal: 4 },
  aboutText: { marginTop: 4 },
  portrait: { width: 128, height: 168, borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 10, borderBottomRightRadius: 10 },
  run: { alignItems: "flex-start", marginBottom: 9 },
  runTag: { fontSize: 9, lineHeight: 12 },
  runDays: { marginTop: 3, fontFamily: ZEBRA_HEAVY, fontSize: 9, lineHeight: 12, letterSpacing: 0.7 },
  boxes: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  box: { flexGrow: 1, flexBasis: "45%", borderWidth: 1, borderRadius: 6, padding: 12 },
  boxHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 6 },
  boxMark: { width: 18, height: 18, borderRadius: 4, alignItems: "center", justifyContent: "center" },
  boxLabel: { flexShrink: 1, fontFamily: ZEBRA_HEAVY, fontSize: 11, lineHeight: 14, letterSpacing: 0.4 },
  boxValue: { fontFamily: ZEBRA_BODY, fontSize: 10, lineHeight: 15 },
  boxTag: { marginTop: 4 },
  prep: { flexGrow: 1, flexBasis: "45%", borderWidth: 1, borderRadius: 6, paddingVertical: 12, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  prepText: { fontFamily: ZEBRA_BODY, fontSize: 10, lineHeight: 15, textAlign: "center" },
  questions: { borderTopWidth: 1 },
  question: { borderBottomWidth: 1 },
  questionRow: { minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 4 },
  questionText: { flex: 1, fontFamily: ZEBRA_HEAVY, fontSize: 11.5, lineHeight: 16 },
  questionSign: { fontFamily: ZEBRA_BODY, fontSize: 18, lineHeight: 22 },
  answer: { paddingHorizontal: 4, paddingBottom: 14, fontFamily: ZEBRA_BODY, fontSize: 10.5, lineHeight: 16 },
  thanks: { flexDirection: "row", alignItems: "center", gap: 16, paddingTop: 44, paddingBottom: 40 },
  thanksPhoto: { width: 118, height: 150, borderRadius: 14, transform: [{ rotate: "-5deg" }] },
  thanksWords: { flex: 1, minWidth: 0 },
  thanksHeavy: { fontFamily: ZEBRA_HEAVY, fontSize: 30, lineHeight: 33, letterSpacing: 0.3 },
  thanksScript: { marginTop: -2, marginLeft: 6, fontFamily: ZEBRA_SCRIPT, fontSize: 34, lineHeight: 42, paddingHorizontal: 4 },
  thanksTag: { alignSelf: "flex-start", marginTop: 10, borderRadius: 3, paddingHorizontal: 9, paddingVertical: 6 },
  thanksTagText: { fontFamily: ZEBRA_BODY, fontSize: 8.5, lineHeight: 13, letterSpacing: 0.7 },
});
