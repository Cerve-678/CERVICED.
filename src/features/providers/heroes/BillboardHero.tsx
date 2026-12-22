// src/features/providers/heroes/BillboardHero.tsx
//
// The Billboard page style, after the musebylove Acuity booking page the
// owner sent on 2026-12-22 ("let me get a branding template inspired by
// this"; design canvas "Billboard page style", copy in
// .claude/handoffs/billboard/, built as drawn: "build").
//
// One plain page (barePage), opening a warm stone with a near-black ink
// (ownColours); their colour, when they pick one, takes the ink's place on
// the pills, circles and Book. The top (hero 'billboardTop'): a grey strip
// "WELCOME TO MY BOOKING PAGE", their name huge in heavy white capitals
// with a soft shadow, what they do and where in thin capitals, a Book now
// block, and their cut-out standing on the right over a second strip, which
// says when bookings open each month (or what they do and where). Titles
// (heading 'billboardCaps') are heavy capitals, centred, "ALL ABOUT MY" over
// the policies'. The About (flag `billboardPage`) is their photo, "MEET YOUR
// ARTIST" and their name in a script over their words. The menu's
// categories are ink pills two across (BillboardTabs); the services are
// Reel's rows. The photos and "Before your appointment" sit on the grey band
// the width of the page, the list as white cards; the policies (policies
// 'billboardCircles') sit under ink circles two across; and the hours and
// ways in are Collage's ink tiles.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { ordinalSuffix } from "../../../utils/dateUtils";
import { isMonthlyRelease } from "../../../utils/bookingHorizon";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { glazeCutout } from "./GlazeHero";

export const BILLBOARD_HEAVY = "LeagueSpartan-ExtraBold";
export const BILLBOARD_LIGHT = "Jost-Light";
export const BILLBOARD_BODY = "Jost-Regular";
export const BILLBOARD_SCRIPT = "MrsSaintDelafield-Regular";

/** The page it's after: a warm stone with a near-black ink. */
export const BILLBOARD_PAGE = "#ECEAE6";
export const BILLBOARD_INK = "#2B2A28";

const HEX = /^#[0-9a-f]{6}$/i;
const WHITE = "#FFFFFF";

export interface BillboardColours {
  /** The page. */
  ground: string;
  /** Titles and words. */
  ink: string;
  /** Their words under a title. */
  body: string;
  /** Lengths, what they do and where. */
  soft: string;
  /** Fine rules. */
  rule: string;
  /** The grey strips and bands. */
  band: string;
  /** Words on the band. */
  onBand: string;
  /** The pills, circles and Book now: their colour, or the ink. */
  pill: string;
  /** Words and icons on a pill. */
  onPill: string;
  /** The white cards on the band. */
  card: string;
  /** Behind a photo still loading. */
  slot: string;
}

/** The ink of the two that reads best on `colour`. */
function inkOn(colour: string, light: string, dark: string): string {
  return contrastRatio(colour, light) >= contrastRatio(colour, dark) ? light : dark;
}

/** Billboard's colours from their colour and the page's. */
export function billboardColours(accent: string, page: string): BillboardColours {
  const ground = HEX.test(page) ? page : BILLBOARD_PAGE;
  const dark = isDarkColor(ground);
  const ink = dark ? "#EDEBE7" : BILLBOARD_INK;
  // Their colour on the pills when it reads on the page; else the ink.
  const theirs = HEX.test(accent) ? accent : ink;
  const pill = contrastRatio(theirs, ground) >= 3 ? accentOnSheet(theirs, ground, 3) : ink;
  // The band: a mid grey made from the ink and the page, dark enough for
  // white words on it (4.5:1).
  let band = dark ? blend(ground, WHITE, 0.18) : blend(ink, ground, 0.39);
  for (let pass = 0; pass < 4 && contrastRatio(WHITE, band) < 4.5; pass += 1) band = blend(band, dark ? "#000000" : ink, 0.2);
  return {
    ground,
    ink,
    body: dark ? "#CFCCC6" : "#45433F",
    soft: dark ? "#A9A59E" : "#5E5C57",
    rule: dark ? "#3A3936" : "#D3D0CA",
    band,
    onBand: WHITE,
    pill,
    onPill: inkOn(pill, WHITE, "#1C1B19"),
    card: dark ? blend(ground, WHITE, 0.08) : WHITE,
    slot: dark ? blend(ground, WHITE, 0.1) : blend(ground, ink, 0.1),
  };
}

// League Spartan's heavy capitals are about 0.63 of their size across (W
// 0.95); its ascent and descent together are 0.92, so a line any tighter
// clips the capitals on iOS.
const HEAVY_ADVANCE = 0.66;
const NAME_MAX = 66;
const NAME_MIN = 16;

/** The name's size: up to 66, smaller so its longest word fits the width
 *  whole (a word is never broken across lines). */
export function billboardNameSize(name: string, width: number): number {
  if (!name || width <= 0) return NAME_MAX;
  const longest = name.split(/\s+/).reduce((most, word) => Math.max(most, word.length), 0);
  if (longest === 0) return NAME_MAX;
  return Math.max(NAME_MIN, Math.min(NAME_MAX, Math.floor(width / (longest * HEAVY_ADVANCE))));
}

/** The second strip's words: when bookings open each month, or, with no
 *  monthly release, what they do and where. */
export function billboardStripWords(releaseDay: number | null | undefined, kicker: string, location: string): string {
  if (isMonthlyRelease(releaseDay)) return tr("discover.page.billboardRelease", { day: ordinalSuffix(releaseDay) });
  return [kicker.trim(), location.trim()].filter(Boolean).join(" · ");
}

/** The cut-out's room on the right, and how far it stands down over the strip. */
const FIGURE_WIDTH = 150;
const FIGURE_HEIGHT = 420;
const FIGURE_DROP = 40;
const STAGE_HEIGHT = 430;

export function BillboardHero({
  name,
  kicker,
  location,
  accent,
  page,
  cutoutUri,
  portraitUri,
  releaseDay,
  onBookNow,
  tick,
  details,
  pickedNameStyle,
}: {
  name: string;
  kicker: string;
  location: string;
  accent: string;
  /** The page's colour, which the strips are made from. */
  page: string;
  /** Their cut-out (a PNG with see-through parts), which stands on the strip. */
  cutoutUri: string | null | undefined;
  /** With no cut-out, their photo stands in an arch in its place. */
  portraitUri: string | null | undefined;
  /** The day of the month their next month's times open, if they release monthly. */
  releaseDay: number | null | undefined;
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** The Business Name Font they picked, which the name is then written in. */
  pickedNameStyle: TextStyle | null;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = billboardColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const cutout = glazeCutout(cutoutUri);
  const figureUri = cutout ?? portraitUri ?? null;
  const nameWords = letterName(name.trim(), "upper", nameCase);
  const nameWidth = Math.max(0, width - 18 - (figureUri ? FIGURE_WIDTH + 4 : 18));
  const nameSize = billboardNameSize(nameWords, nameWidth);
  const trade = kicker.trim();
  const place = location.trim();
  const strip = billboardStripWords(releaseDay, trade, place);
  const dark = isDarkColor(colours.ground);
  return (
    <View style={[styles.wrap, { backgroundColor: colours.ground }]} onLayout={onLayout}>
      <Text style={[styles.strip, styles.stripTop, { backgroundColor: colours.band, color: colours.onBand }]}>
        {tr("discover.page.billboardWelcome").toUpperCase()}
      </Text>
      <View style={styles.stage}>
        <View style={[styles.words, nameWidth > 0 ? { width: nameWidth } : { flex: 1, marginRight: figureUri ? FIGURE_WIDTH + 4 : 18 }]}>
          <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
            <Text
              style={[
                styles.name,
                {
                  fontSize: nameSize,
                  lineHeight: Math.round(nameSize * 0.96),
                  color: WHITE,
                  // White on a pale page holds by its shadow, as on the page it's after.
                  textShadowColor: dark ? "transparent" : "rgba(43,42,40,0.34)",
                },
                typeof pickedNameStyle?.fontFamily === "string" && { fontFamily: pickedNameStyle.fontFamily },
              ]}
            >
              {nameWords}
            </Text>
            {tick}
          </View>
          {trade || place ? (
            <Text style={[styles.what, { color: colours.soft }]} numberOfLines={3}>
              {[trade, place].filter(Boolean).join("\n").toUpperCase()}
            </Text>
          ) : null}
          {onBookNow ? (
            <TouchableOpacity
              style={[styles.book, { backgroundColor: colours.pill }]}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                onBookNow();
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={tr("discover.page.bookNowGoToServices")}
            >
              <Text style={[styles.bookText, { color: colours.onPill }]}>{tr("discover.page.maisonBookNow").toUpperCase()}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {figureUri ? (
          <Image
            source={{ uri: figureUri }}
            style={[styles.figure, !cutout && [styles.figureArch, { backgroundColor: colours.slot }]]}
            contentFit={cutout ? "contain" : "cover"}
            contentPosition={cutout ? "bottom" : "center"}
            transition={0}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Photo of ${name}`}
          />
        ) : null}
      </View>
      {strip ? (
        <Text style={[styles.strip, styles.stripFoot, figureUri && styles.stripBesideFigure, { backgroundColor: colours.band, color: colours.onBand }]}>
          {strip.toUpperCase()}
        </Text>
      ) : (
        <View style={[styles.stripEmpty, { backgroundColor: colours.band }]} />
      )}
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Billboard's titles, in the mockup's words; a renamed section keeps its own name. */
export const BILLBOARD_TITLES: Record<PageSectionKey, string> = {
  about: "Meet your artist",
  policies: "Booking policies",
  services: "Services",
  reviews: "Kind words",
  hours: "Opening hours",
  contact: "Stay connected",
  info: "Good to know",
  portfolio: "My work",
  specialities: "Specialities",
  policyPages: "Before you book",
  keyInfo: "Before your appointment",
  faq: "Questions",
  aftercare: "Aftercare",
  custom: "",
  disclaimer: "The small print",
};

/** A Billboard title: heavy capitals, centred, "ALL ABOUT MY" over the
 *  policies'. Services' is the biggest, as on the page it's after. */
export function BillboardTitle({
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
  useTranslation();
  const words = (custom ?? BILLBOARD_TITLES[section]).toUpperCase();
  const size = section === "services" ? 54 : section === "policies" ? 46 : 36;
  return (
    <View style={styles.titleStack} accessible accessibilityRole="header" accessibilityLabel={title}>
      {section === "policies" && !custom ? (
        <Text style={[styles.titleOverline, { color: ink }]}>{tr("discover.page.billboardAllAboutMy").toUpperCase()}</Text>
      ) : null}
      <Text
        style={[styles.title, { color: ink, fontSize: size, lineHeight: Math.round(size * 0.98) }]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {words}
      </Text>
    </View>
  );
}

/** The About: their photo, "MEET YOUR ARTIST" and their name in a script,
 *  centred over their words. With no photo the words start at the label. */
export function BillboardAbout({
  uri,
  name,
  colours,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  colours: BillboardColours;
  children: React.ReactNode;
}) {
  useTranslation();
  return (
    <View style={styles.about}>
      {uri ? (
        <Image source={{ uri }} style={[styles.aboutPhoto, { backgroundColor: colours.slot }]} contentFit="cover" transition={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
      ) : null}
      <Text accessibilityRole="header" style={[styles.meet, { color: colours.ink }]}>{tr("discover.page.billboardMeet").toUpperCase()}</Text>
      <Text style={withScriptRoom([styles.aboutName, { color: colours.ink }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
        {name}
      </Text>
      <View style={styles.aboutText}>{children}</View>
    </View>
  );
}

export interface BillboardPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
  icon: React.ComponentProps<typeof Ionicons>["name"];
}

/** The policies two across, each under a round ink circle with its icon. */
export function BillboardCircles({ rows, colours }: { rows: readonly BillboardPolicyRow[]; colours: BillboardColours }) {
  return (
    <View style={styles.circles}>
      {rows.map(row => (
        <View key={row.label} style={styles.circleCell}>
          <View style={[styles.circle, { backgroundColor: colours.pill }]}>
            <Ionicons name={row.icon} size={36} color={colours.onPill} />
          </View>
          <Text style={[styles.circleLabel, { color: colours.ink }]}>{row.label.toUpperCase()}</Text>
          <Text style={[styles.circleValue, { color: colours.body }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.circleValue, { color: colours.body }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.circleValue, styles.circleTag, { color: colours.ink }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** The menu's categories as ink pills two across; the picked one ringed in the band. */
export function BillboardTabs({
  categories,
  selected,
  onSelect,
  colours,
}: {
  categories: readonly string[];
  selected: string;
  onSelect: (category: string) => void;
  colours: BillboardColours;
}) {
  return (
    <View style={styles.tabs} accessibilityRole="tablist">
      {categories.map(category => {
        const picked = category === selected;
        return (
          <View key={category} style={[styles.tabRing, { borderColor: picked ? colours.band : "transparent" }]}>
            <TouchableOpacity
              style={[styles.tab, { backgroundColor: colours.pill }]}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onSelect(category);
              }}
              activeOpacity={0.85}
              accessibilityRole="tab"
              accessibilityState={{ selected: picked }}
            >
              <Text style={[styles.tabText, { color: colours.onPill }]} numberOfLines={2}>{category.toUpperCase()}</Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </View>
  );
}

/** Their own short list ("Before your appointment") as white cards on the band, the words centred. */
export function BillboardCards({ items, colours }: { items: readonly string[]; colours: BillboardColours }) {
  return (
    <View style={styles.cards}>
      {items.map((item, index) => (
        // An item can repeat, so its place among the same words keeps the key unique.
        <View key={`${item}-${items.slice(0, index).filter(other => other === item).length}`} testID="short-line-box" style={[styles.card, { backgroundColor: colours.card }]}>
          <Text style={[styles.cardText, { color: colours.ink }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  strip: { fontFamily: BILLBOARD_HEAVY, fontSize: 12, lineHeight: 16, letterSpacing: 0.8, paddingTop: 11, paddingBottom: 9 },
  stripTop: { textAlign: "center", paddingHorizontal: 18 },
  stripFoot: { textAlign: "left", paddingHorizontal: 18 },
  stripBesideFigure: { paddingRight: FIGURE_WIDTH + 20 },
  stripEmpty: { height: 14 },
  stage: { minHeight: STAGE_HEIGHT, flexDirection: "row", alignItems: "center", zIndex: 2 },
  words: { marginLeft: 18, paddingVertical: 36, justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "flex-end", flexWrap: "wrap" },
  name: { fontFamily: BILLBOARD_HEAVY, letterSpacing: 0.4, textShadowOffset: { width: 0, height: 2 }, textShadowRadius: 18 },
  what: { fontFamily: BILLBOARD_LIGHT, fontSize: 13, lineHeight: 20, letterSpacing: 1.8, marginTop: 14 },
  book: { marginTop: 22, width: 168, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  bookText: { fontFamily: BILLBOARD_HEAVY, fontSize: 14, lineHeight: 18, letterSpacing: 0.3 },
  figure: { position: "absolute", right: 8, bottom: -FIGURE_DROP, width: FIGURE_WIDTH, height: FIGURE_HEIGHT },
  figureArch: { height: 320, borderTopLeftRadius: FIGURE_WIDTH / 2, borderTopRightRadius: FIGURE_WIDTH / 2, borderBottomLeftRadius: 18, borderBottomRightRadius: 18 },
  details: { paddingHorizontal: 20, paddingTop: 14 },
  titleStack: { alignItems: "center", alignSelf: "stretch", marginBottom: 22 },
  titleOverline: { fontFamily: BILLBOARD_LIGHT, fontSize: 18, lineHeight: 24, letterSpacing: 0.7, textAlign: "center", marginBottom: 4 },
  title: { fontFamily: BILLBOARD_HEAVY, letterSpacing: 0.4, textAlign: "center" },
  about: { alignItems: "center" },
  aboutPhoto: { width: "100%", aspectRatio: 5 / 4, borderRadius: 18, marginBottom: 26 },
  meet: { fontFamily: BILLBOARD_LIGHT, fontSize: 15, lineHeight: 20, letterSpacing: 2.1, textAlign: "center" },
  aboutName: { fontFamily: BILLBOARD_SCRIPT, fontSize: 58, lineHeight: 70, textAlign: "center", alignSelf: "stretch" },
  aboutText: { alignSelf: "stretch", marginTop: 6 },
  circles: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 30 },
  circleCell: { width: "47%", alignItems: "center" },
  circle: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  circleLabel: { fontFamily: BILLBOARD_HEAVY, fontSize: 14, lineHeight: 18, letterSpacing: 0.3, marginTop: 14, textAlign: "center" },
  circleValue: { fontFamily: BILLBOARD_BODY, fontSize: 13, lineHeight: 19, marginTop: 6, textAlign: "center" },
  circleTag: { fontFamily: BILLBOARD_HEAVY },
  tabs: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 6, marginBottom: 14 },
  tabRing: { width: "49%", borderWidth: 2, borderRadius: 15, padding: 2 },
  tab: { minHeight: 54, borderRadius: 11, paddingHorizontal: 14, justifyContent: "center" },
  tabText: { fontFamily: BILLBOARD_HEAVY, fontSize: 13, lineHeight: 17, letterSpacing: 0.3 },
  cards: { gap: 10 },
  card: { borderRadius: 18, paddingHorizontal: 18, paddingVertical: 18 },
  cardText: { fontFamily: BILLBOARD_HEAVY, fontSize: 16, lineHeight: 21, letterSpacing: 0.2, textAlign: "center" },
});
