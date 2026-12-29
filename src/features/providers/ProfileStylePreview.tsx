// src/features/providers/ProfileStylePreview.tsx
//
// Branding's full preview: the top of the provider's public profile as
// clients will see it with the choices on screen right now (saved or not),
// down to the first few sections, empty of content but with every heading in
// place. Built from the same pieces the profile draws — HeroLogo, HeroPills,
// PageSection, PageSectionHeading, StyledPolicyList, serviceCardSurface — so
// a page style can't look one way here and another on the profile. The
// layout numbers that aren't shared (hero spacing, the content sheet, the
// service card) copy ProviderProfileScreen's.

import { ChromeSheen } from "./heroes/ChromeText";
import { dollSheen } from "./heroes/DollHero";
import React, { useEffect, useMemo, useRef, useState } from "react";
import { Image, ScrollView, StyleSheet, Text, TouchableOpacity, View, type ScrollViewInstance, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { backdropRowSplit } from "./heroes/BackdropHero";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import ProfileHeroBackdrop, { ProfileHeroFrontMotion, ProfileHeroPageMotion } from "./ProfileHeroBackdrop";
import { useSheetTop } from "./page/useSheetTop";
import type { CustomPartKey } from "../../constants/customPageStyle";
import { getPageStyle, policyPicturePlacement, withTitleFont, type PageSectionKey } from "../../constants/pageStyles";
import { letterName } from "../../constants/nameCase";
import CategoryTabPill from "./CategoryTabPill";
import { ExpandableAboutText } from "./ExpandableAboutText";
import { PolicyPagesCompact, PolicyPagesInline, PolicyPagesShowcase, PolicyStoryRings, usePolicyEdgeColours } from "./PolicyPages";
import type { PolicyImageEdge } from "./policyImages";
import { Image as ExpoImage } from "expo-image";
import { resolveProviderFontFamily, resolveProviderFontScale, resolveProviderNameLineHeight } from "../../constants/providerFonts";
import { BOARD } from "./page/LetterBoard";
import { DECK_PHOTO_RATIO } from "./page/ServiceDeck";
import { accentOnSheet, isDarkColor, parseThemeKey, readableProfileAccent, resolveProviderTheme, withAlpha } from "../../constants/providerThemes";
import type { DbPortfolioItem, LogoFraming } from "../../types/database";
import { ProviderPortfolioSection, type ContactDetails } from "./ProviderProfileSections";
import { ProviderPageHoursContact } from "./page/ProviderPageHoursContact";
import { ProviderPageStyleAbout, drawsStyleAbout } from "./page/ProviderPageStyleAbout";
import { ProviderPageFoot } from "./page/ProviderPageFoot";
import { HeroWidthContext } from "./heroes/heroWidth";
import { SelfieSignOff, instagramHandle } from "./page/SelfieSignOff";
import { MAISON_SANS, MAISON_SERIF, MaisonCategoryCards, MaisonFacts, maisonColours, maisonFace, maisonFacts, type MaisonCategory } from "./heroes/MaisonHero";
import { GlamSlay } from "./heroes/GlamHero";
import { CocoaTagMe, cocoaGlow } from "./heroes/CocoaHero";
import { PinstripeReadFirst, pinstripeColours } from "./heroes/PinstripeHero";
import type { WeeklyOpeningHoursDay } from "../../services/AvailabilityService";
import type { PolicyDisplayRow } from "../../utils/policyDisplay";
import { formatDurationMinutes } from "../../utils/dateUtils";
import type { BusinessType } from "../../types/database";
import { BellIcon } from "../../components/IconLibrary";
import { BUSINESS_TYPE_ICON, BUSINESS_TYPE_LABEL } from "./profilePresentation";
import { cardInk as inkOnCard } from "./heroes/BoutiqueHero";
import { stripesHeroColour } from "./heroes/DemureHeroes";
import { HERO_ABOUT_STYLES } from "./page/ProviderPageHero";
import { formatAddOnExtraTime } from "../bookings/addOnTime";
import { VelvetSheen, velvetMetalInk } from "./heroes/VelvetHero";
import { VeilBackdrop, veilAccent, veilPageTheme } from "./heroes/SheerHero";
import { VelvetCurtain } from "./heroes/VelvetHero";
import { SpotlightSatin } from "./heroes/SpotlightHero";
import { BarePageWash } from "./page/BarePageWash";
import { HazeBackdrop } from "./heroes/HazeHero";
import { PagePattern, SectionDivider } from "./pageParts";
import { PinnedBarServiceText, pinnedBarServices, type PinnedBarLine } from "./page/PinnedBarServices";
import { DETAILS_OWN_LINE, HERO_NAME_SIZE, HeroLogo, HeroPills, ProfileHeroLayout, detailsInOneRow, detailsSideBySide, detailsSitOnCard, heroIsDarkForStyle, heroNameFontStyle, pickedNameFont } from "./ProfileHero";
import {
  GlossShine,
  onAccentInk,
  PageSection,
  PageSectionHeading,
  AccentBandSection,
  RuledJumpBar,
  policiesBringOwnSurface,
  sectionInk,
  customTextStyle,
  servicesSitOnPage,
  serviceCardSurface,
  insertCardTilt,
  InsertCardFrame,
  sheetInk,
  StyledPolicyList,
  type PageStylePalette,
  capsuleServiceSurface,
  RAW_MONO,
  LatteBookBar,
  pourBandStyle,
  pourPalette,
  showsDividerAbove,
  ovalSheetStyle,
  OvalInnerRing,
  TORN_SHEET_STYLE,
  bandEdge,
  isBanded,
  SectionFrame,
  framesOwnSections,
  boxesServices,
  inkRowBox,
  inkRowBookWord,
  accentOnPage,
  isSolidHex,
  bookByRole,
  readableInk,
} from "./ProfilePageStyle";
import { spreadsColoursByRole } from "./colourParts";
import { OutlineNumber } from "./heroes/SteppedRail";
import { OS_CHROME, OS_FRAME, OS_INK } from "./heroes/DesktopHero";
import { latteShade } from "./heroes/LatteHero";
import type { HeroPhotoFrames } from "./HeroPhoto";
import { AboutWithPortrait } from "./page/AboutPortrait";
import { isClassicCombined, resolveBlockOrder, sectionSlots, type PageBlockKey } from "./page/sectionOrder";
import { scrollYFor, type MeasuredPlace, type PreviewJump } from "./page/previewJump";
import { ownSectionTitle, sectionLabel, type SectionTitles } from "./page/sectionTitles";
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';
import { BlurCircle, blurRed } from "./heroes/BlurHero";
import { signpostColours } from "./heroes/SignpostHero";
import { TONAL_ABOUT_TYPE, TONAL_LABEL, TONAL_RADIUS, TONAL_WORD, TonalAbout, TonalCard, TonalDots, tonalCategoryWord, tonalColours } from "./heroes/TonalHero";
import { GLAZE_ITALIC, GLAZE_LIGHT, GLAZE_REGULAR, GlazeAbout, GlazeCard, GlazeDots, GlazeMenuCard, GlazePanel, GlazeTabs, GlazeTagMe, GlazeTitle, glazeColours, type GlazeCategory } from "./heroes/GlazeHero";
import { AfterDarkBackdrop, afterDarkColours } from "./heroes/AfterDarkHero";
import { BILLBOARD_SCRIPT, BillboardTabs, billboardCapsStep, billboardColours, billboardPosterTitle } from "./heroes/BillboardHero";
import { glazeCategoryStandIn, pageSpotPhotoSet, type PagePhotoPicks } from "./page/pagePhotoPicks";
import { reelColours } from "./heroes/ReelHero";
import { nameLines } from "./heroes/nameLines";
import { afterglowColours } from "./heroes/AfterglowHero";
import { ZINE_PAPER, zineColours } from "./heroes/ZineHero";
import { PARLOUR_BODY, PARLOUR_ITALIC, ParlourRadio, parlourColours, parlourSheetStyle } from "./heroes/ParlourHero";
import { LINEN_PHOTO_RATIO, LINEN_SANS_MEDIUM, LINEN_SERIF, linenColours } from "./heroes/LinenHero";
import { afterglowLower } from "./heroes/afterglowType";
import { withScriptRoom } from "./heroes/scriptRoom";

const noop = () => {};
/** No ways in yet: the Contact part shows only its own button, as on the page. */
const NO_CONTACT: ContactDetails = {
  location: "", locationMapUrl: null, phone: "", whatsapp: "", email: "", instagram: "", website: "", tiktok: "",
};

const NO_EDGES: Record<string, PolicyImageEdge> = {};

/** A see-through grey square: Branding draws the portfolio's shapes in it
 *  before any work photo has been uploaded. */
const PLACEHOLDER_PHOTO = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGOor693AAAEvAG+rzf9wwAAAABJRU5ErkJggg==";
const PLACEHOLDER_PORTFOLIO: DbPortfolioItem[] = [0.8, 1.1, 1, 0.75, 1.2, 0.9].map((aspect_ratio, index) => ({
  id: `preview-photo-${index}`,
  provider_id: "",
  service_id: null,
  image_url: PLACEHOLDER_PHOTO,
  caption: null,
  category: null,
  tags: null,
  price: null,
  aspect_ratio,
  is_featured: false,
  hero_frame: null,
  created_at: "",
  vibe_tags: null,
  occasion_tags: null,
  trend_names: null,
  hair_type_shown: null,
  skin_tone_shown: null,
}));

/** The policy headings an empty profile shows: the titles, no values. */
const PREVIEW_POLICY_ROWS: PolicyDisplayRow[] = [
  { icon: "card-outline", get label() { return tr('discover.page.deposit'); }, value: "" },
  { icon: "time-outline", get label() { return tr('discover.page.cancellation'); }, value: "" },
  { icon: "alarm-outline", get label() { return tr('discover.page.lateArrival'); }, value: "" },
  { icon: "calendar-outline", get label() { return tr('discover.page.reschedule'); }, value: "" },
];

export interface ProfileStylePreviewProps {
  /** The full profile_theme value for the choices on screen. */
  themeKey: string;
  gradient: readonly string[];
  accent: string;
  backgroundImage: string | null;
  brandFont: string;
  name: string;
  logoUri: string | null;
  logoFraming: LogoFraming | null;
  /** Branding → A photo of you, beside the About; null without one. */
  portraitUri?: string | null;
  /** Branding → A cut-out of you: Glaze stands it in front of the name. */
  cutoutUri?: string | null;
  /** What they do and where: the small-caps line under the name. */
  metaLabels: readonly string[];
  /** The same plus how they work, for Cover's pills. */
  pillLabels: readonly string[];
  /** What they do ("LASHES · BROWS"), for the layouts that print it on its own. */
  kicker: string;
  location: string;
  /** The photos the hero shows, as Branding → Your Photos has them right now
   *  (Editorial, Snapshot, Hush), or their newest (Bow). */
  photoUris?: readonly string[];
  /** How each of those photos is framed, by URL (Your Photos → Adjust). Memoized by the caller. */
  photoFrames?: HeroPhotoFrames;
  /** Their own About, menu categories and first services, so the preview
   *  reads like their page rather than grey bars (owner, 2026-11-17: "make
   *  preview more accurate"). Anything missing falls back to the bars. */
  content?: PreviewContent | undefined;
  /** Their policy pictures (booking_policies). Shown in the Policy Pictures
   *  layout the theme picks; with none there is no section, as on the profile
   *  (blank sample pages drew a screen and a half of plain beige, 2026-11-29). */
  policyPages?: readonly string[] | undefined;
  policyEdges?: Record<string, PolicyImageEdge> | undefined;
  /** Their rating as the profile prints it ("4.8", "0"). */
  rating?: string | undefined;
  /** Info Reg's preview: every category and service and the whole About,
   *  rather than Branding's outline of the first few. */
  full?: boolean;
  /** Their work photos. When supplied, an empty list has the same meaning as
   *  on the public profile: there is no Portfolio section. Omit this prop to
   *  show sample photo shapes while browsing a style in isolation. */
  portfolio?: readonly DbPortfolioItem[] | undefined;
  /** Branding → Options: the photos picked for the spots further down the
   *  page (Tag me, the About, the policies, the menu), so the Preview shows
   *  what the page will. Null fills them as the page does with none picked. */
  photoPicks?: PagePhotoPicks | null | undefined;
  /** More of the page after Reviews, before the portfolio (Info Reg adds Contact). */
  children?: React.ReactNode;
  /** After the portfolio (Info Reg adds Venue). */
  afterPortfolio?: React.ReactNode;
  /** How far above the screen's foot Riviera's pinned Book bar sits, so it
   *  clears whatever the screen puts along the bottom (Branding's Options bar). */
  pinnedBarBottom?: number;
  /** Branding → Layout: the provider's order of their sections as they drag
   *  it. Null (the default) follows the page style. */
  sectionOrder?: readonly PageBlockKey[] | null;
  /** Branding → Layout: the provider's own section names as they type them.
   *  Null (the default) keeps the style's headings. */
  sectionTitles?: SectionTitles | null;
  /** Branding → Custom's Tap Your Page: each part of the page is outlined,
   *  and tapping one picks that part to change. */
  editParts?: { active: CustomPartKey; onPress: (part: CustomPartKey) => void; accent: string } | undefined;
  /** Branding's full Preview: scroll to where a change was just made. The
   *  one it opens with is ignored, so it opens at the top. */
  jumpTo?: PreviewJump | null;
  /** Their years, Instagram, policies and the like (previewDetailsFrom).
   *  Without it the top shows only Stay updated and the policies their titles. */
  details?: PreviewDetails | undefined;
  /** Their week, for the hours at the page's foot; null hides the hours, as on the page. */
  openingHours?: WeeklyOpeningHoursDay[] | null;
}

export interface PreviewService {
  name: string;
  minutes: number;
  price: number;
  /** Its first photo, when it has one. */
  imageUri?: string | null;
  /** The add-ons ticked on it that clients can pick, for Info Reg's preview. */
  addOns?: readonly PreviewAddOn[];
}

export interface PreviewAddOn {
  key: string;
  name: string;
  price: number;
  extraMinutes: number;
}

/** What Branding / Info Reg have of the provider's page, for the preview. */
export interface PreviewContent {
  about: string;
  categories: readonly string[];
  /** The first category's first services (Branding's outline). */
  services: readonly PreviewService[];
  /** Every category's services, so tapping a pill shows that category. */
  servicesByCategory?: Readonly<Record<string, readonly PreviewService[]>>;
  categoryDescriptions?: Readonly<Record<string, string>>;
  /** Their types with something under them, in their order: two or more
   *  draw the LASHES / BROWS switch above the categories, as on the profile. */
  serviceTypes?: readonly string[];
  /** Which type each category sits under. */
  categoryTypes?: Readonly<Record<string, string>>;
}

/** The rest of what the profile shows from their details: the years line,
 *  the slots pill's words, Instagram beside it, the business-type glyph
 *  after the meta line, and their own policy lines. */
export interface PreviewDetails {
  instagram: string | null;
  yearsExperience: string | null;
  businessType: BusinessType | null;
  slotsText: string;
  policyRows: PolicyDisplayRow[];
  /** The ways in, for the Contact part of the page's foot. */
  contact: ContactDetails;
}

/** "£45", or "£45.50" when there are pence. */
function previewPrice(price: number): string {
  return `£${Number.isInteger(price) ? price : price.toFixed(2)}`;
}

// The jump stops a section this far below the screen's top, clear of the
// Preview's close button, once the change has had time to lay out.
const JUMP_HEADROOM = 110;
const JUMP_DELAY_MS = 120;

export function ProfileStylePreview({
  themeKey,
  gradient,
  accent: rawAccent,
  backgroundImage,
  brandFont,
  name,
  logoUri,
  logoFraming,
  portraitUri = null,
  cutoutUri = null,
  metaLabels,
  pillLabels,
  kicker,
  location,
  photoUris,
  photoFrames,
  content,
  policyPages,
  policyEdges,
  rating,
  full = false,
  portfolio,
  photoPicks = null,
  children,
  afterPortfolio,
  pinnedBarBottom = 40,
  sectionOrder = null,
  sectionTitles = null,
  editParts,
  details,
  openingHours = null,
  jumpTo = null,
}: ProfileStylePreviewProps) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Tap Your Page: a part of the page in a dashed outline with its name on
  // it; the one they're changing is drawn solid. Its content takes no
  // touches, so a tap anywhere on it picks the part.
  const zone = (part: CustomPartKey, label: string, node: React.ReactNode, onHero = false) => {
    if (!editParts) return node;
    const on = editParts.active === part;
    return (
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => editParts.onPress(part)}
        accessibilityRole="button"
        accessibilityState={{ selected: on }}
        accessibilityLabel={tr('discover.page.tapToChangeA11y', { name: label })}
        style={[
          onHero ? styles.zoneHero : styles.zone,
          { borderColor: editParts.accent, borderStyle: on ? "solid" : "dashed", borderWidth: on ? 2.5 : 1.5 },
        ]}
      >
        <View pointerEvents="none">{node}</View>
        <View pointerEvents="none" style={[styles.zoneLabel, { backgroundColor: editParts.accent }]}>
          <Text style={[styles.zoneLabelText, { color: onAccentInk(editParts.accent).text }]}>{label}</Text>
        </View>
      </TouchableOpacity>
    );
  };
  const { finish, motion, shape, pageStyle: styleKey, custom, monogram, styleExtra, nameCase, selfies } = parseThemeKey(themeKey);
  // As on the page: Maison letters its titles in the picked Business Name Font too.
  const pageStyle = withTitleFont(getPageStyle(styleKey, custom, monogram, styleExtra, nameCase, selfies), brandFont);
  const bodyFont = customTextStyle(pageStyle);
  const baseTheme = resolveProviderTheme(themeKey);
  // As on the profile: a veil page (Sheer) puts the content on dark glass.
  const veilTheme = pageStyle.veilPage ? veilPageTheme(baseTheme) : null;
  const OP = veilTheme ?? (pageStyle.barePage ? { ...baseTheme, bg: gradient[0] ?? baseTheme.hero } : baseTheme);
  const accentForStyle = veilTheme ? veilAccent(rawAccent) : rawAccent;
  const readableAccent = readableProfileAccent(accentForStyle, OP.bg, OP.card);
  // As on the real page (providerPagePalette).
  const accent = accentOnPage(pageStyle, readableAccent, OP.bg);
  // A shape filled with their colour is filled with it as picked (providerPagePalette's accentFill).
  const fill = isSolidHex(rawAccent) ? rawAccent : accent;
  const squareCards = shape === "square";
  // Make-your-own colours on a page with no content card: one role each (colourParts).
  const byRole = spreadsColoursByRole(pageStyle, themeKey);

  // As ProviderProfileScreen works them out.
  // Latte's top is the first band of its pour, so its ink follows that band.
  const pourTop = pageStyle.hero === "pourTop" ? latteShade(accent, OP.bg, 0) : null;
  // Typeset and Serenade use their background colour across the whole page,
  // so their business name follows that colour even over a background photo.
  const heroIsDark = pageStyle.barePage ? isDarkColor(OP.bg) : pourTop ? isDarkColor(pourTop) : heroIsDarkForStyle(pageStyle) || !!backgroundImage || isDarkColor(gradient[0] ?? OP.hero);
  const heroText = heroIsDark ? "#FFFFFF" : "#26201E";
  const heroSub = heroIsDark ? "rgba(255,255,255,0.96)" : "rgba(38,32,30,0.78)";
  const cardBg = withAlpha(OP.card, OP.isDark ? 0.5 : 0.9);
  const blurTint = OP.isDark ? ("dark" as const) : ("light" as const);
  const blurIntensity = OP.isDark ? 35 : 25;
  const highlight = (OP.isDark
    ? ["rgba(255,255,255,0.08)", "transparent"]
    : ["rgba(255,255,255,0.3)", "transparent"]) as [string, string];
  // As providerPagePalette: Duet, Calling Card, Boutique, Lounge and Stripes
  // draw the stars, years and pill on a card or strip, in that colour's ink.
  const detailsOnCard = detailsSitOnCard(pageStyle);
  const cardDetailsInk = pageStyle.hero === "stripes"
    ? inkOnCard(stripesHeroColour(accent))
    : pageStyle.hero === "lounge"
      ? inkOnCard(veilTheme ? veilTheme.sheetFill : OP.bg)
      : inkOnCard(OP.card);
  const detailsText = detailsOnCard ? cardDetailsInk.text : heroText;
  const detailsSub = detailsOnCard ? cardDetailsInk.sub : heroSub;
  const detailsShadow = heroIsDark && !detailsOnCard;
  const policyRows = details?.policyRows.length ? details.policyRows : PREVIEW_POLICY_ROWS;

  const palette: PageStylePalette = useMemo(() => ({
    text: OP.text,
    sub: OP.sub,
    border: OP.border,
    separator: OP.sep,
    background: OP.bg,
    cardBackground: cardBg,
    accent,
    accentFill: fill,
    blurTint,
    blurIntensity,
    highlightColors: highlight,
    squareCards,
    pageStyle,
    sectionTitles,
    roleCard: byRole ? OP.card : null,
  }), [OP.text, OP.sub, OP.border, OP.sep, OP.bg, OP.card, byRole, cardBg, accent, fill, blurTint, blurIntensity, highlight[0], squareCards, pageStyle, sectionTitles]); // eslint-disable-line react-hooks/exhaustive-deps

  const page = sheetInk(OP.bg);
  // Their colour as a line on the page (the picked tab's underline), lifted to read there.
  const sheetAccent = accentOnSheet(accent, OP.bg);
  const cardInk = sectionInk(palette);
  // Latte and Torn Paper: each section on its own band (the same palette on every other style).
  const banded = isBanded(pageStyle);
  // Latte only: its Book bar at the foot.
  const pour = pageStyle.cards === "pour";
  // The provider's order as they drag it, or the style's; banded and
  // alternating styles colour each section by its place, as the page does.
  const previewOrder = useMemo(() => resolveBlockOrder(sectionOrder, pageStyle), [sectionOrder, pageStyle]);
  const previewSlots = useMemo(() => sectionSlots(previewOrder, pageStyle, false), [previewOrder, pageStyle]);
  const orderedPalette = useMemo(
    () => (previewSlots ? { ...palette, sectionSlots: previewSlots } : palette),
    [palette, previewSlots],
  );
  const classicCombined = isClassicCombined(pageStyle);
  // The sign-off on a banded style is the last band, as on the page.
  const signOffPalette = pourPalette(palette, "disclaimer");
  // The photos in the spots further down the page, picked as the page picks
  // them (page/pagePhotoPicks). A style browsed on its own, with no
  // portfolio, uses the top's photos instead.
  const spotSet = useMemo(
    () => pageSpotPhotoSet(portfolio ?? (photoUris ?? []).map((uri, index) => ({ id: `top-${index}`, image_url: uri })), photoPicks),
    [portfolio, photoUris, photoPicks],
  );
  const selfiePhotos = spotSet.tagMe;
  const previewHandle = instagramHandle(details?.instagram ?? "");
  // Maison's pale boxes: where they're based and the days they're open.
  const maisonFactList = useMemo(
    () => (pageStyle.maisonPage ? maisonFacts({ location, openingHours, deposit: null, patchTests: { needed: 0, of: 0 } }) : []),
    [pageStyle.maisonPage, location, openingHours],
  );
  // The sheet's own top is the first place's colour, whichever section holds it.
  const topPalette = pourPalette(palette, "about");
  const aboutPalette = pourPalette(orderedPalette, "about");
  const policiesPalette = pourPalette(orderedPalette, "policies");
  const servicesPalette = pourPalette(orderedPalette, "services");
  const policyPagesPalette = pourPalette(orderedPalette, "policyPages");
  const reviewsPalette = pourPalette(orderedPalette, "reviews");
  const cheapest = pour && content?.services?.length
    ? content.services.reduce((low, service) => (service.price < low.price ? service : low))
    : null;
  const surface = serviceCardSurface(pageStyle, { card: OP.card, accent, sheet: OP.bg, roleCard: byRole ? OP.card : null });
  const arches = pageStyle.serviceLayout === "archTiles" || pageStyle.serviceLayout === "afterDarkArches";
  // Custom's The Works: two across, with no photos.
  const works = pageStyle.serviceLayout === "works";
  // Arc: side by side like price plans.
  const arcPlans = pageStyle.serviceLayout === "arcPlans";
  const arcBook = pageStyle.buttonShape === "arcPill";
  // Maison's Shop Menu, on Maison and Custom: a photo card for each group,
  // then each service on a fine rule, no photo, a square outlined BOOK.
  const maisonRows = pageStyle.serviceLayout === "maisonMenu";
  const maisonBook = pageStyle.buttonShape === "maisonBox";
  // Mosaic's Numbered Tiles: a small square outlined BOOK in heavy capitals.
  const mosaicBook = pageStyle.buttonShape === "mosaicBox";
  // Bento: each service a rounded outlined tile, "1/" over the name in condensed capitals.
  const bentoMenu = pageStyle.serviceLayout === "bentoMenu";
  // Mosaic: two across, a tall photo over each name.
  const tiles = pageStyle.serviceLayout === "tiles" || pageStyle.serviceLayout === "mosaicTiles" || arches || works || arcPlans;
  // Lookbook draws Riviera's wide photo on top; Raw and Cover Story have no photos.
  const looks = pageStyle.serviceLayout === "lookTiles";
  // Custom's Card Deck: the top card drawn like Riviera's, two more tilted behind.
  const deck = pageStyle.serviceLayout === "deck";
  // Linen: one card at a time, the photos either side leaning away behind it.
  const linenSwipe = pageStyle.serviceLayout === "linenSwipe";
  // Custom's Photo Wheel: drawn at rest, the photos either side tilted on the rim.
  const wheelSwipe = pageStyle.serviceLayout === "photoWheel";
  const turning = linenSwipe || wheelSwipe;
  const photoCards = pageStyle.serviceLayout === "photoCards" || looks || deck || turning;
  const specs = pageStyle.serviceLayout === "specRows";
  const contents = pageStyle.serviceLayout === "contents";
  // Planner: the length on the left like a diary's time.
  const slots = pageStyle.serviceLayout === "slots";
  // Stepped: a big outlined number, a solid block Book in the page's ink.
  const steps = pageStyle.serviceLayout === "stepRows";
  const blockBook = pageStyle.buttonShape === "block";
  // Desktop: rows in a window, a small chrome pill.
  const osRows = pageStyle.serviceLayout === "osRows";
  const statementRows = pageStyle.serviceLayout === "statementRows";
  // Plush: pills with no photo, the name in spaced capitals, a small underlined BOOK.
  const plushPills = pageStyle.serviceLayout === "plushPills";
  const plushLink = pageStyle.buttonShape === "plushLink";
  // After Dark: BOOK over a fine line in the ink.
  const afterDarkBook = pageStyle.buttonShape === "afterDarkLine";
  // Afterglow: raised cards with no photo, the name in chunky lowercase, an outlined pill.
  const glowCards = pageStyle.serviceLayout === "afterglowCards";
  const glowCardBook = pageStyle.buttonShape === "afterglowPill";
  const afterglow = glowCards || glowCardBook ? afterglowColours(accent, OP.bg) : null;
  // Zebra: rows with no photo, the name in heavy caps, an arrow for Book.
  const zebraRows = pageStyle.serviceLayout === "zebraRows";
  // Pinstripe: outlined boxes with no photo, the name in spaced serif capitals, a dashed Book.
  const pinRows = pageStyle.serviceLayout === "pinstripeRows";
  const pinBook = pageStyle.buttonShape === "pinstripeDashed";
  // Parlour: rows on the panel with no photo, a drawn round button, the name in a serif, BOOK underlined.
  const parlourRows = pageStyle.serviceLayout === "parlourRadios";
  const parlourBook = pageStyle.buttonShape === "parlourLink";
  const parlour = pageStyle.parlourPage || parlourRows || parlourBook ? parlourColours(accent, OP.bg) : null;
  // Linen: the glossy pill in their colour.
  const linenBook = pageStyle.buttonShape === "linenPill";
  const linen = pageStyle.linenPage || linenSwipe || linenBook ? linenColours(accent, OP.bg) : null;
  // Zine: torn paper strips with no photo, the name in heavy caps, a round sticker for Book.
  const zineRows = pageStyle.serviceLayout === "zineStrips";
  const zineBook = pageStyle.buttonShape === "zineSticker";
  const zebraBook = pageStyle.buttonShape === "zebraArrow";
  // Reel: rows with no photo, the name in heavy caps, an outlined pill of their colour.
  const reelRows = pageStyle.serviceLayout === "reelRows";
  // Billboard: no thumbnail, its square tabs, and a poster under each
  // service with a photo, as on the page (page/ProviderPageServices).
  const billboardRows = pageStyle.serviceLayout === "billboardList";
  const billboard = (pageStyle.billboardPage || billboardRows) && isSolidHex(accent) && isSolidHex(OP.bg) ? billboardColours(accent, OP.bg) : null;
  const reelBook = pageStyle.buttonShape === "reelPill";
  const reel = reelRows || reelBook ? reelColours(isSolidHex(accent) ? accent : "#D6247F", isSolidHex(OP.bg) ? OP.bg : "#FFFFFF") : null;
  const glamRows = pageStyle.serviceLayout === "glamRows";
  const hazeMenu = pageStyle.serviceLayout === "hazeMenu";
  // Blur: no photos, the name in heavy capitals, "book" circled by hand.
  const blurRows = pageStyle.serviceLayout === "blurRows";
  const blurBook = pageStyle.buttonShape === "blurCircle";
  // Signpost: no photos, each name in capitals; Book a cream pill.
  const signposts = pageStyle.serviceLayout === "signposts";
  // Custom's Zigzag: a bigger photo, swapping sides row by row.
  const zigzag = pageStyle.serviceLayout === "zigzag";
  // Custom's Table: no photos, the name, time and price in columns under headings.
  const priceTable = pageStyle.serviceLayout === "priceTable";
  // Custom's Letter Board: Table's columns without the headings, in white
  // condensed capitals on a black board in a wooden frame.
  const board = pageStyle.serviceLayout === "letterBoard";
  const columns = priceTable || board;
  const signpostBook = pageStyle.buttonShape === "signpostPill";
  // Spotlight: no photos, the name in a serif.
  const satinMenu = pageStyle.serviceLayout === "satinMenu";
  // Backdrop: the chosen group's services in up to four rows of tall cards,
  // each row running sideways, as on the profile (ProviderPageServices).
  const backdropCards = pageStyle.serviceLayout === "backdropRows";
  const osBook = pageStyle.buttonShape === "osPill";
  // Velvet: brushed metal from the accent.
  const metalBook = pageStyle.buttonShape === "metalPill";
  const visitBook = pageStyle.buttonShape === "visit";
  const dollBook = pageStyle.buttonShape === "dollPill";
  const spotlight = pageStyle.serviceLayout === "spotlight";
  const pills = pageStyle.serviceLayout === "pillMenu";
  // Poster: the name in bold caps, no pill.
  const capsNames = pageStyle.serviceLayout === "capsMenu";
  const menu = pageStyle.serviceLayout === "menu" || pills || capsNames;
  const textLink = pageStyle.buttonShape === "textLink";
  // Mosaic's small square BOOK is an outline in the ink too.
  const outlineBook = pageStyle.buttonShape === "outline" || pageStyle.buttonShape === "shopBox" || pageStyle.buttonShape === "mosaicBox";
  const arrowBook = pageStyle.buttonShape === "arrowPill";
  const shopBook = pageStyle.buttonShape === "shopBox";
  // Neon: a round outline in the accent, spaced caps.
  const glowBook = pageStyle.buttonShape === "glowPill";
  // Capsule: a full pill in the page's ink, the word in lowercase.
  const darkPillBook = pageStyle.buttonShape === "darkPill";
  const inkPillBook = pageStyle.buttonShape === "inkPill" || pageStyle.buttonShape === "bulletinPill";
  // Moodboard: a fine outline pill in the ink, thin spaced caps; services as
  // rows of a serif name and a light price.
  const captionBook = pageStyle.buttonShape === "captionPill";
  const tagged = pageStyle.serviceLayout === "taggedRows";
  const pageServiceInk = surface && servicesSitOnPage(pageStyle) ? (banded ? sheetInk(servicesPalette.background) : page) : { text: OP.text, sub: OP.sub };
  // Collage: each service on a box in their accent, in the ink that reads on it.
  const inkRows = pageStyle.serviceLayout === "inkRows";
  const inkRowFill = inkRows ? (byRole ? OP.card : inkRowBox(accent, OP.bg)) : accent;
  // Make-your-own colours by role: the words in a Card-coloured box read on it.
  const roleBoxInk = byRole && surface && isSolidHex(surface.backgroundColor) ? readableInk(surface.backgroundColor) : null;
  const serviceInk = board ? { text: BOARD.letters, sub: BOARD.sub } : roleBoxInk ?? (inkRows ? sheetInk(inkRowFill) : zineRows ? sheetInk(ZINE_PAPER) : pageServiceInk);
  const boardBook = isSolidHex(accent) ? accentOnSheet(accent, BOARD.felt, 4.5) : BOARD.heading;
  const fontScale = resolveProviderFontScale(brandFont);

  const lines = (colour: string, widths: number[] = [100, 92, 64]) => (
    <View style={styles.lines}>
      {widths.map((w, i) => (
        <View key={i} style={[styles.line, { width: `${w}%`, backgroundColor: colour }]} />
      ))}
    </View>
  );

  const jumpKeys: PageSectionKey[] = ["about", "services", "policies", "reviews"];
  const about = content?.about.trim() ?? "";
  // Their About in the section's ink, or the bars when they haven't written one.
  const aboutBody = (ink: string, barColour: string, widths?: number[]) => (
    <AboutWithPortrait uri={portraitUri} name={name} ringColor={ink} right={!!pageStyle.parlourPage} above={pageStyle.hero === "masthead" || pageStyle.hero === "sideBySide"}>
      {about
        ? full
          ? <ExpandableAboutText text={about} textStyle={[styles.aboutText, { color: ink }, pageStyle.parlourPage && styles.parlourAbout, bodyFont]} linkStyle={styles.aboutMoreRow} linkTextStyle={[styles.aboutMore, { color: ink }]} />
          : <Text style={[styles.aboutText, { color: ink }, pageStyle.parlourPage && styles.parlourAbout, bodyFont]} numberOfLines={4}>{about}</Text>
        : lines(barColour, widths)}
    </AboutWithPortrait>
  );
  // Their About in the top that carries it, lettered as the profile letters
  // it there (ProviderPageHero): Arch, Framed and the like in the top's ink
  // beside their portrait, Mosaic, Cocoa and Bulletin in their own capitals.
  // Bars when they haven't written one.
  const heroAboutKey = pageStyle.hero === "mosaicAbout" || pageStyle.hero === "bulletinTop" || pageStyle.hero === "cocoaTorn"
    ? pageStyle.hero
    : pageStyle.aboutInHero ? "inHero" : null;
  const heroAbout = (() => {
    if (!heroAboutKey) return null;
    if (!about) return lines(withAlpha(heroText, 0.45), [100, 94, 70]);
    const look = HERO_ABOUT_STYLES[heroAboutKey];
    const ink = look.ink === "text" ? heroText : heroSub;
    const centred = heroAboutKey === "bulletinTop" || heroAboutKey === "cocoaTorn";
    const text = (
      <ExpandableAboutText
        text={about}
        textStyle={[...look.text, { color: ink }, heroAboutKey === "inHero" && heroIsDark && styles.textShadow, heroAboutKey === "inHero" && bodyFont]}
        linkStyle={[styles.aboutMoreRow, centred && styles.aboutMoreCentred]}
        linkTextStyle={[styles.aboutMore, { color: heroText }]}
      />
    );
    return heroAboutKey === "inHero" ? (
      <AboutWithPortrait uri={portraitUri} name={name} ringColor={heroText} above={pageStyle.hero === "masthead" || pageStyle.hero === "sideBySide"}>
        {text}
      </AboutWithPortrait>
    ) : text;
  })();
  // Two or more types (LASHES, BROWS): the switch above the categories, and
  // only the picked type's categories under it, as on the profile.
  const serviceTypes = useMemo(() => content?.serviceTypes ?? [], [content?.serviceTypes]);
  const [selectedType, setSelectedType] = useState(serviceTypes[0] ?? "");
  const shownType = serviceTypes.includes(selectedType) ? selectedType : serviceTypes[0] ?? "";
  const typeSwitch = serviceTypes.length > 1;
  const typeCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const category of content?.categories ?? []) {
      const type = content?.categoryTypes?.[category] ?? "";
      counts[type] = (counts[type] ?? 0) + (content?.servicesByCategory?.[category]?.length ?? 0);
    }
    return counts;
  }, [content?.categories, content?.categoryTypes, content?.servicesByCategory]);
  // Memoised: a fresh [] each render re-ran the effect below every render.
  const categories = useMemo(
    () => (content?.categories ?? []).filter(category => !typeSwitch || content?.categoryTypes?.[category] === shownType),
    [content?.categories, content?.categoryTypes, typeSwitch, shownType],
  );
  const [selectedCategory, setSelectedCategory] = useState(categories[0] ?? "");
  useEffect(() => {
    if (categories.length > 0 && !categories.includes(selectedCategory)) setSelectedCategory(categories[0] ?? "");
  }, [categories, selectedCategory]);
  const servicesForSelected = content?.servicesByCategory?.[selectedCategory]
    ?? (selectedCategory === categories[0] ? content?.services : undefined)
    ?? [];
  // Info Reg shows the lot. Branding keeps two outline cards and lists none of
  // their services: it's about the look, not the menu (owner, 2026-11-18).
  const services = full ? servicesForSelected : [];
  const categoryDescription = full ? content?.categoryDescriptions?.[selectedCategory]?.trim() : undefined;

  // Policy pictures, in the layout Branding → Policy Pictures picks. Classic
  // keeps them behind the About card's Policy tab, as on the profile.
  const { policyLook } = parseThemeKey(themeKey);
  const policyPlacement = policyPicturePlacement(policyLook);
  const pages = policyPages ?? [];
  const edges = usePolicyEdgeColours(pages, policyEdges ?? NO_EDGES);
  const showPolicyPages = pageStyle.key !== "classic" && pages.length > 0;

  // The portfolio, in the style's own photo layout and heading.
  const portfolioItems = portfolio !== undefined
    ? (portfolio as DbPortfolioItem[])
    : full ? [] : PLACEHOLDER_PORTFOLIO;
  // Tonal: every part on a soft card in a wash of their colour, as on the profile.
  const tonal = pageStyle.tonalPage && isSolidHex(accent) && isSolidHex(OP.bg) ? tonalColours(accent, OP.bg, byRole ? OP.card : null) : null;
  // Glaze: every part on a soft card in a blush of their colour, as on the profile.
  const glaze = pageStyle.glazePage && isSolidHex(accent) && isSolidHex(OP.bg) ? glazeColours(accent, OP.bg) : null;
  // Glaze's menu card beside the phone: each category, from its lowest
  // price, with a photo of its own or one picked for beside the menu.
  const glazeCategories = useMemo<GlazeCategory[]>(() => {
    if (!pageStyle.glazePage) return [];
    return (content?.categories ?? [])
      .map((name, index) => {
        const list = content?.servicesByCategory?.[name] ?? (index === 0 ? content?.services ?? [] : []);
        return { name, list };
      })
      .filter(({ list }) => list.length > 0)
      .map(({ name, list }, index) => ({
        name,
        from: tr("discover.page.glazeFrom", { price: Math.min(...list.map(service => service.price)) }),
        count: list.length,
        uri: list.map(service => service.imageUri).find((uri): uri is string => !!uri) ?? glazeCategoryStandIn(spotSet, index),
      }));
  }, [pageStyle.glazePage, content?.categories, content?.servicesByCategory, content?.services, spotSet]);
  // Shop Menu's photo card for each group, as on the profile.
  const maisonCategories = useMemo<MaisonCategory[]>(() => {
    if (!maisonRows) return [];
    return categories.map((category, index) => {
      const list = content?.servicesByCategory?.[category] ?? (index === 0 ? content?.services ?? [] : []);
      return { name: category, count: list.length, image: list.map(service => service.imageUri).find((uri): uri is string => !!uri) ?? null };
    });
  }, [maisonRows, categories, content?.servicesByCategory, content?.services]);
  // Glaze's menu (its tabs, product cards and panel): on Glaze, and on a
  // Custom page with its Product Cards, in the profile's colours for them.
  const glazeMenu = glaze ?? (pageStyle.serviceLayout === "glazeRail"
    ? glazeColours(isSolidHex(accent) ? accent : "#6E1F3F", isSolidHex(OP.bg) ? OP.bg : "#F6DDE3")
    : null);
  const portfolioSection = (
    <ProviderPortfolioSection
      items={portfolioItems}
      palette={orderedPalette}
      onOpenImage={noop}
      interactiveImages={false}
      tonal={pageStyle.photoLayout === "tonalLooks" ? { name, onInstagram: noop } : undefined}
      glaze={pageStyle.photoLayout === "glazeBoard" ? { name } : undefined}
    />
  );
  // Riviera's pinned Book bar: their cheapest service, as on the profile.
  const pinnedLines: PinnedBarLine[] = pinnedBarServices(content?.services ?? []).map((service, index) => ({
    key: `${index}-${service.name}`,
    name: service.name,
    detail: service.minutes > 0 ? `${previewPrice(service.price)} · ${formatDurationMinutes(service.minutes)}` : previewPrice(service.price),
  }));
  const squareButtons = pageStyle.buttonShape === "square";
  // Book as the style draws it; with make-your-own colours on a page with
  // no content card it is the accent, whatever the style drew it in.
  const styleBookButton: StyleProp<ViewStyle> = [styles.bookPill, pageStyle.buttonShape === "square" && styles.bookSquare, { backgroundColor: textLink || outlineBook || glowBook || captionBook ? "transparent" : fill }, outlineBook && [styles.bookOutline, { borderColor: serviceInk.text }], glowBook && [styles.bookOutline, { borderColor: accent }], captionBook && [styles.bookOutline, { borderColor: serviceInk.text }], darkPillBook && { backgroundColor: serviceInk.text }, inkPillBook && { backgroundColor: serviceInk.text }, pageStyle.buttonShape === "softBox" && styles.bookSoftBox, shopBook && styles.bookShopBox, arrowBook && styles.bookArrow, dollBook && styles.bookDoll, blockBook && [styles.bookBlock, { backgroundColor: serviceInk.text }], osBook && styles.bookOs, inkRows && { backgroundColor: serviceInk.text }, metalBook && [styles.bookMetal, { borderColor: withAlpha(serviceInk.text, 0.6) }], visitBook && [styles.bookVisit, { borderColor: serviceInk.text }], blurBook && styles.bookBlur, signpostBook && { backgroundColor: signpostColours(accent, OP.bg).pill }, plushLink && styles.bookPlush, afterDarkBook && [styles.bookAfterDark, { borderBottomColor: serviceInk.text }], zebraBook && styles.bookPlush, pinBook && [styles.bookOutline, styles.bookPinstripe, { backgroundColor: "transparent", borderColor: serviceInk.text }], parlourBook && styles.bookParlour, zineBook && [styles.bookZine, { backgroundColor: zineColours(fill, OP.bg).second }], glowCardBook && [styles.bookOutline, { backgroundColor: "transparent", borderColor: afterglow?.heavy ?? serviceInk.text }], reelBook && reel && [styles.bookOutline, styles.bookReel, { backgroundColor: "transparent", borderColor: reel.script }], linenBook && linen && [styles.bookLinen, { backgroundColor: linen.button[1], borderColor: linen.rim }], (maisonBook || mosaicBook) && [styles.bookOutline, styles.bookSquareBox, mosaicBook && styles.bookMosaicBox, { backgroundColor: "transparent", borderColor: serviceInk.text }], arcBook && styles.bookArc];
  const styleBookWord: StyleProp<TextStyle> = [styles.bookText, pageStyle.buttonShape === "square" && styles.bookSquareText, { color: textLink ? (board ? boardBook : accent) : outlineBook || glowBook || captionBook ? serviceInk.text : onAccentInk(fill).text }, textLink && styles.bookLinkText, (shopBook || glowBook) && styles.bookShopText, captionBook && styles.bookCaptionText, darkPillBook && [styles.bookDarkPillText, { color: isDarkColor(serviceInk.text) ? "#FAF8F3" : "#26241F" }], inkPillBook && [styles.bookDarkPillText, { color: OP.bg }], dollBook && styles.bookDollText, blockBook && [styles.bookBlockText, { color: OP.bg }], osBook && styles.bookOsText, inkRows && { color: inkRowBookWord(accent, serviceInk.text, inkRowFill) }, metalBook && [styles.bookMetalText, { color: velvetMetalInk(accent) }], visitBook && [styles.bookVisitText, { color: serviceInk.text }], blurBook && [styles.bookBlurText, { color: serviceInk.text }], signpostBook && [styles.bookBlurText, { color: signpostColours(accent, OP.bg).pillInk }], plushLink && [styles.bookPlushText, { color: serviceInk.text }], afterDarkBook && [styles.bookAfterDarkText, { color: serviceInk.text }], zebraBook && [styles.bookZebraText, { color: serviceInk.text }], pinBook && [styles.bookPinstripeText, { color: serviceInk.text }], parlourBook && [styles.bookParlourText, { color: parlour?.accent ?? accent }], zineBook && [styles.bookZineText, { color: zineColours(fill, OP.bg).onSecond }], glowCardBook && [styles.bookAfterglowText, { color: serviceInk.text }], reelBook && reel && [styles.bookReelText, { color: reel.text }], linenBook && linen && [styles.bookLinenText, { color: linen.onButton }], maisonBook && [styles.bookMaisonText, { color: serviceInk.text }], mosaicBook && [styles.bookMosaicText, { color: serviceInk.text }], arcBook && styles.bookArcText];
  const roleBook = byRole ? bookByRole(styleBookButton, fill, OP.bg) : null;
  // An outlined Book a style draws on its own (Backdrop's rows), in the accent.
  const roleLine = byRole ? bookByRole(null, accent, OP.bg).ink : null;
  const bookButton = roleBook ? [styleBookButton, roleBook.button] : styleBookButton;
  const bookWord = roleBook ? [styleBookWord, { color: roleBook.ink }] : styleBookWord;
  // Where the sheet starts, for the hero finish and moving background.
  const [sheetTop, onSheetTop] = useSheetTop();
  // Branding's Preview jumps to where a change was made: each section's top
  // (and the foot's) as laid out, read once the change has redrawn the page.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const placeTops = useRef<Partial<Record<MeasuredPlace, number>>>({});
  const sheetTopRef = useRef(sheetTop);
  useEffect(() => { sheetTopRef.current = sheetTop; }, [sheetTop]);
  const jumpSeen = useRef(jumpTo?.n ?? 0);
  useEffect(() => {
    if (!jumpTo || jumpTo.n === jumpSeen.current) return;
    jumpSeen.current = jumpTo.n;
    const timer = setTimeout(() => {
      const y = scrollYFor(jumpTo.place, sheetTopRef.current, placeTops.current, JUMP_HEADROOM);
      if (y !== null) scrollRef.current?.scrollTo({ y, animated: true });
    }, JUMP_DELAY_MS);
    return () => clearTimeout(timer);
  }, [jumpTo]);
  // The Preview's own width, so tops that size from the width (Boutique,
  // Stripes) keep the page's proportions beside the column of styles.
  const [previewWidth, setPreviewWidth] = useState<number | null>(null);

  // The sections the preview draws, by key, in the provider's order
  // (Branding → Layout) or the style's own (page/sectionOrder.ts). Info Reg's
  // extra pieces ride with the section they follow.
  const previewBlocks: Partial<Record<PageBlockKey, React.ReactNode>> = {
    // Classic's tabbed About / Policy card, at About's place.
    about: classicCombined ? (
      // Classic's tabbed About / Policy card.
      <View style={[styles.aboutCardShadow, squareCards && styles.square]}>
      <BlurView
        intensity={blurIntensity}
        tint={blurTint}
        style={[styles.aboutCard, { backgroundColor: cardBg, borderColor: OP.border }, squareCards && styles.square]}
      >
        <LinearGradient colors={highlight} style={StyleSheet.absoluteFill} />
        <View style={[styles.tabs, { borderBottomColor: OP.border }]}>
          <View style={[styles.tab, { borderBottomColor: accent }]}>
            <Text style={[styles.tabText, { color: OP.text }]}>{ownSectionTitle(sectionTitles, 'about') ?? tr('discover.profile.tab.about')}</Text>
          </View>
          <View style={styles.tab}>
            <Text style={[styles.tabText, { color: OP.sub }]}>{ownSectionTitle(sectionTitles, 'policies') ?? tr('discover.profile.tab.policy')}</Text>
          </View>
        </View>
        {aboutBody(OP.text, OP.sep)}
      </BlurView>
      </View>
    ) : (
      glaze ? (
                      // Glaze: their About on the blush card beside their portrait.
                      zone("surface", "Sections", (
                        <View style={styles.tonalBlock}>
                          <GlazeAbout colours={glaze} title={ownSectionTitle(sectionTitles, "about")}>
                            {about ? (
                              <Text style={[styles.glazeAbout, { color: glaze.ink }]} numberOfLines={full ? undefined : 5}>{about}</Text>
                            ) : lines(glaze.faint, [100, 92, 64])}
                          </GlazeAbout>
                          {/* The menu card, and the phone with the photos picked for beside it. */}
                          <GlazeMenuCard categories={glazeCategories} photoUris={spotSet.menu} colours={glaze} />
                        </View>
                      ))
                    ) : tonal ? (
                      // Tonal: their portrait, the About big, Message.
                      zone("surface", "Sections", (
                        <View style={styles.tonalBlock}>
                          <TonalAbout uri={portraitUri} name={name} lead="" colours={tonal} onMessage={noop}>
                            {about ? (
                              <Text style={[TONAL_ABOUT_TYPE, { color: tonal.ink }]} numberOfLines={full ? undefined : 4}>{about}</Text>
                            ) : lines(tonal.faint, [100, 92, 64])}
                          </TonalAbout>
                        </View>
                      ))
                    ) : !pageStyle.aboutInHero && pageStyle.aboutOnBand ? (
                      <AccentBandSection section="about" palette={orderedPalette} waves={false}>
                        {aboutBody(onAccentInk(fill).text, withAlpha(onAccentInk(fill).text, 0.35))}
                      </AccentBandSection>
                    ) : drawsStyleAbout(pageStyle) ? (
                      // The style's own About, or the plain one signed off: the
                      // part the page draws (page/ProviderPageStyleAbout).
                      zone("surface", "Sections", (
                        <ProviderPageStyleAbout
                          pageStyle={pageStyle}
                          aboutText={about}
                          name={name}
                          portraitUri={portraitUri}
                          kicker={kicker}
                          accent={accent}
                          accentFill={fill}
                          pageBg={OP.bg}
                          aboutPalette={aboutPalette}
                          bodyFont={bodyFont}
                          aboutPhotos={spotSet.about}
                          aboutPicks={spotSet.aboutPicks}
                          instagram={details?.instagram ?? ""}
                          onMessage={noop}
                          onInstagram={details?.instagram ? noop : undefined}
                          onBook={noop}
                          placeholder={lines(sectionInk(aboutPalette).separator)}
                        />
                      ))
                    ) : null
    ),
    policies: classicCombined ? null : (
      glaze ? zone("policies", "Policies", (
                      // Glaze: the rows on the pale card, the title inside it.
                      <GlazeCard colour={glaze.card} style={styles.tonalPolicies}>
                        <PageSection section="policies" palette={policiesPalette} bare>
                          <StyledPolicyList rows={policyRows} palette={policiesPalette} ink={{ text: glaze.ink, sub: glaze.soft }} />
                        </PageSection>
                      </GlazeCard>
                    )) : pageStyle.afterDarkPage ? zone("policies", "Policies", (
                      // After Dark: the rows over the photo picked for behind them, faded into the page.
                      <AfterDarkBackdrop uri={spotSet.policies} colours={afterDarkColours(accent, isSolidHex(policiesPalette.background) ? policiesPalette.background : OP.bg)}>
                        <PageSection section="policies" palette={policiesPalette} bare>
                          <StyledPolicyList
                            rows={policyRows}
                            palette={policiesPalette}
                            ink={{
                              text: afterDarkColours(accent, isSolidHex(policiesPalette.background) ? policiesPalette.background : OP.bg).ink,
                              sub: afterDarkColours(accent, isSolidHex(policiesPalette.background) ? policiesPalette.background : OP.bg).soft,
                            }}
                          />
                        </PageSection>
                      </AfterDarkBackdrop>
                    )) : tonal ? zone("policies", "Policies", (
                      // Tonal: the rows on their own soft card.
                      <TonalCard colour={tonal.card} style={styles.tonalPolicies}>
                        <PageSection section="policies" palette={policiesPalette} bare>
                          <StyledPolicyList rows={policyRows} palette={policiesPalette} ink={{ text: tonal.ink, sub: tonal.ink }} />
                        </PageSection>
                      </TonalCard>
                    )) : pageStyle.policies === "band" ? (
                      <AccentBandSection section="policies" palette={orderedPalette}>
                        <StyledPolicyList rows={policyRows} palette={orderedPalette} ink={onAccentInk(fill)} />
                      </AccentBandSection>
                    ) : zone("policies", "Policies", (
                      <PageSection section="policies" palette={policiesPalette} bare={policiesBringOwnSurface(pageStyle)}>
                        <StyledPolicyList
                          rows={policyRows}
                          palette={policiesPalette}
                          ink={policiesBringOwnSurface(pageStyle) ? sheetInk(policiesPalette.background) : sectionInk(policiesPalette)}
                        />
                      </PageSection>
                    ))
    ),
    // Services (on Latte, all of it on the services band).
    services: (
      <View style={pourBandStyle(servicesPalette)}>
        {bandEdge(servicesPalette)}
        {maisonFactList.length > 0 ? (
          // Maison: the facts they've set in pale boxes, two across, before the menu.
          <View style={styles.maisonFacts}>
            <MaisonFacts
              facts={maisonFactList}
              box={maisonColours(accent, servicesPalette.background).box}
              ink={sheetInk(servicesPalette.background).text}
              sub={sheetInk(servicesPalette.background).sub}
              fontKey={pageStyle.titleFontKey}
            />
          </View>
        ) : null}
        {pageStyle.hero === "glamTop" ? (
          // Glam: a big bold script line and their Instagram before the services.
          <GlamSlay kicker={kicker} instagram={details?.instagram ?? ""} ink={sheetInk(servicesPalette.background).text} accent={accent} page={servicesPalette.background} />
        ) : null}
      {framesOwnSections(pageStyle) || boxesServices(pageStyle) || glazeMenu ? null : pageStyle.heading === "plain" ? (
        <Text style={[styles.servicesTitle, { color: sheetInk(servicesPalette.background).text }]}>{tr('discover.profile.services')}</Text>
      ) : zone("headingStyle", "Headings", (
        <View>
          {pageStyle.divider && showsDividerAbove(servicesPalette, "services") ? <SectionDivider divider={pageStyle.divider} accent={accent} /> : null}
          <View
            style={[
              pageStyle.cards === "none" && [styles.servicesRule, { borderTopColor: page.separator }],
              // Stripes: the title sits lower on its strip, as on the profile.
              pageStyle.cards === "stripes" && styles.stripesServicesHeading,
              pageStyle.heading === "scriptLegend" && styles.centredServicesHeading,
            ]}
          >
            <PageSectionHeading section="services" palette={servicesPalette} />
          </View>
        </View>
      ))}
      {(() => {
      const serviceInk = sheetInk(servicesPalette.background);
      const list = (<>
      {typeSwitch ? (
        // As the profile's: a plain underline row, not a second row of pills.
        <View style={[styles.typeSwitch, { borderBottomColor: serviceInk.border }]}>
          {serviceTypes.map(type => {
            const on = type === shownType;
            const count = typeCounts[type] ?? 0;
            return (
              <TouchableOpacity key={type} style={[styles.typeTab, on && { borderBottomColor: sheetAccent }]} onPress={() => setSelectedType(type)} activeOpacity={0.7}>
                <Text style={[styles.typeTabText, { color: on ? serviceInk.text : serviceInk.sub, fontWeight: on ? "700" : "600" }]}>
                  {type}
                  {count > 0 ? `  ${count}` : ""}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
      {maisonRows && maisonCategories.length > 0 ? (
        // Shop Menu: a photo card for each group in place of the pills, as on the profile.
        <MaisonCategoryCards
          categories={maisonCategories}
          selected={selectedCategory || maisonCategories[0]!.name}
          onSelect={setSelectedCategory}
          kicker={name.toUpperCase()}
          colours={maisonColours(isSolidHex(accent) ? accent : "#26201E", isSolidHex(OP.bg) ? OP.bg : "#FFFFFF")}
          fontKey={pageStyle.titleFontKey}
        />
      ) : billboard && categories.length > 0 ? (
        // Billboard: grey square tabs in heavy capitals, as on the profile.
        <BillboardTabs categories={categories} selected={selectedCategory || categories[0] || ""} onSelect={setSelectedCategory} colours={billboard} />
      ) : glazeMenu ? (
        // Glaze: thin words with a degree mark, as on the profile.
        <GlazeTabs categories={categories.length > 0 ? categories : [kicker.split("·")[0]?.trim() || "Menu"]} selected={selectedCategory || categories[0] || kicker.split("·")[0]?.trim() || "Menu"} onSelect={setSelectedCategory} colours={glazeMenu} />
      ) : categories.length > 0 ? (
        // The profile's own pills: frosted, springing on press, and the
        // row scrolls rather than cutting names off.
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.pillScroll}
          contentContainerStyle={styles.pillScrollContent}
        >
          {categories.map(category => {
            const on = category === selectedCategory;
            return (
              <CategoryTabPill
                key={category}
                category={category}
                isSelected={on}
                onPress={() => setSelectedCategory(category)}
                cardBg={tonal ? (on ? tonal.ink : "transparent") : on ? fill : cardBg}
                blurIntensity={blurIntensity}
                blurTint={blurTint}
                borderColor={tonal ? tonal.ink : on ? "transparent" : OP.border}
                textColor={tonal ? (on ? tonal.card : tonal.ink) : on ? onAccentInk(fill).text : OP.text}
                square={squareCards}
              />
            );
          })}
        </ScrollView>
      ) : (
        <View style={styles.pillRow}>
          {[0, 1].map(index => (
            <View
              key={index}
              style={[
                styles.categoryPill,
                index === 0 ? { backgroundColor: fill } : { backgroundColor: cardBg, borderColor: OP.border, borderWidth: StyleSheet.hairlineWidth },
                squareCards && styles.square,
              ]}
            >
              <View style={[styles.pillBar, { backgroundColor: index === 0 ? withAlpha(onAccentInk(fill).text, 0.6) : OP.sep }]} />
            </View>
          ))}
        </View>
      )}
      {categoryDescription ? (
        <Text style={[styles.categoryDescription, { color: sheetInk(servicesPalette.background).sub }]}>{categoryDescription}</Text>
      ) : null}
      {glazeMenu && pageStyle.serviceLayout === "glazeRail" ? zone("services", "Services", (
        // Glaze: small white product cards in a row that swipes, as on the profile.
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled style={styles.tonalRow} contentContainerStyle={styles.glazeRowContent}>
            {(services.length > 0 ? services : [null, null, null]).map((service, index) => (
              <View key={service ? `${service.name}-${index}` : `blank-${index}`} style={[styles.glazeCard, { backgroundColor: glazeMenu.white }]}>
                <View style={[styles.glazePhoto, { backgroundColor: glazeMenu.tile }]}>
                  {service?.imageUri ? <Image source={{ uri: service.imageUri }} style={StyleSheet.absoluteFill} fadeDuration={0} /> : null}
                </View>
                {service ? (
                  <>
                    <Text style={[styles.glazeMaker, { color: glazeMenu.soft }]} numberOfLines={1}>{name}</Text>
                    <Text style={[styles.glazeName, { color: glazeMenu.ink }]} numberOfLines={2}>{service.name}</Text>
                  </>
                ) : (
                  <View style={styles.tonalBlank}>
                    <View style={[styles.line, { width: "70%", backgroundColor: glazeMenu.faint }]} />
                    <View style={[styles.line, { width: "40%", backgroundColor: glazeMenu.faint }]} />
                  </View>
                )}
                <View style={styles.glazeFoot}>
                  <Text style={[styles.glazeName, { color: glazeMenu.ink }]} numberOfLines={1}>{service ? previewPrice(service.price) : ""}</Text>
                  <View style={[styles.glazePlus, { backgroundColor: glazeMenu.ink }]} />
                </View>
              </View>
            ))}
          </ScrollView>
          <GlazeDots count={Math.max(services.length, 3)} index={0} colours={glazeMenu} />
        </View>
      )) : tonal && pageStyle.serviceLayout === "tonalCards" ? zone("services", "Services", (
        // Tonal: a card per service in a row that swipes, as on the profile.
        <View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} nestedScrollEnabled style={styles.tonalRow} contentContainerStyle={styles.tonalRowContent}>
            {(services.length > 0 ? services : [null, null]).map((service, index) => (
              <View key={service ? `${service.name}-${index}` : `blank-${index}`} style={[styles.tonalCard, { backgroundColor: tonal.card }]}>
                <Text style={[styles.tonalWord, { color: tonal.ink }]} numberOfLines={1}>
                  {tonalCategoryWord(selectedCategory || kicker.split("·")[0] || "menu")}
                </Text>
                <View>
                  <View style={[styles.tonalPhoto, { backgroundColor: withAlpha(tonal.ink, 0.1) }]}>
                    {service?.imageUri ? <Image source={{ uri: service.imageUri }} style={StyleSheet.absoluteFill} fadeDuration={0} /> : null}
                  </View>
                </View>
                {service ? (
                  <>
                    <View style={styles.tonalNameRow}>
                      <Text style={[styles.tonalName, { color: tonal.ink }]} numberOfLines={1}>{service.name.toUpperCase()}</Text>
                      <Text style={[styles.tonalName, { color: tonal.ink }]}>{previewPrice(service.price)}</Text>
                    </View>
                    <Text style={[styles.tonalLength, { color: tonal.ink }]}>{formatDurationMinutes(service.minutes)}</Text>
                  </>
                ) : (
                  <View style={styles.tonalBlank}>
                    <View style={[styles.line, { width: "70%", backgroundColor: tonal.faint }]} />
                    <View style={[styles.line, { width: "40%", backgroundColor: tonal.faint }]} />
                  </View>
                )}
                <View style={[styles.tonalPill, { borderColor: tonal.ink }]}>
                  <Text style={[styles.tonalPillText, { color: tonal.ink }]} numberOfLines={1}>
                    {(service ? `${tr('discover.page.book')} ${service.name} · ${previewPrice(service.price)}` : tr('discover.page.book')).toUpperCase()}
                  </Text>
                </View>
              </View>
            ))}
          </ScrollView>
          <TonalDots count={Math.max(services.length, 2)} index={0} colours={tonal} />
        </View>
      )) : backdropCards ? zone("services", "Services", (
        <View>
          {(services.length > 0 ? backdropRowSplit(services) : [[null, null, null]]).map((row, rowIndex) => (
            <ScrollView
              key={`backdrop-row-${rowIndex}`}
              horizontal
              showsHorizontalScrollIndicator={false}
              nestedScrollEnabled
              style={styles.backdropRow}
              contentContainerStyle={styles.backdropRowContent}
            >
              {row.map((service, index) => (
                <View key={service ? `${service.name}-${index}` : `blank-${index}`} style={[styles.backdropCard, { borderBottomColor: OP.border }]}>
                  <View style={[styles.backdropFrame, { backgroundColor: withAlpha(serviceInk.text, 0.05), borderColor: OP.border }]}>
                    {service?.imageUri ? (
                      <Image source={{ uri: service.imageUri }} style={StyleSheet.absoluteFill} fadeDuration={0} />
                    ) : (
                      <Text style={[styles.backdropLetter, { color: serviceInk.sub }]}>{service?.name.trim().charAt(0).toUpperCase() || "S"}</Text>
                    )}
                  </View>
                  {service ? (
                    <>
                      <Text style={[styles.backdropName, { color: serviceInk.text }]} numberOfLines={1}>{service.name}</Text>
                      <View style={styles.backdropMeta}>
                        <Text style={[styles.serviceMeta, { color: serviceInk.sub }, bodyFont]} numberOfLines={1}>{formatDurationMinutes(service.minutes)}</Text>
                        <Text style={[styles.backdropPrice, { color: serviceInk.text }]}>{previewPrice(service.price)}</Text>
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={[styles.line, { width: "70%", backgroundColor: withAlpha(serviceInk.text, 0.22) }]} />
                      <View style={[styles.line, { width: "40%", backgroundColor: withAlpha(serviceInk.text, 0.12) }]} />
                    </>
                  )}
                  <View style={[styles.bookPill, styles.bookOutline, styles.backdropBook, { borderColor: roleLine ?? serviceInk.text, backgroundColor: "transparent" }]}>
                    <Text style={[styles.bookText, { color: roleLine ?? serviceInk.text }]}>{pageStyle.bookLabel ?? "Book"}</Text>
                  </View>
                </View>
              ))}
            </ScrollView>
          ))}
        </View>
      )) : zone("services", "Services", <View style={tiles ? styles.tilesGrid : board ? styles.board : deck ? styles.deckStack : linenSwipe ? styles.linenStack : wheelSwipe ? styles.wheelStack : undefined}>{turning && services.length > 1 ? (
        <>
          <View pointerEvents="none" style={wheelSwipe ? [styles.wheelSide, styles.wheelSideLeft, { backgroundColor: linenColours(accent, OP.bg).frame }] : [styles.linenSide, styles.linenSideLeft, { backgroundColor: linenColours(accent, OP.bg).frame }]}>
            {services[services.length - 1]?.imageUri ? <Image source={{ uri: services[services.length - 1]!.imageUri! }} style={StyleSheet.absoluteFill} fadeDuration={0} /> : null}
          </View>
          <View pointerEvents="none" style={wheelSwipe ? [styles.wheelSide, styles.wheelSideRight, { backgroundColor: linenColours(accent, OP.bg).frame }] : [styles.linenSide, styles.linenSideRight, { backgroundColor: linenColours(accent, OP.bg).frame }]}>
            {services[1]?.imageUri ? <Image source={{ uri: services[1]!.imageUri! }} style={StyleSheet.absoluteFill} fadeDuration={0} /> : null}
          </View>
        </>
      ) : null}{deck && services.length > 1 ? (
        <>
          {services.length > 2 ? <View pointerEvents="none" style={[styles.deckBack, styles.deckBackFar, { backgroundColor: withAlpha(accent, 0.18) }]} /> : null}
          <View pointerEvents="none" style={[styles.deckBack, styles.deckBackNear, { backgroundColor: withAlpha(accent, 0.3) }]} />
        </>
      ) : null}{priceTable ? (
        <View style={[styles.tableHeader, { borderBottomColor: serviceInk.text }]}>
          <Text style={[styles.tableHeading, styles.tableHeadingName, { color: serviceInk.sub }]}>{tr('discover.page.tableService')}</Text>
          <Text style={[styles.tableTime, styles.tableHeading, { color: serviceInk.sub }]}>{tr('discover.page.tableTime')}</Text>
          <Text style={[styles.tablePrice, styles.tableHeading, { color: serviceInk.sub }]}>{tr('discover.page.tablePrice')}</Text>
          <View style={styles.tableBook} />
        </View>
      ) : null}{(deck || turning ? [0] : services.length > 0 ? services.map((_, index) => index) : [0, 1]).map(index => (
        <BlurView
          key={index}
          intensity={surface ? 0 : blurIntensity}
          tint={blurTint}
          style={[styles.serviceCard, { backgroundColor: cardBg, borderColor: OP.border }, surface, pageStyle.cards === "capsule" && capsuleServiceSurface(accent, OP.bg, OP.card, index), pageStyle.serviceLayout === "insertCards" && insertCardTilt(index), parlourRows && styles.parlourCard, zineRows && [styles.zineStrip, insertCardTilt(index)], squareCards && !(pageStyle.serviceLayout === "glamRows" && pageStyle.policies === "glamCapsules") && styles.square, tiles && styles.tile]}
        >
          {surface ? null : <LinearGradient colors={highlight} style={StyleSheet.absoluteFill} />}
          {pageStyle.cards === "gloss" ? <GlossShine radius={squareCards ? 0 : 28} /> : null}
          {pageStyle.serviceLayout === "insertCards" ? <InsertCardFrame ink={serviceInk.text} /> : null}
          <View style={[styles.serviceRow, tiles && styles.tileColumn, turning ? styles.turningColumn : photoCards && styles.photoCardRow, zigzag && index % 2 === 1 && styles.rowReversed]}>
            {parlourRows && parlour ? <ParlourRadio colours={parlour} /> : null}
            {contents ? <Text style={[styles.contentsNumber, { color: accent }]}>{`0${index + 1}`}</Text> : null}
            {slots && services[index] ? <Text style={[styles.slotTime, { color: serviceInk.sub }]}>{formatDurationMinutes(services[index].minutes).toUpperCase()}</Text> : null}
            {steps ? <View style={styles.stepNumber}><OutlineNumber value={`0${index + 1}`} ink={serviceInk.text} /></View> : null}
            {works ? <Text style={[styles.worksNumber, { color: serviceInk.sub }]}>{`No. ${index + 1}`}</Text> : null}
            {bentoMenu ? <Text style={[styles.bentoNumber, { color: accent }]}>{`${index + 1}/`}</Text> : null}
            {menu || tagged || specs || contents || slots || steps || osRows || works || inkRows || statementRows || plushPills || zebraRows || glowCards || pinRows || zineRows || parlourRows || reelRows || glamRows || hazeMenu || satinMenu || arcPlans || bentoMenu || blurRows || signposts || columns || billboardRows || maisonRows ? null : (
            <View style={[styles.serviceThumb, tiles && styles.tileThumb, photoCards && styles.photoCardThumb, deck && styles.deckThumb, turning && styles.linenThumb, spotlight && styles.spotlightThumb, arches && styles.archThumb, zigzag && styles.zigzagThumb, { backgroundColor: withAlpha(accent, arches ? 0.16 : 0.11) }]}>
              {services[index]?.imageUri && !pageStyle.numberedServices ? (
                <Image source={{ uri: services[index]!.imageUri! }} style={arches ? styles.archThumbImage : tiles || photoCards || spotlight || zigzag ? StyleSheet.absoluteFill : styles.serviceThumbImage} fadeDuration={0} />
              ) : (
                <Text style={[styles.serviceThumbText, { color: accent }]}>
                  {pageStyle.numberedServices ? `${index + 1 < 10 ? "0" : ""}${index + 1}` : (services[index]?.name.trim().charAt(0).toUpperCase() || "S")}
                </Text>
              )}
            </View>
            )}
            {services[index] ? (
              <View style={[styles.serviceText, turning && styles.turningText]}>
                {zigzag ? <Text style={[styles.zigzagNumber, { color: accent }]}>{`0${index + 1}`}</Text> : null}
                {columns ? (
                  <View style={styles.menuRow}>
                    <Text style={[styles.serviceName, styles.tableHeadingName, { color: serviceInk.text }, bodyFont, board && styles.boardName]} numberOfLines={1}>{board ? services[index].name.toUpperCase() : services[index].name}</Text>
                    <Text style={[styles.tableTime, { color: serviceInk.sub }, bodyFont, board && styles.boardTime]} numberOfLines={1}>{board ? formatDurationMinutes(services[index].minutes).toUpperCase() : formatDurationMinutes(services[index].minutes)}</Text>
                    <Text style={[styles.tablePrice, { color: serviceInk.text }, bodyFont, board && styles.boardName]}>{previewPrice(services[index].price)}</Text>
                  </View>
                ) : pills ? (
                  <View style={styles.menuRow}>
                    <View style={[styles.pillName, { backgroundColor: fill }]}>
                      <Text style={[styles.pillNameText, { color: onAccentInk(fill).text }]} numberOfLines={1}>{services[index].name.toUpperCase()}</Text>
                    </View>
                    <Text style={[styles.serviceName, { color: serviceInk.text }, bodyFont]}>{previewPrice(services[index].price)}</Text>
                  </View>
                ) : capsNames ? (
                  <View style={styles.menuRow}>
                    <Text style={[styles.pillNameText, styles.capsNameText, { color: serviceInk.text }]} numberOfLines={1}>{services[index].name.toUpperCase()}</Text>
                    <Text style={[styles.serviceName, { color: serviceInk.text }, bodyFont]}>{previewPrice(services[index].price)}</Text>
                  </View>
                ) : tagged ? (
                  // Moodboard: the name in a serif, the price in light type.
                  <View style={styles.menuRow}>
                    <Text style={[styles.serviceName, styles.menuName, styles.taggedName, { color: serviceInk.text }]} numberOfLines={1}>{services[index].name}</Text>
                    <Text style={[styles.taggedPrice, { color: serviceInk.text }]}>{previewPrice(services[index].price)}</Text>
                  </View>
                ) : maisonRows ? (
                  // Shop Menu: the name in Maison's serif, or their picked font, as on the profile.
                  <Text style={withScriptRoom([styles.maisonName, maisonFace(pageStyle.titleFontKey, 21), { color: serviceInk.text }])} numberOfLines={1}>{services[index].name}</Text>
                ) : menu ? (
                  // Muse: the printed menu line, as on the profile.
                  <View style={styles.menuRow}>
                    <Text style={[styles.serviceName, styles.menuName, { color: serviceInk.text }, bodyFont]} numberOfLines={1}>{services[index].name}</Text>
                    <View style={[styles.menuLeader, { borderBottomColor: serviceInk.sub }]} />
                    <Text style={[styles.serviceName, { color: serviceInk.text }, bodyFont]}>{previewPrice(services[index].price)}</Text>
                  </View>
                ) : (
                  <Text style={[styles.serviceName, { color: serviceInk.text }, bodyFont, turning && styles.turningLabel, linenSwipe && styles.linenName, spotlight && styles.spotlightName, specs && styles.specName, looks && styles.lookName, contents && styles.contentsName, steps && styles.stepName, osRows && styles.stepName, works && styles.worksName, inkRows && styles.inkName, statementRows && styles.statementName, plushPills && styles.plushName, zebraRows && styles.zebraName, pinRows && styles.pinstripeName, zineRows && styles.zineName, parlourRows && styles.parlourName, glowCards && [styles.afterglowName, { color: afterglow?.heavy ?? serviceInk.text }], reelRows && styles.reelName, (glamRows || hazeMenu) && styles.glamName, satinMenu && styles.satinName, arcPlans && styles.arcName, bentoMenu && [styles.bentoName, { color: accent }], (blurRows || signposts) && styles.blurName]} numberOfLines={1}>{spotlight || specs || looks || inkRows || statementRows || plushPills || zebraRows || pinRows || zineRows || reelRows || arcPlans || bentoMenu || blurRows || signposts ? services[index].name.toUpperCase() : glowCards ? afterglowLower(services[index].name) : services[index].name}</Text>
                )}
                {columns ? null : (
                <Text style={[styles.serviceMeta, { color: serviceInk.sub }, bodyFont, turning && styles.turningLabel, specs && styles.specMeta, contents && styles.contentsMeta, parlourRows && styles.parlourMeta, maisonRows && styles.maisonLength]} numberOfLines={1}>
                  {slots
                    ? previewPrice(services[index].price)
                    : menu || tagged
                    ? formatDurationMinutes(services[index].minutes)
                    : [formatDurationMinutes(services[index].minutes), previewPrice(services[index].price)].filter(Boolean).join(" · ")}
                </Text>
                )}
              </View>
            ) : (
              <View style={[styles.serviceText, turning && styles.turningText]}>
                <View style={[styles.line, { width: "70%", backgroundColor: withAlpha(serviceInk.text, 0.22) }]} />
                <View style={[styles.line, { width: "40%", backgroundColor: withAlpha(serviceInk.text, 0.12) }]} />
              </View>
            )}
            <View style={bookButton}>
              {dollBook ? <ChromeSheen radius={100} colours={dollSheen(accent)} /> : null}
              {osBook ? <ChromeSheen radius={100} colours={OS_CHROME} /> : null}
              {metalBook ? <VelvetSheen accent={accent} radius={100} /> : null}
              {blurBook ? <BlurCircle colour={blurRed(accent, OP.bg)} /> : null}
              <Text style={bookWord}>{zebraBook ? "→" : plushLink || afterDarkBook || pinBook || zineBook || parlourBook || maisonBook || mosaicBook ? tr('discover.page.book').toUpperCase() : reelBook ? tr('discover.page.book').toUpperCase() : arrowBook || shopBook ? tr('maintenance.countdown.bookNow') : darkPillBook ? "book" : blurBook ? tr('discover.page.book').toLowerCase() : pageStyle.bookLabel ?? "Book"}</Text>
              {arrowBook ? (
                <View style={[styles.bookArrowCircle, { borderColor: onAccentInk(fill).text }]}>
                  <Ionicons name="chevron-forward" size={10} color={onAccentInk(fill).text} />
                </View>
              ) : null}
            </View>
          </View>
          {billboardRows ? (() => {
            // Billboard's poster: the page draws one under each service with
            // a photo. Branding's outline shows its shape over their own
            // service photo; a style browsed on its own shows the shape alone.
            const shown = services[index] ?? content?.services[index];
            const photo = shown?.imageUri ?? null;
            if (content && !photo) return null;
            const title = services[index] ? billboardPosterTitle(services[index]!.name) : null;
            const ink = serviceInk.text;
            const ground = billboard?.ground ?? withAlpha(serviceInk.sub, 0.08);
            return (
              <View testID="billboard-poster" style={[styles.billboardBox, { backgroundColor: ground }]}>
                {title ? (
                  <View style={styles.billboardPosterTitle} accessible accessibilityLabel={services[index]!.name}>
                    {title.script ? <Text style={withScriptRoom([styles.billboardPosterScript, { color: ink }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>{title.script}</Text> : null}
                    {title.caps ? <Text style={[styles.billboardPosterCaps, title.script ? [styles.billboardPosterCapsUnder, billboardCapsStep(title.caps)] : null, { color: ink }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.5}>{title.caps}</Text> : null}
                  </View>
                ) : (
                  // The script word over the stepped-in capitals, as bars.
                  <View style={styles.billboardPosterTitle}>
                    <View style={[styles.billboardScriptBar, { backgroundColor: withAlpha(ink, 0.3) }]} />
                    <View style={[styles.billboardCapsBar, { backgroundColor: withAlpha(ink, 0.22) }]} />
                  </View>
                )}
                <View style={styles.billboardPosterRow}>
                  <View style={[styles.billboardPhoto, { backgroundColor: withAlpha(ink, 0.12) }]}>
                    {photo ? <ExpoImage source={photo} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={`${photo}-billboard`} /> : null}
                  </View>
                  <View style={[styles.billboardBoxWords, { backgroundColor: ground, borderColor: withAlpha(ink, 0.55) }]}>
                    {services[index] ? (
                      <Text style={[styles.billboardBoxText, { color: ink }]}>{formatDurationMinutes(services[index]!.minutes)}</Text>
                    ) : (
                      <>
                        <View style={[styles.line, { width: "90%", backgroundColor: withAlpha(ink, 0.22) }]} />
                        <View style={[styles.line, { width: "70%", backgroundColor: withAlpha(ink, 0.22) }]} />
                        <View style={[styles.line, { width: "40%", backgroundColor: withAlpha(ink, 0.12) }]} />
                      </>
                    )}
                  </View>
                </View>
              </View>
            );
          })() : null}
          {services[index]?.addOns?.length ? (
            <View style={[styles.addOns, { borderTopColor: OP.border }]}>
              <Text style={[styles.addOnsLabel, { color: serviceInk.sub }, bodyFont]}>{tr('discover.page.addOnsAvailable')}</Text>
              {services[index]!.addOns!.map(addOn => (
                <View key={addOn.key} style={styles.addOnRow}>
                  <Text style={[styles.addOnName, { color: serviceInk.sub }, bodyFont]} numberOfLines={1}>
                    + {addOn.name}{addOn.extraMinutes > 0 ? ` (${formatAddOnExtraTime(addOn.extraMinutes)})` : ""}
                  </Text>
                  <Text style={[styles.addOnPrice, { color: accent }]}>+{previewPrice(addOn.price)}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </BlurView>
      ))}{(deck || turning) && services.length > 1 ? (
        <View style={styles.deckDots}>
          {Array.from({ length: Math.min(services.length, 8) }, (_, i) => (
            <View key={i} style={[styles.deckDot, turning && i === 0 && styles.linenDotOn, { backgroundColor: i === 0 ? serviceInk.text : withAlpha(serviceInk.text, 0.25) }]} />
          ))}
        </View>
      ) : null}</View>)}
      </>);
      // Stepped's rail and Desktop's window round the price list; Velvet's
      // outlined box, as the policies have.
      if (framesOwnSections(pageStyle)) return <SectionFrame section="services" palette={servicesPalette}>{list}</SectionFrame>;
      if (boxesServices(pageStyle)) return <PageSection section="services" palette={servicesPalette}>{list}</PageSection>;
      // Glaze: the menu in its outlined panel, as on the profile.
      if (glazeMenu) return <GlazePanel colours={glazeMenu} label={sectionLabel(sectionTitles, "services")}>{list}</GlazePanel>;
      return list;
      })()}
        {pageStyle.cocoaPage && previewHandle ? (
          // Cocoa: "Tag me on instagram" and two of their work photos as polaroids.
          <CocoaTagMe
            handle={previewHandle}
            photos={selfiePhotos}
            ink={sheetInk(servicesPalette.background).text}
            glow={cocoaGlow(accent, servicesPalette.background)}
            onOpenInstagram={noop}
          />
        ) : null}
      </View>
    ),
    policyPictures: (
      showPolicyPages && policyPlacement === "afterServices" ? (
                  <View style={pourBandStyle(policyPagesPalette)}>
                    {bandEdge(policyPagesPalette)}
                  {policyLook === "framed" || policyLook === "swipe" || policyLook === "fan" || policyLook === "peek" ? (
                    <PolicyPagesShowcase urls={pages} edges={edges} look={policyLook} palette={policyPagesPalette} onOpenPage={noop} onOpenAll={noop} />
                  ) : policyLook === "thumbs" || policyLook === "button" ? (
                    <PolicyPagesCompact urls={pages} look={policyLook} palette={policyPagesPalette} onOpenPage={noop} onOpenAll={noop} />
                  ) : (
                    <PolicyPagesInline urls={pages} edges={edges} look={policyLook} palette={policyPagesPalette} onOpen={noop} />
                  )}
                  </View>
                ) : null
    ),
    reviews: (
      <>
        {glaze ? (
          // Glaze: the reviews on their pale card, the title inside it.
          <GlazeCard colour={glaze.card} style={styles.glazeReviews}>
            <GlazeTitle section="reviews" custom={ownSectionTitle(sectionTitles, "reviews")} title={sectionLabel(sectionTitles, "reviews")} ink={glaze.ink} />
            <View style={styles.glazeReviewRow}>
              {[0, 1].map(index => (
                <View key={index} style={[styles.glazeReview, { backgroundColor: glaze.white }]}>
                  {lines(glaze.faint, [80, 100, 56])}
                </View>
              ))}
            </View>
          </GlazeCard>
        ) : (
          <PageSection section="reviews" palette={reviewsPalette} style={styles.reviews}>
            {lines(sectionInk(reviewsPalette).separator, [100, 76])}
          </PageSection>
        )}
        {glaze && previewHandle ? (
          // Glaze: Tag me with their Instagram, over the photo picked for it.
          <GlazeTagMe handle={previewHandle} photoUri={spotSet.glazeTagMe} colours={glaze} onOpen={noop} />
        ) : null}
        {children}
      </>
    ),
    photos: (
      <>
        {portfolioSection}
        {afterPortfolio}
      </>
    ),
    // The hours and the ways in, in the style's own form: the same part the
    // page draws (page/ProviderPageHoursContact), with their own week.
    hoursContact: (
      <ProviderPageHoursContact
        pageStyle={pageStyle}
        name={name}
        contact={details?.contact ?? NO_CONTACT}
        openingHours={openingHours}
        openingHoursLoading={false}
        cutoutUri={cutoutUri}
        palette={orderedPalette}
        scribbleInk={page.text}
        onOpenLink={noop}
        onOpenPublicLink={noop}
        onGetInTouch={noop}
      />
    ),
  };

  return (
    <HeroWidthContext.Provider value={previewWidth}>
    <View style={[styles.root, { backgroundColor: OP.bg }]} onLayout={e => setPreviewWidth(e.nativeEvent.layout.width)}>
      {/* The backdrop fills the screen and stays put while the page scrolls,
          as on the profile: the photo (at the profile's 88%) or the colours
          behind the hero, down the sides of the inset sheet, and under a
          veil page's glass. */}
      <View style={StyleSheet.absoluteFill} pointerEvents="none">
        {backgroundImage ? (
          <>
            <Image source={{ uri: backgroundImage }} style={[StyleSheet.absoluteFill, styles.backgroundPhoto]} resizeMode="cover" fadeDuration={0} />
            <LinearGradient
              colors={["rgba(0,0,0,0.38)", "rgba(0,0,0,0.18)", "transparent"]}
              locations={[0, 0.35, 0.62]}
              style={StyleSheet.absoluteFill}
            />
          </>
        ) : (
          <ProfileHeroBackdrop colors={gradient} finish={finish} motion={motion} frontMotionDrawnSeparately barePage={!!pageStyle.barePage} ground={sheetTop} contentArea={baseTheme.bg} style={StyleSheet.absoluteFill} />
        )}
        {veilTheme ? <VeilBackdrop /> : null}
        {pageStyle.hazePage ? (
          <HazeBackdrop uri={photoUris?.[0] ?? backgroundImage} colour={OP.bg} accent={accent} />
        ) : pageStyle.barePage ? <BarePageWash colour={OP.bg} overPhoto={!!backgroundImage && pageStyle.key !== "serenade"} /> : null}
        {pageStyle.curtainPage ? <VelvetCurtain heroColour={pageStyle.barePage ? OP.bg : gradient[0] ?? OP.hero} /> : null}
        {pageStyle.satinPage ? <SpotlightSatin colour={OP.bg} /> : null}
      </View>
    <ScrollView ref={scrollRef} style={styles.scroll} showsVerticalScrollIndicator={false}>
      <View>
        {/* A page with no content area: the moving background over its colour. */}
        {backgroundImage ? null : <ProfileHeroPageMotion colors={gradient} contentArea={baseTheme.bg} motion={motion} ground={sheetTop} barePage={!!pageStyle.barePage} pageColour={OP.bg} />}
        <View style={styles.heroInfo}>
          {zone("top", "Top", <ProfileHeroLayout
            pageStyle={pageStyle}
            portraitUri={portraitUri}
            cutoutUri={cutoutUri}
            sectionTitles={sectionTitles}
            pickedNameFont={pickedNameFont(brandFont)}
            name={name}
            kicker={kicker}
            location={location}
            heroText={heroText}
            heroSub={heroSub}
            heroIsDark={heroIsDark}
            accent={accent}
            accentFill={fill}
            heroColour={gradient[0] ?? OP.hero}
            cardColour={OP.card}
            sheetColour={veilTheme ? veilTheme.sheetFill : OP.bg}
            photoUris={photoUris ?? []}
            {...(photoFrames ? { photoFrames } : {})}
            rating={rating && Number(rating) > 0 ? rating : null}
            // The preview has no Services to jump to, but Studio's Book now
            // still shows, so the provider sees the hero as clients will.
            onBookNow={noop}
            renderLogo={size => (
              <HeroLogo
                size={size}
                uri={logoUri}
                framing={logoFraming}
                name={name}
                fallbackColor={accent}
                accent={accent}
                heroText={heroText}
                pageStyle={pageStyle}
              />
            )}
            renderName={({ scale, letterSpacing }) => {
              const pickedFont = pickedNameFont(brandFont);
              const nameStyle: TextStyle = pageStyle.heroNameFont
                ? heroNameFontStyle(pageStyle.heroNameFont, HERO_NAME_SIZE * scale, pickedFont, pageStyle.nameCase ?? null)
                : {
                    fontFamily: resolveProviderFontFamily(brandFont),
                    fontSize: HERO_NAME_SIZE * fontScale * scale,
                    lineHeight: resolveProviderNameLineHeight(brandFont, HERO_NAME_SIZE * fontScale * scale),
                    ...(letterSpacing ? { letterSpacing } : null),
                  };
              return (
                <Text
                  style={withScriptRoom([
                    styles.name,
                    { color: heroText, ...nameStyle },
                    heroIsDark && styles.textShadow,
                  ])}
                  numberOfLines={nameLines(name, 5)}
                  adjustsFontSizeToFit
                >
                  {letterName(name, "asWritten", pageStyle.nameCase ?? null)}
                </Text>
              );
            }}
            meta={
              pageStyle.heroPills ? (
                <HeroPills labels={pillLabels} />
              ) : (
                // As the profile: the line, then how they work as its glyph.
                <View style={styles.metaRow}>
                  <Text style={[styles.meta, { color: heroSub }, heroIsDark && styles.textShadow]} numberOfLines={2}>
                    {metaLabels.join(" · ")}
                    {details?.businessType ? " · " : ""}
                  </Text>
                  {details?.businessType ? (
                    <Ionicons
                      name={BUSINESS_TYPE_ICON[details.businessType] as keyof typeof Ionicons.glyphMap}
                      size={13}
                      color={heroSub}
                      style={styles.metaIcon}
                      accessibilityLabel={BUSINESS_TYPE_LABEL[details.businessType]}
                    />
                  ) : null}
                </View>
              )
            }
            details={
              <>
                {/* On Duet's card they lead the line, as on the profile. */}
                {/* Cover Story leaves them off: its cover prints the rating. */}
                {detailsInOneRow(pageStyle) ? null : (
                <View style={[styles.ratingRow, (detailsOnCard || detailsSideBySide(pageStyle)) && styles.ratingRowInline]}>
                  {[1, 2, 3, 4, 5].map(star => (
                    <Ionicons key={star} name={Number(rating) >= star - 0.25 ? "star" : Number(rating) >= star - 0.75 ? "star-half" : "star-outline"} size={12} color={Number(rating) > 0 ? "#D7A900" : detailsSub} />
                  ))}
                  {rating !== undefined ? (
                    <Text style={[
                      styles.ratingText,
                      { color: detailsText },
                      detailsShadow && styles.textShadow,
                    ]}>{rating}</Text>
                  ) : null}
                </View>
                )}
                {/* Their years, as on the profile. */}
                {details?.yearsExperience && !detailsInOneRow(pageStyle) ? (
                  <Text
                    style={[
                      styles.yearsExp,
                      { color: detailsSub },
                      detailsShadow && styles.textShadow,
                      (detailsOnCard || detailsSideBySide(pageStyle)) && styles.ratingRowInline,
                      pageStyle.hero === "glazeTop" && styles.glazeYears,
                    ]}
                  >
                    {details.yearsExperience} {detailsOnCard ? "yrs" : "years"} experience
                  </Text>
                ) : null}
                {/* The slots pill with its bell, and Instagram as its own
                    round button beside it, as on the profile. */}
                <View style={detailsOnCard ? DETAILS_OWN_LINE : undefined}>
                  <View style={[styles.slotsRowOuter, (detailsInOneRow(pageStyle) || detailsSideBySide(pageStyle)) && styles.ratingRowInline]}>
                    <BlurView intensity={blurIntensity} tint={blurTint} style={[styles.slots, { backgroundColor: cardBg, borderColor: OP.border }]}>
                      <LinearGradient colors={highlight} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.slotsHighlight} />
                      <Text style={[styles.slotsText, { color: OP.sub }]}>{details?.slotsText ?? tr('discover.page.stayUpdated')}</Text>
                      <View style={styles.slotsBell}>
                        <BellIcon size={16} color={OP.sub} />
                      </View>
                    </BlurView>
                    {details?.instagram ? (
                      <BlurView intensity={blurIntensity} tint={blurTint} style={[styles.instagramButton, { backgroundColor: cardBg, borderColor: OP.border }]}>
                        <LinearGradient colors={highlight} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} style={styles.slotsHighlight} />
                        <Ionicons name="logo-instagram" size={20} color={OP.sub} />
                      </BlurView>
                    ) : null}
                  </View>
                </View>
              </>
            }
            about={heroAbout}
          />, true)}
        </View>

        {/* The butterfly and the cartoons on the edge go over the top, as on the profile. */}
        {backgroundImage ? null : <ProfileHeroFrontMotion colors={gradient} contentArea={baseTheme.bg} motion={motion} ground={sheetTop} pageColour={pageStyle.barePage ? OP.bg : undefined} />}

        <View
          onLayout={e => onSheetTop(e.nativeEvent.layout.y)}
          style={[
            styles.sheet,
            // Latte: the sheet is the first band's colour, as on the profile.
            { backgroundColor: veilTheme ? veilTheme.sheetFill : banded ? topPalette.background : OP.bg },
            // As on the profile: over a background photo the sheet is pulled
            // in so the photo shows down its sides.
            (backgroundImage || veilTheme) && !pageStyle.barePage ? styles.sheetFloating : null,
            veilTheme && (pageStyle.bareVeil ? styles.sheetBare : styles.sheetGlass),
            // Typeset and Serenade: no content area, as on the profile.
            pageStyle.barePage && styles.sheetBare,
            // Parlour: the sides and foot of the one panel the top starts, as on the profile.
            pageStyle.parlourPage && parlour ? parlourSheetStyle(parlour) : null,
            // Artist: the whole content inside one tall double-lined ring.
            pageStyle.cards === "oval" ? ovalSheetStyle() : null,
        // Torn Paper: a torn top, not rounded corners.
        pageStyle.cards === "torn" || pageStyle.cards === "cocoa" ? TORN_SHEET_STYLE : null,
            pageStyle.pinnedBookBar && styles.sheetPinnedBar,
          ]}
        >
          {/* Torn Paper: the sheet's own top is torn, in the first band's colour. */}
          {/* Artist: the ring's second hairline. */}
          {pageStyle.cards === "oval" ? <OvalInnerRing /> : null}
          {bandEdge(topPalette)}
          {pageStyle.pagePattern ? (
            <PagePattern pattern={pageStyle.pagePattern} accent={accent} onDark={isDarkColor(OP.bg)} style={styles.sheetPattern} />
          ) : null}
          {pageStyle.jumpBar && pageStyle.jumpBarRuled ? (
            <RuledJumpBar sections={jumpKeys} titles={sectionTitles} sheet={veilTheme ? veilTheme.sheetFill : OP.bg} />
          ) : pageStyle.jumpBar ? (
            <View style={[styles.jumpBar, { backgroundColor: fill }, squareCards && styles.square]}>
              {jumpKeys.map(key => (
                <View key={key} style={styles.jumpItem}>
                  <Text style={[styles.jumpText, { color: onAccentInk(fill).text }]} numberOfLines={1}>
                    {sectionLabel(sectionTitles, key).toUpperCase()}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {/* Pinstripe: "PLEASE READ ALL INFO BEFORE BOOKING" on a strip of their colour, straight under the top. */}
          {pageStyle.pinstripePage ? <PinstripeReadFirst colours={pinstripeColours(accent, OP.bg)} /> : null}

          {showPolicyPages && policyPlacement === "top" ? (
            <PolicyStoryRings urls={pages} accent={accent} sheet={veilTheme ? veilTheme.sheetFill : OP.bg} onOpen={noop} />
          ) : null}

          {previewOrder.map(key => (previewBlocks[key] ? (
            <View key={key} testID={`preview-block-${key}`} onLayout={e => { placeTops.current[key] = e.nativeEvent.layout.y; }}>
              {previewBlocks[key]}
            </View>
          ) : null))}
          {/* Where the foot starts, for the Preview's jump to Tag me and the sign-off. */}
          <View onLayout={e => { placeTops.current.foot = e.nativeEvent.layout.y; }} />
          {/* What the style puts under its last section, as on the page (page/ProviderPageFoot). */}
          <ProviderPageFoot
            pageStyle={pageStyle}
            name={name}
            instagram={details?.instagram ?? ""}
            selfiePhotos={selfiePhotos}
            accent={accent}
            accentFill={fill}
            pageBg={OP.bg}
            isLinkOnly={false}
            onChooseService={noop}
            onOpenPublicLink={noop}
          />
          {/* The optional selfie sign-off, on any style: always the very foot of the page. */}
          {pageStyle.selfieSignOff ? (
            <View style={[pourBandStyle(signOffPalette), tonal && styles.tonalSignOff, glaze && styles.glazeSignOff]}>
              {bandEdge(signOffPalette)}
              <SelfieSignOff photos={selfiePhotos} instagram={details?.instagram ?? ""} palette={signOffPalette} />
            </View>
          ) : null}
          {/* Latte: the page ends on its deepest band, the lowest price and Book. */}
          {pour ? (
            <LatteBookBar palette={palette} price={cheapest ? previewPrice(cheapest.price) : undefined} serviceName={cheapest?.name} />
          ) : null}
        </View>
      </View>
    </ScrollView>
      {/* Riviera: the Book bar pinned over the foot of the page. */}
      {pageStyle.pinnedBookBar ? (
        <View pointerEvents="none" style={[styles.pinnedBar, squareButtons && styles.pinnedBarSquare, { bottom: pinnedBarBottom, backgroundColor: OP.card, borderColor: OP.border }]}>
          <View style={styles.pinnedText}>
            {pinnedLines.length > 0 ? (
              <PinnedBarServiceText
                lines={pinnedLines}
                nameStyle={[styles.pinnedName, { color: OP.text }, bodyFont]}
                detailStyle={[styles.pinnedPrice, { color: OP.sub }, bodyFont]}
              />
            ) : (
              <>
                <View style={[styles.line, styles.pinnedPriceBar, { backgroundColor: withAlpha(OP.text, 0.22) }]} />
                <View style={[styles.line, styles.pinnedPriceBar, { backgroundColor: withAlpha(OP.text, 0.14) }]} />
              </>
            )}
          </View>
          <View style={[styles.pinnedButton, squareButtons && styles.bookSquare, { backgroundColor: fill }]}>
            <Text style={[styles.pinnedButtonText, squareButtons && styles.bookSquareText, { color: onAccentInk(fill).text }]}>{tr('beautyProfile.hello.book')}</Text>
          </View>
          <View style={styles.pinnedClose}>
            <Ionicons name="close" size={18} color={OP.sub} />
          </View>
        </View>
      ) : null}
    </View>
    </HeroWidthContext.Provider>
  );
}

const styles = StyleSheet.create({
  // Tonal, as ProviderPageServices and ProviderPageSheet draw it.
  tonalBlock: { marginBottom: 22 },
  // Maison's facts, Tonal's and Glaze's sign-off gaps, as ProviderPageSheet.
  maisonFacts: { marginBottom: 26 },
  tonalSignOff: { marginTop: 30 },
  glazeSignOff: { marginTop: 44 },
  tonalPolicies: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 10, marginBottom: 22 },
  tonalRow: { marginHorizontal: -20 },
  glazeAbout: { fontFamily: GLAZE_LIGHT, fontSize: 16, lineHeight: 24 },
  glazeRowContent: { gap: 8, paddingHorizontal: 20 },
  glazeCard: { width: 150, borderRadius: 18, padding: 8, paddingBottom: 10 },
  glazePhoto: { height: 122, borderRadius: 12, overflow: "hidden", marginBottom: 9 },
  glazeMaker: { fontFamily: GLAZE_ITALIC, fontSize: 11, lineHeight: 16, marginHorizontal: 2 },
  glazeName: { fontFamily: GLAZE_REGULAR, fontSize: 14, lineHeight: 21, marginHorizontal: 2 },
  glazeFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
  glazePlus: { width: 32, height: 32, borderRadius: 16 },
  glazeReviews: { padding: 16, marginBottom: 22 },
  glazeReviewRow: { flexDirection: "row", gap: 8 },
  glazeReview: { flex: 1, borderRadius: 16, padding: 12 },
  tonalRowContent: { gap: 12, paddingHorizontal: 20 },
  tonalCard: { width: 292, borderRadius: TONAL_RADIUS, paddingHorizontal: 12, paddingTop: 14, paddingBottom: 14 },
  tonalWord: { fontFamily: TONAL_WORD, fontSize: 40, lineHeight: 48, letterSpacing: -1.6, marginHorizontal: 2, marginBottom: 10 },
  tonalPhoto: { height: 214, borderRadius: 9, overflow: "hidden" },
  tonalNameRow: { flexDirection: "row", justifyContent: "space-between", gap: 10, marginTop: 14 },
  tonalName: { flexShrink: 1, fontFamily: TONAL_LABEL, fontSize: 14, lineHeight: 19, letterSpacing: 0.3 },
  tonalLength: { fontSize: 14, lineHeight: 19, marginTop: 2 },
  tonalBlank: { marginTop: 16, gap: 8 },
  tonalPill: { marginTop: 14, borderWidth: 1.5, borderRadius: 40, minHeight: 36, paddingVertical: 7, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  tonalPillText: { fontFamily: TONAL_LABEL, fontSize: 13.5, lineHeight: 18, letterSpacing: 0.3 },
  root: { flex: 1 },
  scroll: { backgroundColor: "transparent" },
  // As ProviderProfileScreen's background photo.
  backgroundPhoto: { opacity: 0.88 },
  heroInfo: { paddingTop: 100 },
  infoCenter: { alignItems: "center", marginBottom: 30, paddingHorizontal: 20 },
  name: { textAlign: "center", marginBottom: 4 },
  meta: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 1.2,
    textAlign: "center",
    flexShrink: 1,
  },
  textShadow: { textShadowColor: "rgba(0,0,0,0.55)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 8 },
  ratingRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, marginBottom: 8 },
  ratingRowInline: { marginBottom: 0 },
  ratingText: { fontFamily: "Jura-VariableFont_wght", fontWeight: "800", fontSize: 13, marginLeft: 4 },
  slots: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    paddingHorizontal: 16,
    paddingVertical: 10,
    flexShrink: 1,
  },
  slotsText: { fontFamily: "BakbakOne-Regular", fontSize: 11, textAlign: "center", zIndex: 2, flexShrink: 1 },
  // The rest of the profile's details, as ProviderPageHero's.
  slotsRowOuter: { flexDirection: "row", alignItems: "stretch", gap: 8, marginBottom: 4 },
  slotsHighlight: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: 20 },
  slotsBell: { padding: 4, borderRadius: 12, backgroundColor: "rgba(255, 255, 255, 0.3)" },
  instagramButton: { borderRadius: 20, borderWidth: 1, overflow: "hidden", paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
  yearsExp: { fontFamily: "Jura-VariableFont_wght", fontWeight: "800", fontSize: 12, textAlign: "center", marginBottom: 10, opacity: 0.9, letterSpacing: 0.4 },
  glazeYears: { fontFamily: GLAZE_REGULAR, fontWeight: "400", fontSize: 14, lineHeight: 21, letterSpacing: 0 },
  metaRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", marginBottom: 10 },
  metaIcon: { marginTop: -1 },
  sheet: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 140,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    minHeight: 900,
    // The profile's sheet shadow (ProviderPageSheet contentSheet).
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  square: { borderRadius: 0 },
  // Over a background photo, or a veil page: inset so the photo shows down its sides.
  sheetFloating: { marginHorizontal: 10 },
  // Riviera: room at the foot for the pinned Book bar.
  sheetPinnedBar: { paddingBottom: 210 },
  // Sheer: see-through glass over the veil, edged in a hairline.
  sheetGlass: {
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: "rgba(255,255,255,0.22)",
    shadowOpacity: 0,
    elevation: 0,
  },
  // Sheer Floating/Boxed: nothing under the content but the veil.
  sheetBare: { backgroundColor: "transparent", borderWidth: 0, shadowOpacity: 0, elevation: 0 },
  stripesServicesHeading: { paddingTop: 18 },
  centredServicesHeading: { alignItems: "center" },
  // Riviera's pinned bar, as ProviderProfileScreen's pinnedBookBar.
  pinnedBar: {
    position: "absolute",
    left: 16,
    right: 16,
    height: 62,
    borderRadius: 31,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: 20,
    paddingRight: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.14,
    shadowRadius: 14,
  },
  pinnedBarSquare: { borderRadius: 6 },
  pinnedText: { flex: 1, minWidth: 0 },
  pinnedClose: { width: 30, height: 30, marginLeft: -4, alignItems: "center", justifyContent: "center" },
  pinnedName: { fontFamily: "BakbakOne-Regular", fontSize: 14 },
  pinnedPrice: { fontSize: 12, marginTop: 2 },
  pinnedPriceBar: { width: 60, height: 7, marginTop: 6 },
  pinnedButton: { height: 46, paddingHorizontal: 24, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  pinnedButtonText: { fontFamily: "BakbakOne-Regular", fontSize: 14, color: "#FFFFFF" },
  jumpBar: { flexDirection: "row", borderRadius: 100, marginBottom: 22, paddingHorizontal: 6 },
  jumpItem: { flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center" },
  jumpText: { fontFamily: "BakbakOne-Regular", fontSize: 10, letterSpacing: 1.6 },
  // Classic's card, its shadow and its tabs, as ProviderPageSheet's.
  aboutCard: { padding: 22, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden" },
  aboutCardShadow: { borderRadius: 26, marginBottom: 20, shadowColor: "#B87E92", shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.12, shadowRadius: 14, elevation: 3 },
  tabs: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth, marginBottom: 12, marginHorizontal: -4 },
  tab: { flex: 1, alignItems: "center", paddingVertical: 10, borderBottomWidth: 2, borderBottomColor: "transparent" },
  tabText: { fontFamily: "BakbakOne-Regular", fontSize: 12, letterSpacing: 0.5, textTransform: "uppercase" },
  lines: { gap: 8 },
  line: { height: 9, borderRadius: 5 },
  servicesTitle: { fontFamily: "BakbakOne-Regular", fontSize: 18, marginBottom: 15, paddingHorizontal: 20 },
  servicesRule: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 22 },
  pillRow: { flexDirection: "row", gap: 8, marginBottom: 14 },
  // The LASHES / BROWS switch, as ProviderPageServices' serviceTypeSwitch.
  typeSwitch: { flexDirection: "row", marginBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth },
  typeTab: { paddingTop: 4, paddingBottom: 12, marginRight: 24, borderBottomWidth: 2, borderBottomColor: "transparent" },
  typeTabText: { fontFamily: "Jura-VariableFont_wght", fontSize: 15, letterSpacing: -0.1 },
  // As the profile's category row: room above and below for the press spring.
  pillScroll: { marginBottom: 12, maxHeight: 60, marginHorizontal: -20 },
  pillScrollContent: { gap: 12, paddingVertical: 8, paddingHorizontal: 20 },
  categoryDescription: { fontFamily: "Jura-VariableFont_wght", fontSize: 13, lineHeight: 19, marginBottom: 12 },
  serviceThumbImage: { width: 64, height: 64, borderRadius: 14 },
  // Posy: two tiles across, the photo on top, as on the profile.
  tilesGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between" },
  tile: { width: "48.5%", padding: 8 },
  spotlightThumb: { borderRadius: 32, overflow: "hidden" },
  spotlightName: { fontFamily: "Oswald-Bold", fontSize: 15, lineHeight: 20 },
  archThumb: { width: "100%", height: undefined, aspectRatio: 0.82, padding: 6, borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 6, borderBottomRightRadius: 6, overflow: "hidden" },
  archThumbImage: { flex: 1, width: "100%", borderTopLeftRadius: 999, borderTopRightRadius: 999, borderBottomLeftRadius: 3, borderBottomRightRadius: 3 },
  pillName: { borderRadius: 30, paddingHorizontal: 12, paddingVertical: 6, flexShrink: 1 },
  pillNameText: { fontFamily: "Manrope-Bold", fontSize: 11, letterSpacing: 0.5 },
  capsNameText: { fontSize: 12, flexShrink: 1 },
  bookArrow: { flexDirection: "row", alignItems: "center", gap: 7, paddingRight: 6 },
  bookArrowCircle: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.3, alignItems: "center", justifyContent: "center" },
  bookShopBox: { borderWidth: 1, borderRadius: 1 },
  // Maison's and Mosaic's square outlined BOOK, and Arc's small pill, at the profile's sizes (page/ProviderPageServices).
  bookSquareBox: { borderWidth: 1, borderRadius: 0, height: undefined, paddingVertical: 8, paddingHorizontal: 14 },
  bookMosaicBox: { paddingVertical: 4, paddingHorizontal: 9 },
  bookMaisonText: { fontFamily: MAISON_SANS, fontSize: 11.5, letterSpacing: 1.8 },
  bookMosaicText: { fontFamily: "Montserrat-ExtraBold", fontSize: 9.5, letterSpacing: 1.6 },
  bookArc: { height: undefined, paddingVertical: 4, paddingHorizontal: 9 },
  bookArcText: { fontFamily: "Montserrat-Medium", fontSize: 10 },
  // Shop Menu's rows, as on the profile.
  maisonName: { fontFamily: MAISON_SERIF, fontWeight: "400", fontSize: 21, lineHeight: 25 },
  maisonLength: { fontFamily: "Jost-Light", fontWeight: "400", fontSize: 12.5, lineHeight: 17, marginTop: 3 },
  bookDoll: { overflow: "hidden", borderWidth: 1.5, borderColor: "#C9CFD6" },
  bookDollText: { color: "#FFFFFF", fontFamily: "Montserrat-ExtraBold", fontStyle: "italic" },
  specName: { fontFamily: "Archivo-ExtraBold", letterSpacing: 0.3 },
  specMeta: { fontFamily: RAW_MONO },
  lookName: { fontFamily: "Bellefair-Regular", fontWeight: "400", letterSpacing: 2 },
  contentsNumber: { fontFamily: "Gloock-Regular", fontSize: 22, width: 36 },
  slotTime: { fontFamily: "JosefinSans_600SemiBold", fontSize: 9, letterSpacing: 1.2, width: 46 },
  contentsName: { fontFamily: "Figtree-SemiBold" },
  contentsMeta: { fontFamily: "InstrumentSerif-Italic", fontSize: 14 },
  bookDarkPillText: { fontFamily: "Figtree-SemiBold" },
  bookCaptionText: { fontFamily: "Jost-Light", fontSize: 10, letterSpacing: 2.5, textTransform: "uppercase" },
  taggedName: { fontFamily: "InstrumentSerif-Regular", fontWeight: "400", fontSize: 15 },
  taggedPrice: { fontFamily: "Jost-Light", fontSize: 13 },
  bookShopText: { fontSize: 10, letterSpacing: 2, textTransform: "uppercase" },
  tileColumn: { flexDirection: "column", alignItems: "stretch", gap: 8 },
  tileThumb: { width: "100%", height: undefined, aspectRatio: 1.2, overflow: "hidden" },
  // Riviera: a wide photo on top, the details and Book wrapping under it.
  photoCardRow: { flexWrap: "wrap" },
  photoCardThumb: { width: "100%", height: undefined, aspectRatio: 2, overflow: "hidden" },
  sheetPattern: { borderTopLeftRadius: 36, borderTopRightRadius: 36, overflow: "hidden" },
  categoryPill: { height: 34, width: 96, borderRadius: 17, alignItems: "center", justifyContent: "center" },
  pillBar: { height: 7, width: 48, borderRadius: 4 },
  serviceCard: { borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, overflow: "hidden", marginBottom: 12, padding: 14 },
  serviceRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  // Custom's Zigzag and Table, as on the profile (ProviderPageServices).
  rowReversed: { flexDirection: "row-reverse" },
  zigzagThumb: { width: 96, height: 104, overflow: "hidden" },
  zigzagNumber: { fontFamily: "InstrumentSerif-Italic", fontSize: 15, marginBottom: -6 },
  tableTime: { width: 54, fontSize: 12 },
  tablePrice: { width: 44, fontSize: 14, textAlign: "right" },
  tableBook: { width: 52 },
  tableHeader: { flexDirection: "row", alignItems: "flex-end", gap: 6, borderBottomWidth: 1.5, paddingBottom: 6 },
  tableHeading: { fontSize: 10, letterSpacing: 1.5, textTransform: "uppercase", fontWeight: "600" },
  tableHeadingName: { flex: 1 },
  // Custom's Letter Board and Card Deck, as on the profile (LetterBoard, ServiceDeck).
  board: { borderWidth: 6, borderColor: BOARD.wood, borderRadius: 4, backgroundColor: BOARD.felt, paddingHorizontal: 8, paddingVertical: 6 },
  boardName: { fontFamily: "Oswald-Medium", fontWeight: "400", letterSpacing: 1.4 },
  boardTime: { fontFamily: "Oswald-Medium", letterSpacing: 1 },
  // The fan behind the card and its tall photo, at the deck's resting pose.
  deckStack: { paddingTop: 6, paddingHorizontal: 10 },
  deckBack: { position: "absolute", top: 6, bottom: 17, left: 10, right: 10, borderRadius: 22 },
  deckBackNear: { transform: [{ translateX: -10 }, { rotate: "-5deg" }, { scale: 0.96 }] },
  deckBackFar: { transform: [{ translateX: 13 }, { rotate: "6deg" }, { scale: 0.92 }] },
  deckThumb: { aspectRatio: 1 / DECK_PHOTO_RATIO },
  turningColumn: { flexDirection: "column" },
  turningText: { flex: 0, alignSelf: "stretch", alignItems: "center" },
  turningLabel: { textAlign: "center" },
  linenStack: { paddingHorizontal: 30 },
  wheelStack: { paddingHorizontal: 30, overflow: "hidden" },
  wheelSide: { position: "absolute", top: 34, width: 150, height: 188, borderRadius: 18, overflow: "hidden" },
  wheelSideLeft: { left: -128, transform: [{ rotate: "-18deg" }, { scale: 0.86 }] },
  wheelSideRight: { right: -128, transform: [{ rotate: "18deg" }, { scale: 0.86 }] },
  linenThumb: { aspectRatio: 1 / LINEN_PHOTO_RATIO, borderRadius: 20 },
  linenSide: { position: "absolute", top: 40, width: 56, height: 170, borderRadius: 14, overflow: "hidden", opacity: 0.85 },
  linenSideLeft: { left: -6, transform: [{ perspective: 700 }, { rotateY: "28deg" }] },
  linenSideRight: { right: -6, transform: [{ perspective: 700 }, { rotateY: "-28deg" }] },
  linenName: { fontFamily: LINEN_SERIF, fontWeight: "400", fontSize: 26, lineHeight: 31 },
  linenDotOn: { width: 22 },
  bookLinen: { borderRadius: 25, borderWidth: 1, paddingHorizontal: 22 },
  bookLinenText: { fontFamily: LINEN_SANS_MEDIUM, fontWeight: "400" },
  deckDots: { flexDirection: "row", justifyContent: "center", gap: 5, height: 7, marginTop: 10 },
  deckDot: { width: 7, height: 7, borderRadius: 3.5 },
  serviceThumb: { width: 64, height: 64, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  serviceThumbText: { fontFamily: "BakbakOne-Regular", fontSize: 20 },
  serviceText: { flex: 1, gap: 8 },
  serviceName: { fontSize: 15, fontWeight: "600" },
  serviceMeta: { fontSize: 13, marginTop: -4 },
  addOns: { borderTopWidth: StyleSheet.hairlineWidth, marginTop: 12, paddingTop: 8 },
  addOnsLabel: { fontSize: 11, fontWeight: "600", marginBottom: 4 },
  addOnRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12, paddingVertical: 3 },
  addOnName: { flex: 1, fontSize: 12, fontWeight: "600" },
  addOnPrice: { fontFamily: "BakbakOne-Regular", fontSize: 12 },
  aboutText: { fontSize: 14, lineHeight: 21 },
  aboutMore: { fontFamily: "BakbakOne-Regular", fontSize: 12 },
  aboutMoreRow: { marginTop: 8, alignSelf: "flex-start" },
  aboutMoreCentred: { alignSelf: "center" },
  categoryPillText: { width: undefined, paddingHorizontal: 16, maxWidth: 170 },
  categoryText: { fontSize: 13, fontWeight: "600" },
  bookPill: { height: 32, paddingHorizontal: 14, borderRadius: 100, justifyContent: "center" },
  bookText: { fontFamily: "BakbakOne-Regular", fontSize: 12 },
  // Noir: square Book buttons, the word in spaced capitals.
  bookSquare: { borderRadius: 2 },
  // Stepped (2026-12-01).
  bookBlock: { borderRadius: 4 },
  // Custom's The Works (from Exhibition, 2026-12-01).
  bookVisit: { backgroundColor: "transparent", borderRadius: 0, borderTopWidth: 1.5, borderBottomWidth: 1.5 },
  bookVisitText: { fontFamily: "CormorantGaramond-MediumItalic", fontWeight: "400", fontSize: 15 },
  satinName: { fontFamily: "DMSerifDisplay-Regular", fontWeight: "400", fontSize: 16, lineHeight: 21 },
  // Backdrop: rows of tall cards that run off the preview's edge.
  backdropRow: { marginRight: -16, marginBottom: 14 },
  backdropRowContent: { gap: 8, paddingRight: 16 },
  backdropCard: { width: 132, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  backdropFrame: { width: 132, height: 176, borderRadius: 2, borderWidth: StyleSheet.hairlineWidth, alignItems: "center", justifyContent: "center", overflow: "hidden", marginBottom: 8 },
  backdropLetter: { fontFamily: "InstrumentSerif-Regular", fontSize: 36 },
  backdropName: { fontFamily: "InstrumentSerif-Regular", fontWeight: "400", fontSize: 17, lineHeight: 21 },
  backdropMeta: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 6, marginTop: 2 },
  backdropPrice: { fontFamily: "InstrumentSerif-Italic", fontWeight: "400", fontSize: 16 },
  backdropBook: { alignSelf: "flex-start", marginTop: 8 },
  glamName: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 13, lineHeight: 18 },
  arcName: { fontFamily: "Anton-Regular", fontWeight: "400", fontSize: 14, lineHeight: 19 },
  bentoNumber: { fontFamily: "Montserrat-ExtraBold", fontSize: 11, lineHeight: 14, marginRight: 6 },
  bentoName: { fontFamily: "Anton-Regular", fontWeight: "400", fontSize: 17, lineHeight: 23 },
  blurName: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 12, lineHeight: 17 },
  bookBlur: { backgroundColor: "transparent", height: "auto", paddingHorizontal: 0, paddingVertical: 0, marginHorizontal: 12, marginVertical: 6, overflow: "visible" },
  bookBlurText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 13 },
  bookSoftBox: { borderRadius: 7 },
  plushName: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 11, lineHeight: 15, letterSpacing: 0.8 },
  pinstripeName: { fontFamily: "BodoniModa-Regular", fontWeight: "400", fontSize: 12, lineHeight: 17, letterSpacing: 1.1 },
  bookPinstripe: { borderStyle: "dashed" },
  parlourCard: { padding: 0, paddingBottom: 16 },
  parlourName: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 17, lineHeight: 23 },
  parlourMeta: { fontFamily: PARLOUR_ITALIC, fontSize: 14 },
  parlourAbout: { fontFamily: PARLOUR_BODY, fontSize: 16, lineHeight: 25 },
  bookParlour: { backgroundColor: "transparent", paddingHorizontal: 0 },
  bookParlourText: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 12, letterSpacing: 1.6, textDecorationLine: "underline" },
  zineStrip: { backgroundColor: ZINE_PAPER, borderRadius: 2, borderWidth: 0 },
  zineName: { fontFamily: "Anton-Regular", fontWeight: "400", fontSize: 14, lineHeight: 18 },
  bookZine: { width: 34, height: 34, minWidth: 34, borderRadius: 17, paddingHorizontal: 0, alignItems: "center", justifyContent: "center", transform: [{ rotate: "9deg" }] },
  bookZineText: { fontFamily: "Anton-Regular", fontWeight: "400", fontSize: 10 },
  bookPinstripeText: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 10, letterSpacing: 1.4 },
  // Billboard's poster, at the page's sizes (page/ProviderPageServices).
  billboardBox: { marginTop: 4, marginBottom: 8, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 18, overflow: "hidden" },
  billboardPosterTitle: { alignSelf: "flex-start", maxWidth: "100%", marginBottom: 6 },
  billboardPosterScript: { fontFamily: BILLBOARD_SCRIPT, fontSize: 46, lineHeight: 64, alignSelf: "flex-start" },
  billboardPosterCaps: { fontFamily: "Anton-Regular", fontSize: 40, lineHeight: 48, textAlign: "right" },
  // Under a script word the capitals step in from it (billboardCapsStep).
  billboardPosterCapsUnder: { marginTop: -16 },
  billboardScriptBar: { width: 110, height: 16, borderRadius: 8, marginTop: 14, transform: [{ rotate: "-6deg" }] },
  billboardCapsBar: { width: 200, height: 36, marginLeft: 44, marginTop: 10 },
  billboardPosterRow: { flexDirection: "row", alignItems: "center" },
  billboardPhoto: { width: "62%", aspectRatio: 0.7, overflow: "hidden" },
  billboardBoxWords: { flex: 1, marginLeft: -36, marginRight: -14, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, paddingHorizontal: 10, paddingVertical: 10 },
  billboardBoxText: { fontFamily: "Castoro-Regular", fontSize: 12, lineHeight: 16 },
  afterglowName: { fontFamily: "LeagueSpartan-ExtraBold", fontWeight: "400", fontSize: 16, lineHeight: 19 },
  bookAfterglowText: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 12 },
  zebraName: { fontFamily: "Archivo-ExtraBold", fontWeight: "400", fontSize: 11, lineHeight: 15 },
  bookZebraText: { fontSize: 14 },
  bookAfterDark: { backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: 1, borderRadius: 0 },
  bookAfterDarkText: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 9.5, letterSpacing: 1.6 },
  bookPlush: { backgroundColor: "transparent", borderWidth: 0 },
  bookPlushText: { fontFamily: "Jost-Medium", fontWeight: "400", fontSize: 9.5, letterSpacing: 1.8, textDecorationLine: "underline" },
  reelName: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 12, lineHeight: 17, letterSpacing: 0.4 },
  bookReel: { borderWidth: 1.5 },
  bookReelText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 9.5, letterSpacing: 1.4 },
  statementName: { fontFamily: "Archivo-ExtraBold", fontWeight: "400", fontSize: 13, lineHeight: 18 },
  inkName: { fontFamily: "Archivo-ExtraBold", fontSize: 12, letterSpacing: 0.2 },
  worksNumber: { fontFamily: "Jura-VariableFont_wght", fontSize: 11 },
  worksName: { fontFamily: "CormorantGaramond-MediumItalic", fontWeight: "400", fontSize: 17 },
  bookMetal: { backgroundColor: "transparent", borderWidth: 1.2, overflow: "hidden" },
  bookMetalText: { fontFamily: "Montserrat-Medium", fontWeight: "400", letterSpacing: 1.4, textTransform: "uppercase", zIndex: 1 },
  bookOs: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: OS_FRAME, overflow: "hidden" },
  bookOsText: { color: OS_INK, fontFamily: "Montserrat-ExtraBold", fontWeight: "400", textTransform: "uppercase", letterSpacing: 1.2, zIndex: 1 },
  bookBlockText: { fontFamily: "Anton-Regular", fontWeight: "400", textTransform: "uppercase", letterSpacing: 1.4 },
  stepNumber: { alignSelf: "flex-start" },
  stepName: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600" },
  bookLinkText: { textDecorationLine: "underline" },
  bookOutline: { borderWidth: 1.5 },
  // Muse's printed menu line.
  menuRow: { flexDirection: "row", alignItems: "baseline", gap: 6 },
  menuName: { flexShrink: 1 },
  menuLeader: { flex: 1, minWidth: 12, borderBottomWidth: 1, borderStyle: "dotted", marginBottom: 4 },
  bookSquareText: { textTransform: "uppercase", letterSpacing: 1.4 },
  reviews: { marginTop: 12 },
  zone: { marginHorizontal: -8, paddingHorizontal: 6.5, paddingTop: 6, borderRadius: 20, marginBottom: 12 },
  zoneHero: { marginHorizontal: 8, paddingTop: 6, borderRadius: 24, marginBottom: 12 },
  zoneLabel: { position: "absolute", top: -11, left: 14, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 100 },
  zoneLabelText: { fontFamily: "BakbakOne-Regular", fontSize: 11 },
});
