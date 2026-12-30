// src/features/providers/heroes/SalonHero.tsx
//
// What's left of the Salon page style (owner, 2026-12-30, round eight: the
// second Salon on the canvas "Page styles: round eight", after an editorial
// hair-studio site) after the owner removed the style the same day and kept
// its services for Custom as Tagged Cards (serviceLayout 'salonCards'): on a
// nude band the page's width (their Card colour when they make their own),
// the first three as outlined cards with a coloured tag in the reference's
// nude, taupe or copper, the name, the length and price, a round arrow and
// the photo filling the right; the rest as ruled rows under "The rest of the
// menu" in Mrs Saint Delafield. A tap anywhere on one books it.

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { Image, type ImageProps } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { tr, useTranslation } from "../../../i18n";
import { PreviouslyBookedTag } from "../page/PreviouslyBookedTag";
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
  ink: string;
  soft: string;
  /** Fine rules and the cards' outlines. */
  rule: string;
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
  tones: readonly [SalonTone, SalonTone, SalonTone];
}

/** The words on a tag: black or white, whichever reads better (always 4.5:1 or more). */
function tagInkOn(tag: string): string {
  return contrastRatio("#FFFFFF", tag) >= contrastRatio("#000000", tag) ? "#FFFFFF" : "#000000";
}

function tone(tag: string): SalonTone {
  return { tag, tagInk: tagInkOn(tag), tint: [blend(tag, "#FFFFFF", 0.15), blend(tag, "#000000", 0.3)] };
}

/** The three cards' tags and photo sides from their colour, as the
 *  reference's nude, taupe and copper were from its red: a pale tint, a deep
 *  shade and their colour itself. */
function tonesFrom(theirs: string): readonly [SalonTone, SalonTone, SalonTone] {
  const dark = isDarkColor(theirs);
  let pale = blend(theirs, "#FFFFFF", 0.75);
  if (contrastRatio(pale, theirs) < 1.2) pale = blend(theirs, "#000000", 0.15);
  const deep = dark ? blend(theirs, "#FFFFFF", 0.4) : blend(theirs, "#000000", 0.45);
  return [tone(pale), tone(deep), tone(theirs)];
}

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

/** Tagged Cards' colours from their colour, the page's and, when they make
 *  their own colours, their Card colour for the band. */
export function salonColours(accent: string, page: string, cardColour?: string | null): SalonColours {
  const ground = HEX.test(page) ? page : SALON_WHITE;
  const theirs = HEX.test(accent) ? accent : SALON_RED;
  const dark = isDarkColor(ground);
  const onPage = inkOn(ground);
  const band = cardColour && HEX.test(cardColour) ? cardColour : dark ? blend(ground, "#FFFFFF", 0.07) : blend(ground, "#EFD9CC", 0.55);
  const onBand = inkOn(band);
  return {
    ink: onPage.ink,
    soft: onPage.soft,
    rule: onPage.rule,
    band,
    bandInk: onBand.ink,
    bandSoft: onBand.soft,
    bandRule: onBand.rule,
    bandScript: accentOnSheet(theirs, band, 3),
    card: ground,
    arrow: cardColour && HEX.test(cardColour) ? accentOnSheet(theirs, ground, 3) : onPage.ink,
    tones: tonesFrom(theirs),
  };
}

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

const styles = StyleSheet.create({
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
});
