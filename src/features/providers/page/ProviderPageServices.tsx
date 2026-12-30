import React, { useEffect, useMemo, useState } from "react";
import { glamColour, glamPanelInk } from "../heroes/GlamHero";
import { SPINE_FONT, SpineLine, spineColours } from "../heroes/SpineHero";
import { bentoColours } from "../heroes/BentoHero";
import { arcOnAccent } from "../heroes/ArcHero";
import { BlurCircle, blurRed } from "../heroes/BlurHero";
import { SignpostLine, signpostColours } from "../heroes/SignpostHero";
import { COCOA_CREAM, COCOA_CREAM_INK } from "../heroes/CocoaHero";

import { TONAL_LABEL, TONAL_RADIUS, TONAL_WORD, TonalDots, tonalCategoryWord, tonalColours } from "../heroes/TonalHero";
import { reelColours } from "../heroes/ReelHero";
import { afterglowColours } from "../heroes/AfterglowHero";
import { PARLOUR_BODY, PARLOUR_ITALIC, ParlourRadio, parlourColours } from "../heroes/ParlourHero";
import { SalonServices, salonColours, type SalonServiceItem, type SalonServiceNote } from "../heroes/SalonHero";
import { TEAHOUSE_BODY, TEAHOUSE_BODY_MEDIUM, TEAHOUSE_MEDIUM, teahouseColours } from "../heroes/TeahouseHero";
import { LINEN_PHOTO_RATIO, LINEN_SANS, LINEN_SANS_MEDIUM, LINEN_SERIF, LINEN_SIDE_ROOM, LinenCarousel, linenColours, PHOTO_WHEEL_SIDE_ROOM } from "../heroes/LinenHero";
import { BILLBOARD_PLAIN, BILLBOARD_SCRIPT, BillboardTabs, billboardCapsStep, billboardColours, billboardPosterTitle } from "../heroes/BillboardHero";
import { PINSTRIPE_CAPS, PINSTRIPE_ITALIC, PINSTRIPE_MEDIUM } from "../heroes/PinstripeHero";
import { TornPaper, ZINE_BODY, ZINE_HEAVY, ZINE_PAPER, zineColours } from "../heroes/ZineHero";
import { afterglowLower } from "../heroes/afterglowType";
import { GLAZE_ITALIC, GLAZE_LIGHT, GLAZE_REGULAR, GlazeDots, GlazePill, GlazeTabs, glazeColours } from "../heroes/GlazeHero";
import { MAISON_SANS, MAISON_SERIF, MaisonCategoryCards, maisonColours, maisonFace, type MaisonCategory } from "../heroes/MaisonHero";
import { ChromeSheen } from "../heroes/ChromeText";
import { withScriptRoom } from "../heroes/scriptRoom";
import { brandBoardFace } from "../heroes/BrandBoardHero";
import { resolveProviderNameLineHeight } from "../../../constants/providerFonts";
import { dollSheen } from "../heroes/DollHero";
import { VelvetSheen, velvetMetalInk } from "../heroes/VelvetHero";
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { Image } from "expo-image";
import { BlurView } from "expo-blur";
import { backdropRowSplit } from "../heroes/BackdropHero";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Feather, Ionicons } from "@expo/vector-icons";

import CategoryTabItem from "../CategoryTabPill";
import { MULTI_SERVICE_BOOKING_ENABLED } from "../../../constants/featureFlags";
import { PAGE_SECTION_TITLES, menuNumber } from "../../../constants/pageStyles";
import { accentOnSheet, blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import type { MyWaitlistPlace } from "../../../services/databaseService";
import { placeInLineLabel } from "../../bookings/waitlist";
import { capsuleTones } from "../heroes/CapsuleHero";
import { blushServiceInk, blushServiceSurface } from "../heroes/BlushHero";
import { plushServiceInk, plushServiceSurface } from "../heroes/PlushHero";
import { MOSAIC_INITIALS_STYLE, mosaicInitials } from "../heroes/MosaicHero";
import { bookByRole, boxesServices, capsuleServiceSurface, framesOwnSections, GlossShine, InsertCardFrame, inkRowBookWord, insertCardTilt, isSolidHex, onAccentInk, RAW_MONO, readableInk } from "../ProfilePageStyle";
import { OutlineNumber } from "../heroes/SteppedRail";
import { OS_CHROME, OS_FRAME, OS_INK } from "../heroes/DesktopHero";
import type { ProviderProfileData, ProviderProfileService } from "../profileTypes";
import type { ProviderPagePalette } from "./providerPagePalette";
import { DECK_PHOTO_RATIO, DECK_SIDE_ROOM, ServiceDeck } from "./ServiceDeck";
import { BOARD, LetterBoard } from "./LetterBoard";
import { tr } from '../../../i18n';
import { PreviouslyBookedTag } from './PreviouslyBookedTag';
import { useTranslation } from '../../../i18n';

/** Cocoa's round photo in its cream ring, and the photo inside the ring. */
const COCOA_ROUND = { width: 72, height: 72, borderRadius: 36 };
const COCOA_ROUND_PHOTO = { width: 66, height: 66, borderRadius: 33 };

type ServiceData = ProviderProfileService;

// Most dots the 60px pill ever shows, however many images the service has.
const MAX_PILL_DOTS = 3;

/** Posy's service tiles: the gap between the two and the padding inside each. */
const SERVICE_TILE_GAP = 10;
/** The gap between Arc's three plan cards. */
const ARC_PLAN_GAP = 6;
// Arc's three plan cards come closer to the page's edges than other lists,
// so each is a little wider (owner, 2026-12-11: "a bit bigger", "just wider
// not taller", three across with less edge).
export const ARC_LIST_SIDE_PADDING = 10;
const SERVICE_TILE_PADDING = 8;
/** The padding inside a usual service card (styles.serviceItem). */
const SERVICE_CARD_PADDING = 15;
/** The list's own side padding (styles.categoryServicesContainer). The list's
 *  measured width includes it, so the cards get that width less this twice. */
const SERVICE_LIST_SIDE_PADDING = 20;
/** The most Linen's photos reach past the list into the page's sides: to the
 *  phone's edge, never across a wide web page. */
const LINEN_CAROUSEL_MOST_BLEED = 48;
/** Room for a card's own border (at most 1.5pt a side) so the photo never
 *  runs under the card's rounded, clipped edge. */
const SERVICE_CARD_BORDER_ROOM = 4;
/** Narrower than this (a 360 or 375pt phone), a row of photo, words and Book
 *  squeezed the words until "Classics" broke in two: the row gets the list's
 *  side room and smaller gaps instead. */
const NARROW_SCREEN = 385;
/** Table and Letter Board fit four columns, so any phone gives them that room. */
const NARROW_COLUMNS_SCREEN = 430;
/** Storefront: the soft frame round each service's arched photo. */
const SERVICE_ARCH_FRAME = 7;

// 60px circle pill for multi-image services — tap opens modal, swipe pages through images
const MultiImagePill: React.FC<{
  images: any[];
  onPress: (images: any[], index: number) => void;
  imageStyle: any;
  containerStyle: any;
  /** Drops the gap the pill keeps on its right (a tile's photo sits on its own line). */
  noGap?: boolean;
  /** A narrow phone: the same smaller gap as a single photo's. */
  narrow?: boolean;
}> = React.memo(({ images, onPress, imageStyle, containerStyle, noGap, narrow }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  const w = imageStyle.width ?? 60;

  // The pill is only 60px wide, so a dot per image turns into an unreadable
  // smear the moment a service has more than a handful of photos. Show a
  // three-dot window that slides with the active image instead — it still
  // says "there's more this way" without pretending to be a countable index.
  const dotWindow = useMemo(() => {
    const total = images.length;
    if (total <= MAX_PILL_DOTS) {
      return Array.from({ length: total }, (_, i) => i);
    }
    const start = Math.min(
      Math.max(activeIdx - 1, 0),
      total - MAX_PILL_DOTS,
    );
    return Array.from({ length: MAX_PILL_DOTS }, (_, i) => start + i);
  }, [images.length, activeIdx]);

  return (
    <View style={{ alignItems: "center", marginRight: noGap ? 0 : narrow ? 9 : 15, paddingBottom: noGap ? 10 : 0 }}>
      <View style={containerStyle}>
        <ScrollView
          horizontal
          pagingEnabled
          bounces={false}
          showsHorizontalScrollIndicator={false}
          scrollEventThrottle={16}
          nestedScrollEnabled
          onMomentumScrollEnd={(e) => {
            setActiveIdx(Math.round(e.nativeEvent.contentOffset.x / w));
          }}
          style={{ width: w, height: imageStyle.height ?? 60 }}
        >
          {images.map((img, i) => (
            <TouchableOpacity
              key={i}
              activeOpacity={0.85}
              onPress={() => onPress(images, i)}
            >
              <Image source={img} style={imageStyle} contentFit="cover" transition={0} />
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>
      {images.length > 1 && (
        // On a tile the dots sit in the gap under the photo, not below it, or
        // this card's words drop beneath the next card's (owner, 2026-12-20).
        <View testID="photo-dots" style={[{ flexDirection: "row", gap: 3 }, noGap ? { position: "absolute", bottom: 3 } : { marginTop: 5 }]}>
          {dotWindow.map((i) => (
            <View
              key={i}
              style={{
                width: activeIdx === i ? 10 : 4,
                height: 4,
                borderRadius: 2,
                backgroundColor:
                  activeIdx === i ? "rgba(0,0,0,0.55)" : "rgba(0,0,0,0.2)",
              }}
            />
          ))}
        </View>
      )}
    </View>
  );
});

MultiImagePill.displayName = "MultiImagePill";

/**
 * Tonal: a service's photos, one card-width page each, swiped through
 * sideways with dots on the photo (owner, 2026-12-12). It doesn't bounce, so
 * at the first or last photo the swipe goes on to the next card. A tap opens
 * the photo full screen.
 */
export const TonalPhotoPager: React.FC<{
  images: any[];
  name: string;
  wash: string;
  onOpen: (images: any[], index: number) => void;
}> = React.memo(({ images, name, wash, onOpen }) => {
  const [activeIdx, setActiveIdx] = useState(0);
  // Each page is the photo's own measured width, so a swipe lands square.
  const [width, setWidth] = useState(0);
  return (
    <View style={[styles.tonalPhoto, { backgroundColor: wash }]} onLayout={e => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? <ScrollView
        horizontal
        pagingEnabled
        bounces={false}
        nestedScrollEnabled
        directionalLockEnabled
        showsHorizontalScrollIndicator={false}
        scrollEventThrottle={16}
        onMomentumScrollEnd={e => setActiveIdx(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {images.map((img, i) => (
          <TouchableOpacity
            key={i}
            activeOpacity={0.9}
            onPress={() => onOpen(images, i)}
            accessibilityRole="imagebutton"
            accessibilityLabel={images.length > 1 ? `${name}, ${i + 1} / ${images.length}` : name}
            style={{ width, height: "100%" }}
          >
            <Image source={img} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
          </TouchableOpacity>
        ))}
      </ScrollView> : null}
      {images.length > 1 ? (
        <View style={styles.tonalPhotoDots} pointerEvents="none" importantForAccessibility="no-hide-descendants">
          {images.slice(0, 8).map((_, i) => (
            <View key={i} style={[styles.tonalPhotoDot, i === Math.min(activeIdx, 7) && styles.tonalPhotoDotOn]} />
          ))}
        </View>
      ) : null}
    </View>
  );
});

TonalPhotoPager.displayName = "TonalPhotoPager";

/** A description as its folded two lines show it: without its empty lines,
 *  which would otherwise take a line of the two and leave "Includes" over a
 *  lone "…" (owner, 2026-12-18, "Includes", a blank line, then the list). */
export function foldedDescription(text: string): string {
  return text.replace(/[ \t]*\n(?:[ \t]*\n)+/g, "\n").trim();
}

/** A service description clamped to two lines, with See more only when the
 *  clamp actually cuts something off. A character count can't tell: the card
 *  is narrow, and a line break ends a line however few letters are on it.
 *  Opened, it shows the words as they were written, empty lines and all. */
function ServiceDescription({
  text,
  expanded,
  onToggle,
  textColor,
  linkColor,
  fontStyle,
  textStyle,
  linkStyle,
  centred = false,
}: {
  text: string;
  expanded: boolean;
  onToggle: () => void;
  textColor: string;
  linkColor: string;
  /** Branding → Custom's text font; null keeps the app's. */
  fontStyle?: { fontFamily: string; fontWeight: "400" } | null;
  /** A layout's own lettering for the words (Cocoa's small capitals). */
  textStyle?: StyleProp<TextStyle>;
  /** The same for See more. */
  linkStyle?: StyleProp<TextStyle>;
  centred?: boolean;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const [overflows, setOverflows] = useState(false);
  const folded = foldedDescription(text);
  return (
    <View style={centred && styles.turningDescription}>
      <Text
        style={[styles.serviceDescription, { color: textColor }, fontStyle, textStyle]}
        numberOfLines={expanded ? undefined : 2}
      >
        {expanded ? text : folded}
      </Text>
      {/* Invisible, unclamped copy at the same width, only to count the
          lines the whole description takes. */}
      <Text
        style={[styles.serviceDescription, styles.serviceDescriptionMeasure, fontStyle, textStyle]}
        onTextLayout={(e) => setOverflows(e.nativeEvent.lines.length > 2)}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        pointerEvents="none"
      >
        {folded}
      </Text>
      {(overflows || expanded) && (
        <TouchableOpacity onPress={onToggle} activeOpacity={0.7}>
          <Text style={[styles.seeMoreText, { color: linkColor }, linkStyle, centred && styles.wheelDescription]}>
            {expanded ? tr('discover.profile.seeLess') : tr('discover.profile.seeMore')}
          </Text>
        </TouchableOpacity>
      )}
    </View>
  );
}

// ⚠️ TEMP TESTING FLAG — forces every service into the "fully booked" state
// (disabled "Fully Booked" button + Waitlist button/chip) so both can be
// eyeballed without seeding real booking data. Re-requested by user for
// visual QA on 2026-08-02 — set back to false (or delete this block and its
// three call sites below) when they say testing is done. Search
// DEBUG_FORCE_FULLY_BOOKED to find every use.
const DEBUG_FORCE_FULLY_BOOKED = false;

export interface ProviderPageServicesProps {
  provider: ProviderProfileData;
  palette: ProviderPagePalette;
  /** The cards to draw: the capped list on the page, or the whole category
   *  in the All Services sheet. */
  services: ServiceData[];
  /** The "Show all N services" link under the list, or null for none. */
  showAll: { count: number; onPress: () => void } | null;
  /** Runs Book, Waitlist and add-on taps. Inside the All Services sheet it
   *  closes the sheet first and waits for it to slide away, because React
   *  Native can't reliably open one Modal over another. Photo taps don't go
   *  through it: the viewer is an overlay inside the sheet. */
  runAction?: ((action: () => void) => void) | undefined;
  selectedServiceType: string;
  serviceCountsByType: Record<string, number>;
  onSelectServiceType: (serviceType: string) => void;
  categoryNames: string[];
  selectedCategory: string;
  onSelectCategory: (category: string) => void;
  /** The list's measured width. Held by the screen so the All Services sheet
   *  opens with the page's measurement instead of re-measuring. */
  listWidth: number;
  onListWidth: (width: number) => void;
  expandedServiceIds: Set<string | number>;
  onToggleExpanded: (serviceId: string | number) => void;
  onOpenImages: (images: any[], index: number) => void;
  /** False on the provider's own page and while ownership loads: no booking controls at all. */
  canBook: boolean;
  /** The provider hasn't finished setting up payments, so there's no Book
   *  yet: says booking opens soon in its place. */
  onlineBookingPending?: boolean;
  /** The owner's logo preview. Book always opens the booking sheet, even on a
   *  service that reads Fully Booked, so they can see it as a client does
   *  (user, 2026-12-20). The waitlist button only shows: joining is real. */
  ownerPreview?: boolean;
  takingBookings: boolean;
  /** service.dbId → nothing bookable anywhere in the booking window. */
  serviceFullyBooked: Record<string, boolean>;
  /** service.dbId → has a bookable slot in the next 14 days. */
  serviceNearTermAvailability: Record<string, boolean>;
  onBook: (service: ServiceData) => void;
  selectMode: boolean;
  onToggleSelectMode: () => void;
  selectedServiceIds: Set<string>;
  addOnsBySelectedService: Record<string, { id: string | number; name: string; price: number }[]>;
  onToggleServiceSelected: (service: ServiceData) => void;
  onEditAddOns: (service: ServiceData) => void;
  /** service.dbId → the viewer's place on that service's waitlist. */
  waitlistPlaces: Record<string, MyWaitlistPlace>;
  /** A held waitlist slot opens its ticket and countdown on this page. */
  onOpenHeldPlace: (place: MyWaitlistPlace) => void;
  /** Opens the client's ticket for that waitlist place (Leave is on it). */
  onOpenWaitlistPlace: (place: MyWaitlistPlace) => void;
  onJoinWaitlist: (service: ServiceData) => void;
  /** service.dbId of each treatment the client had at their last visit here
   *  (lastVisitServiceIds): those cards carry "Previously booked". Left out on
   *  the website and the provider's own previews. */
  previouslyBookedServiceIds?: ReadonlySet<string> | undefined;
}

/**
 * A provider's price list: the service-type switch, category tabs, the
 * category's description and the service cards with Book and Waitlist, in
 * their page style. Shared by the profile page, its All Services sheet and
 * the website.
 */
function ProviderPageServicesInner({
  provider,
  palette,
  services,
  showAll,
  runAction = (action) => action(),
  selectedServiceType,
  serviceCountsByType,
  onSelectServiceType,
  categoryNames,
  selectedCategory,
  onSelectCategory,
  listWidth,
  onListWidth,
  expandedServiceIds,
  onToggleExpanded,
  onOpenImages,
  canBook,
  onlineBookingPending = false,
  ownerPreview = false,
  takingBookings,
  serviceFullyBooked,
  serviceNearTermAvailability,
  onBook,
  selectMode,
  onToggleSelectMode,
  selectedServiceIds,
  addOnsBySelectedService,
  onToggleServiceSelected,
  onEditAddOns,
  waitlistPlaces,
  onOpenHeldPlace,
  onOpenWaitlistPlace,
  onJoinWaitlist,
  previouslyBookedServiceIds,
}: ProviderPageServicesProps) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const {
    pageStyle,
    bodyFont,
    OP,
    SV,
    serviceInk,
    adaptiveAccentColor,
    accentFill,
    cardBg,
    cardBlurIntensity,
    cardBlurTint,
    cardHighlightColors,
    serviceSurfaceStyle,
    squareCards,
  } = palette;
  // Make-your-own colours on a page with no content card: every box is the card colour (colourParts).
  const roleCard = palette.sectionPalette.roleCard ?? null;
  // Posy's services sit two across as tiles, the photo on top; Riviera's are
  // one across with a wide photo on top. MultiImagePill pages by a fixed
  // width, so the photo's size comes from the list's measured width rather
  // than a percentage.
  const serviceTiles = pageStyle.serviceLayout === "tiles";
  // Wherever the services sit on something dark (a dark content area like
  // Black or Brown, or a dark band such as Torn Paper's), an unpicked category
  // chip is see-through rather than the pale card, so its light ink still reads.
  const chipBg = !isDarkColor(SV.text) ? "rgba(255,255,255,0.1)" : cardBg;
  // Noir's Book buttons are barely rounded, the word in spaced capitals.
  const squareButtons = pageStyle.buttonShape === "square";
  // Muse: no button, just "Book" underlined in the accent.
  const textLinkButtons = pageStyle.buttonShape === "textLink";
  // Retreat: a round outline in the ink, no fill.
  const outlineButtons = pageStyle.buttonShape === "outline";
  // Muse's services read as a printed menu: no photos, the name, a dotted
  // leader and the price on one line, the length under it.
  const serviceMenu = pageStyle.serviceLayout === "menu";
  // Lookbook: Riviera's wide photo on top, "LOOK 01" over its foot, the name in spaced serif caps.
  const serviceLooks = pageStyle.serviceLayout === "lookTiles";
  // Custom's Card Deck: one card at a time, drawn like Riviera's with the
  // photo on top, two more tilted behind it (owner, 2026-12-13, mockup 8).
  const serviceDeck = pageStyle.serviceLayout === "deck";
  // Linen: one card at a time like the deck, the photos either side leaning
  // away behind it, the name big under the photo, the length and price in a
  // capsule, a glossy pill to book.
  const serviceLinen = pageStyle.serviceLayout === "linenSwipe";
  // Teahouse: rows on the brown panel with no photo, the name over its
  // length, the price on the right in their colour; the price books, and so
  // does the row's name.
  const serviceTeahouse = pageStyle.serviceLayout === "teahouseRows";
  const teahouseRowButtons = pageStyle.buttonShape === "teahouseRow";
  const teahouse = serviceTeahouse || teahouseRowButtons ? teahouseColours(accentFill, OP.bg, roleCard, palette.sectionPalette.themeCard).onPanel : null;
  const linenPillButtons = pageStyle.buttonShape === "linenPill";
  // Salon: the first three as outlined photo cards with coloured tags, the
  // rest as ruled rows under a script; a tap anywhere on one books it. While
  // several are being picked the usual rows show, with their checkboxes.
  const serviceSalon = pageStyle.serviceLayout === "salonCards";
  const salon = serviceSalon ? salonColours(adaptiveAccentColor, OP.bg, roleCard) : null;
  const linen = serviceLinen || linenPillButtons ? linenColours(accentFill, OP.bg) : null;
  // The deck and Linen show one service's card at a time, with its first photo.
  // Custom's Photo Wheel (owner, 2026-12-24): Linen's turning photos in a
  // wheel, the card under it centred and still.
  const serviceWheel = pageStyle.serviceLayout === "photoWheel";
  // Linen's own colours, or for the wheel the frame and dots on any page.
  const turnColours = linen ?? (serviceWheel ? linenColours(accentFill, OP.bg) : null);
  // Linen and the wheel turn their photos above the card (LinenCarousel).
  const turningPhotos = serviceLinen || serviceWheel;
  const oneCardAtATime = serviceDeck || turningPhotos;
  const servicePhotoCards = pageStyle.serviceLayout === "photoCards" || serviceLooks || oneCardAtATime;
  // Raw: no photos, the name in bold caps, the length and price in typewriter type.
  const serviceSpecs = pageStyle.serviceLayout === "specRows";
  // Cover Story: a contents page, the number in a heavy serif instead of a photo.
  const serviceContents = pageStyle.serviceLayout === "contents";
  // Planner: the length on the left like a diary's time, the card with an accent edge.
  const serviceSlots = pageStyle.serviceLayout === "slots";
  // Stepped: a big outlined number, the price in condensed type.
  const serviceSteps = pageStyle.serviceLayout === "stepRows";
  // Desktop: rows in a window, the price in heavy caps.
  const serviceOsRows = pageStyle.serviceLayout === "osRows";
  // Custom's The Works: two across with no photos, "No. 1" over each.
  const serviceWorks = pageStyle.serviceLayout === "works";
  // Letterhead: two across, no photos, the price big on top in a serif.
  const serviceGallery = pageStyle.serviceLayout === "galleryTiles";
  // Haze: two across, no photos, the name in small spaced capitals with its price on the right.
  const serviceHaze = pageStyle.serviceLayout === "hazeMenu";
  // Custom's Cards: each service on a tilted card with a fine inner frame.
  const serviceInsertCards = pageStyle.serviceLayout === "insertCards";
  // Custom's Pills: no photos, each name in a filled pill of the accent.
  const servicePills = pageStyle.serviceLayout === "pillMenu";
  // Poster: the same, the name in bold caps with no pill (owner, 2026-11-29).
  const serviceCapsNames = pageStyle.serviceLayout === "capsMenu";
  // Hibiscus: one row each like the plain list (owner, 2026-11-20: "too big,
  // needs to fit in a row"), with the name in condensed caps and "Book now".
  const serviceSpotlight = pageStyle.serviceLayout === "spotlight";
  // Storefront: two across, each photo standing in a soft arched frame.
  // After Dark draws the same arches as fine outlines (serviceAfterDark).
  const serviceArches = pageStyle.serviceLayout === "archTiles" || pageStyle.serviceLayout === "afterDarkArches";
  // Backdrop: the group tabs as usual, then the chosen group's services in
  // up to four rows of tall cards, each row scrolling sideways (user, 12-04:
  // "should still have individual tabs", "up to 4 rows").
  const serviceBackdrop = pageStyle.serviceLayout === "backdropRows";
  // The rows run on to the page's edge, unless the price list sits in a
  // frame or box (Stepped, Desktop, Velvet, Custom's Tabbed sections): there
  // they stop at the box instead of crossing its line.
  const backdropBleeds = serviceBackdrop && !framesOwnSections(pageStyle) && !boxesServices(pageStyle);
  // Arc: three across like price plans.
  const serviceArc = pageStyle.serviceLayout === "arcPlans";
  // Bulletin: a rounded row outlined in the ink, the price heavy beside Book.
  const serviceBulletin = pageStyle.serviceLayout === "bulletinRows";
  // Blush: no photos, two across, boxes filled and outlined in turn.
  const serviceBlush = pageStyle.serviceLayout === "blushBoxes";
  const blushPillButtons = pageStyle.buttonShape === "blushPill";
  // Plush: rounded pills two across, filled in their colour and outlined in
  // turn, the length and price on one line, a small underlined BOOK.
  const servicePlush = pageStyle.serviceLayout === "plushPills";
  const plushLinkButtons = pageStyle.buttonShape === "plushLink";
  // After Dark: Storefront's arches as fine outlines, the name in serif
  // capitals over its length and price, BOOK over a fine line.
  const serviceAfterDark = pageStyle.serviceLayout === "afterDarkArches";
  // Afterglow: soft raised cards, no photo, the name in chunky lowercase over
  // its length and price, a pill outlined in their colour.
  const serviceAfterglow = pageStyle.serviceLayout === "afterglowCards";
  // Pinstripe: outlined boxes, no photo, the name in spaced serif capitals
  // over its length in italic and the price, a dashed Book pill.
  const servicePinstripe = pageStyle.serviceLayout === "pinstripeRows";
  const pinstripeDashed = pageStyle.buttonShape === "pinstripeDashed";
  // Parlour: rows on the panel as on a form, no photo: a drawn round button,
  // the name over its length in italic, the price on the right over BOOK.
  const serviceParlour = pageStyle.serviceLayout === "parlourRadios";
  const parlourLinkButtons = pageStyle.buttonShape === "parlourLink";
  const parlour = serviceParlour || parlourLinkButtons ? parlourColours(adaptiveAccentColor, OP.bg) : null;
  // Zine: torn paper strips tilting in turn, no photo, the name in heavy
  // capitals over its length and price, a round sticker to book.
  const serviceZine = pageStyle.serviceLayout === "zineStrips";
  // Billboard (musebylove): each service on a white panel under a fine rule, its
  // name in bold, "1 hour @ £130" under it, the whole description, then its
  // photo big and centred; the square Book at the top right.
  const serviceBillboard = pageStyle.serviceLayout === "billboardList";
  const zineStickerButtons = pageStyle.buttonShape === "zineSticker";
  const zine = serviceZine || zineStickerButtons ? zineColours(accentFill, OP.bg) : null;
  const afterglowPillButtons = pageStyle.buttonShape === "afterglowPill";
  const afterglow = serviceAfterglow || afterglowPillButtons ? afterglowColours(adaptiveAccentColor, OP.bg) : null;
  // Zebra: outlined rows on paper, no photo, the name in heavy capitals over
  // its length and price, an arrow at the end.
  const serviceZebra = pageStyle.serviceLayout === "zebraRows";
  // Billboard: the menu's categories as ink pills two across.
  // Billboard's ink tabs and poster grounds: on its page, and wherever its
  // services go (Custom's Posters).
  const billboard = pageStyle.billboardPage || serviceBillboard ? billboardColours(accentFill, OP.bg) : null;
  const zebraArrowButtons = pageStyle.buttonShape === "zebraArrow";
  // Brand board: ruled rows in its outlined tile, the name in their Business
  // Name Font (its own until they pick one), the length and price, and an
  // arrow in their colour to book.
  const serviceBrandRows = pageStyle.serviceLayout === "brandRows";
  const brandArrowButtons = pageStyle.buttonShape === "brandArrow";
  const brandFace = serviceBrandRows ? brandBoardFace(provider.brandFont) : null;
  const brandNameFace = brandFace ? withScriptRoom([styles.serviceNameBrand, { fontFamily: brandFace.family, lineHeight: resolveProviderNameLineHeight(brandFace.key, 19) }]) : null;
  const brandArrowInk = brandArrowButtons ? accentOnSheet(accentFill, OP.bg, 4.5) : null;
  const afterDarkLineButtons = pageStyle.buttonShape === "afterDarkLine";
  // Blur: rows over a fine rule, the name heavy with its price on the right.
  const serviceBlur = pageStyle.serviceLayout === "blurRows";
  // Signpost: each service under a cream pill on a long line, swapping sides.
  const serviceSignpost = pageStyle.serviceLayout === "signposts";
  // Maison: a photo card per category, then rows over fine rules, the name
  // in a light Garamond with its length and price under, a square BOOK.
  const serviceMaison = pageStyle.serviceLayout === "maisonMenu";
  // Tonal: one soft card per service, swiped across, the category as a big
  // lowercase word over the photo and a full-width pill that books it.
  const serviceTonal = pageStyle.serviceLayout === "tonalCards";
  const tonal = serviceTonal && isSolidHex(adaptiveAccentColor) && isSolidHex(OP.bg) ? tonalColours(adaptiveAccentColor, OP.bg, roleCard) : null;
  // Which of Tonal's cards the row has come to rest on, for its dots.
  const [tonalIndex, setTonalIndex] = useState(0);
  // Glaze: small white product cards in one row that swipes, under thin
  // category tabs with degree marks, each with a round + that books it.
  const serviceGlaze = pageStyle.serviceLayout === "glazeRail";
  const glaze = serviceGlaze ? glazeColours(isSolidHex(adaptiveAccentColor) ? adaptiveAccentColor : "#6E1F3F", isSolidHex(OP.bg) ? OP.bg : "#F6DDE3") : null;
  const glazePlusButtons = pageStyle.buttonShape === "glazePlus";
  const [glazeIndex, setGlazeIndex] = useState(0);
  // Custom's Zigzag: one across, a bigger photo that swaps sides row by row,
  // the name and Book in a column beside it (owner, 2026-12-10, mockup 7).
  // Spine: Zigzag's rows hung off a fine line down the middle of the page, the
  // photo half the row, the name in condensed capitals over a rule that
  // reaches the line (round nine, 2026-12-30).
  const serviceSpine = pageStyle.serviceLayout === "spineRows";
  const spine = serviceSpine
    ? spineColours(isSolidHex(adaptiveAccentColor) ? adaptiveAccentColor : "#84596A", isSolidHex(OP.bg) ? OP.bg : "#F4EDEF")
    : null;
  const serviceZigzag = pageStyle.serviceLayout === "zigzag" || serviceSpine;
  // Custom's Table: no photos, Service / Time / Price headings once over the
  // list, then each service a line in those columns (owner, 2026-12-10, mockup 9).
  const serviceTable = pageStyle.serviceLayout === "priceTable";
  // Custom's Letter Board: no photos, each service a line of white condensed
  // capitals on a black board in a wooden frame (owner, 2026-12-13, mockup 10).
  // Its lines keep Table's columns, without the headings.
  const serviceBoard = pageStyle.serviceLayout === "letterBoard";
  const serviceColumns = serviceTable || serviceBoard;
  // The Book link in the accent, moved until it reads on the black board.
  const boardBook = isSolidHex(adaptiveAccentColor) ? accentOnSheet(adaptiveAccentColor, BOARD.felt, 4.5) : BOARD.heading;
  // Which card the deck is showing, for the category it was turned in: a new
  // category starts again at its first card.
  const [deckTurn, setDeckTurn] = useState({ category: selectedCategory, index: 0 });
  const deckIndex = deckTurn.category === selectedCategory ? Math.min(deckTurn.index, Math.max(0, services.length - 1)) : 0;
  // The photos either side of the deck's top card, loaded before they're
  // turned to, so a card never arrives with its photo still blank.
  // Linen draws two each way as they turn, so it loads those too.
  const deckNeighbourPhotos = oneCardAtATime && services.length > 1
    ? (turningPhotos ? [1, -1, 2, -2] : [1, -1])
        .map(step => services[(((deckIndex + step) % services.length) + services.length) % services.length])
        .map(service => photoUri(service?.images?.[0] ?? service?.image))
        .filter((uri): uri is string => uri !== null)
        .join("\n")
    : "";
  // Linen's turning photos: each service's first, in the list's order.
  const linenCarouselPhotos = useMemo(
    () => (turningPhotos ? services.map(service => ({ source: service.images?.[0] ?? service.image ?? null, name: service.name })) : []),
    [turningPhotos, services],
  );
  useEffect(() => {
    if (deckNeighbourPhotos) Image.prefetch(deckNeighbourPhotos.split("\n"), "memory-disk").catch(() => {});
  }, [deckNeighbourPhotos]);
  const signpost = signpostColours(adaptiveAccentColor, OP.bg);
  // Mosaic: two across, numbered over a tall square-cornered photo, the name
  // in capitals, the price and length beside a small outlined BOOK.
  const serviceMosaic = pageStyle.serviceLayout === "mosaicTiles";
  // Cocoa: a round photo in a cream ring, swapping sides, the words on its side.
  const serviceCocoa = pageStyle.serviceLayout === "cocoaRounds";
  const serviceTwoUp = serviceTiles || serviceArches || serviceWorks || serviceBackdrop || serviceGallery || serviceHaze || serviceArc || serviceMosaic || serviceBlush || servicePlush;
  // Collage: no photos, each service a rounded box in their accent (owner,
  // 12-01: "should match them, not just stay black"), the name in heavy caps,
  // a square Book in the ink that reads on the box.
  const serviceInkRows = pageStyle.serviceLayout === "inkRows";
  // Statement: no photos, the name in heavy caps over its length and price,
  // a thick ink rule over each row and under the last.
  const serviceStatement = pageStyle.serviceLayout === "statementRows";
  // Reel: no photos, the name in heavy caps over its length and price, a
  // fine rule under each row, an outlined pill of their colour to book.
  const serviceReel = pageStyle.serviceLayout === "reelRows";
  const reelPillButtons = pageStyle.buttonShape === "reelPill";
  const reel = serviceReel || reelPillButtons ? reelColours(adaptiveAccentColor, OP.bg) : null;
  // Glam: no photos, each service in a box outlined in the ink.
  const serviceGlam = pageStyle.serviceLayout === "glamRows";
  // Glam's service boxes are drawn like its policy capsules, rounded in their
  // colour, so Card Shape's Square leaves them as the capsules (owner, 2026-12-13).
  const glamCapsuleBoxes = serviceGlam && pageStyle.policies === "glamCapsules";
  // Bento: each service in full in its own rounded outlined tile.
  const serviceBento = pageStyle.serviceLayout === "bentoMenu";
  // Spotlight: no photos, the name in a serif, the price in italic in the accent.
  const serviceSatin = pageStyle.serviceLayout === "satinMenu";
  // Moodboard: no photos; the name in a serif and the price in light type, a
  // hairline under. No service-type tag (owner, 2026-11-24).
  const serviceTagged = pageStyle.serviceLayout === "taggedRows";
  // The chosen group's services, every one (not the collapsed few), split
  // into Backdrop's rows.
  const backdropRows = useMemo(
    () => (serviceBackdrop ? backdropRowSplit((provider.categoriesByType[selectedServiceType] ?? provider.categories)[selectedCategory] ?? services) : []),
    [serviceBackdrop, provider.categoriesByType, provider.categories, selectedServiceType, selectedCategory, services],
  );
  const serviceNoPhoto = serviceTeahouse || serviceMenu || servicePills || serviceCapsNames || serviceTagged || serviceSpecs || serviceContents || serviceSlots || serviceSteps || serviceOsRows || serviceWorks || serviceInkRows || serviceStatement || serviceReel || serviceGlam || serviceSatin || serviceGallery || serviceHaze || serviceBento || serviceArc || serviceBlur || serviceMaison || serviceBlush || servicePlush || serviceZebra || serviceAfterglow || servicePinstripe || serviceZine || serviceParlour || serviceTonal || serviceGlaze || serviceBulletin || serviceSignpost || serviceColumns || serviceBillboard || serviceBrandRows;
  const serviceStacked = serviceTwoUp || servicePhotoCards;
  // Maison's category cards: each category's count and its first service photo.
  const maisonCategories = useMemo((): MaisonCategory[] => {
    if (!serviceMaison) return [];
    const groups = provider.categoriesByType[selectedServiceType] ?? provider.categories;
    return categoryNames.map(name => {
      const list = groups[name] ?? [];
      const pictured = list.find(service => (service.images?.length ?? 0) > 0 || !!service.image);
      return { name, count: list.length, image: pictured ? (pictured.images?.[0] ?? pictured.image) : null };
    });
  }, [serviceMaison, provider.categoriesByType, provider.categories, selectedServiceType, categoryNames]);
  // Hibiscus: "Book now" then a small arrow in a circle. Storefront: a small square outline in spaced caps.
  const arrowPillButtons = pageStyle.buttonShape === "arrowPill";
  const shopBoxButtons = pageStyle.buttonShape === "shopBox";
  // Neon: a round outline in the accent, spaced caps, glowing on a dark page.
  const glowPillButtons = pageStyle.buttonShape === "glowPill";
  const glowDark = isDarkColor(OP.bg);
  const sheetAccent = accentOnSheet(adaptiveAccentColor, OP.bg);
  // Spotlight's price, in the accent straight on the satin: moved until it
  // reads there at 4.5:1, since it's a line of text, not a heading. Drawn
  // raw, a brown accent on a red satin (Terracotta) was about 2:1 (user,
  // 2026-12-04: "price in brown fonts in red background isn't visible").
  const satinPriceColour = isSolidHex(adaptiveAccentColor) && isSolidHex(OP.bg) ? accentOnSheet(adaptiveAccentColor, OP.bg, 4.5) : adaptiveAccentColor;
  const glowLine = glowDark ? sheetAccent : adaptiveAccentColor;
  // Capsule: a full pill in the page's ink, the word in lowercase; each
  // service a capsule, taking turns in the accent's tint and their card colour.
  const darkPillButtons = pageStyle.buttonShape === "darkPill";
  // Statement: a full pill in the page's ink, "Book" as written, in the page's colour.
  // Bulletin's Book is the same ink pill as Statement's.
  const inkPillButtons = pageStyle.buttonShape === "inkPill" || pageStyle.buttonShape === "bulletinPill";
  // Glam: a filled box in the accent with softly rounded corners.
  const softBoxButtons = pageStyle.buttonShape === "softBox";
  const bentoBlockButtons = pageStyle.buttonShape === "bentoBlock";
  const arcPillButtons = pageStyle.buttonShape === "arcPill";
  // Blur: the word "book" circled by hand in their colour.
  const blurCircleButtons = pageStyle.buttonShape === "blurCircle";
  // Signpost: a cream pill, the word in heavy type.
  const signpostPillButtons = pageStyle.buttonShape === "signpostPill";
  // Maison: a small square outline in the ink, BOOK in spaced capitals.
  // Spine's Book is the same square box.
  const maisonBoxButtons = pageStyle.buttonShape === "maisonBox" || pageStyle.buttonShape === "spineBox";
  // Tonal: an outlined pill the width of the card, "BOOK {SERVICE} · £{PRICE}".
  const tonalPillButtons = pageStyle.buttonShape === "tonalPill";
  // Mosaic: a small square outline in the ink, BOOK in heavy spaced capitals.
  const mosaicBoxButtons = pageStyle.buttonShape === "mosaicBox";
  const cocoaTabButtons = pageStyle.buttonShape === "cocoaTab";
  const bento = bentoColours(accentFill, OP.bg);
  // Haze: a thin full pill in the page's ink, the word in small spaced capitals.
  const hazePillButtons = pageStyle.buttonShape === "hazePill";
  const capsuleServices = pageStyle.cards === "capsule";
  // What each service's card is filled with, when it's a solid colour: the
  // style's card (Collage's accent box, Planner's white slot, Riviera's
  // strip card), or Capsule's turn between two tones. Null when the card is
  // see-through, so what's in it reads on the page (SV).
  const serviceFill = useMemo(() => {
    // A style's surface with no fill of its own, or no surface at all, shows
    // the card colour, drawn nearly solid (Velvet's white cards on the Brown page).
    const surface = serviceSurfaceStyle?.backgroundColor ?? OP.card;
    const tones = capsuleServices ? capsuleTones(adaptiveAccentColor, OP.bg, OP.card) : null;
    return (index: number): string | null => {
      // Zine: every strip is the same pale paper, whatever the page.
      if (serviceZine) return ZINE_PAPER;
      // Blush: the filled boxes carry their colour; the outlined ones are see-through.
      if (serviceBlush) {
        const box = blushServiceSurface(adaptiveAccentColor, OP.bg, index);
        return box.borderWidth === 0 ? box.backgroundColor : null;
      }
      // Plush: a filled pill carries their colour; an outlined one is see-through.
      if (servicePlush) {
        const pill = plushServiceSurface(adaptiveAccentColor, OP.bg, index);
        return pill.backgroundColor === pill.borderColor ? pill.backgroundColor : null;
      }
      return tones ? tones[index % 2]! : isSolidHex(surface) ? surface : null;
    };
  }, [serviceSurfaceStyle, capsuleServices, serviceBlush, servicePlush, serviceZine, adaptiveAccentColor, OP.bg, OP.card]);
  // The ink for what's drawn on a service's card: the ink that reads on its
  // fill (a pale card on the Brown page read light-on-light before), or the
  // list's own ink when the card is see-through.
  const serviceInkFor = useMemo(() => {
    const byFill = new Map<string, typeof SV>();
    return (index: number): typeof SV => {
      // Letter Board: every line in the board's own white letters.
      if (serviceBoard) return { ...SV, text: BOARD.letters, sub: BOARD.sub, border: BOARD.sub, sep: BOARD.sub };
      // Blush: white on a filled box, their colour in an outlined one.
      if (serviceBlush) {
        const blush = blushServiceInk(adaptiveAccentColor, OP.bg, index);
        return { ...SV, text: blush.text, sub: blush.sub, border: blush.pill, sep: blush.sub };
      }
      // Plush: dark words on a filled pill, the page's ink in an outlined one.
      if (servicePlush) {
        const plush = plushServiceInk(adaptiveAccentColor, OP.bg, index, SV.text);
        return { ...SV, text: plush.text, sub: plush.sub, border: plush.text, sep: plush.sub };
      }
      const fill = serviceFill(index);
      if (!fill) return SV;
      const cached = byFill.get(fill);
      if (cached) return cached;
      const ink = readableInk(fill);
      const made = { ...SV, text: ink.text, sub: ink.sub, border: ink.border, sep: ink.separator };
      byFill.set(fill, made);
      return made;
    };
  }, [serviceFill, SV, serviceBoard, serviceBlush, servicePlush, adaptiveAccentColor, OP.bg]);
  // Moodboard: a fine outline pill in the ink, thin spaced caps.
  const captionPillButtons = pageStyle.buttonShape === "captionPill";
  // Chrome Doll: a chrome pill in the accent, rimmed in silver.
  const dollButtons = pageStyle.buttonShape === "dollPill";
  // Stepped: a solid block in the page's ink, the word in the page's colour.
  const blockButtons = pageStyle.buttonShape === "block";
  // Desktop: a small chrome pill with a dark outline.
  const osButtons = pageStyle.buttonShape === "osPill";
  // Velvet: a pill of brushed metal from the accent.
  const metalButtons = pageStyle.buttonShape === "metalPill";
  // Custom's The Works: no fill, the word in an italic serif between two rules.
  const visitButtons = pageStyle.buttonShape === "visit";
  // Stepped and Desktop: the list sits in its rail's column or its window,
  // which already keeps it off the page's edge, so its own side padding goes.
  // (Parlour: its panel is their side room.)
  const flush = framesOwnSections(pageStyle) || serviceParlour ? styles.railFlush : null;
  const { width: screenWidth } = useWindowDimensions();
  const narrowRows = screenWidth < NARROW_SCREEN && !serviceStacked && !serviceZigzag && !serviceCocoa && !serviceColumns && !serviceGlaze;
  // Words on a shape filled with their colour, which is filled as picked.
  const pillInk = onAccentInk(accentFill).text;
  // The width the cards actually get: inside the list's side padding.
  const cardsWidth = listWidth > 0 ? listWidth - (serviceArc ? ARC_LIST_SIDE_PADDING : SERVICE_LIST_SIDE_PADDING) * 2 : 0;
  // Backdrop's cards are wider than half, so the next one peeks in from the edge.
  const serviceTileWidth = cardsWidth > 0
    ? Math.floor(serviceBackdrop ? cardsWidth * BACKDROP_CARD_SHARE : serviceArc ? (cardsWidth - ARC_PLAN_GAP * 2) / 3 : (cardsWidth - SERVICE_TILE_GAP) / 2)
    : 0;
  const serviceTileImageWidth = serviceTileWidth > 0 ? serviceTileWidth - SERVICE_TILE_PADDING * 2 - SERVICE_CARD_BORDER_ROOM : 132;
  // The deck's top card is a little narrower, for the corners behind it.
  const serviceWideImageWidth = cardsWidth > 0 ? Math.floor(cardsWidth) - SERVICE_CARD_PADDING * 2 - SERVICE_CARD_BORDER_ROOM - (serviceDeck ? DECK_SIDE_ROOM * 2 : serviceWheel ? PHOTO_WHEEL_SIDE_ROOM * 2 : serviceLinen ? LINEN_SIDE_ROOM * 2 : 0) : 280;
  // Zigzag's photo: two fifths of the card, a little taller than wide.
  // Spine's: half the row less half the gap, so the words start just past the line.
  const serviceZigzagWidth = cardsWidth > 0
    ? Math.floor(serviceSpine ? (cardsWidth - SERVICE_CARD_PADDING * 3) / 2 : (cardsWidth - SERVICE_CARD_PADDING * 2) * 0.4)
    : 124;
  const serviceZigzagImage = { width: serviceZigzagWidth, height: Math.round(serviceZigzagWidth * (serviceSpine ? 1.25 : 1.08)), borderRadius: 14 };
  // Storefront's arch sits inside its frame, which takes the tile photo's width.
  const serviceArchWidth = serviceTileImageWidth - SERVICE_ARCH_FRAME * 2;
  const serviceTopImage = serviceMosaic
    ? { width: serviceTileWidth > 0 ? serviceTileWidth : 150, height: Math.round((serviceTileWidth > 0 ? serviceTileWidth : 150) * (4 / 3)), borderRadius: 0 }
    : serviceArches
    // The corners each on their own: on the web a shorthand radius beat the
    // arch's round top, and the arch drew as a rectangle.
    ? { width: serviceArchWidth, height: Math.round(serviceArchWidth * 1.25), borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 }
    : serviceTiles
    ? { width: serviceTileImageWidth, height: Math.round(serviceTileImageWidth * 0.82), borderRadius: 14 }
    : serviceBackdrop
    ? { width: serviceTileImageWidth, height: Math.round(serviceTileImageWidth * (4 / 3)), borderRadius: 2 }
    // The deck's card is the one thing on show, so its photo stands tall like
    // a playing card's face (owner, 2026-12-13: "needs to be bigger").
    : serviceDeck
    ? { width: serviceWideImageWidth, height: Math.round(serviceWideImageWidth * DECK_PHOTO_RATIO), borderRadius: 16 }
    : turningPhotos
    ? { width: serviceWideImageWidth, height: Math.round(serviceWideImageWidth * LINEN_PHOTO_RATIO), borderRadius: 20 }
    : { width: serviceWideImageWidth, height: Math.round(serviceWideImageWidth * 0.5), borderRadius: 16 };
  // Storefront's arch frame round each photo: a soft wash of the accent.
  const archFrame = serviceArches
    ? [
        styles.serviceArchFrame,
        {
          width: serviceTileImageWidth,
          height: Math.round(serviceArchWidth * 1.25) + SERVICE_ARCH_FRAME * 2,
          backgroundColor: withAlpha(adaptiveAccentColor, 0.16),
        },
        // After Dark: a fine outline in the ink, not a wash.
        serviceAfterDark && { backgroundColor: "transparent", borderWidth: 1, borderColor: withAlpha(SV.text, 0.35) },
      ]
    : null;

  // One service's card, drawn the same whichever way the list is laid out.
  const renderServiceCard = (service: ServiceData, serviceIndex: number) => {
          const TV = serviceInkFor(serviceIndex);
          // The placeholder letter or number, in the accent as it reads on the
          // card. A see-through card on a dark page is read against the page
          // at 4.5, leaving room for the card's own lift: against black, the
          // "C" on Wine's red cards came out at 2.5:1.
          const fill = serviceFill(serviceIndex);
          const placeholderAccent = fill
            ? accentOnSheet(adaptiveAccentColor, fill, 3)
            : isDarkColor(TV.text)
              ? accentOnSheet(adaptiveAccentColor, "#FFFFFF", 3)
              : isDarkColor(OP.bg)
                ? accentOnSheet(adaptiveAccentColor, OP.bg, 4.5)
                : accentOnSheet(adaptiveAccentColor, "#000000", 3);
          return (
          <ServiceCardShell
            key={service.id}
            // A page style other than Classic draws its own surface (see
            // serviceCardSurface), so the frosted blur and its highlight go.
            plain={!!serviceSurfaceStyle}
            intensity={cardBlurIntensity}
            tint={cardBlurTint}
            style={[
              styles.serviceItemCard,
              { backgroundColor: cardBg, borderColor: TV.border },
              serviceSurfaceStyle,
              capsuleServices && capsuleServiceSurface(adaptiveAccentColor, OP.bg, OP.card, serviceIndex),
              serviceBlush && blushServiceSurface(adaptiveAccentColor, OP.bg, serviceIndex),
              servicePlush && plushServiceSurface(adaptiveAccentColor, OP.bg, serviceIndex),
              (serviceInsertCards || serviceZine) && insertCardTilt(serviceIndex),
              squareCards && !glamCapsuleBoxes && styles.squareCard,
              serviceTwoUp && (serviceTileWidth > 0 ? { width: serviceTileWidth } : styles.serviceTile),
              serviceTonal && styles.tonalCard,
              serviceGlaze && styles.glazeCard,
              serviceStatement && serviceIndex === services.length - 1 && { borderBottomWidth: 2, borderBottomColor: TV.text },
            ]}
          >
            {serviceSurfaceStyle ? null : (
              <LinearGradient
                colors={cardHighlightColors}
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={[styles.cardHighlight, squareCards && styles.squareCard]}
              />
            )}
            {pageStyle.cards === "gloss" ? <GlossShine radius={squareCards ? 0 : 28} /> : null}
            {serviceInsertCards ? <InsertCardFrame ink={TV.text} /> : null}
            {serviceZine ? <TornPaper shape="strip" fill={ZINE_PAPER} /> : null}
            <View style={styles.serviceCardBlur}>
              <View style={[styles.serviceItem, turningPhotos && styles.linenItem, serviceBillboard && styles.billboardItem, serviceTwoUp && styles.serviceItemTile, servicePhotoCards && !turningPhotos && styles.serviceItemPhotoCard, (serviceSpecs || serviceContents) && styles.serviceItemTight, serviceBlur && styles.blurItem, serviceMaison && styles.maisonItem, serviceTonal && styles.tonalItem, serviceGlaze && styles.glazeItem, serviceSignpost && styles.signpostItem, serviceMosaic && styles.mosaicItem, serviceBulletin && styles.bulletinItem, serviceBlush && styles.blushItem, servicePlush && styles.plushItem, serviceAfterDark && styles.afterDarkItem, serviceParlour && styles.parlourItem, serviceTeahouse && [styles.teahouseItem, { borderBottomColor: teahouse?.rule ?? TV.border }], serviceCocoa && [styles.cocoaItem, serviceIndex % 2 === 1 && styles.zigzagItemReversed], serviceColumns && styles.tableItem, serviceBoard && styles.boardItem, serviceBrandRows && styles.brandItem, serviceZigzag && serviceIndex % 2 === 1 && styles.zigzagItemReversed, serviceSpine && styles.spineItem]}>
                {serviceParlour && parlour ? (
                  // Parlour: the round button books too, like the word under the price.
                  // Hidden from screen readers, which have Book itself.
                  <TouchableOpacity
                    onPress={() => runAction(() => onBook(service))}
                    disabled={!canBook || selectMode || ((DEBUG_FORCE_FULLY_BOOKED || !takingBookings || serviceFullyBooked[service.dbId] === true) && !ownerPreview)}
                    activeOpacity={0.7}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    accessible={false}
                    importantForAccessibility="no-hide-descendants"
                    accessibilityElementsHidden
                    style={styles.parlourRadio}
                  >
                    <ParlourRadio colours={parlour} filled={selectMode && selectedServiceIds.has(service.dbId)} />
                  </TouchableOpacity>
                ) : null}
                {serviceContents ? (
                  <Text style={[styles.contentsNumber, { color: adaptiveAccentColor }]}>{menuNumber(serviceIndex)}</Text>
                ) : null}
                {serviceSlots ? (
                  <Text style={[styles.slotTime, { color: TV.sub }]}>{service.duration.toUpperCase()}</Text>
                ) : null}
                {serviceWorks ? (
                  <Text style={[styles.worksNumber, { color: TV.sub }]}>No. {serviceIndex + 1}</Text>
                ) : null}

                {serviceMosaic ? (
                  <Text style={[styles.mosaicNumber, { color: TV.text }]}>{`${menuNumber(serviceIndex)}.`}</Text>
                ) : null}
                {serviceGallery ? (
                  <Text style={[styles.galleryPrice, { color: TV.text }]}>£{service.price}</Text>
                ) : null}
                {serviceSteps ? (
                  <View style={styles.stepNumber}>
                    <OutlineNumber value={menuNumber(serviceIndex)} ink={TV.text} />
                  </View>
                ) : null}
                {serviceTonal ? (() => {
                  // Tonal: the category as the big word, then the photos to
                  // swipe through; with no photo, the word bigger.
                  const imgSrc = service.images?.[0] ?? service.image;
                  const ink = tonal?.ink ?? TV.text;
                  return (
                    <View>
                      <Text style={[styles.tonalWord, !imgSrc && styles.tonalWordAlone, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                        {tonalCategoryWord(selectedCategory)}
                      </Text>
                      {imgSrc ? (
                        <TonalPhotoPager
                          images={service.images?.length ? service.images : [imgSrc]}
                          name={service.name}
                          wash={withAlpha(ink, 0.08)}
                          onOpen={onOpenImages}
                        />
                      ) : null}
                    </View>
                  );
                })() : null}
                {serviceGlaze ? (() => {
                  // Glaze: the photo across the top of the white card (a tap
                  // opens them all), or a soft tile with its first letter.
                  const imgSrc = service.images?.[0] ?? service.image;
                  return imgSrc ? (
                    <TouchableOpacity
                      activeOpacity={0.88}
                      onPress={() => onOpenImages(service.images?.length ? service.images : [imgSrc], 0)}
                      accessibilityRole="imagebutton"
                      accessibilityLabel={service.name}
                      style={[styles.glazePhoto, { backgroundColor: glaze?.tile }]}
                    >
                      <Image source={imgSrc} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
                    </TouchableOpacity>
                  ) : (
                    <View style={[styles.glazePhoto, styles.serviceImagePlaceholder, { backgroundColor: glaze?.tile }]}>
                      <Text style={[styles.glazeInitial, { color: glaze?.ink }]}>{service.name.charAt(0).toUpperCase()}</Text>
                    </View>
                  );
                })() : null}
                {/* Linen's and the Photo Wheel's photos turn above the card (LinenCarousel). */}
                {serviceNoPhoto || turningPhotos ? null : (() => {
                  // The deck's card swipes as a whole, so it shows the first
                  // photo rather than a row of them to swipe, and a tap opens
                  // them all.
                  const isMulti = (service.images?.length ?? 0) > 1 && !oneCardAtATime;
                  const hasSingle = (service.images?.length ?? 0) === 1 || (oneCardAtATime && (service.images?.length ?? 0) > 1);
                  const hasLocal = !!service.image;

                  if (isMulti) {
                    return (
                      <MultiImagePill
                        images={service.images!}
                        onPress={(imgs, idx) => onOpenImages(imgs, idx)}
                        imageStyle={serviceStacked ? serviceTopImage : serviceZigzag ? serviceZigzagImage : serviceCocoa ? COCOA_ROUND_PHOTO : styles.serviceImage}
                        noGap={serviceStacked}
                        narrow={narrowRows}
                        containerStyle={[
                          styles.serviceImageContainer,
                          { marginRight: 0 },
                          serviceStacked && serviceTopImage,
                          serviceZigzag && [serviceZigzagImage, serviceIndex % 2 === 1 && styles.zigzagImageGapReversed], serviceCocoa && [COCOA_ROUND, styles.cocoaRing, serviceIndex % 2 === 1 && styles.zigzagImageGapReversed],
                          archFrame,
                        ]}
                      />
                    );
                  }

                  if (!hasSingle && !hasLocal) {
                    // No photo — placeholder keeps every card's text starting
                    // at the same x position as cards that do have images.
                    return (
                      <View
                        style={[
                          styles.serviceImageContainer,
                          narrowRows && styles.narrowGap,
                          serviceStacked && [serviceTopImage, styles.serviceImageTileGap, styles.serviceImageCentred],
                          serviceZigzag && [serviceZigzagImage, serviceIndex % 2 === 1 && styles.zigzagImageGapReversed], serviceCocoa && [COCOA_ROUND, styles.cocoaRing, serviceIndex % 2 === 1 && styles.zigzagImageGapReversed],
                          styles.serviceImagePlaceholder,
                          archFrame,
                          serviceBackdrop
                            ? [styles.backdropPlaceholder, { backgroundColor: withAlpha(serviceInk.text, 0.05), borderColor: serviceInk.border }]
                            // Mosaic: a soft block of the ink with the service's initials.
                            : serviceMosaic
                            ? { backgroundColor: withAlpha(TV.text, 0.07), borderRadius: 0, borderWidth: 0 }
                            : { backgroundColor: adaptiveAccentColor + "1C" },
                        ]}
                      >
                        <Text
                          style={[
                            styles.serviceImagePlaceholderText,
                            { color: placeholderAccent },
                            serviceBackdrop && [styles.backdropPlaceholderText, { color: serviceInk.sub }],
                            serviceMosaic && [MOSAIC_INITIALS_STYLE, { color: withAlpha(TV.text, 0.55) }],
                          ]}
                          numberOfLines={1}
                        >
                          {/* Spa numbers its menu (01, 02…) */}
                          {serviceMosaic
                            ? mosaicInitials(service.name)
                            : pageStyle.numberedServices
                            ? menuNumber(serviceIndex)
                            : service.name.charAt(0).toUpperCase()}
                        </Text>
                      </View>
                    );
                  }
                  const imgSrc = hasSingle ? service.images![0] : service.image;
                  return (
                    <TouchableOpacity
                      // A tile stretches what's in it, so a stacked photo is
                      // centred rather than sitting against the left edge.
                      style={serviceStacked ? styles.serviceImageCentred : undefined}
                      activeOpacity={0.85}
                      onPress={() => {
                        if (imgSrc) {
                          const imgs = service.images?.length
                            ? service.images
                            : [imgSrc];
                          onOpenImages(imgs, 0);
                        }
                      }}
                    >
                      <View style={[styles.serviceImageContainer, narrowRows && styles.narrowGap, serviceStacked && [serviceTopImage, styles.serviceImageTileGap], serviceZigzag && [serviceZigzagImage, serviceIndex % 2 === 1 && styles.zigzagImageGapReversed], serviceCocoa && [COCOA_ROUND, styles.cocoaRing, serviceIndex % 2 === 1 && styles.zigzagImageGapReversed], archFrame]}>
                        <Image
                          source={imgSrc}
                          style={serviceStacked ? serviceTopImage : serviceZigzag ? serviceZigzagImage : serviceCocoa ? COCOA_ROUND_PHOTO : styles.serviceImage}
                          contentFit="cover"
                          transition={0}
                          // The deck reads the photos loaded ahead for it from memory.
                          cachePolicy={oneCardAtATime ? "memory-disk" : "disk"}
                        />
                      </View>
                    </TouchableOpacity>
                  );
                })()}
                {serviceLooks ? (
                  <Text style={[styles.lookOverlay, { top: SERVICE_CARD_PADDING + serviceTopImage.height - 26 }]} pointerEvents="none">
                    LOOK {menuNumber(serviceIndex)}
                  </Text>
                ) : null}

                <ZigzagColumn on={serviceZigzag || serviceCocoa} right={serviceCocoa && serviceIndex % 2 === 1}>
                <View style={[styles.serviceInfo, turningPhotos && styles.linenInfo, narrowRows && styles.narrowGap, (serviceTwoUp || serviceZigzag || serviceCocoa) && styles.serviceInfoTile, serviceSpine && styles.spineInfo, serviceColumns && styles.tableInfo, (serviceBlush || servicePlush || serviceAfterDark) && styles.blushInfo, serviceCocoa && serviceIndex % 2 === 1 && styles.cocoaInfoRight]}>
                  {serviceZigzag && !serviceSpine ? (
                    <Text style={[styles.zigzagNumber, { color: placeholderAccent }]}>{menuNumber(serviceIndex)}</Text>
                  ) : null}
                  {serviceBento ? (
                    <Text style={[styles.bentoNumber, { color: bento.title }]}>{`${serviceIndex + 1}/`}</Text>
                  ) : null}
                  {servicePills ? (
                    <View style={[styles.servicePill, { backgroundColor: accentFill }]}>
                      <Text style={[styles.servicePillText, { color: pillInk }]}>{service.name.toUpperCase()}</Text>
                    </View>
                  ) : serviceCapsNames ? (
                    <Text style={[styles.servicePillText, styles.serviceCapsName, { color: TV.text }]}>{service.name.toUpperCase()}</Text>
                  ) : serviceTagged ? (
                    <View style={styles.taggedRow}>
                      <Text style={[styles.taggedName, { color: TV.text }]}>{service.name}</Text>
                      <Text style={[styles.taggedPrice, { color: TV.text }]}>£{service.price}</Text>
                    </View>
                  ) : serviceHaze ? (
                    <View style={styles.hazeNameRow}>
                      <Text style={[styles.hazeName, { color: TV.text }]}>{service.name.toUpperCase()}</Text>
                      <Text style={[styles.hazeName, styles.hazePrice, { color: TV.sub }]}>£{service.price}</Text>
                    </View>
                  ) : serviceSignpost ? (
                    <SignpostLine label={service.name} index={serviceIndex} colours={signpost} />
                  ) : serviceTonal ? (
                    <View style={styles.tonalNameRow}>
                      <Text style={[styles.tonalName, { color: tonal?.ink ?? TV.text }]}>{service.name.toUpperCase()}</Text>
                      <Text style={[styles.tonalPrice, { color: tonal?.ink ?? TV.text }]}>£{service.price}</Text>
                    </View>
                  ) : serviceGlaze ? (
                    <>
                      <Text style={[styles.glazeMaker, { color: glaze?.soft ?? TV.sub }]} numberOfLines={1}>{provider.displayName}</Text>
                      <Text style={[styles.glazeName, { color: glaze?.ink ?? TV.text }]} numberOfLines={2}>{service.name}</Text>
                    </>
                  ) : serviceMaison ? (
                    <Text style={withScriptRoom([styles.maisonName, maisonFace(pageStyle.titleFontKey, 21), { color: TV.text }])}>{service.name}</Text>
                  ) : serviceBlur ? (
                    <View style={styles.blurNameRow}>
                      <Text style={[styles.blurName, { color: TV.text }]}>{service.name.toUpperCase()}</Text>
                      <Text style={[styles.blurPrice, { color: TV.text }]}>£{service.price}</Text>
                    </View>
                  ) : serviceMenu ? (
                    <View style={styles.menuNameRow}>
                      <Text style={[styles.serviceName, styles.menuName, { color: TV.text }, bodyFont]}>{service.name}</Text>
                      <View style={[styles.menuLeader, { borderBottomColor: TV.sub }]} />
                      <Text style={[styles.servicePrice, styles.menuPrice, { color: TV.text }, bodyFont]}>£{service.price}</Text>
                    </View>
                  ) : (
                  <Text
                    // Teahouse: the row books from its name too, as the price does.
                    onPress={serviceTeahouse && canBook && !selectMode && !((DEBUG_FORCE_FULLY_BOOKED || !takingBookings || serviceFullyBooked[service.dbId] === true) && !ownerPreview) ? () => runAction(() => onBook(service)) : undefined}
                    suppressHighlighting
                    style={[styles.serviceName, { color: TV.text }, bodyFont, serviceLinen && styles.serviceNameLinen, serviceWheel && styles.serviceNameCentred, serviceSpotlight && styles.serviceNameSpotlight, serviceSpecs && styles.serviceNameSpec, serviceLooks && styles.serviceNameLook, serviceContents && styles.serviceNameContents, serviceSteps && styles.serviceNameStep, serviceOsRows && styles.serviceNameOs, serviceWorks && styles.serviceNameWorks, serviceInkRows && styles.serviceNameInk, serviceStatement && styles.serviceNameStatement, serviceZebra && styles.serviceNameZebra, serviceBillboard && styles.serviceNameBillboard, serviceAfterglow && [styles.serviceNameAfterglow, { color: afterglow?.heavy ?? TV.text }], servicePinstripe && styles.serviceNamePinstripe, serviceZine && styles.serviceNameZine, serviceParlour && styles.serviceNameParlour, serviceTeahouse && [styles.serviceNameTeahouse, { color: teahouse?.name ?? TV.text }], serviceAfterDark && styles.serviceNameAfterDark, serviceReel && styles.serviceNameReel, serviceGlam && styles.serviceNameGlam, serviceBento && [styles.serviceNameBento, { color: bento.title }], serviceArc && styles.serviceNameArc, serviceSatin && styles.serviceNameSatin, serviceBackdrop && styles.serviceNameBackdrop, serviceGallery && styles.serviceNameGallery, serviceZigzag && styles.serviceNameZigzag, spine && [styles.serviceNameSpine, serviceIndex % 2 === 1 ? styles.spineNameLeft : styles.spineNameRight, { color: spine.ink, borderBottomColor: spine.rule }], serviceTable && styles.serviceNameTable, serviceBoard && styles.boardName, serviceMosaic && styles.serviceNameMosaic, serviceCocoa && [styles.serviceNameCocoa, serviceIndex % 2 === 1 && styles.cocoaTextRight], serviceBulletin && styles.serviceNameBulletin, serviceBlush && styles.serviceNameBlush, servicePlush && styles.serviceNamePlush, brandNameFace]}>
                    {serviceSpine || serviceSpotlight || serviceSpecs || serviceLooks || serviceInkRows || serviceStatement || serviceReel || serviceArc || serviceBento || serviceBoard || serviceMosaic || serviceCocoa || serviceBlush || servicePlush || serviceAfterDark || serviceZebra || servicePinstripe || serviceZine ? service.name.toUpperCase() : serviceAfterglow ? afterglowLower(service.name) : service.name}
                  </Text>
                  )}
                  {previouslyBookedServiceIds?.has(service.dbId) ? (
                    <PreviouslyBookedTag ink={TV.text} />
                  ) : null}
                  {service.serviceType === "consultation" &&
                    provider.onlineConsultationsAvailable && (
                      <Text
                        style={[
                          styles.serviceVirtualBadge,
                          { color: adaptiveAccentColor },
                        ]}
                      >
                        {tr('discover.profile.availableVirtually')}
                      </Text>
                    )}
                  {serviceCocoa ? (
                    // Cocoa: the price big, its length small beside it.
                    <Text style={[styles.cocoaPrice, { color: TV.text }, serviceIndex % 2 === 1 && styles.cocoaTextRight]}>
                      £{service.price}
                      <Text style={[styles.cocoaLength, { color: TV.sub }]}>{`  ${service.duration.toUpperCase()}`}</Text>
                    </Text>
                  ) : null}
                  {serviceBillboard ? (
                    // Billboard: as on the page it's after, "1 hour @ £130".
                    <Text style={[styles.billboardLength, { color: TV.text }, bodyFont]}>{`${service.duration} @ £${service.price}`}</Text>
                  ) : null}
                  {serviceBillboard ? (
                    // Billboard: the whole description, as written; with a
                    // photo it sits beside the photo in its box instead.
                    service.description && !(service.images?.[0] ?? service.image) ? <Text style={[styles.serviceDescription, styles.billboardDescription, { color: TV.sub }, bodyFont]}>{service.description}</Text> : null
                  ) : (
                  <ServiceDescription
                    centred={turningPhotos}
                    textStyle={serviceCocoa ? [styles.cocoaDescription, serviceIndex % 2 === 1 && styles.cocoaTextRight] : serviceBlush || servicePlush || serviceAfterDark ? styles.blushDescription : serviceGlaze ? styles.glazeDescription : serviceAfterglow ? styles.afterglowDescription : serviceParlour ? styles.parlourDescription : serviceLinen ? styles.linenDescription : serviceWheel ? styles.wheelDescription : undefined}
                    linkStyle={serviceGlaze ? styles.glazeSeeMore : serviceAfterDark ? styles.afterDarkSeeMore : undefined}
                    fontStyle={bodyFont}
                    text={service.description ?? ""}
                    expanded={expandedServiceIds.has(service.id)}
                    onToggle={() => onToggleExpanded(service.id)}
                    textColor={TV.sub}
                    linkColor={TV.text}
                  />
                  )}

                  {/* Treatment Safety — plain text, no box/border — only shown
                    when the provider actually filled this in (real
                    treatments), directly under the description so clients
                    see it before booking. */}
                  {(service.patchTestRequired ||
                    !!service.minAge ||
                    (service.contraindications?.length ?? 0) > 0) && (
                    <View style={styles.serviceSafetyInline}>
                      <Text
                        style={[styles.serviceSafetyTitle, { color: TV.text }]}
                      >
                        Treatment Safety
                      </Text>
                      {service.patchTestRequired && (
                        <Text
                          style={[styles.serviceSafetyLine, { color: TV.sub }]}
                        >
                          • Patch test required before this treatment
                        </Text>
                      )}
                      {!service.isPregnancySafe && (
                        <Text
                          style={[styles.serviceSafetyLine, { color: TV.sub }]}
                        >
                          • Not recommended during pregnancy
                        </Text>
                      )}
                      {!!service.minAge && (
                        <Text
                          style={[styles.serviceSafetyLine, { color: TV.sub }]}
                        >
                          • Minimum age {service.minAge}
                        </Text>
                      )}
                      {(service.contraindications?.length ?? 0) > 0 && (
                        <Text
                          style={[styles.serviceSafetyLine, { color: TV.sub }]}
                        >
                          • Not suitable if:{" "}
                          {service.contraindications!.join(", ")}
                        </Text>
                      )}
                    </View>
                  )}
                  {serviceColumns || serviceCocoa || serviceBillboard ? null : (
                  <View style={[styles.serviceDetails, serviceLinen && [styles.linenDetails, { borderColor: linen?.line, backgroundColor: linen?.ground }], serviceWheel && styles.wheelDetails, pageStyle.hero === "nameLine" && styles.nameLineServiceDetails, (serviceWorks || serviceGallery) && styles.worksDetails, (serviceBlush || servicePlush || serviceAfterDark) && styles.blushDetails, serviceAfterDark && styles.afterDarkDetails]}>
                    {serviceSlots || ((serviceSignpost || serviceMosaic || serviceGlaze) && canBook) ? null : (
                    <Text numberOfLines={1} style={[styles.serviceDuration, { color: TV.sub }, bodyFont, serviceSpecs && styles.specText, serviceContents && styles.contentsText, serviceGallery && styles.galleryLength, (serviceStatement || serviceGlam || serviceReel) && styles.statementLength, serviceAfterDark && styles.afterDarkLength, serviceZebra && styles.zebraLength, serviceAfterglow && [styles.afterglowLength, { color: TV.text }], servicePinstripe && styles.pinstripeLength, serviceZine && styles.zineLength, serviceTeahouse && [styles.teahouseLength, { color: teahouse?.sub ?? TV.sub }], serviceParlour && [styles.parlourLength, { color: parlour?.soft ?? TV.sub }], serviceBulletin && styles.bulletinLength, serviceBlush && styles.blushLength, servicePlush && styles.plushLength, serviceMaison && styles.maisonLength, serviceTonal && [styles.tonalLength, tonal && { color: tonal.ink }]]}>
                      {serviceGallery
                        ? service.duration.toUpperCase()
                        // Statement: the length and price on one small line.
                        : serviceStatement || serviceReel || serviceGlam || serviceMaison || servicePlush || serviceZebra || serviceAfterglow || servicePinstripe || serviceZine ? `${service.duration} · £${service.price}`
                        // After Dark: the same, in small capitals.
                        : serviceAfterDark ? `${service.duration} · £${service.price}`.toUpperCase() : service.duration}
                    </Text>
                    )}
                    {serviceMenu || serviceTagged || serviceGallery || serviceStatement || servicePlush || serviceAfterDark || serviceZebra || serviceAfterglow || servicePinstripe || serviceZine || serviceReel || serviceGlam || serviceHaze || serviceBlur || serviceMaison || serviceTonal || (serviceParlour && canBook) || (serviceTeahouse && canBook) || (serviceArc && canBook) || ((serviceSignpost || serviceMosaic || serviceBulletin || serviceGlaze) && canBook) ? null : (
                    <Text style={[styles.servicePrice, { color: TV.text }, bodyFont, serviceSpecs && [styles.specText, styles.specPrice], serviceContents && styles.contentsText, serviceSteps && styles.stepPrice, serviceOsRows && styles.osPrice, serviceWorks && styles.worksPrice, serviceSatin && [styles.satinPrice, { color: satinPriceColour }], serviceBackdrop && styles.backdropPrice, serviceBlush && styles.blushPrice]}>
                      £{service.price}
                    </Text>
                    )}
                  </View>
                  )}
                </View>
                {/* Table: the length and price in their own columns, under the headings. */}
                {serviceColumns ? (
                  <>
                    <Text style={[styles.tableTime, { color: TV.sub }, bodyFont, serviceBoard && styles.boardTime]}>{serviceBoard ? service.duration.toUpperCase() : service.duration}</Text>
                    <Text style={[styles.tablePrice, { color: TV.text }, bodyFont, serviceBoard && styles.boardPrice]}>£{service.price}</Text>
                  </>
                ) : null}

                {/* Booking controls are absent, rather than merely disabled,
                    on the provider's own profile and while ownership loads. */}
                {canBook && (
                <View style={[styles.serviceActionColumn, turningPhotos && styles.linenAction, serviceTwoUp && styles.serviceActionTile, serviceTonal && styles.tonalAction, serviceGlaze && styles.glazeAction, serviceArc && styles.arcActionRow, serviceSignpost && [styles.signpostActionRow, serviceIndex % 2 === 1 && styles.signpostActionRowRight], serviceZigzag && styles.zigzagAction, serviceCocoa && [styles.cocoaAction, serviceIndex % 2 === 1 && styles.cocoaActionRight], serviceColumns && styles.tableAction, serviceParlour && styles.parlourAction, serviceMosaic && styles.mosaicActionRow, serviceBulletin && styles.bulletinActionRow, (serviceBlush || servicePlush || serviceAfterDark) && styles.blushAction]}>
                  {/* Signpost: the length and price beside Book, on the sign's other side. */}
                  {/* Mosaic: the price and length beside the small BOOK. */}
                  {serviceMosaic ? <Text style={[styles.mosaicMeta, { color: TV.sub }]} numberOfLines={2}>{`£${service.price} · ${service.duration.toUpperCase()}`}</Text> : null}
                  {serviceSignpost ? <Text style={[styles.signpostMeta, { color: TV.sub }]} numberOfLines={1}>{`${service.duration} · £${service.price}`}</Text> : null}
                  {/* Parlour: the price on the right of the row, BOOK under it. */}
                  {serviceParlour ? <Text style={[styles.parlourPrice, { color: parlour?.accent ?? TV.text }]}>£{service.price}</Text> : null}
                  {/* Arc: the price beside its small Book pill, as on a price plan. */}
                  {serviceArc ? <Text style={[styles.arcPrice, { color: TV.text }]}>£{service.price}</Text> : null}
                  {/* Bulletin: the price heavy beside its ink Book pill. */}
                  {serviceBulletin ? <Text style={[styles.bulletinPrice, { color: TV.text }]}>£{service.price}</Text> : null}
                  {/* Glaze: the price and length beside the round +. */}
                  {serviceGlaze ? (
                    <Text style={[styles.glazeMeta, { color: glaze?.ink ?? TV.text }]} numberOfLines={2}>
                      {`£${service.price}`}
                      <Text style={[styles.glazeLength, { color: glaze?.soft ?? TV.sub }]}>{`\n${service.duration}`}</Text>
                    </Text>
                  ) : null}
                  {(() => {
                    const fullyBooked = DEBUG_FORCE_FULLY_BOOKED || !takingBookings || serviceFullyBooked[service.dbId] === true;

                    if (selectMode) {
                      const isSelected = selectedServiceIds.has(service.dbId);
                      const hasAddOns = (service.addOns?.length ?? 0) > 0;
                      const pickedAddOns = addOnsBySelectedService[service.dbId] ?? [];
                      return (
                        <>
                          <TouchableOpacity
                            disabled={fullyBooked}
                            // Checking a service that HAS add-ons opens the
                            // add-on popup — another Modal — so runAction has
                            // to close the "All Services"
                            // sheet when this row is rendered inside it, same
                            // as Book/Waitlist below. Unchecking, and checking
                            // a service with no add-ons, opens nothing, so the
                            // sheet stays open for those.
                            onPress={() => {
                              const isSelecting = !selectedServiceIds.has(service.dbId);
                              if (isSelecting && hasAddOns) {
                                runAction(() => onToggleServiceSelected(service));
                              } else {
                                onToggleServiceSelected(service);
                              }
                            }}
                            style={[
                              styles.selectCheckbox,
                              { borderColor: fullyBooked ? TV.border : adaptiveAccentColor },
                              isSelected && {
                                backgroundColor: accentFill,
                                borderColor: accentFill,
                              },
                              fullyBooked && { opacity: 0.4 },
                            ]}
                            activeOpacity={0.8}
                          >
                            {isSelected && (
                              <Ionicons name="checkmark" size={16} color={pillInk} />
                            )}
                          </TouchableOpacity>
                          {isSelected && hasAddOns && (
                            <TouchableOpacity
                              onPress={() => {
                                runAction(() => {
                                  Haptics.selectionAsync().catch(() => {});
                                  onEditAddOns(service);
                                });
                              }}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                            >
                              <Text style={[styles.editAddOnsLink, { color: adaptiveAccentColor }]}>
                                {pickedAddOns.length > 0 ? tr('common.edit') : tr('discover.profile.addExtras')}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </>
                      );
                    }

                    const styleBookButton: StyleProp<ViewStyle> = [
                          styles.bookButton,
                          squareButtons && styles.squareButton,
                          {
                            backgroundColor:
                              fullyBooked
                                ? withAlpha(TV.sub, 0.18)
                                : accentFill,
                          },
                          textLinkButtons && styles.textLinkButton,
                          outlineButtons && [styles.outlineButton, { borderColor: fullyBooked ? TV.border : TV.text }],
                          arrowPillButtons && styles.arrowPillButton,
                          shopBoxButtons && [styles.shopBoxButton, { borderColor: fullyBooked ? TV.border : TV.text }],
                          glowPillButtons && [
                            styles.glowPillButton,
                            { borderColor: fullyBooked ? TV.border : glowLine, shadowColor: adaptiveAccentColor, shadowOpacity: glowDark && !fullyBooked ? 1 : 0 },
                          ],
                          darkPillButtons && [styles.darkPillButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : TV.text }],
                          hazePillButtons && [styles.hazePillButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : TV.text }],
                          softBoxButtons && [styles.softBoxButton, !fullyBooked && { backgroundColor: glamColour(adaptiveAccentColor, OP.bg) }],
                          bentoBlockButtons && [styles.bentoBlockButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : bento.button }],
                          arcPillButtons && styles.arcPillButton,
                          blurCircleButtons && styles.blurCircleButton,
                          signpostPillButtons && [styles.signpostPillButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : signpost.pill }],
                          maisonBoxButtons && [styles.maisonBoxButton, { borderColor: fullyBooked ? TV.border : TV.text }],
                          mosaicBoxButtons && [styles.mosaicBoxButton, { borderColor: fullyBooked ? TV.border : TV.text }],
                          blushPillButtons && [styles.blushPillButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : blushServiceInk(adaptiveAccentColor, OP.bg, serviceIndex).pill }],
                          cocoaTabButtons && [styles.cocoaTabButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : COCOA_CREAM }],
                          plushLinkButtons && styles.plushLinkButton,
                          (zebraArrowButtons || brandArrowButtons) && styles.zebraArrowButton,
                          afterglowPillButtons && [styles.afterglowPillButton, { borderColor: fullyBooked ? TV.border : afterglow?.heavy ?? TV.text }],
                          pinstripeDashed && [styles.pinstripeButton, { borderColor: fullyBooked ? TV.border : TV.text }],
                          parlourLinkButtons && styles.parlourLinkButton,
                          teahouseRowButtons && styles.teahouseRowButton,
                          linenPillButtons && [styles.linenPillButton, { borderColor: linen?.rim ?? TV.border, backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : linen?.button[1] ?? TV.text }],
                          zineStickerButtons && [styles.zineStickerButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : zine?.second ?? adaptiveAccentColor }],
                          afterDarkLineButtons && [styles.afterDarkLineButton, { borderBottomColor: fullyBooked ? TV.border : TV.text }],
                          tonalPillButtons && [styles.tonalPillButton, { borderColor: fullyBooked ? TV.border : tonal?.ink ?? TV.text }],
                          reelPillButtons && [styles.reelPillButton, { borderColor: fullyBooked ? TV.border : reel?.script ?? TV.text }],
                          glazePlusButtons && (fullyBooked ? styles.glazeShutButton : [styles.glazePlusButton, { backgroundColor: glaze?.ink ?? TV.text }]),
                          inkPillButtons && [styles.inkPillButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : TV.text }],
                          captionPillButtons && [styles.captionPillButton, { borderColor: fullyBooked ? TV.border : TV.text }],
                          dollButtons && !fullyBooked && styles.dollButton,
                          blockButtons && [styles.blockButton, { backgroundColor: fullyBooked ? withAlpha(TV.sub, 0.18) : TV.text }],
                          osButtons && !fullyBooked && styles.osButton,
                          metalButtons && !fullyBooked && [styles.metalButton, { borderColor: withAlpha(TV.text, 0.6) }],
                          visitButtons && [styles.visitButton, { borderColor: fullyBooked ? TV.border : TV.text }],
                          // Collage: the square Book in the box's ink, its word in the accent.
                          serviceInkRows && !fullyBooked && { backgroundColor: TV.text },
                          // Last: the closed label is two lines, so it needs less side padding.
                          !takingBookings && styles.closedButton,
                    ];
                    const styleBookWord: StyleProp<TextStyle> = [
                            styles.bookButtonText,
                            squareButtons && styles.squareButtonText,
                            fullyBooked
                              ? { color: TV.sub, fontSize: 10 }
                              : { color: pillInk },
                            // After the colour above: a text link is the accent, or grey when full.
                            textLinkButtons && [styles.textLinkButtonText, { color: fullyBooked ? TV.sub : adaptiveAccentColor }],
                            serviceBoard && !fullyBooked && { color: boardBook },
                            outlineButtons && !fullyBooked && { color: TV.text },
                            arrowPillButtons && !fullyBooked && { color: pillInk },
                            shopBoxButtons && [styles.shopBoxButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            glowPillButtons && [styles.glowPillButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            darkPillButtons && !fullyBooked && [styles.darkPillButtonText, { color: isDarkColor(TV.text) ? "#FAF8F3" : "#26241F" }],
                            inkPillButtons && !fullyBooked && [styles.inkPillButtonText, { color: OP.bg }],
                            hazePillButtons && !fullyBooked && [styles.hazePillButtonText, { color: OP.bg }],
                            softBoxButtons && !fullyBooked && [styles.softBoxButtonText, { color: glamPanelInk(glamColour(adaptiveAccentColor, OP.bg)).text }],
                            bentoBlockButtons && !fullyBooked && [styles.bentoBlockButtonText, { color: bento.buttonInk }],
                            arcPillButtons && !fullyBooked && [styles.arcPillButtonText, { color: arcOnAccent(adaptiveAccentColor) }],
                            blurCircleButtons && [styles.blurCircleButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            signpostPillButtons && !fullyBooked && [styles.signpostPillButtonText, { color: signpost.pillInk }],
                            maisonBoxButtons && [styles.maisonBoxButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            mosaicBoxButtons && [styles.mosaicBoxButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            blushPillButtons && [styles.blushPillButtonText, { color: fullyBooked ? TV.sub : blushServiceInk(adaptiveAccentColor, OP.bg, serviceIndex).pillInk }],
                            cocoaTabButtons && [styles.cocoaTabButtonText, { color: fullyBooked ? TV.sub : COCOA_CREAM_INK }],
                            plushLinkButtons && [styles.plushLinkButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            brandArrowButtons && [styles.plushLinkButtonText, { color: TV.sub }],
                            afterglowPillButtons && [styles.afterglowPillButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            pinstripeDashed && [styles.pinstripeButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            parlourLinkButtons && [styles.parlourLinkButtonText, { color: fullyBooked ? TV.sub : parlour?.accent ?? TV.text }],
                            teahouseRowButtons && takingBookings && !fullyBooked && [styles.teahouseRowButtonText, { color: teahouse?.price ?? TV.text }],
                            linenPillButtons && [styles.linenPillButtonText, { color: fullyBooked ? TV.sub : linen?.onButton ?? OP.bg }],
                            zineStickerButtons && [styles.zineStickerButtonText, { color: fullyBooked ? TV.sub : zine?.onSecond ?? TV.text }],
                            afterDarkLineButtons && [styles.afterDarkLineButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            tonalPillButtons && [styles.tonalPillButtonText, { color: fullyBooked ? TV.sub : tonal?.ink ?? TV.text }],
                            reelPillButtons && [styles.reelPillButtonText, { color: fullyBooked ? TV.sub : reel?.text ?? TV.text }],
                            captionPillButtons && [styles.captionPillButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            dollButtons && !fullyBooked && styles.dollButtonText,
                            blockButtons && !fullyBooked && [styles.blockButtonText, { color: OP.bg }],
                            osButtons && !fullyBooked && styles.osButtonText,
                            metalButtons && !fullyBooked && [styles.metalButtonText, { color: velvetMetalInk(adaptiveAccentColor) }],
                            visitButtons && [styles.visitButtonText, { color: fullyBooked ? TV.sub : TV.text }],
                            serviceInkRows && !fullyBooked && { color: inkRowBookWord(adaptiveAccentColor, TV.text, fill ?? OP.bg) },
                            // Last, over every style's size and spacing: Neon's and
                            // Caption Pill's wide-spaced capitals ran "Not taking
                            // bookings" far past the pill (owner, 11-24).
                            !takingBookings && styles.closedButtonText,
                    ];
                    // Make-your-own colours on a page with no content card: Book is the
                    // accent, whatever the style drew it in (colourParts).
                    // (Teahouse's price is their colour already, read on the panel.)
                    const roleBook = roleCard && !fullyBooked && !teahouseRowButtons ? bookByRole(styleBookButton, accentFill, fill ?? OP.bg) : null;
                    return (
                      <TouchableOpacity
                        disabled={fullyBooked && !ownerPreview}
                        style={roleBook ? [styleBookButton, roleBook.button] : styleBookButton}
                        onPress={() => {
                          runAction(() => onBook(service));
                        }}
                        activeOpacity={0.8}
                        accessibilityState={{ disabled: fullyBooked && !ownerPreview }}
                        accessibilityRole={glazePlusButtons || zebraArrowButtons || teahouseRowButtons || brandArrowButtons ? "button" : undefined}
                        accessibilityLabel={(glazePlusButtons || zebraArrowButtons || teahouseRowButtons || brandArrowButtons) && !fullyBooked ? `${tr('discover.page.book')} ${service.name}, £${service.price}` : undefined}
                      >
                        {/* Linen: lit from the top, like the site's glossy pills. */}
                        {linenPillButtons && takingBookings && !fullyBooked && linen ? <LinearGradient colors={linen.button} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} /> : null}
                        {glazePlusButtons && !fullyBooked ? (
                          <Ionicons name="add" size={18} color={roleBook?.ink ?? (isDarkColor(glaze?.ink ?? TV.text) ? "#FFF3F6" : "#2A0E1A")} />
                        ) : brandArrowButtons && takingBookings && !fullyBooked ? (
                          // Brand board: an arrow in their colour at the end of the row.
                          <Ionicons name="arrow-forward" size={18} color={roleBook?.ink ?? brandArrowInk ?? TV.text} />
                        ) : zebraArrowButtons && takingBookings && !fullyBooked ? (
                          // Zebra: an arrow in the ink at the end of the row.
                          <Ionicons name="arrow-forward" size={16} color={roleBook?.ink ?? TV.text} />
                        ) : (
                        <Text
                          style={roleBook ? [styleBookWord, { color: roleBook.ink }] : styleBookWord}
                          numberOfLines={takingBookings ? (tonalPillButtons ? 1 : undefined) : 2}
                          adjustsFontSizeToFit={!takingBookings || tonalPillButtons}
                          minimumFontScale={0.8}
                        >
                          {!takingBookings
                              ? tr('discover.page.notTakingTwoLines')
                              : fullyBooked
                              ? "Fully Booked"
                              // Teahouse: the price is the button.
                              : teahouseRowButtons
                              ? `£${service.price}`
                              // Boutique says "Add to basket"; it still opens the booking sheet.
                              : arrowPillButtons || shopBoxButtons
                              ? "Book now"
                              : darkPillButtons
                              ? "book"
                              : blurCircleButtons
                              ? tr('discover.page.book').toLowerCase()
                              : maisonBoxButtons || mosaicBoxButtons || cocoaTabButtons || blushPillButtons || plushLinkButtons || afterDarkLineButtons || reelPillButtons || pinstripeDashed || zineStickerButtons || parlourLinkButtons
                              ? tr('discover.page.book').toUpperCase()
                              : tonalPillButtons
                              ? `${tr('discover.page.book')} ${service.name} · £${service.price}`.toUpperCase()
                              : pageStyle.bookLabel ?? "Book"}
                        </Text>
                        )}
                        {blurCircleButtons && takingBookings && !fullyBooked ? <BlurCircle colour={blurRed(adaptiveAccentColor, OP.bg)} /> : null}
                        {dollButtons && !fullyBooked ? <ChromeSheen radius={999} colours={dollSheen(adaptiveAccentColor)} /> : null}
                        {osButtons && !fullyBooked ? <ChromeSheen radius={999} colours={OS_CHROME} /> : null}
                        {metalButtons && !fullyBooked ? <VelvetSheen accent={adaptiveAccentColor} /> : null}
                        {linenPillButtons && takingBookings && !fullyBooked ? <Feather name="arrow-up-right" size={15} color={roleBook?.ink ?? linen?.onButton ?? OP.bg} /> : null}
                        {arrowPillButtons && takingBookings && !fullyBooked ? (
                          <View style={[styles.arrowPillCircle, { borderColor: pillInk }]}>
                            <Ionicons name="chevron-forward" size={11} color={pillInk} />
                          </View>
                        ) : null}
                      </TouchableOpacity>
                    );
                  })()}

                  {(() => {
                    const wEntry = waitlistPlaces[service.dbId];
                    // Held: the slot is theirs for WAITLIST_HOLD_MINUTES. The chip
                    // opens its ticket and countdown here; Confirm & pay goes to
                    // the Cart, and Pass it on is on the ticket.
                    if (wEntry?.status === "notified") {
                      return (
                        <TouchableOpacity
                          style={[styles.waitlistChip, { borderColor: accentFill, backgroundColor: accentFill }]}
                          onPress={() => {
                            runAction(() => onOpenHeldPlace(wEntry));
                          }}
                          activeOpacity={0.8}
                          accessibilityRole="button"
                          accessibilityLabel={tr('discover.page.aSlotIsHeldForYou')}
                        >
                          <Text style={[styles.waitlistChipText, { color: pillInk }]}>{tr('discover.page.heldForYou')}</Text>
                          <Ionicons name="chevron-forward" size={11} color={pillInk} />
                        </TouchableOpacity>
                      );
                    }
                    if (wEntry) {
                      return (
                        <TouchableOpacity
                          style={[
                            styles.waitlistChip,
                            { borderColor: adaptiveAccentColor + "70", backgroundColor: adaptiveAccentColor + "0D" },
                          ]}
                          onPress={() => {
                            runAction(() => onOpenWaitlistPlace(wEntry));
                          }}
                          activeOpacity={0.7}
                          accessibilityRole="button"
                          accessibilityLabel={tr('discover.page.waitlistTicketA11y', { place: placeInLineLabel(wEntry.placeInLine), service: service.name })}
                        >
                          <Text style={[styles.waitlistChipText, { color: adaptiveAccentColor }]}>
                            {placeInLineLabel(wEntry.placeInLine)}
                          </Text>
                          <Ionicons name="chevron-forward" size={11} color={adaptiveAccentColor} />
                        </TouchableOpacity>
                      );
                    }
                    // undefined means "still checking" and true means
                    // "still has openings" — both stay quiet here. A closed
                    // schedule reads as "has openings" (the free-slot check
                    // skips closed providers), but its waitlist still takes
                    // people: a slot freed while full goes to them.
                    if (!DEBUG_FORCE_FULLY_BOOKED && takingBookings && serviceNearTermAvailability[service.dbId] !== false)
                      return null;
                    // Provider turned waitlists off in Automations — still
                    // surface the scarcity so the client isn't only told
                    // "nothing this fortnight" after tapping Book and paging
                    // through empty weeks in the calendar. Skipped when
                    // the Book button above already reads "Fully Booked" —
                    // this note would just repeat the same claim.
                    if (!DEBUG_FORCE_FULLY_BOOKED && !provider.waitlistEnabled) {
                      if (!takingBookings || serviceFullyBooked[service.dbId] === true) return null;
                      return (
                        <Text
                          style={[
                            styles.fullyBookedNote,
                            { color: TV.sub },
                          ]}
                        >
                          {tr('discover.profile.noOpenings')}
                        </Text>
                      );
                    }
                    return (
                      <TouchableOpacity
                        style={[
                          styles.waitlistJoinBtn,
                          squareButtons && styles.squareButton,
                          {
                            borderColor: adaptiveAccentColor + "70",
                            backgroundColor: adaptiveAccentColor + "0D",
                          },
                        ]}
                        onPress={() => {
                          runAction(() => onJoinWaitlist(service));
                        }}
                        disabled={ownerPreview}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[
                            styles.waitlistJoinText,
                            { color: adaptiveAccentColor },
                          ]}
                          numberOfLines={1}
                        >
                          {tr('discover.page.joinWaitlist')}
                        </Text>
                      </TouchableOpacity>
                    );
                  })()}
                </View>
                )}
                {serviceCocoa ? <View style={[styles.cocoaRule, { backgroundColor: withAlpha(TV.sub, 0.35) }, serviceIndex % 2 === 1 && styles.cocoaRuleRight]} /> : null}
                </ZigzagColumn>
              </View>
              {serviceBillboard ? (() => {
                // Billboard: each service a poster, like the service cards on
                // the page it's after (owner, 2026-12-22, with one of them:
                // "technically the service section should look like" this).
                // Its name across the top, the first word in a script over the
                // rest in tall heavy capitals; the photo big at the left; the
                // description in a ruled box beside it, a little over the photo.
                const imgSrc = service.images?.[0] ?? service.image;
                if (!imgSrc) return null;
                const title = billboardPosterTitle(service.name);
                const ground = billboard?.ground ?? withAlpha(TV.sub, 0.08);
                return (
                  <View testID="billboard-service-box" style={[styles.billboardBox, { backgroundColor: ground }]}>
                    <View style={styles.billboardPosterTitle} accessible accessibilityLabel={service.name}>
                      {title.script ? (
                        <Text style={withScriptRoom([styles.billboardPosterScript, { color: TV.text }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                          {title.script}
                        </Text>
                      ) : null}
                      {title.caps ? (
                        <Text style={[styles.billboardPosterCaps, title.script ? [styles.billboardPosterCapsUnder, billboardCapsStep(title.caps)] : null, { color: TV.text }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5}>
                          {title.caps}
                        </Text>
                      ) : null}
                    </View>
                    <View style={styles.billboardPosterRow}>
                      <TouchableOpacity
                        style={styles.billboardPhoto}
                        onPress={() => onOpenImages(service.images?.length ? service.images : [imgSrc], 0)}
                        activeOpacity={0.9}
                        accessibilityRole="imagebutton"
                        accessibilityLabel={`${service.name} photo`}
                      >
                        <Image source={imgSrc} style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(TV.sub, 0.12) }]} contentFit="cover" transition={0} recyclingKey={`${service.id}-billboard`} />
                      </TouchableOpacity>
                      <View style={[styles.billboardBoxWords, { backgroundColor: ground, borderColor: withAlpha(TV.text, 0.55) }]}>
                        {service.description ? <Text style={[styles.billboardBoxText, { color: TV.text }]}>{service.description}</Text> : null}
                        <Text style={[styles.billboardBoxText, service.description ? styles.billboardBoxLength : null, { color: TV.text }]}>{service.duration}</Text>
                      </View>
                    </View>
                  </View>
                );
              })() : null}
            </View>
          </ServiceCardShell>
          );
  };

  /** Salon: a service as its card or row draws it, with what a tap does:
   *  Book, as Book does on every other layout; or, when it can't be booked,
   *  the waitlist line the other layouts show beside Book. */
  const salonItem = (service: ServiceData): SalonServiceItem => {
    const fullyBooked = DEBUG_FORCE_FULLY_BOOKED || !takingBookings || serviceFullyBooked[service.dbId] === true;
    const bookable = canBook && (!fullyBooked || ownerPreview);
    const wEntry = waitlistPlaces[service.dbId];
    const photo = service.images?.[0] ?? service.image ?? null;
    let note: SalonServiceNote | null = null;
    if (canBook && wEntry?.status === "notified") {
      note = { text: tr('discover.page.heldForYou'), a11yLabel: tr('discover.page.aSlotIsHeldForYou'), onPress: () => runAction(() => onOpenHeldPlace(wEntry)) };
    } else if (canBook && wEntry) {
      note = {
        text: placeInLineLabel(wEntry.placeInLine),
        a11yLabel: tr('discover.page.waitlistTicketA11y', { place: placeInLineLabel(wEntry.placeInLine), service: service.name }),
        onPress: () => runAction(() => onOpenWaitlistPlace(wEntry)),
      };
    } else if (canBook && !takingBookings) {
      note = { text: tr('discover.page.notTakingTwoLines').replace(/\n/g, " ") };
    } else if (canBook && (fullyBooked || serviceNearTermAvailability[service.dbId] === false)) {
      note = provider.waitlistEnabled
        ? { text: tr('discover.page.joinWaitlist'), onPress: ownerPreview ? undefined : () => runAction(() => onJoinWaitlist(service)) }
        : { text: fullyBooked ? tr('discover.page.fullyBooked') : tr('discover.profile.noOpenings') };
    }
    return {
      key: String(service.id),
      name: service.name,
      tag: selectedCategory,
      meta: `${service.duration} · £${service.price}`,
      price: `£${service.price}`,
      photo,
      onBook: bookable ? () => runAction(() => onBook(service)) : undefined,
      bookLabel: `${tr('discover.page.book')} ${service.name}, £${service.price}`,
      onOpenPhoto: photo ? () => onOpenImages(service.images?.length ? service.images : [photo], 0) : undefined,
      note,
      previouslyBooked: previouslyBookedServiceIds?.has(service.dbId) ?? false,
    };
  };

  return (
    <>
      {/* ── Service-type switch ───────────────────────────────────────────
          Only when the provider genuinely offers more than one macro type —
          a single-type provider's menu opens straight onto the category
          tabs, exactly as it did before this existed.

          Deliberately a plain underline row, NOT a filled pill: the category
          tabs immediately below are already filled pills, and two filled
          controls stacked read as one confused level instead of two. Same
          treatment (and same reasoning) as the History / To Do switch on
          ProviderBookingHistoryScreen. */}
      {provider.serviceTypes.length > 1 ? (
        <View style={[styles.serviceTypeSwitch, { borderBottomColor: serviceInk.border }, flush && styles.railFlushMargin]}>
          {provider.serviceTypes.map((serviceType) => {
            const active = serviceType === selectedServiceType;
            const count = serviceCountsByType[serviceType] ?? 0;
            return (
              <TouchableOpacity
                key={serviceType}
                style={[
                  styles.serviceTypeTab,
                  active && { borderBottomColor: sheetAccent },
                ]}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onSelectServiceType(serviceType);
                }}
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.serviceTypeTabText,
                    {
                      color: active ? serviceInk.text : serviceInk.sub,
                      fontWeight: active ? "700" : "600",
                    },
                  ]}
                >
                  {serviceType}
                  {count > 0 ? `  ${count}` : ""}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}

      {/* Enhanced Category Tabs (Maison: a photo card per category) */}
      {serviceMaison && categoryNames.length > 0 ? (
        <MaisonCategoryCards
          categories={maisonCategories}
          selected={selectedCategory}
          onSelect={(category) => {
            Haptics.selectionAsync().catch(() => {});
            onSelectCategory(category);
          }}
          kicker={provider.displayName.toUpperCase()}
          colours={maisonColours(accentFill, OP.bg)}
          fontKey={pageStyle.titleFontKey}
        />
      ) : billboard && categoryNames.length > 0 ? (
        <View style={flush}>
          <BillboardTabs categories={categoryNames} selected={selectedCategory} onSelect={onSelectCategory} colours={billboard} />
        </View>
      ) : glaze && categoryNames.length > 0 ? (
        // Glaze: thin words with a degree mark, the picked one in the ink.
        <GlazeTabs categories={categoryNames} selected={selectedCategory} onSelect={onSelectCategory} colours={glaze} />
      ) : categoryNames.length > 0 ? (
        <FlatList
          data={categoryNames}
          renderItem={({ item: category }) => (
            <CategoryTabItem
              category={category}
              isSelected={selectedCategory === category}
              onPress={() => onSelectCategory(category)}
              cardBg={
                tonal
                  ? selectedCategory === category ? tonal.ink : "transparent"
                  : selectedCategory === category ? accentFill : chipBg
              }
              blurIntensity={cardBlurIntensity}
              blurTint={cardBlurTint}
              borderColor={
                tonal ? tonal.ink : selectedCategory === category ? "transparent" : SV.border
              }
              textColor={tonal ? (selectedCategory === category ? tonal.card : tonal.ink) : selectedCategory === category ? pillInk : SV.text}
              square={squareCards}
            />
          )}
          keyExtractor={(item) => `cat-${item}`}
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.categoryTabs, flush]}
          contentContainerStyle={styles.categoryTabsContent}
          nestedScrollEnabled={true}
        />
      ) : (
        <Text style={[styles.emptyServiceTypeText, { color: serviceInk.sub }, flush]}>
          {tr('discover.page.comingSoon', { type: selectedServiceType })}
        </Text>
      )}

      {/* Selected category's description — what it includes, benefits, etc. */}
      {provider.categoryDescriptions[selectedCategory] ? (
        <Text style={[styles.categoryDescriptionText, { color: serviceInk.sub }, bodyFont, flush, turningPhotos && styles.wheelDescription]}>
          {provider.categoryDescriptions[selectedCategory]}
        </Text>
      ) : null}

      {/* Small text link, not a pill/icon — sits below the category tabs,
          away from the "Services" title. Shared here (not per call site) so
          it appears identically in the inline list and the "All Services"
          sheet without a second control. */}
      {/* Multi-service select flow is gated off (MULTI_SERVICE_BOOKING_ENABLED)
          — with the "Select" entry point hidden, select mode can never be
          entered, so the floating bar and MultiBookingSheet below never show
          either. Single-service "Book" is unaffected. See FUTURE_LOGIC.md. */}
      {canBook && MULTI_SERVICE_BOOKING_ENABLED && !provider.isLinkOnly && (
        <TouchableOpacity
          onPress={onToggleSelectMode}
          activeOpacity={0.6}
          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
          style={[styles.selectModeLinkRow, flush]}
        >
          <Text style={[styles.selectModeLinkText, { color: sheetAccent }]}>
            {selectMode ? tr('common.cancel') : tr('common.select')}
          </Text>
        </TouchableOpacity>
      )}

      {onlineBookingPending && !provider.isLinkOnly ? (
        <Text style={[styles.bookingPendingNote, { color: SV.sub }]}>
          {tr('discover.profile.onlineBookingSoon')}
        </Text>
      ) : null}

      {/* Services List */}
      <View
        style={[styles.categoryServicesContainer, serviceTwoUp && !serviceBackdrop && styles.serviceTilesGrid, serviceArc && styles.arcPlansGrid, (narrowRows || (serviceColumns && screenWidth < NARROW_COLUMNS_SCREEN)) && styles.narrowList, serviceBillboard && styles.billboardPanel, flush]}
        onLayout={serviceStacked || serviceZigzag ? (e) => onListWidth(e.nativeEvent.layout.width) : undefined}
      >
        {spine && services.length > 0 ? <SpineLine colour={spine.rule} /> : null}
        {serviceGlaze
          ? (
            <>
              {/* Glaze: the white cards in one row that swipes, the next
                  peeking, dots under it. A new category starts at its first. */}
              <FlatList
                key={`glaze-${selectedCategory}`}
                data={services}
                horizontal
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled
                keyExtractor={service => `svc-${service.id}`}
                style={styles.glazeRow}
                contentContainerStyle={styles.glazeRowContent}
                snapToInterval={GLAZE_CARD_WIDTH + GLAZE_CARD_GAP}
                decelerationRate="fast"
                onScrollBeginDrag={() => Haptics.selectionAsync().catch(() => {})}
                onMomentumScrollEnd={e => setGlazeIndex(Math.max(0, Math.min(services.length - 1, Math.round(e.nativeEvent.contentOffset.x / (GLAZE_CARD_WIDTH + GLAZE_CARD_GAP)))))}
                renderItem={({ item, index }) => renderServiceCard(item, index)}
              />
              {glaze ? <GlazeDots count={services.length} index={Math.min(glazeIndex, services.length - 1)} colours={glaze} /> : null}
            </>
          )
          : serviceTonal
          ? (
            <>
              {/* Tonal: the cards in one row that swipes, each a card's
                  width with the next peeking, dots counting them under it. */}
              <FlatList
                data={services}
                horizontal
                showsHorizontalScrollIndicator={false}
                nestedScrollEnabled
                keyExtractor={service => `svc-${service.id}`}
                style={styles.tonalRow}
                contentContainerStyle={styles.tonalRowContent}
                snapToInterval={TONAL_CARD_WIDTH + TONAL_CARD_GAP}
                decelerationRate="fast"
                onMomentumScrollEnd={e => setTonalIndex(Math.max(0, Math.min(services.length - 1, Math.round(e.nativeEvent.contentOffset.x / (TONAL_CARD_WIDTH + TONAL_CARD_GAP)))))}
                renderItem={({ item, index }) => renderServiceCard(item, index)}
              />
              {tonal ? <TonalDots count={services.length} index={Math.min(tonalIndex, services.length - 1)} colours={tonal} /> : null}
            </>
          )
          : serviceBackdrop
          ? backdropRows.map((rowServices, row) => (
              <View key={`row-${selectedCategory}-${rowServices[0]?.id ?? row}`} style={styles.backdropRow}>
                <FlatList
                  data={rowServices}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  nestedScrollEnabled
                  keyExtractor={service => `svc-${service.id}`}
                  style={backdropBleeds && styles.backdropRowList}
                  contentContainerStyle={[styles.backdropRowContent, backdropBleeds && styles.backdropRowContentBleed]}
                  renderItem={({ item, index }) => renderServiceCard(item, index)}
                />
              </View>
            ))
          : (
            <>
              {serviceTable && services.length > 0 ? (
                <View style={[styles.tableHeader, { borderBottomColor: serviceInk.text }]}>
                  <Text style={[styles.tableHeading, styles.tableHeadingName, { color: serviceInk.sub }]}>{tr('discover.page.tableService')}</Text>
                  <Text style={[styles.tableTime, styles.tableHeading, { color: serviceInk.sub }]}>{tr('discover.page.tableTime')}</Text>
                  <Text style={[styles.tablePrice, styles.tableHeading, { color: serviceInk.sub }]}>{tr('discover.page.tablePrice')}</Text>
                  {canBook ? <View style={styles.tableAction} /> : null}
                </View>
              ) : null}
              {turningPhotos && turnColours && services.length > 0 ? (
                <LinenCarousel
                  key={`linen-${selectedCategory}`}
                  count={services.length}
                  index={deckIndex}
                  onTurn={index => setDeckTurn({ category: selectedCategory, index })}
                  photos={linenCarouselPhotos}
                  photoWidth={serviceTopImage.width}
                  bleed={Math.max(0, Math.min(LINEN_CAROUSEL_MOST_BLEED, Math.floor((screenWidth - cardsWidth) / 2)))}
                  onOpenPhotos={index => {
                    const service = services[index];
                    const images = service?.images?.length ? service.images : service?.image ? [service.image] : [];
                    if (images.length > 0) onOpenImages(images, 0);
                  }}
                  colours={turnColours}
                  shape={serviceWheel ? "wheel" : "lean"}
                >
                  {renderServiceCard(services[deckIndex]!, deckIndex)}
                </LinenCarousel>
              ) : serviceDeck && services.length > 0 ? (
                <ServiceDeck
                  // A new category deals a new deck, with nothing of the last still in flight.
                  key={`deck-${selectedCategory}`}
                  count={services.length}
                  index={deckIndex}
                  onTurn={index => setDeckTurn({ category: selectedCategory, index })}
                  ink={serviceInk.text}
                  faint={serviceInk.border}
                  backTint={sheetAccent}
                >
                  {renderServiceCard(services[deckIndex]!, deckIndex)}
                </ServiceDeck>
              ) : serviceBoard && services.length > 0 ? (
                <LetterBoard heading={selectedCategory}>{services.map(renderServiceCard)}</LetterBoard>
              ) : salon && !selectMode && services.length > 0 ? (
                <SalonServices items={services.map(salonItem)} colours={salon} />
              ) : services.map(renderServiceCard)}
            </>
          )}
        {showAll && glaze ? (
          // Glaze: "The full menu" as a dark pill with its count, as the reference's shop link.
          <View style={styles.glazeFullMenu}>
            <GlazePill
              label={tr('discover.page.glazeFullMenu')}
              sub={tr(showAll.count === 1 ? 'discover.page.glazeTreatmentOne' : 'discover.page.glazeTreatments', { count: showAll.count })}
              a11y={tr('discover.page.showAllServices', { count: showAll.count })}
              colours={glaze}
              onPress={showAll.onPress}
              arrow
            />
          </View>
        ) : showAll && !serviceBackdrop && (
          <TouchableOpacity
            style={styles.showAllServicesBtn}
            activeOpacity={0.7}
            onPress={showAll.onPress}
          >
            <Text
              style={[styles.showAllServicesText, { color: sheetAccent }]}
            >
              {tr('discover.page.showAllServices', { count: showAll.count })}
            </Text>
            <Ionicons name="chevron-forward" size={16} color={sheetAccent} />
          </TouchableOpacity>
        )}
      </View>
    </>
  );
}

/** A photo's web address, from a plain string or an image source; null for anything else. */
function photoUri(photo: unknown): string | null {
  const uri = typeof photo === "string" ? photo : photo && typeof photo === "object" ? (photo as { uri?: unknown }).uri : null;
  return typeof uri === "string" && /^https?:\/\//.test(uri) ? uri : null;
}

/** Zigzag: the name and Book stacked in one column beside the photo. Every
 *  other layout lays them out in the card's row as they are. */
function ZigzagColumn({ on, right = false, children }: { on: boolean; right?: boolean; children: React.ReactNode }) {
  if (!on) return <>{children}</>;
  return <View style={[styles.zigzagColumn, right && styles.zigzagColumnRight]}>{children}</View>;
}

/**
 * A service's card: frosted glass on Classic, a plain view when the page style
 * draws its own surface. Not a BlurView at intensity 0 for those, because on
 * the web expo-blur still lays saturate(1.8) over the card, which turned the
 * page colour behind an open row into a brighter box on a light page.
 */
function ServiceCardShell({
  plain,
  intensity,
  tint,
  style,
  children,
}: {
  plain: boolean;
  intensity: number;
  tint: NonNullable<React.ComponentProps<typeof BlurView>["tint"]>;
  style: React.ComponentProps<typeof View>["style"];
  children: React.ReactNode;
}) {
  if (plain) return <View style={style}>{children}</View>;
  return <BlurView intensity={intensity} tint={tint} style={style}>{children}</BlurView>;
}

/** Custom's Table: the widths of its Time, Price and Book columns. */
const TABLE_TIME_WIDTH = 60;
const TABLE_PRICE_WIDTH = 50;
const TABLE_BOOK_WIDTH = 72;
const TABLE_GAP = 8;

/** How much of the list's width each of Backdrop's cards takes. */
const BACKDROP_CARD_SHARE = 0.6;
/** From the list's edge to the page's: its own padding and the section's. */
const BACKDROP_ROW_BLEED = SERVICE_LIST_SIDE_PADDING * 2;

/** Tonal: each service card's width, and the gap between cards. */
const TONAL_CARD_WIDTH = 292;
/** Glaze's product cards: small, so the next one and a half peek in. */
const GLAZE_CARD_WIDTH = 150;
const GLAZE_CARD_GAP = 8;
const TONAL_CARD_GAP = 12;

const styles = StyleSheet.create({
  // Tonal's row runs to both of the page's edges, the first card in line with the page.
  glazeRow: { marginHorizontal: -BACKDROP_ROW_BLEED },
  glazeRowContent: { gap: GLAZE_CARD_GAP, paddingHorizontal: BACKDROP_ROW_BLEED },
  glazeCard: { width: GLAZE_CARD_WIDTH },
  glazeItem: { flex: 1, flexDirection: "column", alignItems: "stretch", padding: 8, paddingBottom: 10 },
  glazePhoto: { height: 122, borderRadius: 12, overflow: "hidden", marginBottom: 9 },
  glazeInitial: { fontFamily: GLAZE_LIGHT, fontSize: 40, lineHeight: 58 },
  glazeMaker: { fontFamily: GLAZE_ITALIC, fontSize: 11, lineHeight: 16, marginHorizontal: 2 },
  glazeName: { fontFamily: GLAZE_REGULAR, fontSize: 14, lineHeight: 21, marginHorizontal: 2, marginTop: 1 },
  glazeDescription: { fontFamily: GLAZE_LIGHT, fontWeight: "400", fontSize: 12.5, lineHeight: 19, marginHorizontal: 2, marginTop: 2 },
  glazeSeeMore: { fontFamily: GLAZE_REGULAR, fontWeight: "400", fontSize: 12, lineHeight: 18, marginHorizontal: 2 },
  glazeAction: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch", marginTop: "auto", paddingTop: 10, marginHorizontal: 2, gap: 6 },
  glazeMeta: { flex: 1, fontFamily: GLAZE_REGULAR, fontSize: 14, lineHeight: 21 },
  glazeLength: { fontFamily: GLAZE_LIGHT, fontSize: 11.5 },
  glazePlusButton: { width: 32, height: 32, borderRadius: 16, paddingHorizontal: 0, paddingVertical: 0, shadowOpacity: 0, elevation: 0 },
  glazeShutButton: { paddingHorizontal: 8, paddingVertical: 6, shadowOpacity: 0, elevation: 0, maxWidth: 74 },
  glazeFullMenu: { flexDirection: "row", justifyContent: "center", marginTop: 14 },
  tonalRow: { marginHorizontal: -BACKDROP_ROW_BLEED },
  tonalRowContent: { gap: TONAL_CARD_GAP, paddingHorizontal: BACKDROP_ROW_BLEED },
  tonalCard: { width: TONAL_CARD_WIDTH, borderRadius: TONAL_RADIUS },
  tonalItem: { flexDirection: "column", alignItems: "stretch", paddingHorizontal: 12, paddingTop: 14, paddingBottom: 14 },
  // Bricolage's lowercase needs a line of 1.2 of its size, or iOS cuts its tops.
  tonalWord: { fontFamily: TONAL_WORD, fontSize: 40, lineHeight: 48, letterSpacing: -1.6, marginHorizontal: 2, marginBottom: 10 },
  tonalWordAlone: { fontSize: 56, lineHeight: 67, letterSpacing: -2.2 },
  tonalPhoto: { height: 214, borderRadius: 9, overflow: "hidden" },
  tonalPhotoDots: { position: "absolute", left: 0, right: 0, bottom: 10, flexDirection: "row", justifyContent: "center", gap: 5 },
  tonalPhotoDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.55)" },
  tonalPhotoDotOn: { width: 16, backgroundColor: "#FFFFFF" },
  tonalNameRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10, marginTop: 14 },
  tonalName: { flex: 1, fontFamily: TONAL_LABEL, fontSize: 14, lineHeight: 19, letterSpacing: 0.3 },
  tonalPrice: { fontFamily: TONAL_LABEL, fontSize: 14, lineHeight: 19 },
  tonalLength: { fontFamily: undefined, fontWeight: "400", fontSize: 14, lineHeight: 19, marginTop: 2 },
  tonalAction: { alignSelf: "stretch", alignItems: "stretch", marginTop: 14, marginLeft: 0 },
  linenItem: { flexDirection: "column", alignItems: "center", flexWrap: "nowrap" },
  // The Photo Wheel's card: centred under the wheel in the page's own type.
  serviceNameCentred: { textAlign: "center" },
  turningDescription: { alignSelf: "stretch" },
  wheelDescription: { textAlign: "center" },
  wheelDetails: { alignSelf: "center", justifyContent: "center" },
  linenInfo: { flex: 0, alignSelf: "stretch", alignItems: "center", marginRight: 0, marginTop: 6 },
  serviceNameLinen: { fontFamily: LINEN_SERIF, fontWeight: "400", fontSize: 32, lineHeight: 38, textAlign: "center" },
  linenDescription: { minHeight: 48, fontFamily: LINEN_SANS, fontWeight: "400", fontSize: 15, lineHeight: 24, textAlign: "center" },
  linenDetails: { alignSelf: "center", justifyContent: "center", gap: 14, marginTop: 14, paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24, borderWidth: 1 },
  linenAction: { alignSelf: "center", marginTop: 18 },
  linenPillButton: { flexDirection: "row", alignItems: "center", gap: 10, minHeight: 50, minWidth: 150, paddingHorizontal: 26, borderRadius: 25, borderWidth: 1, overflow: "hidden" },
  linenPillButtonText: { fontFamily: LINEN_SANS_MEDIUM, fontWeight: "400", fontSize: 16, lineHeight: 21 },
  // Teahouse: a row on the panel, a faint rule of their colour under it.
  teahouseItem: { alignItems: "flex-start", paddingHorizontal: 0, paddingTop: 16, paddingBottom: 16, minHeight: 44, borderBottomWidth: StyleSheet.hairlineWidth * 2 },
  serviceNameTeahouse: { fontFamily: TEAHOUSE_MEDIUM, fontWeight: "400", fontSize: 18, lineHeight: 24 },
  teahouseLength: { fontFamily: TEAHOUSE_BODY, fontWeight: "400", fontSize: 12, lineHeight: 17, marginTop: 3 },
  // The price as the button, 44pt to tap, at the row's top right.
  teahouseRowButton: { backgroundColor: "transparent", borderRadius: 0, minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "flex-start", paddingVertical: 2, paddingHorizontal: 0, shadowOpacity: 0, elevation: 0 },
  teahouseRowButtonText: { fontFamily: TEAHOUSE_BODY_MEDIUM, fontWeight: "400", fontSize: 16, lineHeight: 22, letterSpacing: 0 },
  parlourItem: { alignItems: "flex-start", paddingHorizontal: 0, paddingTop: 0, paddingBottom: 20 },
  parlourRadio: { marginRight: 14, marginTop: 1 },
  parlourAction: { alignItems: "flex-end", gap: 2 },
  serviceNameParlour: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 18, lineHeight: 25 },
  parlourDescription: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 14, lineHeight: 21 },
  parlourLength: { fontFamily: PARLOUR_ITALIC, fontWeight: "400", fontSize: 14, lineHeight: 20 },
  parlourPrice: { fontFamily: PARLOUR_BODY, fontSize: 18, lineHeight: 25 },
  // 44pt to tap, its word at the top right under the price.
  parlourLinkButton: { backgroundColor: "transparent", borderRadius: 0, minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "flex-start", paddingVertical: 2, paddingHorizontal: 0, shadowOpacity: 0, elevation: 0 },
  parlourLinkButtonText: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 12, lineHeight: 18, letterSpacing: 1.6, textDecorationLine: "underline" },
  serviceNamePinstripe: { fontFamily: PINSTRIPE_CAPS, fontWeight: "400", fontSize: 14, lineHeight: 20, letterSpacing: 1.4 },
  pinstripeLength: { fontFamily: PINSTRIPE_ITALIC, fontWeight: "400", fontSize: 13, lineHeight: 19 },
  pinstripeButton: { backgroundColor: "transparent", borderWidth: 1.5, borderStyle: "dashed", borderRadius: 999, minHeight: 44, paddingHorizontal: 18, shadowOpacity: 0, elevation: 0 },
  serviceNameZine: { fontFamily: ZINE_HEAVY, fontWeight: "400", fontSize: 21, lineHeight: 26, letterSpacing: 0.2 },
  zineLength: { fontFamily: ZINE_BODY, fontWeight: "400", fontSize: 12, lineHeight: 17 },
  zineStickerButton: {
    width: 58, height: 58, minHeight: 58, borderRadius: 29, paddingHorizontal: 4, paddingVertical: 0,
    borderWidth: 0, alignItems: "center", justifyContent: "center", transform: [{ rotate: "9deg" }], shadowOpacity: 0, elevation: 0,
  },
  zineStickerButtonText: { fontFamily: ZINE_HEAVY, fontWeight: "400", fontSize: 15, lineHeight: 19, letterSpacing: 0.4, textAlign: "center" },
  pinstripeButtonText: { fontFamily: PINSTRIPE_MEDIUM, fontWeight: "400", fontSize: 12, letterSpacing: 1.6 },
  serviceNameAfterglow: { fontFamily: "LeagueSpartan-ExtraBold", fontWeight: "400", fontSize: 23, lineHeight: 26, letterSpacing: -0.3 },
  afterglowDescription: { fontFamily: "Jost-Regular", fontSize: 13, lineHeight: 19 },
  afterglowLength: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 14, lineHeight: 20 },
  afterglowPillButton: { backgroundColor: "transparent", borderWidth: 1, borderRadius: 999, minHeight: 44, paddingHorizontal: 20, shadowOpacity: 0, elevation: 0 },
  afterglowPillButtonText: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 14 },
  serviceNameZebra: { fontFamily: "Archivo-ExtraBold", fontWeight: "400", fontSize: 12, lineHeight: 16, letterSpacing: 0.2 },
  zebraLength: { fontFamily: "Montserrat-Medium", fontSize: 10.5, lineHeight: 14 },
  brandItem: { alignItems: "center", paddingHorizontal: 0, paddingVertical: 12 },
  serviceNameBrand: { fontWeight: "400", fontSize: 19 },
  zebraArrowButton: { backgroundColor: "transparent", borderWidth: 0, minHeight: 44, minWidth: 44, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", shadowOpacity: 0, elevation: 0 },
  // The length, price and BOOK sit at the foot of the card, so they line up
  // across a row whatever the names and descriptions over them run to.
  afterDarkItem: { flexGrow: 1 },
  afterDarkDetails: { marginTop: "auto", paddingTop: 4 },
  afterDarkSeeMore: { textAlign: "center" },
  serviceNameAfterDark: { fontFamily: "CormorantGaramond-Light", fontWeight: "400", fontSize: 15, lineHeight: 20, letterSpacing: 0.9, textAlign: "center" },
  afterDarkLength: { fontFamily: "Jost-Regular", fontSize: 9, lineHeight: 13, letterSpacing: 1, textAlign: "center" },
  afterDarkLineButton: { backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: 1, borderRadius: 0, minHeight: 40, paddingHorizontal: 18, shadowOpacity: 0, elevation: 0 },
  afterDarkLineButtonText: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 9.5, letterSpacing: 1.6 },
  plushItem: { alignItems: "center", justifyContent: "center", minHeight: 80, paddingVertical: 12 },
  serviceNamePlush: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 10.5, lineHeight: 14, letterSpacing: 0.9, textAlign: "center" },
  plushLength: { fontFamily: "Jost-Regular", fontSize: 10, lineHeight: 13, textAlign: "center" },
  plushLinkButton: { backgroundColor: "transparent", borderWidth: 0, minHeight: 0, paddingVertical: 4, paddingHorizontal: 6, shadowOpacity: 0, elevation: 0 },
  plushLinkButtonText: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 9.5, letterSpacing: 2, textDecorationLine: "underline" },
  reelPillButton: { backgroundColor: "transparent", borderWidth: 1.5, borderRadius: 20, minHeight: 40, paddingHorizontal: 16, shadowOpacity: 0, elevation: 0 },
  reelPillButtonText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 10, letterSpacing: 1.6 },
  tonalPillButton: { backgroundColor: "transparent", borderWidth: 1.5, borderRadius: 40, minHeight: 36, paddingVertical: 7, paddingHorizontal: 10, shadowOpacity: 0, elevation: 0 },
  tonalPillButtonText: { fontFamily: TONAL_LABEL, fontWeight: "400", fontSize: 13.5, letterSpacing: 0.3 },
  backdropRow: { marginBottom: 22 },
  // The row runs on to the page's edge, so the next card is cut by the
  // screen rather than by the list's padding; the first sits under the label.
  backdropRowList: { marginRight: -BACKDROP_ROW_BLEED },
  backdropRowContent: { gap: SERVICE_TILE_GAP },
  backdropRowContentBleed: { paddingRight: BACKDROP_ROW_BLEED },
  backdropPlaceholder: { borderWidth: StyleSheet.hairlineWidth },
  backdropPlaceholderText: { fontFamily: "InstrumentSerif-Regular", fontWeight: "400", fontSize: 44 },
  serviceNameBackdrop: { fontFamily: "InstrumentSerif-Regular", fontWeight: "400", fontSize: 21, lineHeight: 25 },
  backdropPrice: { fontFamily: "InstrumentSerif-Italic", fontWeight: "400", fontSize: 19, lineHeight: 23 },
  bookButton: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 9,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#B87E92",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 8,
    elevation: 4,
  },
  bookButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    fontWeight: "bold",
    letterSpacing: 0.4,
  },
  cardHighlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: 40,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  categoryDescriptionText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 20,
    marginTop: -12, // categoryTabs already carries a 20px marginBottom
    marginBottom: 14,
  },
  categoryServicesContainer: {
    gap: 15,
    paddingHorizontal: SERVICE_LIST_SIDE_PADDING,
  },
  categoryTabs: {
    marginBottom: 20,
    maxHeight: 60, // Increased to accommodate animation
    paddingHorizontal: 20,
  },
  categoryTabsContent: {
    paddingRight: 20,
    gap: 12,
    paddingVertical: 8, // Add vertical padding to prevent cutoff
  },
  editAddOnsLink: {
    fontSize: 11,
    fontWeight: "700",
  },
  emptyServiceTypeText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
    lineHeight: 18,
    paddingHorizontal: 20,
    marginBottom: 20,
  },
  fullyBookedNote: {
    fontSize: 10,
    fontWeight: "600",
    textAlign: "right",
    maxWidth: 90,
  },
  menuLeader: { flex: 1, minWidth: 16, borderBottomWidth: 1, borderStyle: "dotted", marginBottom: 4 },
  menuName: { flexShrink: 1, marginBottom: 0, fontSize: 15 },
  // Muse's printed menu line, with room under it before the description.
  menuNameRow: { flexDirection: "row", alignItems: "baseline", gap: 6, marginBottom: 6 },
  menuPrice: { fontSize: 14 },
  outlineButton: { backgroundColor: "transparent", borderWidth: 1.5, shadowOpacity: 0, elevation: 0 },
  seeMoreText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 11,
    fontWeight: "800",
    textDecorationLine: "underline",
    marginBottom: 6,
  },
  selectCheckbox: {
    width: 28,
    height: 28,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  // Plain small text link, right-aligned under the category tabs — not a
  // pill or icon, and deliberately away from the "Services" title.
  bookingPendingNote: {
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
  },
  selectModeLinkRow: {
    alignItems: "flex-end",
    paddingHorizontal: 20,
    marginTop: -8,
    marginBottom: 10,
  },
  selectModeLinkText: {
    fontSize: 13,
    fontWeight: "600",
  },
  // Waitlist — service card
  serviceActionColumn: { alignItems: "center", gap: 6 },
  serviceActionTile: { flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", marginTop: 10 },
  serviceCardBlur: {
    flex: 1,
  },
  serviceDescription: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 12,
    marginBottom: 4,
  },
  serviceDescriptionMeasure: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    opacity: 0,
  },
  serviceDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    // At a larger text size the length and price can be wider than the card's
    // middle column; the price drops under the length instead of being cut off.
    flexWrap: "wrap",
    columnGap: 8,
  },
  nameLineServiceDetails: { flexWrap: "nowrap" },
  serviceDuration: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 11,
    flexShrink: 1,
  },
  serviceImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
  },
  serviceImageContainer: {
    position: "relative",
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: "hidden",
    marginRight: 15,
  },
  serviceImagePlaceholder: {
    alignItems: "center",
    justifyContent: "center",
  },
  serviceImagePlaceholderText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 22,
  },
  serviceImageTileGap: { marginRight: 0, marginBottom: 10 },
  serviceImageCentred: { alignSelf: "center" },
  serviceInfo: {
    flex: 1,
    marginRight: 15,
  },
  serviceInfoTile: { marginRight: 0 },
  narrowList: { paddingHorizontal: 4 },
  narrowGap: { marginRight: 9 },
  serviceItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
  },
  // Billboard: the services joined into one white panel as wide as the tabs.
  billboardPanel: { gap: 0, paddingHorizontal: 0 },
  billboardItem: { alignItems: "flex-start", paddingHorizontal: 18, paddingTop: 22, paddingBottom: 18 },
  serviceNameBillboard: { fontFamily: BILLBOARD_PLAIN, fontWeight: "700", fontSize: 17, lineHeight: 22, letterSpacing: 0 },
  billboardLength: { fontFamily: BILLBOARD_PLAIN, fontWeight: "400", fontSize: 14, lineHeight: 19, marginTop: 4 },
  billboardDescription: { fontFamily: BILLBOARD_PLAIN, fontWeight: "400", fontSize: 14, lineHeight: 20, marginTop: 10 },
  // The poster: its title, then the photo at the left with the words in a
  // ruled box beside it. Its row never stretches, or a phone draws the photo flat.
  billboardBox: { marginHorizontal: 18, marginBottom: 22, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 18, overflow: "hidden" },
  // As wide as its own words, at the left like a long name's: a short name
  // ("Re Install") keeps its script word just over its capitals instead of a
  // card's width apart.
  billboardPosterTitle: { alignSelf: "flex-start", maxWidth: "100%", marginBottom: 6 },
  billboardPosterScript: { fontFamily: BILLBOARD_SCRIPT, fontSize: 46, lineHeight: 64, alignSelf: "flex-start" },
  // Anton clips its capitals on iOS under a line of 1.19 (blur-caps-cut-off-top).
  billboardPosterCaps: { fontFamily: "Anton-Regular", fontSize: 40, lineHeight: 48, textAlign: "right" },
  billboardPosterCapsUnder: { marginTop: -16 },
  // Under a script the capitals step in from it: billboardCapsStep.
  billboardPosterRow: { flexDirection: "row", alignItems: "center" },
  billboardPhoto: { width: "62%", aspectRatio: 0.7, overflow: "hidden" },
  billboardBoxWords: { flex: 1, marginLeft: -36, marginRight: -14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingVertical: 10 },
  billboardBoxText: { fontFamily: "Castoro-Regular", fontSize: 12, lineHeight: 16 },
  billboardBoxLength: { marginTop: 10 },
  serviceItemCard: {
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    shadowColor: "#B87E92",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
    marginBottom: 12,
  },
  // Riviera: the wide photo takes the first line; the details and Book wrap under it.
  serviceItemPhotoCard: { flexWrap: "wrap" },
  serviceItemTile: { flexDirection: "column", alignItems: "stretch", padding: SERVICE_TILE_PADDING },
  serviceName: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 14,
    marginBottom: 5,
  },
  servicePrice: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 14,
    fontWeight: "bold",
    // Color will be set dynamically using adaptiveAccentColor
  },
  serviceSafetyInline: {
    marginBottom: 6,
    gap: 2,
  },
  serviceSafetyLine: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 11,
    lineHeight: 15,
  },
  serviceSafetyTitle: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 1,
  },
  // Before the list is measured; then each tile gets its width in points.
  serviceTile: { width: "48%" },
  serviceArchFrame: { padding: SERVICE_ARCH_FRAME, borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, overflow: "hidden" },
  serviceNameSpotlight: { fontFamily: "Oswald-Bold", fontSize: 16, lineHeight: 21, letterSpacing: 0.4 },
  servicePill: { alignSelf: "flex-start", borderRadius: 30, paddingHorizontal: 14, paddingVertical: 7, marginBottom: 4 },
  servicePillText: { fontFamily: "Manrope-Bold", fontSize: 12, letterSpacing: 0.6 },
  serviceCapsName: { fontSize: 14, marginBottom: 4 },
  arrowPillButton: { flexDirection: "row", alignItems: "center", gap: 8, paddingLeft: 16, paddingRight: 6 },
  arrowPillCircle: { width: 20, height: 20, borderRadius: 10, borderWidth: 1.4, alignItems: "center", justifyContent: "center" },
  shopBoxButton: { backgroundColor: "transparent", borderWidth: 1, borderRadius: 1, shadowOpacity: 0, elevation: 0, paddingHorizontal: 12 },
  shopBoxButtonText: { fontSize: 10, letterSpacing: 2, textTransform: "uppercase" },
  glowPillButton: { backgroundColor: "transparent", borderWidth: 1.5, borderRadius: 999, shadowOffset: { width: 0, height: 0 }, shadowRadius: 12, elevation: 0 },
  glowPillButtonText: { fontSize: 11, letterSpacing: 2.5, textTransform: "uppercase" },
  closedButton: { paddingHorizontal: 12 },
  closedButtonText: { fontSize: 10, lineHeight: 13, letterSpacing: 0.6, textAlign: "center" },
  darkPillButton: { borderRadius: 999, paddingHorizontal: 20, shadowOpacity: 0, elevation: 0 },
  darkPillButtonText: { fontFamily: "Figtree-SemiBold", fontSize: 13 },
  hazePillButton: { flexGrow: 1, borderRadius: 999, minHeight: 26, paddingVertical: 5, paddingHorizontal: 12, shadowOpacity: 0, elevation: 0 },
  hazePillButtonText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 10, letterSpacing: 2.4, textTransform: "uppercase" },
  hazeNameRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 },
  hazeName: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11.5, lineHeight: 17, letterSpacing: 0.3, flexShrink: 1 },
  hazePrice: { flexShrink: 0 },
  softBoxButton: { borderRadius: 8, paddingHorizontal: 14, shadowOpacity: 0, elevation: 0 },
  softBoxButtonText: { fontFamily: "Figtree-SemiBold", fontSize: 12.5 },
  bentoBlockButton: { borderRadius: 0, minHeight: 32, paddingVertical: 7, shadowOpacity: 0, elevation: 0 },
  bentoBlockButtonText: { fontFamily: "Montserrat-ExtraBold", fontSize: 12 },
  bentoNumber: { fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 16, marginBottom: 2 },
  inkPillButton: { borderRadius: 999, paddingHorizontal: 16, shadowOpacity: 0, elevation: 0 },
  inkPillButtonText: { fontFamily: "Figtree-SemiBold", fontSize: 12.5, letterSpacing: 0.2 },
  captionPillButton: { backgroundColor: "transparent", borderWidth: 1, borderRadius: 999, shadowOpacity: 0, elevation: 0 },
  captionPillButtonText: { fontFamily: "Jost-Light", fontSize: 11, letterSpacing: 3, textTransform: "uppercase" },
  taggedRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  taggedName: { flex: 1, fontFamily: "InstrumentSerif-Regular", fontSize: 19, lineHeight: 24 },
  taggedPrice: { fontFamily: "Jost-Light", fontSize: 15 },
  // Posy: two tiles across, each a column of photo, details and Book.
  // columnGap too: the list's `gap: 15` would otherwise set a 15pt gap between
  // the two, wider than the room left beside them, and wrap them one a row.
  serviceTilesGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: SERVICE_TILE_GAP, columnGap: 0 },
  maisonItem: { paddingHorizontal: 0, paddingVertical: 15, alignItems: "center" },
  maisonName: { fontFamily: MAISON_SERIF, fontWeight: "400", fontSize: 21, lineHeight: 25 },
  maisonLength: { fontFamily: "Jost-Light", fontWeight: "400", fontSize: 12.5, lineHeight: 17, marginTop: 3 },
  maisonBoxButton: { backgroundColor: "transparent", borderWidth: 1, borderRadius: 0, minHeight: 0, paddingVertical: 8, paddingHorizontal: 14, shadowOpacity: 0, elevation: 0 },
  maisonBoxButtonText: { fontFamily: MAISON_SANS, fontWeight: "400", fontSize: 11.5, letterSpacing: 1.8 },
  mosaicItem: { padding: 0, paddingBottom: 4 },
  mosaicNumber: { fontFamily: "Montserrat-ExtraBold", fontSize: 11, lineHeight: 15, marginBottom: 5 },
  serviceNameMosaic: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 11.5, lineHeight: 16, letterSpacing: 0.3, marginTop: 2 },
  mosaicActionRow: { flexDirection: "row", flexWrap: "nowrap", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch", gap: 6, marginTop: 6 },
  mosaicMeta: { flexShrink: 1, fontFamily: "Montserrat-Medium", fontSize: 10.5, lineHeight: 15, letterSpacing: 0.4 },
  mosaicBoxButton: { backgroundColor: "transparent", borderWidth: 1, borderRadius: 0, minHeight: 0, paddingVertical: 4, paddingHorizontal: 9, shadowOpacity: 0, elevation: 0 },
  mosaicBoxButtonText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 9.5, letterSpacing: 1.6 },
  signpostItem: { flexDirection: "column", alignItems: "stretch", paddingHorizontal: 0, paddingVertical: 8 },
  signpostActionRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", alignSelf: "stretch", gap: 10, marginTop: 8, marginLeft: 0 },
  signpostActionRowRight: { flexDirection: "row-reverse" },
  signpostMeta: { flexShrink: 1, fontFamily: "Montserrat-Medium", fontSize: 12.5, lineHeight: 18 },
  signpostPillButton: { borderRadius: 999, minHeight: 0, paddingVertical: 7, paddingHorizontal: 18, shadowOpacity: 0, elevation: 0 },
  signpostPillButtonText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 12, letterSpacing: 0.4 },
  blurItem: { paddingHorizontal: 0, paddingVertical: 12 },
  // Custom's Zigzag: the photo swaps to the right on every other row.
  zigzagItemReversed: { flexDirection: "row-reverse" },
  zigzagImageGapReversed: { marginRight: 0, marginLeft: 15 },
  zigzagColumn: { flex: 1, alignItems: "flex-start" },
  // Cocoa: a reversed row's words sit against the right edge.
  zigzagColumnRight: { alignItems: "flex-end" },
  cocoaItem: { alignItems: "center", paddingVertical: 10, paddingHorizontal: 0 },
  cocoaRing: { borderWidth: 3, borderColor: COCOA_CREAM, borderRadius: 36 },
  cocoaInfoRight: { alignItems: "flex-end" },
  cocoaTextRight: { textAlign: "right" },
  serviceNameCocoa: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11, lineHeight: 16, letterSpacing: 1.5 },
  cocoaPrice: { fontFamily: "Montserrat-ExtraBold", fontSize: 16, lineHeight: 22, marginTop: 2 },
  cocoaLength: { fontFamily: "Montserrat-Medium", fontSize: 9.5, letterSpacing: 1.2 },
  cocoaDescription: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 9, lineHeight: 14, letterSpacing: 0.7, textTransform: "uppercase" },
  cocoaAction: { alignItems: "flex-start", marginTop: 6 },
  cocoaActionRight: { alignItems: "flex-end" },
  cocoaTabButton: { borderRadius: 6, minHeight: 0, paddingVertical: 5, paddingHorizontal: 11, borderWidth: 0, shadowOpacity: 0, elevation: 0 },
  cocoaTabButtonText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 9, letterSpacing: 1.6 },
  cocoaRule: { height: 1, width: "70%", marginTop: 10 },
  cocoaRuleRight: { alignSelf: "flex-end" },
  zigzagNumber: { fontFamily: "InstrumentSerif-Italic", fontWeight: "400", fontSize: 16, lineHeight: 20, marginBottom: 2 },
  zigzagAction: { alignItems: "flex-start", marginTop: 10 },
  serviceNameZigzag: { fontSize: 18, lineHeight: 23 },
  // Spine: the name in condensed capitals over a rule; the rule reaches the
  // line down the middle (half the gap past the words' edge).
  spineItem: { paddingVertical: 20 },
  spineInfo: { alignSelf: "stretch" },
  serviceNameSpine: { fontFamily: SPINE_FONT, fontWeight: "400", fontSize: 17, lineHeight: 22, letterSpacing: 0.3, borderBottomWidth: 2, paddingBottom: 6, marginBottom: 6 },
  spineNameRight: { marginLeft: -SERVICE_CARD_PADDING / 2, paddingLeft: SERVICE_CARD_PADDING / 2 },
  spineNameLeft: { marginRight: -SERVICE_CARD_PADDING / 2, paddingRight: SERVICE_CARD_PADDING / 2 },
  // Custom's Letter Board: the line's letters in condensed spaced capitals.
  boardItem: { paddingVertical: 7 },
  boardName: { fontFamily: "Oswald-Medium", fontWeight: "400", fontSize: 14, lineHeight: 20, letterSpacing: 1.8 },
  boardTime: { fontFamily: "Oswald-Medium", fontWeight: "400", fontSize: 11, lineHeight: 20, letterSpacing: 1.4 },
  boardPrice: { fontFamily: "Oswald-Medium", fontWeight: "400", fontSize: 14, lineHeight: 20, letterSpacing: 1.4 },
  // Custom's Table: fixed columns so each line sits under its heading.
  tableItem: { paddingHorizontal: 0, paddingVertical: 12, alignItems: "flex-start" },
  tableInfo: { marginRight: TABLE_GAP },
  serviceNameTable: { fontSize: 14, lineHeight: 19 },
  tableTime: { width: TABLE_TIME_WIDTH, fontSize: 12, lineHeight: 19 },
  tablePrice: { width: TABLE_PRICE_WIDTH, fontSize: 14, lineHeight: 19, textAlign: "right" },
  tableAction: { width: TABLE_BOOK_WIDTH, alignItems: "flex-end" },
  tableHeader: { flexDirection: "row", alignItems: "flex-end", borderBottomWidth: 1.5, paddingBottom: 6 },
  tableHeading: { fontSize: 10, lineHeight: 14, letterSpacing: 1.5, textTransform: "uppercase", fontWeight: "600" },
  tableHeadingName: { flex: 1, marginRight: TABLE_GAP },
  blurNameRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 },
  blurName: { flex: 1, fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 18 },
  blurPrice: { fontFamily: "Montserrat-Medium", fontSize: 13, lineHeight: 18 },
  blurCircleButton: { backgroundColor: "transparent", minHeight: 0, minWidth: 0, paddingVertical: 0, paddingHorizontal: 0, marginVertical: 8, marginHorizontal: 12, shadowOpacity: 0, elevation: 0, overflow: "visible" },
  blurCircleButtonText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 14, lineHeight: 19 },
  arcPlansGrid: { justifyContent: "flex-start", columnGap: ARC_PLAN_GAP, paddingHorizontal: ARC_LIST_SIDE_PADDING },
  bulletinItem: { alignItems: "center", paddingVertical: 10, paddingHorizontal: 12 },
  serviceNameBulletin: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 13, lineHeight: 17, letterSpacing: -0.2 },
  bulletinLength: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 14 },
  bulletinActionRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  bulletinPrice: { fontFamily: "Montserrat-ExtraBold", fontSize: 14, lineHeight: 18 },
  // Blush: everything centred in its box, the name in a serif's capitals, the price heavy.
  blushItem: { alignItems: "center", justifyContent: "center", minHeight: 96, paddingVertical: 14 },
  blushInfo: { alignItems: "center" },
  blushDescription: { textAlign: "center" },
  // Clean capitals, not a serif (owner, 2026-12-14: "i dont like the fonts for the boxes").
  serviceNameBlush: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 12, lineHeight: 16, letterSpacing: 0.3, textAlign: "center" },
  blushDetails: { flexDirection: "column", justifyContent: "center", rowGap: 2, marginTop: 4 },
  blushLength: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 13, letterSpacing: 0.3, textAlign: "center" },
  blushPrice: { fontFamily: "Archivo-ExtraBold", fontWeight: "400", fontSize: 20, lineHeight: 24, letterSpacing: -0.8, textAlign: "center" },
  blushAction: { justifyContent: "center", alignSelf: "center" },
  blushPillButton: { borderRadius: 999, minHeight: 0, paddingVertical: 5, paddingHorizontal: 13, borderWidth: 0, shadowOpacity: 0, elevation: 0 },
  blushPillButtonText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 9, letterSpacing: 1.6 },
  arcActionRow: { flexDirection: "row", flexWrap: "nowrap", alignItems: "center", justifyContent: "space-between", gap: 4, marginTop: "auto", paddingTop: 10 },
  arcPrice: { fontFamily: "Anton-Regular", fontSize: 16, lineHeight: 22 },
  arcPillButton: { borderRadius: 999, minHeight: 0, paddingVertical: 4, paddingHorizontal: 9, shadowOpacity: 0, elevation: 0 },
  arcPillButtonText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 10 },
  serviceNameArc: { fontFamily: "Anton-Regular", fontSize: 15, lineHeight: 20 },
  // Service-type switch — plain underline indicator, mirroring the
  // History / To Do row on ProviderBookingHistoryScreen: enough to show
  // selection without a second filled control competing with the category
  // pills directly beneath it.
  serviceTypeSwitch: {
    flexDirection: "row",
    marginHorizontal: 20,
    marginBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  serviceTypeTab: {
    paddingTop: 4,
    // More space below the label than above, so the 2px indicator doesn't sit
    // tight against the text — same spacing as the booking-history switch.
    paddingBottom: 12,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  serviceTypeTabText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 15,
    letterSpacing: -0.1,
  },
  serviceVirtualBadge: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 10,
    marginBottom: 5,
  },
  showAllServicesBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 14,
  },
  showAllServicesText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    letterSpacing: 0.5,
  },
  squareButton: { borderRadius: 2 },
  // Raw, Lookbook and Cover Story (2026-11-29).
  dollButton: { overflow: "hidden", borderWidth: 2, borderColor: "#C9CFD6" },
  dollButtonText: { color: "#FFFFFF", fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontStyle: "italic", letterSpacing: 1.6, textShadowColor: "rgba(0,0,0,0.45)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 2, zIndex: 1 },
  serviceItemTight: { paddingHorizontal: 2 },
  serviceNameSpec: { fontFamily: "Archivo-ExtraBold", fontSize: 13, letterSpacing: 0.3 },
  specText: { fontFamily: RAW_MONO, fontWeight: "400", fontSize: 12 },
  specPrice: { fontWeight: "700" },
  serviceNameLook: { fontFamily: "Bellefair-Regular", fontSize: 19, letterSpacing: 2.5, fontWeight: "400" },
  // On a small dark scrim, so the white reads over a pale photo too (white on
  // 55% black over white is about 4.7:1).
  lookOverlay: { position: "absolute", left: SERVICE_CARD_PADDING + 12, fontFamily: "HankenGrotesk-Medium", fontSize: 9, lineHeight: 12, letterSpacing: 3, color: "#FFFFFF", backgroundColor: "rgba(0,0,0,0.55)", paddingLeft: 7, paddingRight: 4, paddingVertical: 3, borderRadius: 3, overflow: "hidden" },
  slotTime: { fontFamily: "JosefinSans_600SemiBold", fontSize: 10, lineHeight: 14, letterSpacing: 0.8, width: 64, alignSelf: "flex-start", paddingTop: 3 },
  contentsNumber: { fontFamily: "Gloock-Regular", fontSize: 26, lineHeight: 32, width: 44, alignSelf: "flex-start" },
  serviceNameContents: { fontFamily: "Figtree-SemiBold", fontSize: 15 },
  contentsText: { fontFamily: "InstrumentSerif-Italic", fontWeight: "400", fontSize: 16 },
  squareButtonText: { textTransform: "uppercase", letterSpacing: 1.4 },
  // Stepped (2026-12-01).
  railFlush: { paddingHorizontal: 0 },
  // Custom's The Works (from Exhibition, 2026-12-01). Bodoni has no italic here, so the italics are Cormorant's.
  // Anton's full line height or iOS clips its tops; the room is taken back with margins.
  serviceNameSatin: { fontFamily: "DMSerifDisplay-Regular", fontWeight: "400", fontSize: 19, lineHeight: 24 },
  satinPrice: { fontFamily: "CormorantGaramond-MediumItalic", fontWeight: "400", fontSize: 19, lineHeight: 24 },
  // Anton's tall letters lose their tops on iOS below 1.19 times the size.
  // Anton reaches about 1.18 of its size above the line: a tighter line clips its tops on a phone.
  serviceNameBento: { fontFamily: "Anton-Regular", fontSize: 26, lineHeight: 34, letterSpacing: -0.2 },
  serviceNameGlam: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 14, lineHeight: 19 },
  serviceNameReel: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 12.5, lineHeight: 17, letterSpacing: 0.5 },
  serviceNameStatement: { fontFamily: "Archivo-ExtraBold", fontWeight: "400", fontSize: 14, lineHeight: 19, letterSpacing: 0 },
  statementLength: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11.5 },
  serviceNameInk: { fontFamily: "Archivo-ExtraBold", fontWeight: "400", fontSize: 13, lineHeight: 17, letterSpacing: 0.2 },
  worksDetails: { flexDirection: "column", alignItems: "flex-start", gap: 2 },
  galleryPrice: { fontFamily: "GildaDisplay-Regular", fontWeight: "400", fontSize: 30, lineHeight: 36, marginBottom: 6 },
  serviceNameGallery: { fontSize: 13, lineHeight: 18 },
  galleryLength: { fontSize: 8.5, letterSpacing: 2, marginTop: 2 },
  worksNumber: { fontFamily: "Jura-VariableFont_wght", fontSize: 12, marginBottom: 2 },
  serviceNameWorks: { fontFamily: "CormorantGaramond-MediumItalic", fontSize: 20, lineHeight: 24 },
  worksPrice: { fontFamily: "BodoniModa-Regular", fontWeight: "400", fontSize: 24, lineHeight: 30 },
  visitButton: { backgroundColor: "transparent", borderRadius: 0, borderTopWidth: 1.5, borderBottomWidth: 1.5, borderLeftWidth: 0, borderRightWidth: 0, paddingHorizontal: 18, shadowOpacity: 0, elevation: 0 },
  visitButtonText: { fontFamily: "CormorantGaramond-MediumItalic", fontWeight: "400", fontSize: 17 },
  // Desktop (2026-12-01).
  serviceNameOs: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 14 },
  osPrice: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 14 },
  metalButton: { backgroundColor: "transparent", borderRadius: 999, borderWidth: 1.2, overflow: "hidden", shadowOpacity: 0, elevation: 0 },
  metalButtonText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 10.5, letterSpacing: 1.6, textTransform: "uppercase", zIndex: 1 },
  osButton: { backgroundColor: "transparent", borderRadius: 999, borderWidth: 1.5, borderColor: OS_FRAME, overflow: "hidden", shadowOpacity: 0, elevation: 0 },
  osButtonText: { color: OS_INK, fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 11, letterSpacing: 1.2, textTransform: "uppercase", zIndex: 1 },
  railFlushMargin: { marginHorizontal: 0 },
  stepNumber: { alignSelf: "flex-start", marginRight: 10 },
  serviceNameStep: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 15 },
  stepPrice: { fontFamily: "Anton-Regular", fontWeight: "400", fontSize: 20, lineHeight: 26 },
  blockButton: { borderRadius: 4, shadowOpacity: 0, elevation: 0 },
  blockButtonText: { fontFamily: "Anton-Regular", fontSize: 14, textTransform: "uppercase", letterSpacing: 1.6 },
  // Every corner, not just borderRadius: the top highlight strips set their
  // own top-corner radii, which borderRadius: 0 alone doesn't override.
  squareCard: {
    borderRadius: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  // Muse: the Book button is just the word, underlined.
  textLinkButton: { backgroundColor: "transparent", paddingHorizontal: 4, shadowOpacity: 0, elevation: 0 },
  textLinkButtonText: { textDecorationLine: "underline", fontSize: 13 },
  waitlistChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  waitlistChipText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 11,
    letterSpacing: 0.3,
  },
  waitlistJoinBtn: {
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  waitlistJoinText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    fontWeight: "bold",
  },
});

// Memoised: ProviderProfileScreen holds dozens of bits of state (sheets,
// pop-ups, pickers), and without this every one of them redrew the whole
// page behind it. The screen hands this steady props for that reason (see
// "Keeping the page still" in ProviderProfileScreen.tsx).
export const ProviderPageServices = React.memo(ProviderPageServicesInner);
