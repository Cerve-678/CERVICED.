// src/features/providers/heroes/SalonHero.tsx
//
// The Salon page style (owner, 2026-12-30, round eight: the second Salon on
// the canvas "Page styles: round eight", after an editorial hair-studio site;
// references in .claude/handoffs/round8/). A white page in a warm near-black
// and taupe, Jost Light for the words, Mrs Saint Delafield for the script, a
// red script accent of their own, and the reference's other colours as real
// surfaces (owner, 2026-12-30: "these designs were supposed to use multiple
// colours like the inspos"): a blush wash round the top, the nude, taupe and
// brown of its photos as the top photo's ground and the service cards'
// photo sides, a copper and a taupe tag, a nude band under the services, and
// a near-black foot.
//
// The top (hero 'salonTop'): a slim row of the name with what they do in
// tiny spaced capitals under it, an outlined Book on the right; then their
// photo, what they do in huge thin outlined lowercase off its foot and the
// name in the script, tilted, over it (their Business Name Font once picked);
// then what they do as a phrase and the area. Services (serviceLayout
// 'salonCards') sit on the nude band: the first three as outlined cards with
// a coloured tag, the name, the length and price, a round arrow and the
// photo filling the right; the rest as ruled rows under "The rest of the
// menu" in the script. Policies (policies 'salonLines') are plain lines.
// Titles are small spaced capitals (heading 'salonLabel'). The hours and
// contact are the dark foot: "See you soon", Hours and Find me (the area,
// never the address) as two columns, and Book across it.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { Image, type ImageProps } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Text as SvgText } from "react-native-svg";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { tr, useTranslation } from "../../../i18n";
import { HeroPhoto } from "../HeroPhoto";
import { PreviouslyBookedTag } from "../page/PreviouslyBookedTag";
import type { OpeningHoursRun } from "../page/groupOpeningHours";
import { nameInkUnits, pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";

export const SALON_LIGHT = "Jost-Light";
export const SALON_REGULAR = "Jost-Regular";
export const SALON_MEDIUM = "Jost-Medium";
export const SALON_SCRIPT = "MrsSaintDelafield-Regular";

/** Opens on white with the site's red script. */
export const SALON_WHITE = "#FFFFFF";
export const SALON_RED = "#A8332B";

const HEX = /^#[0-9a-f]{6}$/i;

/** One of the three service cards' colours: its tag, and the photo side's
 *  ground when it has no photo, from the reference's photos. */
export interface SalonTone {
  tag: string;
  tagInk: string;
  tint: readonly [string, string];
}

export interface SalonColours {
  ground: string;
  dark: boolean;
  ink: string;
  soft: string;
  /** Fine rules and the cards' outlines. */
  rule: string;
  /** The blush wash round the top. */
  wash: string;
  /** The script on the page, in their colour: large, so 3:1. */
  script: string;
  /** The nude band under the services (their Card colour when they make their own). */
  band: string;
  bandInk: string;
  bandSoft: string;
  bandRule: string;
  /** The script and the stars on the band, in their colour. */
  bandScript: string;
  /** The cards on the band: the page's own colour. */
  card: string;
  /** The round arrow that books: the ink, or their accent with make-your-own colours. */
  arrow: string;
  /** The top photo's ground before it loads, or with no photo: nude to brown. */
  photo: readonly [string, string, string];
  tones: readonly [SalonTone, SalonTone, SalonTone];
  foot: string;
  footInk: string;
  footSoft: string;
  /** Hours and Find me on the foot, in the reference's copper. */
  footLabel: string;
  footButton: string;
  footButtonInk: string;
}

/** The reference's nude, taupe and copper, as the three cards' tags and photo sides. */
const TONES: readonly [SalonTone, SalonTone, SalonTone] = [
  { tag: "#F1DDD2", tagInk: "#2B2421", tint: ["#E3D2C3", "#B89A84"] },
  { tag: "#6B5A4E", tagInk: "#FFFFFF", tint: ["#7A5A47", "#3E2A1F"] },
  { tag: "#9A4426", tagInk: "#FFFFFF", tint: ["#C96B47", "#7E2F1F"] },
];

/** The ink that reads on `ground` at 4.5:1, the near-black or a pale cream. */
function inkOn(ground: string): { ink: string; soft: string; rule: string } {
  const dark = isDarkColor(ground);
  const ink = dark ? "#F3EAE3" : "#2B2421";
  const soft = dark ? "#D2C3B7" : "#6B5A4E";
  return {
    ink: contrastRatio(ink, ground) >= 4.5 ? ink : dark ? "#FFFFFF" : "#000000",
    soft: contrastRatio(soft, ground) >= 4.5 ? soft : ink,
    rule: dark ? withAlpha("#FFFFFF", 0.18) : blend(ground, "#6B5A4E", 0.22),
  };
}

/** Salon's colours from their colour, the page's and, when they make their
 *  own colours, their Card colour for the band. */
export function salonColours(accent: string, page: string, cardColour?: string | null): SalonColours {
  const ground = HEX.test(page) ? page : SALON_WHITE;
  const theirs = HEX.test(accent) ? accent : SALON_RED;
  const dark = isDarkColor(ground);
  const onPage = inkOn(ground);
  const band = cardColour && HEX.test(cardColour) ? cardColour : dark ? blend(ground, "#FFFFFF", 0.07) : blend(ground, "#EFD9CC", 0.55);
  const onBand = inkOn(band);
  const foot = dark ? blend(ground, "#FFFFFF", 0.09) : "#1E1B1A";
  return {
    ground,
    dark,
    ink: onPage.ink,
    soft: onPage.soft,
    rule: onPage.rule,
    wash: dark ? blend(ground, "#C9AE98", 0.12) : blend(ground, "#F1DCD0", 0.6),
    script: accentOnSheet(theirs, ground, 3),
    band,
    bandInk: onBand.ink,
    bandSoft: onBand.soft,
    bandRule: onBand.rule,
    bandScript: accentOnSheet(theirs, band, 3),
    card: ground,
    arrow: cardColour && HEX.test(cardColour) ? accentOnSheet(theirs, ground, 3) : onPage.ink,
    photo: ["#E9DACC", "#C9AE98", "#8E6E58"],
    tones: TONES,
    foot,
    footInk: "#EFE3D9",
    footSoft: "#CDBFB3",
    footLabel: "#E3A27F",
    footButton: "#EFE3D9",
    footButtonInk: "#1E1B1A",
  };
}

/** The word in huge outlined lowercase off the photo's foot: the first thing
 *  they do ("HAIR STUDIO · BRAIDS" → "hair studio"), its first word when
 *  that runs long. */
export function salonTradeWord(kicker: string): string {
  const first = kicker.split("·")[0]?.trim().toLowerCase() ?? "";
  if (first.length <= 11 || !first.includes(" ")) return first;
  return first.split(/\s+/)[0] ?? first;
}

/** The outlined word's size: about the photo's width and a little over, so it
 *  runs off the sides as it does off the foot; never past 136. */
export function salonTradeSize(word: string, room: number): number {
  const letters = Math.max(1, Array.from(word).length);
  // Jost Light's lowercase averages about half its size, less the tight spacing.
  return Math.max(56, Math.min(136, Math.floor((room * 1.05) / (letters * 0.47))));
}

/** The script name fitted to `room`: one line up to 56 when it fits at 34 or
 *  more, else two lines split where the longer is shortest. */
export function salonScriptName(name: string, room: number): { lines: string[]; size: number } {
  const units = (line: string) => nameInkUnits(SALON_SCRIPT, line) ?? Array.from(line).length * 0.42;
  const fit = (lines: readonly string[]) => Math.min(56, Math.floor(room / Math.max(0.3, ...lines.map(units))));
  const whole = name.trim();
  const one = { lines: [whole], size: fit([whole]) };
  const words = whole.split(/\s+/);
  if (one.size >= 34 || words.length < 2) return one;
  let best = one;
  for (let cut = 1; cut < words.length; cut += 1) {
    const lines = [words.slice(0, cut).join(" "), words.slice(cut).join(" ")];
    const size = fit(lines);
    if (size > best.size) best = { lines, size };
  }
  return best;
}

const PHOTO_INSET = 12;
/** The photo's shape on the mockup's 390pt phone: 366 across, 500 tall. */
const PHOTO_RATIO = 500 / 366;

export function SalonHero({
  pickedFont = null,
  name,
  kicker,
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
  /** The Business Name Font, over the script once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do, its parts split by "·" ("HAIR · BRAIDS"). */
  kicker: string;
  /** What they do as a phrase ("Hair & braids"). */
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
  const colours = salonColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const photoWidth = (width > 0 ? width : 390) - PHOTO_INSET * 2;
  const photoHeight = Math.min(540, Math.round(photoWidth * PHOTO_RATIO));
  const trade = salonTradeWord(kicker);
  const tradeSize = salonTradeSize(trade, photoWidth);
  // The script is what's measured; a picked font takes the room it would.
  const script = salonScriptName(name, photoWidth - 48);
  const scriptSize = pickedFitSize(script.size, script.lines, pickedFont, SALON_SCRIPT);
  const small = kicker.split("·").map(part => part.trim()).filter(Boolean).join(" · ").toUpperCase();
  const place = location.trim();
  return (
    <View onLayout={onLayout} style={styles.wrap}>
      <LinearGradient
        colors={[colours.ground, colours.wash, colours.ground]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={styles.bar}>
        <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.barName}>
          <View style={styles.barNameRow}>
            <Text style={[styles.barNameText, { color: colours.ink }]} numberOfLines={1}>{name}</Text>
            {tick}
          </View>
          {small ? <Text style={[styles.barKicker, { color: colours.ink }]} numberOfLines={1}>{small}</Text> : null}
        </View>
        {onBookNow ? (
          <TouchableOpacity
            onPress={onBookNow}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={tr("discover.page.bookNowGoToServices")}
            style={[styles.barBook, { borderColor: colours.ink }]}
          >
            <Text style={[styles.barBookText, { color: colours.ink }]}>{tr("discover.page.book")}</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <TouchableOpacity
        activeOpacity={0.95}
        disabled={!photoUri || !onOpenPhoto}
        onPress={onOpenPhoto}
        accessibilityRole={photoUri ? "imagebutton" : undefined}
        accessibilityLabel={photoUri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={[styles.photo, { height: photoHeight }]}
      >
        <LinearGradient colors={colours.photo} locations={[0, 0.6, 1]} style={StyleSheet.absoluteFill} />
        {photoUri ? <HeroPhoto uri={photoUri} /> : null}
        {/* A soft shade at the foot, so the outline and the script read on any photo. */}
        <LinearGradient
          colors={["rgba(30,27,26,0)", "rgba(30,27,26,0.32)"]}
          locations={[0.45, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        {trade ? (
          <View
            style={[styles.trade, { bottom: -Math.round(tradeSize * 0.12) }]}
            pointerEvents="none"
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <Svg width={photoWidth + 40} height={Math.round(tradeSize * 0.92)}>
              <SvgText
                x={0}
                y={Math.round(tradeSize * 0.78)}
                fontFamily={SALON_LIGHT}
                fontSize={tradeSize}
                letterSpacing={-0.05 * tradeSize}
                fill="none"
                stroke="rgba(255,255,255,0.92)"
                strokeWidth={1.2}
              >
                {trade}
              </SvgText>
            </Svg>
          </View>
        ) : null}
        <View
          pointerEvents="none"
          accessible={false}
          importantForAccessibility="no-hide-descendants"
          style={[styles.script, { bottom: Math.round(tradeSize * 0.62) + 28 }]}
        >
          {script.lines.map(line => (
            <Text
              key={line}
              style={withScriptRoom([styles.scriptText, { fontSize: scriptSize, lineHeight: Math.round(scriptSize * 1.2) }, pickedFaceOnly(pickedFont)])}
              numberOfLines={1}
            >
              {line}
            </Text>
          ))}
        </View>
      </TouchableOpacity>

      {phrase || place ? (
        <View style={styles.words}>
          {phrase ? <Text style={[styles.phrase, { color: colours.ink }]}>{phrase}</Text> : null}
          {place ? <Text style={[styles.place, { color: colours.soft }]}>{place}</Text> : null}
        </View>
      ) : null}
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Salon's own words for its titles, where they differ from the usual ones. */
const SALON_TITLES: Partial<Record<PageSectionKey, string>> = {
  hours: "Hours",
  contact: "Find me",
};

/** A Salon title: the section's name in small spaced capitals on the left. */
export function SalonTitle({ section, custom, title, colours }: {
  section: PageSectionKey;
  /** The name the provider gave the section, if they did. */
  custom: string | null;
  /** The usual title. */
  title: string;
  colours: Pick<SalonColours, "soft">;
}) {
  const words = custom ?? SALON_TITLES[section] ?? title;
  return (
    <Text accessibilityRole="header" accessibilityLabel={words} style={[styles.label, { color: colours.soft }]}>
      {words.toUpperCase()}
    </Text>
  );
}

export interface SalonPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

/** The policies as plain lines: the label, then " · " and its words. */
export function SalonPolicies({ rows, colours }: { rows: readonly SalonPolicyRow[]; colours: Pick<SalonColours, "ink" | "soft" | "script"> }) {
  return (
    <View style={styles.policies}>
      {rows.map(row => (
        <View key={row.label}>
          <Text style={[styles.policyLine, { color: colours.ink }]}>
            <Text style={styles.policyLabel}>{row.label}</Text>
            {` · ${row.value}`}
          </Text>
          {row.notes?.map(note => <Text key={note} style={[styles.policyNote, { color: colours.soft }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.policyNote, { color: colours.script }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Services: three photo cards, then the rest of the menu as ruled rows.

/** A line under a service's name that isn't Book: "Fully booked", "Join waitlist", a place in line. */
export interface SalonServiceNote {
  text: string;
  onPress?: (() => void) | undefined;
  a11yLabel?: string | undefined;
}

export interface SalonServiceItem {
  key: string;
  name: string;
  /** The card's tag: the category it sits under. */
  tag: string;
  /** "2h · £85". */
  meta: string;
  /** "£85", for the rows. */
  price: string;
  photo: ImageProps["source"] | null;
  /** Books it; left out where it can't be booked from here. */
  onBook?: (() => void) | undefined;
  /** "Book Silk press, £85". */
  bookLabel: string;
  /** Opens its photos. */
  onOpenPhoto?: (() => void) | undefined;
  note?: SalonServiceNote | null | undefined;
  previouslyBooked?: boolean | undefined;
}

/** How many services take a photo card before the rest of the menu. */
export const SALON_CARD_COUNT = 3;

function NoteLine({ note, colour }: { note: SalonServiceNote; colour: string }) {
  const text = <Text style={[styles.note, note.onPress && styles.noteLink, { color: colour }]} numberOfLines={2}>{note.text}</Text>;
  return note.onPress ? (
    <TouchableOpacity
      onPress={note.onPress}
      activeOpacity={0.7}
      hitSlop={{ top: 8, bottom: 8 }}
      accessibilityRole="button"
      accessibilityLabel={note.a11yLabel ?? note.text}
      style={styles.noteTouch}
    >
      {text}
    </TouchableOpacity>
  ) : text;
}

/** The round arrow on a card: the way in to Book. */
function SalonArrow({ colour, off = false }: { colour: string; off?: boolean }) {
  return (
    <View style={[styles.arrow, { borderColor: colour }, off && styles.arrowOff]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Text style={[styles.arrowText, { color: colour }]}>→</Text>
    </View>
  );
}

function SalonCard({ item, tone, colours }: { item: SalonServiceItem; tone: SalonTone; colours: SalonColours }) {
  return (
    <TouchableOpacity
      onPress={item.onBook}
      disabled={!item.onBook}
      activeOpacity={0.85}
      accessibilityRole={item.onBook ? "button" : undefined}
      accessibilityLabel={item.onBook ? item.bookLabel : `${item.name}, ${item.meta}`}
      style={[styles.card, { backgroundColor: colours.card, borderColor: colours.rule }]}
    >
      <View style={styles.cardWords}>
        {item.tag ? (
          <View style={[styles.tag, { backgroundColor: tone.tag }]}>
            <Text style={[styles.tagText, { color: tone.tagInk }]} numberOfLines={1}>{item.tag}</Text>
          </View>
        ) : <View />}
        <View>
          <Text style={[styles.cardName, { color: colours.ink }]} numberOfLines={3}>{item.name}</Text>
          <Text style={[styles.cardMeta, { color: colours.soft }]} numberOfLines={2}>{item.meta}</Text>
          {item.previouslyBooked ? <PreviouslyBookedTag ink={colours.ink} /> : null}
          {item.note ? <NoteLine note={item.note} colour={colours.soft} /> : null}
        </View>
        <SalonArrow colour={colours.arrow} off={!item.onBook} />
      </View>
      <TouchableOpacity
        activeOpacity={0.92}
        disabled={!item.photo || !item.onOpenPhoto}
        onPress={item.onOpenPhoto}
        accessibilityRole={item.photo ? "imagebutton" : undefined}
        accessibilityLabel={item.photo ? `${item.name} photo` : undefined}
        style={styles.cardPhoto}
      >
        <LinearGradient colors={tone.tint} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
        {item.photo ? <Image source={item.photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={`${item.key}-salon`} /> : null}
      </TouchableOpacity>
    </TouchableOpacity>
  );
}

function SalonRow({ item, colours }: { item: SalonServiceItem; colours: SalonColours }) {
  return (
    <TouchableOpacity
      onPress={item.onBook}
      disabled={!item.onBook}
      activeOpacity={0.7}
      accessibilityRole={item.onBook ? "button" : undefined}
      accessibilityLabel={item.onBook ? item.bookLabel : `${item.name}, ${item.price}`}
      style={[styles.row, { borderBottomColor: colours.bandRule }]}
    >
      <Text style={[styles.star, { color: colours.bandScript }]} accessible={false}>✦</Text>
      <View style={styles.rowWords}>
        <Text style={[styles.rowName, { color: colours.bandInk }]}>{item.name}</Text>
        {item.previouslyBooked ? <PreviouslyBookedTag ink={colours.bandInk} /> : null}
        {item.note ? <NoteLine note={item.note} colour={colours.bandSoft} /> : null}
      </View>
      <Text style={[styles.rowPrice, { color: colours.bandInk }]}>{item.price}</Text>
    </TouchableOpacity>
  );
}

/** The script over the rest of the menu. */
function RestTitle({ colour }: { colour: string }) {
  useTranslation();
  return (
    <Text accessibilityRole="header" style={withScriptRoom([styles.restTitle, { color: colour }])}>
      {tr("discover.page.salonRestOfMenu")}
    </Text>
  );
}

/** The services as the band shows them: three photo cards, each tag and
 *  photo side in its own colour, then the rest as ruled rows. */
export function SalonServices({ items, colours }: { items: readonly SalonServiceItem[]; colours: SalonColours }) {
  const cards = items.slice(0, SALON_CARD_COUNT);
  const rest = items.slice(SALON_CARD_COUNT);
  return (
    <View>
      <View style={styles.cards}>
        {cards.map((item, index) => (
          <SalonCard key={item.key} item={item} tone={colours.tones[index % colours.tones.length]!} colours={colours} />
        ))}
      </View>
      {rest.length > 0 ? (
        <View style={styles.rest}>
          <RestTitle colour={colours.bandScript} />
          {rest.map(item => <SalonRow key={item.key} item={item} colours={colours} />)}
        </View>
      ) : null}
    </View>
  );
}

/** Branding's outline of the services: two blank cards in their colours
 *  (their own photos on the side when Branding has them), then the script
 *  and two blank rows. */
export function SalonServicesOutline({ photos, colours }: { photos: readonly (string | null)[]; colours: SalonColours }) {
  return (
    <View>
      <View style={styles.cards}>
        {[0, 1].map(index => {
          const tone = colours.tones[index]!;
          const photo = photos[index] ?? null;
          return (
            <View key={`outline-${index}`} testID="salon-outline-card" style={[styles.card, styles.cardOutline, { backgroundColor: colours.card, borderColor: colours.rule }]}>
              <View style={styles.cardWords}>
                <View style={[styles.tag, styles.tagBlank, { backgroundColor: tone.tag }]} />
                <View>
                  <View style={[styles.bar70, { backgroundColor: withAlpha(colours.ink, 0.28) }]} />
                  <View style={[styles.bar40, { backgroundColor: withAlpha(colours.ink, 0.14) }]} />
                </View>
                <SalonArrow colour={colours.arrow} />
              </View>
              <View style={[styles.cardPhoto, styles.cardPhotoOutline]}>
                <LinearGradient colors={tone.tint} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
                {photo ? <Image source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={`${photo}-salon`} /> : null}
              </View>
            </View>
          );
        })}
      </View>
      <View style={styles.rest}>
        <RestTitle colour={colours.bandScript} />
        {[0, 1].map(index => (
          <View key={`row-${index}`} style={[styles.row, { borderBottomColor: colours.bandRule }]}>
            <Text style={[styles.star, { color: colours.bandScript }]}>✦</Text>
            <View style={[styles.rowWords, styles.bar60, { backgroundColor: withAlpha(colours.bandInk, 0.22) }]} />
            <View style={[styles.bar20, { backgroundColor: withAlpha(colours.bandInk, 0.22) }]} />
          </View>
        ))}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// The foot: "See you soon", the hours and Find me, and Book across it.

export interface SalonFootWay {
  key: string;
  text: string;
  label: string;
  onPress?: (() => void) | undefined;
}

export function SalonFoot({ hours, ways, hoursTitle, contactTitle, onBook, colours }: {
  hours: readonly OpeningHoursRun[];
  /** The area first, then their handles and a message here in the app. */
  ways: readonly SalonFootWay[];
  /** Their own names for the two columns, if they gave them. */
  hoursTitle: string | null;
  contactTitle: string | null;
  /** Left out on a link-only page, and then there's no button. */
  onBook?: (() => void) | undefined;
  colours: SalonColours;
}) {
  useTranslation();
  const label = (section: PageSectionKey, own: string | null) => (
    <Text accessibilityRole="header" style={[styles.footLabel, { color: colours.footLabel }]}>{own ?? SALON_TITLES[section] ?? ""}</Text>
  );
  return (
    <View testID="salon-foot" style={[styles.foot, { backgroundColor: colours.foot }]}>
      <Text style={withScriptRoom([styles.footScript])}>{tr("discover.page.salonSeeYouSoon")}</Text>
      <View style={styles.footColumns}>
        {hours.length > 0 ? (
          <View style={styles.footColumn}>
            {label("hours", hoursTitle)}
            {hours.map(run => (
              <Text key={run.label} style={[styles.footLine, { color: colours.footInk }]}>
                {`${run.label}  `}
                <Text style={{ color: colours.footSoft }}>{run.isOpen && run.hours ? run.hours : tr("discover.profile.closed")}</Text>
              </Text>
            ))}
          </View>
        ) : null}
        <View style={styles.footColumn}>
          {label("contact", contactTitle)}
          {ways.map(way => {
            const body = <Text style={[styles.footLine, { color: colours.footInk }]}>{way.text}</Text>;
            return way.onPress ? (
              <TouchableOpacity key={way.key} onPress={way.onPress} activeOpacity={0.7} hitSlop={{ top: 6, bottom: 6 }} accessibilityRole="link" accessibilityLabel={`${way.label}: ${way.text}`}>
                {body}
              </TouchableOpacity>
            ) : <View key={way.key}>{body}</View>;
          })}
        </View>
      </View>
      {onBook ? (
        <TouchableOpacity
          onPress={onBook}
          activeOpacity={0.85}
          accessibilityRole="button"
          accessibilityLabel={tr("discover.page.bookNowGoToServices")}
          style={[styles.footBook, { backgroundColor: colours.footButton }]}
        >
          <Text style={[styles.footBookText, { color: colours.footButtonInk }]}>{tr("maintenance.countdown.bookNow")}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingBottom: 8 },
  bar: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 20, paddingBottom: 14 },
  barName: { flexShrink: 1, minWidth: 0 },
  barNameRow: { flexDirection: "row", alignItems: "center", gap: 6 },
  barNameText: { flexShrink: 1, fontFamily: SALON_REGULAR, fontSize: 15, lineHeight: 20 },
  barKicker: { fontFamily: SALON_REGULAR, fontSize: 9, lineHeight: 13, letterSpacing: 2.7, marginTop: 2 },
  barBook: { minHeight: 44, minWidth: 44, paddingHorizontal: 20, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  barBookText: { fontFamily: SALON_REGULAR, fontSize: 13, lineHeight: 18 },
  photo: { marginHorizontal: PHOTO_INSET, borderRadius: 4, overflow: "hidden" },
  trade: { position: "absolute", left: -10 },
  script: { position: "absolute", right: 16, left: 24, alignItems: "flex-end", transform: [{ rotate: "-8deg" }] },
  scriptText: { fontFamily: SALON_SCRIPT, color: "#FFFFFF", textAlign: "right" },
  words: { paddingHorizontal: 20, paddingTop: 28 },
  phrase: { fontFamily: SALON_LIGHT, fontSize: 40, lineHeight: 44, letterSpacing: -0.4 },
  place: { fontFamily: SALON_LIGHT, fontSize: 13, lineHeight: 20, marginTop: 12 },
  details: { marginTop: 18, alignItems: "center" },
  label: { fontFamily: SALON_REGULAR, fontSize: 11, lineHeight: 16, letterSpacing: 2, marginBottom: 14 },
  policies: { gap: 10 },
  policyLine: { fontFamily: SALON_LIGHT, fontSize: 14, lineHeight: 21 },
  policyLabel: { fontFamily: SALON_MEDIUM },
  policyNote: { fontFamily: SALON_LIGHT, fontSize: 13, lineHeight: 19, marginTop: 2 },
  cards: { gap: 10 },
  card: { flexDirection: "row", minHeight: 190, borderWidth: 1, borderRadius: 4, overflow: "hidden" },
  cardOutline: { minHeight: 150 },
  cardWords: { flex: 1, minWidth: 0, padding: 14, gap: 10, justifyContent: "space-between", alignItems: "flex-start" },
  tag: { alignSelf: "flex-start", maxWidth: "100%", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  tagBlank: { width: 64, height: 18 },
  tagText: { fontFamily: SALON_REGULAR, fontSize: 11, lineHeight: 15 },
  cardName: { fontFamily: SALON_REGULAR, fontSize: 20, lineHeight: 23 },
  cardMeta: { fontFamily: SALON_LIGHT, fontSize: 12, lineHeight: 17, marginTop: 6 },
  arrow: { width: 32, height: 32, borderRadius: 16, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  arrowOff: { opacity: 0.35 },
  arrowText: { fontFamily: SALON_LIGHT, fontSize: 16, lineHeight: 20, marginTop: -2 },
  cardPhoto: { width: 150, alignSelf: "stretch", overflow: "hidden" },
  cardPhotoOutline: { width: 120 },
  note: { fontFamily: SALON_REGULAR, fontSize: 12, lineHeight: 17, marginTop: 6 },
  noteLink: { textDecorationLine: "underline" },
  noteTouch: { alignSelf: "flex-start" },
  rest: { marginTop: 44 },
  restTitle: { fontFamily: SALON_SCRIPT, fontSize: 50, lineHeight: 66, marginBottom: 4 },
  row: { flexDirection: "row", alignItems: "center", gap: 12, minHeight: 44, paddingVertical: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  star: { fontSize: 12, lineHeight: 16 },
  rowWords: { flex: 1, minWidth: 0 },
  rowName: { fontFamily: SALON_LIGHT, fontSize: 19, lineHeight: 25 },
  rowPrice: { fontFamily: SALON_LIGHT, fontSize: 14, lineHeight: 20 },
  bar70: { width: "70%", height: 10, borderRadius: 5 },
  bar40: { width: "40%", height: 8, borderRadius: 4, marginTop: 8 },
  bar60: { height: 10, borderRadius: 5, maxWidth: "60%" },
  bar20: { width: 34, height: 10, borderRadius: 5 },
  foot: { marginHorizontal: -20, marginTop: 24, paddingHorizontal: 20, paddingTop: 36, paddingBottom: 44 },
  footScript: { fontFamily: SALON_SCRIPT, fontSize: 50, lineHeight: 66, color: "#FFFFFF" },
  footColumns: { flexDirection: "row", gap: 16, marginTop: 18 },
  footColumn: { flex: 1, minWidth: 0, gap: 2 },
  footLabel: { fontFamily: SALON_REGULAR, fontSize: 12, lineHeight: 19, marginBottom: 4 },
  footLine: { fontFamily: SALON_LIGHT, fontSize: 12, lineHeight: 19 },
  footBook: { marginTop: 26, minHeight: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", paddingHorizontal: 20 },
  footBookText: { fontFamily: SALON_REGULAR, fontSize: 14, lineHeight: 20 },
});
