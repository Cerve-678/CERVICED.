// src/features/providers/heroes/BillboardHero.tsx
//
// The Billboard page style, after the musebylove Acuity booking page the
// owner sent on 2026-12-22 ("let me get a branding template inspired by
// this"; design canvas "Billboard page style", copy in
// .claude/handoffs/billboard/, built as drawn: "build").
//
// Matched closer to the page itself the same day ("billboard isn't that
// accurate", with screenshots of its service list). One plain page
// (barePage), a warm off-white with a near-black ink (ownColours). The top
// (hero 'billboardTop'): a grey strip "WELCOME TO MY BOOKING PAGE", their
// name huge in wide heavy ink capitals (Archivo Expanded) centred over a
// paler field with where and what they do under it, a second strip close
// under it saying when bookings open each month, and their cut-out standing
// big at the right through both strips. Titles (heading 'billboardCaps')
// are the same wide capitals, "ALL ABOUT MY" over the policies'. The About
// (flag `billboardPage`) is their photo beside "MEET YOUR ARTIST", their
// name in a script and their words. The menu's categories are ink pills in a
// row that slides; each service sits on a white panel, its photo in a box
// with its words beside it (ServiceLayout 'billboardList'). The photos (three across) and "Before your appointment"
// sit on the grey band the page's width, its lines as white cards; the
// policies sit under ink circles; and "Stay connected with us" is a dark
// card of their ways in and hours, their cut-out three times beside it.

import React, { useState } from "react";
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { Image } from "expo-image";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { blend, contrastRatio, isDarkColor } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { PROVIDER_FONTS } from "../../../constants/providerFonts";
import { ordinalSuffix } from "../../../utils/dateUtils";
import { isMonthlyRelease } from "../../../utils/bookingHorizon";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { glazeCutout } from "./GlazeHero";
import { nameInkUnits } from "./pickedFace";
import { NameText } from "./NameText";

/** The wide heavy capitals: the name, titles, pills and card titles. */
export const BILLBOARD_HEAVY = "ArchivoExpanded-ExtraBold";
/** The strips' capitals: the same family at its usual width, so a strip's
 *  words fit a phone across. */
export const BILLBOARD_STRIP = "Archivo-ExtraBold";
/** The plain words (descriptions, values, "MEET YOUR ARTIST"): the phone's
 *  own sans, as the page it's after sets them in Arial. Named outright, as a
 *  page style's own font underneath would otherwise show through. */
export const BILLBOARD_PLAIN = Platform.select({ ios: "System", android: "sans-serif", default: "Helvetica Neue, Arial, sans-serif" });
/** Their name under "MEET YOUR ARTIST", and each service poster's first word.
 *  Great Vibes, the owner's pick on 2026-12-23 (was Monsieur La Doulaise). */
export const BILLBOARD_SCRIPT = "GreatVibes_400Regular";

/** The page it's after: a warm off-white with a near-black ink. */
export const BILLBOARD_PAGE = "#F1F0EC";
export const BILLBOARD_INK = "#2B2A28";

const HEX = /^#[0-9a-f]{6}$/i;
const WHITE = "#FFFFFF";

export interface BillboardColours {
  /** The page. */
  ground: string;
  /** The top's field, a shade off the page. */
  field: string;
  /** Titles and words. */
  ink: string;
  /** Their words under a title. */
  body: string;
  /** Fine rules. */
  rule: string;
  /** The grey strips and bands. */
  band: string;
  /** Words on the band. */
  onBand: string;
  /** The pills, circles and the Stay connected card: their colour as picked, or the ink without one. */
  pill: string;
  /** Words and icons on a pill. */
  onPill: string;
  /** The white cards on the band, and the services' panel. */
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
  // The pills, circles and Stay connected card are filled with their colour
  // exactly as picked, their words in whichever ink reads on it. It used to
  // be swapped for the ink, or lifted, when it didn't stand out from the
  // page, so a black accent on a wine page came out grey (owner, 2026-12-23).
  const pill = HEX.test(accent) ? accent : ink;
  // The band: the page's mid grey (#A3A29C on its own off-white), taken
  // down until its white capitals read at 3:1, as large heavy words need.
  let band = dark ? blend(ground, WHITE, 0.18) : blend(ink, ground, 0.6);
  for (let pass = 0; pass < 6 && contrastRatio(WHITE, band) < 3; pass += 1) band = blend(band, dark ? "#000000" : ink, 0.08);
  return {
    ground,
    field: dark ? blend(ground, WHITE, 0.05) : blend(ground, ink, 0.035),
    ink,
    body: dark ? "#CFCCC6" : "#3A3936",
    rule: dark ? "#3A3936" : "#D3D0CA",
    band,
    onBand: WHITE,
    pill,
    onPill: inkOn(pill, WHITE, "#1C1B19"),
    card: dark ? blend(ground, WHITE, 0.08) : WHITE,
    slot: dark ? blend(ground, WHITE, 0.1) : blend(ground, ink, 0.1),
  };
}

// Archivo Expanded's heavy capitals average 0.91 of their size across (W
// 1.21); its ascent and descent together are 1.09, so a line any tighter
// clips the capitals on iOS.
const HEAVY_ADVANCE = 0.93;
// 2026-12-24 owner: the font a bit bigger (was 58).
const NAME_MAX = 64;
const NAME_MIN = 16;
/** The smallest a picked name font is drawn, when a long word needs it to fit. */
const PICKED_NAME_MIN = 10;

/** The name's size: up to 64, smaller so its longest word fits the width
 *  whole (a word is never broken across lines). */
export function billboardNameSize(name: string, width: number): number {
  if (!name || width <= 0) return NAME_MAX;
  const longest = name.split(/\s+/).reduce((most, word) => Math.max(most, word.length), 0);
  if (longest === 0) return NAME_MAX;
  return Math.max(NAME_MIN, Math.min(NAME_MAX, Math.floor(width / (longest * HEAVY_ADVANCE))));
}

/**
 * The name's size in the Business Name Font they picked: Billboard's own
 * size, or smaller so the widest word fits the width ink to ink, a script's
 * swashes and loops included. Billboard sized the name for its own wide
 * capitals and drew a picked script at that size, which ran off the sides
 * (owner, 2026-12-24: "cursive or script fonts cut off"). A thin script
 * reads smaller than the capitals at the same size, so it may stand at its
 * own `sizeScale` over Billboard's size, as on every other top (owner,
 * 2026-12-24: the signature fonts were too small).
 */
export function billboardPickedNameSize(name: string, width: number, ownSize: number, fontFamily: string): number {
  const most = Math.round(ownSize * (PROVIDER_FONTS.find(font => font.fontFamily === fontFamily)?.sizeScale ?? 1));
  if (!name || width <= 0) return most;
  const widest = name.split(/\s+/).reduce((longest, word) => Math.max(longest, nameInkUnits(fontFamily, word) ?? 0), 0);
  if (widest <= 0) return most;
  // Billboard's floor never lifts a picked font past the room or its own
  // scale: ultra-wide Asset (0.55) would otherwise run a long word off the
  // sides at NAME_MIN.
  return Math.min(most, Math.max(PICKED_NAME_MIN, Math.floor(width / widest)));
}

/** The second strip's words: when bookings open each month; with no
 *  monthly release the strip is bare, as what they do is under their name. */
export function billboardStripWords(releaseDay: number | null | undefined): string {
  return isMonthlyRelease(releaseDay) ? tr("discover.page.billboardRelease", { day: ordinalSuffix(releaseDay) }) : "";
}

/** Under the name: where they are, then what they do ("LEYTONSTONE, LONDON, HAIR"). */
export function billboardSubtitle(kicker: string, location: string): string {
  return [location.trim(), kicker.trim()].filter(Boolean).join(", ").toUpperCase();
}

/** A service poster's title: its first word in a script over the rest in
 *  tall heavy capitals ("Signature" over "SOFT GLAM"). A one-word name is
 *  all capitals. */
export function billboardPosterTitle(name: string): { script: string; caps: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { script: "", caps: (words[0] ?? "").toUpperCase() };
  return { script: words[0]!, caps: words.slice(1).join(" ").toUpperCase() };
}

/** Capitals this long or shorter sit on one line well short of the card, so
 *  they step right in from the script word; longer ones only nudge. */
const BILLBOARD_SHORT_CAPS = 12;

/** How far a poster's capitals sit in from its script word: short titles the
 *  full 44pt (owner, 2026-12-23: "consistent with all"); a long one only 10pt,
 *  taking the 10pt back from the card's right padding, so a name that fitted
 *  on one line still does (owner, 2026-12-24: "i only wanted like slight
 *  shift"). The page and Branding's Preview both use it. */
export function billboardCapsStep(caps: string): { marginLeft: number; marginRight: number; textAlign: "left" } {
  return caps.length <= BILLBOARD_SHORT_CAPS
    ? { marginLeft: 44, marginRight: 0, textAlign: "left" }
    : { marginLeft: 10, marginRight: -10, textAlign: "left" };
}

/** The top's measures: the strips, the field between them, and the cut-out's
 *  room. The strips sit close (owner, 2026-12-22: "come a bit closer
 *  together"), and the cut-out takes up to 42% of the width, as wide as its
 *  own shape allows at the top's full height ("the cut-out should be bigger").
 *  2026-12-24, "the cut outs need to be a bit bigger": the field is 30 taller
 *  and the cut-out may take 48% of the width. */
const STRIP_HEIGHT = 36;
const FIELD_HEIGHT = 220;
const FIGURE_WIDTH = 144;
const FIGURE_SHARE = 0.48;

/** How wide the cut-out stands: its own shape at the top's height, at most
 *  48% of the width and never narrower than 144. */
export function billboardFigureWidth(width: number, aspect: number | null): number {
  const most = Math.max(FIGURE_WIDTH, Math.round(width * FIGURE_SHARE));
  if (!aspect || aspect <= 0) return most;
  return Math.max(FIGURE_WIDTH, Math.min(most, Math.round((STRIP_HEIGHT * 2 + FIELD_HEIGHT) * aspect)));
}

export function BillboardHero({
  name,
  kicker,
  location,
  accent,
  page,
  cutoutUri,
  releaseDay,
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
  /** Their cut-out (a PNG with see-through parts), which stands through both
   *  strips. Without one the name has the top to itself: their photo is
   *  already beside Meet your artist (owner, 2026-12-23). */
  cutoutUri: string | null | undefined;
  /** The day of the month their next month's times open, if they release monthly. */
  releaseDay: number | null | undefined;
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
  // The cut-out's own shape, once it has loaded, so it stands as big as it can.
  const [aspect, setAspect] = useState<number | null>(null);
  const figureWidth = billboardFigureWidth(width, aspect);
  // The words keep clear of the cut-out on the right.
  const besideFigure = cutout ? figureWidth - 4 : 0;
  const nameWords = letterName(name.trim(), "upper", nameCase);
  const nameWidth = Math.max(0, width - 24 - besideFigure);
  const pickedFamily = typeof pickedNameStyle?.fontFamily === "string" ? pickedNameStyle.fontFamily : null;
  const ownNameSize = billboardNameSize(nameWords, nameWidth);
  const nameSize = pickedFamily ? billboardPickedNameSize(nameWords, nameWidth, ownNameSize, pickedFamily) : ownNameSize;
  const subtitle = billboardSubtitle(kicker, location);
  const strip = billboardStripWords(releaseDay);
  const stripText = [styles.stripText, { color: colours.onBand }, cutout && { marginRight: besideFigure }];
  return (
    <View style={[styles.wrap, { backgroundColor: colours.ground }]} onLayout={onLayout}>
      <View style={[styles.banner, { backgroundColor: colours.field }]}>
        <View style={[styles.strip, { backgroundColor: colours.band }]}>
          <Text style={stripText} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
            {tr("discover.page.billboardWelcome").toUpperCase()}
          </Text>
        </View>
        <View style={[styles.field, { paddingRight: 14 + besideFigure }]}>
          <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
            <NameText
              // A picked script gets room round its loops, given back as
              // negative margin so the name sits where it did.
              style={withScriptRoom([
                styles.name,
                { fontSize: nameSize, lineHeight: Math.ceil(nameSize * 1.1), color: colours.ink },
                pickedFamily ? { fontFamily: pickedFamily } : null,
              ])}
            >
              {nameWords}
            </NameText>
            {tick}
          </View>
          {subtitle ? (
            <Text style={[styles.subtitle, { color: colours.ink }]} numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={[styles.strip, { backgroundColor: colours.band }]}>
          {strip ? (
            <Text style={stripText} numberOfLines={2}>
              {strip.toUpperCase()}
            </Text>
          ) : null}
        </View>
        {cutout ? (
          <Image
            source={{ uri: cutout }}
            style={[styles.figure, { width: figureWidth }]}
            onLoad={e => setAspect(e.source.height > 0 ? e.source.width / e.source.height : null)}
            contentFit="contain"
            contentPosition="bottom"
            transition={0}
            accessible
            accessibilityRole="image"
            accessibilityLabel={`Photo of ${name}`}
          />
        ) : null}
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Billboard's titles, in the page's own words; a renamed section keeps its own name. */
export const BILLBOARD_TITLES: Record<PageSectionKey, string> = {
  about: "Meet your artist",
  policies: "Booking policies",
  services: "Services",
  reviews: "Kind words",
  hours: "Opening hours",
  contact: "Stay connected with us",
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

/** A Billboard title: wide heavy capitals, centred, "ALL ABOUT MY" over the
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
  const size = section === "services" ? 44 : 32;
  return (
    <View style={styles.titleStack} accessible accessibilityRole="header" accessibilityLabel={title}>
      {section === "policies" && !custom ? (
        <Text style={[styles.titleOverline, { color: ink }]}>{tr("discover.page.billboardAllAboutMy").toUpperCase()}</Text>
      ) : null}
      <Text
        style={[styles.title, { color: ink, fontSize: size, lineHeight: Math.ceil(size * 1.1) }]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {words}
      </Text>
    </View>
  );
}

/** The About: their photo beside "MEET YOUR ARTIST", their name in a
 *  script and their words under that title (owner, 2026-12-22: "the about
 *  section should be under the title"). With no photo all three centre. */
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
    <View>
      <View style={uri ? styles.aboutRow : styles.aboutStack}>
        {uri ? (
          <Image source={{ uri }} style={[styles.aboutPhoto, { backgroundColor: colours.slot }]} contentFit="cover" transition={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
        ) : null}
        <View style={styles.aboutHead}>
          <Text accessibilityRole="header" style={[styles.meet, { color: colours.ink }]}>{tr("discover.page.billboardMeet").toUpperCase()}</Text>
          <Text style={withScriptRoom([styles.aboutName, { color: colours.ink }])} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5}>
            {name}
          </Text>
          <View style={styles.aboutText}>{children}</View>
        </View>
      </View>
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

/** The menu's categories as ink pills in a row that slides sideways
 *  (owner, 2026-12-22), the words at the left; the picked one ringed in the band. */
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
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      style={styles.tabs}
      contentContainerStyle={styles.tabsRow}
      accessibilityRole="tablist"
    >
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
              <Text style={[styles.tabText, { color: colours.onPill }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.75}>
                {category.toUpperCase()}
              </Text>
            </TouchableOpacity>
          </View>
        );
      })}
    </ScrollView>
  );
}

/** One line of their own list as a card: a title in heavy capitals over its words. */
export interface BillboardCardItem {
  title: string;
  body: string;
}

const CARD_MAX_ITEMS = 8;
const CARD_TITLE_MAX = 40;
const CARD_BODY_MAX = 280;

/** Their own list ("Before your appointment") as cards, a line each:
 *  "Payment: Please have it ready" is PAYMENT over its words, a short line
 *  with no colon a title alone. Null when the words aren't such a list
 *  (one line, more than eight, or a long line with no title), so they show
 *  as written. */
export function billboardCardItems(text: string): BillboardCardItem[] | null {
  const lines = text
    .split("\n")
    .map(line => line.trim().replace(/^[-•*]\s*/, "").trim())
    .filter(Boolean);
  if (lines.length < 2 || lines.length > CARD_MAX_ITEMS) return null;
  const items: BillboardCardItem[] = [];
  for (const line of lines) {
    const titled = /^([^:]+):\s*(.*)$/.exec(line);
    const title = titled?.[1]?.trim() ?? "";
    const body = titled?.[2]?.trim() ?? "";
    // A web address's colon isn't a title's.
    if (titled && title.length <= CARD_TITLE_MAX && !body.startsWith("//") && body.length <= CARD_BODY_MAX) {
      items.push({ title, body });
    } else if (line.length <= CARD_TITLE_MAX) {
      items.push({ title: line, body: "" });
    } else {
      return null;
    }
  }
  return items;
}

/** Their own list as white cards two across on the band, centred. */
export function BillboardCards({ items, colours }: { items: readonly BillboardCardItem[]; colours: BillboardColours }) {
  return (
    <View style={styles.cards}>
      {items.map((item, index) => (
        // A line can repeat, so its place among the same lines keeps the key unique.
        <View
          key={`${item.title}|${item.body}-${items.slice(0, index).filter(other => other.title === item.title && other.body === item.body).length}`}
          testID="short-line-box"
          style={[styles.card, { backgroundColor: colours.card }]}
        >
          {item.title ? <Text style={[styles.cardTitle, { color: colours.ink }]}>{item.title.toUpperCase()}</Text> : null}
          {item.body ? <Text style={[styles.cardBody, { color: colours.body }]}>{item.body}</Text> : null}
        </View>
      ))}
    </View>
  );
}

/** One label and value in the Stay connected card. */
export interface BillboardConnectRow {
  key: string;
  label: string;
  value: string;
  /** Tapping it opens this; none for words alone (opening hours). */
  onPress?: (() => void) | undefined;
  /** An address shows in full; the rest keep to two lines. */
  lines?: number | undefined;
}

/** "Stay connected with us": the title at the left, their cut-out three
 *  times down the right (only a cut-out: a photo repeated reads as a
 *  mistake), then a dark card of their ways in, two across, and their hours. */
export function BillboardConnect({
  ways,
  hours,
  cutoutUri,
  title,
  colours,
}: {
  ways: readonly BillboardConnectRow[];
  hours: readonly BillboardConnectRow[];
  cutoutUri: string | null | undefined;
  /** A renamed section keeps its own name. */
  title: string | null;
  colours: BillboardColours;
}) {
  useTranslation();
  const cutout = glazeCutout(cutoutUri);
  const words = (title ?? BILLBOARD_TITLES.contact).toUpperCase();
  const cell = (row: BillboardConnectRow) => {
    const content = (
      <>
        <Text style={[styles.connectLabel, { color: colours.onPill }]}>{row.label.toUpperCase()}</Text>
        <Text style={[styles.connectValue, { color: colours.onPill }]} numberOfLines={row.lines}>{row.value}</Text>
      </>
    );
    return row.onPress ? (
      <TouchableOpacity key={row.key} style={styles.connectCell} onPress={row.onPress} activeOpacity={0.75} accessibilityRole="link">
        {content}
      </TouchableOpacity>
    ) : (
      <View key={row.key} style={styles.connectCell}>{content}</View>
    );
  };
  return (
    <View style={styles.connect}>
      <View style={styles.connectTop}>
        <Text accessibilityRole="header" style={[styles.connectTitle, { color: colours.ink }]} numberOfLines={4} adjustsFontSizeToFit minimumFontScale={0.6}>
          {words}
        </Text>
        {cutout ? (
          <View style={styles.connectHeads} accessible accessibilityRole="image" accessibilityLabel="Their photo">
            {[0, 1, 2].map(index => (
              <Image key={index} source={{ uri: cutout }} style={[styles.connectHead, index > 0 && styles.connectHeadOverlap]} contentFit="cover" contentPosition="top" transition={0} />
            ))}
          </View>
        ) : null}
      </View>
      <View style={[styles.connectCard, { backgroundColor: colours.pill }]}>
        <View style={styles.connectGrid}>{ways.map(cell)}</View>
        {hours.length > 0 ? (
          <>
            <View style={[styles.connectRule, { backgroundColor: colours.onPill }]} />
            <View style={styles.connectGrid}>{hours.map(cell)}</View>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  banner: { width: "100%", overflow: "hidden" },
  strip: { minHeight: STRIP_HEIGHT, paddingHorizontal: 16, paddingVertical: 8, justifyContent: "center" },
  stripText: { fontFamily: BILLBOARD_STRIP, fontSize: 14, lineHeight: 18, letterSpacing: 0.3, textAlign: "center" },
  field: { minHeight: FIELD_HEIGHT, paddingLeft: 10, paddingVertical: 18, alignItems: "center", justifyContent: "center" },
  nameRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "center", flexWrap: "wrap" },
  name: { fontFamily: BILLBOARD_HEAVY, textAlign: "center" },
  subtitle: { fontFamily: BILLBOARD_PLAIN, fontSize: 15, lineHeight: 20, letterSpacing: 0.2, textAlign: "center", marginTop: 8 },
  figure: { position: "absolute", right: 0, top: 0, bottom: 0, width: FIGURE_WIDTH },
  details: { paddingHorizontal: 20, paddingTop: 14 },
  titleStack: { alignItems: "center", alignSelf: "stretch", marginBottom: 22 },
  titleOverline: { fontFamily: BILLBOARD_PLAIN, fontSize: 17, lineHeight: 22, letterSpacing: 0.6, textAlign: "center", marginBottom: 2 },
  title: { fontFamily: BILLBOARD_HEAVY, textAlign: "center" },
  aboutRow: { flexDirection: "row", alignItems: "flex-start", columnGap: 14 },
  aboutStack: { alignItems: "center" },
  aboutPhoto: { width: "46%", aspectRatio: 0.89, borderRadius: 14 },
  aboutHead: { flex: 1, alignItems: "center" },
  meet: { fontFamily: BILLBOARD_PLAIN, fontSize: 15, lineHeight: 20, letterSpacing: 1.4, textAlign: "center" },
  aboutName: { fontFamily: BILLBOARD_SCRIPT, fontSize: 40, lineHeight: 56, textAlign: "center", alignSelf: "stretch" },
  aboutText: { alignSelf: "stretch", marginTop: 6 },
  circles: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 30 },
  circleCell: { width: "47%", alignItems: "center" },
  circle: { width: 84, height: 84, borderRadius: 42, alignItems: "center", justifyContent: "center" },
  circleLabel: { fontFamily: BILLBOARD_HEAVY, fontSize: 12, lineHeight: 16, marginTop: 14, textAlign: "center" },
  circleValue: { fontFamily: BILLBOARD_PLAIN, fontSize: 13, lineHeight: 19, marginTop: 6, textAlign: "center" },
  circleTag: { fontFamily: BILLBOARD_PLAIN, fontWeight: "700" },
  tabs: { marginBottom: 14, marginHorizontal: -20 },
  tabsRow: { paddingHorizontal: 20, columnGap: 6 },
  // A little wider than a third, so the next one peeks in and says the row slides.
  tabRing: { width: 128, borderWidth: 2, borderRadius: 13, padding: 2 },
  tab: { minHeight: 50, borderRadius: 10, paddingHorizontal: 10, justifyContent: "center" },
  tabText: { fontFamily: BILLBOARD_HEAVY, fontSize: 10.5, lineHeight: 14, textAlign: "left" },
  cards: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 10 },
  card: { width: "48.6%", borderRadius: 16, paddingHorizontal: 12, paddingVertical: 16, alignItems: "center", justifyContent: "center" },
  cardTitle: { fontFamily: BILLBOARD_HEAVY, fontSize: 12, lineHeight: 16, textAlign: "center" },
  cardBody: { fontFamily: BILLBOARD_PLAIN, fontSize: 12.5, lineHeight: 17, textAlign: "center", marginTop: 5 },
  connect: { marginBottom: 34 },
  connectTop: { flexDirection: "row", alignItems: "center", marginBottom: 18 },
  connectTitle: { flex: 1, fontFamily: BILLBOARD_HEAVY, fontSize: 30, lineHeight: 33, textAlign: "left" },
  connectHeads: { width: 132, marginLeft: 10 },
  connectHead: { width: 132, height: 113 },
  connectHeadOverlap: { marginTop: -7 },
  connectCard: { borderRadius: 16, paddingHorizontal: 20, paddingVertical: 22 },
  connectGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 18 },
  connectCell: { width: "47%" },
  connectLabel: { fontFamily: BILLBOARD_HEAVY, fontSize: 11, lineHeight: 15 },
  connectValue: { fontFamily: BILLBOARD_PLAIN, fontSize: 14, lineHeight: 19, marginTop: 3 },
  connectRule: { height: StyleSheet.hairlineWidth, opacity: 0.35, marginVertical: 18 },
});
