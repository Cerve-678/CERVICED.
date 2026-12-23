import React, { useMemo, useState } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { ViewInstance } from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import type { PageSectionKey } from "../../../constants/pageStyles";
import { buildPolicyDisplayRows, foldPolicyNotes } from "../../../utils/policyDisplay";
import { AboutWithPortrait } from "./AboutPortrait";
import { StatementAbout } from "../heroes/StatementHero";
import { PlushAbout, PlushReviews, PlushTagMe, plushColours } from "../heroes/PlushHero";
import { AfterDarkAbout, AfterDarkBackdrop, AfterDarkTagMe, afterDarkColours } from "../heroes/AfterDarkHero";
import { ZebraAbout, ZebraThankYou, zebraColours } from "../heroes/ZebraHero";
import { BILLBOARD_PLAIN, BillboardAbout, billboardColours } from "../heroes/BillboardHero";
import { AfterglowAbout, AfterglowThankYou, afterglowColours } from "../heroes/AfterglowHero";
import { PARLOUR_BODY, ParlourThankYou, parlourColours, parlourSheetStyle } from "../heroes/ParlourHero";
import { PinstripeReadFirst, PinstripeThankYou, pinstripeColours } from "../heroes/PinstripeHero";
import { ZineAbout, ZineTagMe, zineColours } from "../heroes/ZineHero";
import { ReelAbout, ReelThankYou, reelColours } from "../heroes/ReelHero";
import { BentoAbout } from "../heroes/BentoHero";
import { ArcGhostName } from "../heroes/ArcHero";
import { BlurAbout, BlurScribble, blurAboutParts, blurRed } from "../heroes/BlurHero";
import { SignpostAbout, signpostColours } from "../heroes/SignpostHero";
import { DynamicText } from "../../../components/DynamicText";
import { GlamSlay } from "../heroes/GlamHero";
import { MaisonFacts, maisonColours, maisonFacts } from "../heroes/MaisonHero";
import { TONAL_ABOUT_TYPE, TonalAbout, TonalCard, tonalColours } from "../heroes/TonalHero";
import { GlazeAbout, GlazeAboutText, GlazeBand, GlazeCard, GlazeMenuCard, GlazePanel, GlazeReviews, GlazeTagMe, glazeColours, type GlazeCategory } from "../heroes/GlazeHero";
import { glazeFeatured, glazeImageUri, glazeWhen, useGlazeNextFree } from "../heroes/useGlazeNextFree";
import { resolveDepositMode } from "../../../utils/depositPolicy";
import { SelfieSignOff, instagramHandle } from "./SelfieSignOff";
import { pickedSpotPhotos, spotPhotos } from "./pagePhotoPicks";
import { CocoaTagMe, cocoaGlow } from "../heroes/CocoaHero";
import { BulletinThankYou } from "../heroes/BulletinHero";
import { isClassicCombined, resolveBlockOrder, sectionSlots, type PageBlockKey } from "./sectionOrder";
import { ownSectionTitle, sectionLabel } from "./sectionTitles";
import { RevealOnScroll } from "./motion/RevealOnScroll";
import { ExpandableAboutText } from "../ExpandableAboutText";
import {
  PolicyPagesCompact,
  PolicyPagesInline,
  PolicyPagesShowcase,
  PolicyStoryRings,
} from "../PolicyPages";
import {
  AccentBandSection,
  LatteBookBar,
  PageSection,
  PageSectionHeading,
  RuledJumpBar,
  StyledPolicyList,
  onAccentInk,
  policiesBringOwnSurface,
  pourBandStyle,
  pourPalette,
  ovalSheetStyle,
  OvalInnerRing,
  TORN_SHEET_STYLE,
  bandEdge,
  isBanded,
  sectionInk,
  sheetInk,
  usePourPalette,
  showsDividerAbove,
  AboutSignOff,
  SectionFrame,
  framesOwnSections,
  boxesServices,
  isSolidHex,
} from "../ProfilePageStyle";
import {
  ProviderAdditionalInfoSection,
  ProviderContactSection,
  ProviderHoursContactPair,
  ProviderBillboardConnect,
  ProviderIconHoursContact,
  ProviderGlamHoursContact,
  ProviderBlushHoursContact,
  ProviderMosaicHoursContact,
  ProviderCocoaHoursContact,
  ProviderBulletinHoursContact,
  ProviderPlushHoursContact,
  ProviderAfterDarkHoursContact,
  ProviderZebraHoursContact,
  ProviderAfterglowHoursContact,
  ProviderParlourHoursContact,
  ProviderPinstripeHoursContact,
  ProviderZineHoursContact,
  ProviderReelHoursContact,
  ProviderBlurContact,
  ProviderMaisonFoot,
  ProviderTonalFoot,
  ProviderGlazeFoot,
  ProviderOpeningHoursSection,
  ProviderOwnSections,
  ProviderPortfolioSection,
  ProviderReviewPreviewSection,
  ProviderSpecialitiesSection,
} from "../ProviderProfileSections";
import { hasProviderPolicyInfo } from "../profilePresentation";
import { PagePattern, SectionDivider } from "../pageParts";
import { accentOnSheet, isDarkColor } from "../../../constants/providerThemes";
import type { ProviderProfileData } from "../profileTypes";
import type { ProviderPagePalette } from "./providerPagePalette";
import { tr } from '../../../i18n';
import { useTranslation } from '../../../i18n';

/** Matches the hero's lip: the sheet's rounded top corners. */
const SHEET_LIP_RADIUS = 36;

type Props<C extends React.ComponentType<any>> = React.ComponentProps<C>;

export interface ProviderPageSheetProps {
  provider: ProviderProfileData;
  palette: ProviderPagePalette;
  isLinkOnly: boolean;
  takingBookings: boolean;
  closureReason: string | null;
  /** The sheet's least height, so a short page still covers the screen. */
  minHeight: number;
  /** The price list: category tabs and service cards. */
  renderServices: () => React.ReactNode;
  additionalInfo: {
    groups: Props<typeof ProviderAdditionalInfoSection>["groups"];
    goodToKnow: Props<typeof ProviderAdditionalInfoSection>["goodToKnow"];
    directions: Props<typeof ProviderAdditionalInfoSection>["howToGetThere"];
  };
  contactDetails: Props<typeof ProviderContactSection>["contact"];
  reviews: Props<typeof ProviderReviewPreviewSection>["reviews"];
  reviewsLoading: boolean;
  openingHours: Props<typeof ProviderOpeningHoursSection>["openingHours"];
  openingHoursLoading: boolean;
  workPortfolio: Props<typeof ProviderPortfolioSection>["items"];
  venuePortfolio: Props<typeof ProviderAdditionalInfoSection>["venueItems"];
  portfolioLoading: boolean;
  portfolioError?: boolean;
  onRetryPortfolio?: () => void;
  policyPages: string[];
  policyEdges: Props<typeof PolicyPagesShowcase>["edges"];
  /** Section shortcuts (Cover, Lounge) and where each one scrolls to. */
  jumpTargets: { key: PageSectionKey; ref: React.RefObject<ViewInstance | null> }[];
  aboutCardRef: React.RefObject<ViewInstance | null>;
  policiesSectionRef: React.RefObject<ViewInstance | null>;
  servicesSectionRef: React.RefObject<ViewInstance | null>;
  reviewsSectionRef: React.RefObject<ViewInstance | null>;
  policyPagesRef: React.RefObject<ViewInstance | null>;
  onScrollToSection: (target: ViewInstance | null) => void;
  onAboutCollapse: () => void;
  onOpenPolicyStory: (index: number) => void;
  onOpenPolicyImage: () => void;
  onOpenReviews: () => void;
  onContactLink: Props<typeof ProviderContactSection>["onOpenLink"];
  onPublicContactLink: Props<typeof ProviderContactSection>["onOpenPublicLink"];
  onGetInTouch: () => void;
  onOpenImage: Props<typeof ProviderPortfolioSection>["onOpenImage"];
  /** Maison's Book this look: books one of their services by id. Left out
   *  where nothing can be booked (Branding's preview). */
  onBookLook?: ((serviceId: string) => void) | undefined;
  /** Picks a category in the menu (Glaze's menu card goes to it). */
  onPickCategory?: ((category: string) => void) | undefined;
  /** Where the sheet's top edge sits in the page, for the cartoon moving
   *  backgrounds that stand on it. */
  onTopMeasured?: ((y: number) => void) | undefined;
}

/**
 * Everything under the hero on a provider's page, on the sheet that rises
 * over it: About and Policies, the price list, policy pictures, reviews,
 * contact, opening hours, portfolio, additional information and their own
 * sections, each drawn in their page style. Shared by the app's profile
 * screen and the website.
 */
function ProviderPageSheetInner({
  provider,
  palette,
  isLinkOnly,
  takingBookings,
  closureReason,
  minHeight,
  renderServices,
  additionalInfo,
  contactDetails,
  reviews,
  reviewsLoading,
  openingHours,
  openingHoursLoading,
  workPortfolio,
  venuePortfolio,
  portfolioLoading,
  portfolioError = false,
  onRetryPortfolio,
  policyPages,
  policyEdges,
  jumpTargets,
  aboutCardRef,
  policiesSectionRef,
  servicesSectionRef,
  reviewsSectionRef,
  policyPagesRef,
  onScrollToSection,
  onAboutCollapse,
  onOpenPolicyStory,
  onOpenPolicyImage,
  onOpenReviews,
  onContactLink,
  onPublicContactLink,
  onGetInTouch,
  onOpenImage,
  onBookLook,
  onPickCategory,
  onTopMeasured,
}: ProviderPageSheetProps) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const {
    OP,
    pageStyle,
    bodyFont,
    veilTheme,
    adaptiveAccentColor,
    cardBg,
    cardBlurIntensity,
    cardBlurTint,
    cardHighlightColors,
    sectionPalette,
    pageInk,
    sheetColour,
    squareCards,
    policyLook,
    policyPlacement,
  } = palette;
  // Classic's About | Policy switch.
  const [infoTab, setInfoTab] = useState<"about" | "policy">("about");
  // Classic's Policy tab: the provider's long notes, opened with "Read more".
  const [classicNotesOpen, setClassicNotesOpen] = useState(false);
  // Latte and Torn Paper: each section on its own band (the same palette on every other style).
  const banded = isBanded(pageStyle);
  // Latte only: its Book bar at the foot.
  const pour = pageStyle.cards === "pour";
  // The provider's own order of the sections, or the style's. Styles whose
  // colours step down the page (Latte, Torn Paper, Velvet's tab sides, the
  // dividers) colour each section by the place it holds.
  const order = useMemo(() => resolveBlockOrder(provider.sectionOrder ?? null, pageStyle), [provider.sectionOrder, pageStyle]);
  const slots = useMemo(() => sectionSlots(order, pageStyle, isLinkOnly), [order, pageStyle, isLinkOnly]);
  const orderedPalette = useMemo(
    () => (slots ? { ...sectionPalette, sectionSlots: slots } : sectionPalette),
    [sectionPalette, slots],
  );
  const classicCombined = isClassicCombined(pageStyle);
  // The sheet's own top is the first place's colour, whichever section holds it.
  const topPalette = usePourPalette(sectionPalette, "about");
  const aboutPalette = usePourPalette(orderedPalette, "about");
  const policiesPalette = usePourPalette(orderedPalette, "policies");
  const servicesPalette = usePourPalette(orderedPalette, "services");
  const policyPagesPalette = usePourPalette(orderedPalette, "policyPages");
  // Latte's foot: the lowest price on the menu, for its Book bar.
  const cheapest = useMemo(() => {
    if (!pour) return null;
    const all = Object.values(provider.categories).flat();
    return all.length ? all.reduce((low, service) => (service.price < low.price ? service : low)) : null;
  }, [pour, provider.categories]);

  // The photo spots below the top (page/pagePhotoPicks): each takes the
  // provider's picks first, then the first two work photos in the
  // portfolio's order, as every spot did before it could be picked.
  const firstTwoPhotos = useMemo(
    () => workPortfolio.map(item => item.image_url).filter((uri): uri is string => !!uri).slice(0, 2),
    [workPortfolio],
  );
  const photoPicks = provider.pagePhotoPicks;
  // The "Tag me" foot on every style that has one.
  const selfiePhotos = useMemo(
    () => spotPhotos(workPortfolio, photoPicks, "tagMe", firstTwoPhotos).slice(0, 2),
    [workPortfolio, photoPicks, firstTwoPhotos],
  );
  // After Dark's two taped photos by the About, and the one behind its policies.
  const aboutPhotos = useMemo(
    () => spotPhotos(workPortfolio, photoPicks, "about", firstTwoPhotos).slice(0, 2),
    [workPortfolio, photoPicks, firstTwoPhotos],
  );
  const policiesPhoto = useMemo(
    () => pickedSpotPhotos(workPortfolio, photoPicks, "policies")[0] ?? firstTwoPhotos[1] ?? firstTwoPhotos[0],
    [workPortfolio, photoPicks, firstTwoPhotos],
  );
  // The sign-off on a banded style (Latte, Torn Paper) is the last band: the
  // pour's deepest shade, so the page still ends on its foot whatever order
  // the sections above it are in.
  const signOffPalette = useMemo(() => pourPalette(sectionPalette, "disclaimer"), [sectionPalette]);
  // Sections whose content loads on its own wait for it before they reveal.
  const blockReady = (key: PageBlockKey) =>
    key === "photos" ? !portfolioLoading
      : key === "reviews" ? !reviewsLoading
        : key === "hoursContact" ? !openingHoursLoading
          : true;
  // Maison: the bookable services by id, so a tagged photo can carry its
  // service's name and book it; and the facts in its pale boxes.
  const maison = !!pageStyle.maisonPage;
  // Tonal: every part on a soft card in a wash of their colour; its looks
  // card takes their name for its title and their Instagram for its pill.
  const tonalPage = !!pageStyle.tonalPage;
  const tonal = tonalPage ? tonalColours(adaptiveAccentColor, OP.bg, sectionPalette.roleCard) : null;
  const tonalLooks = useMemo(() => {
    if (!tonalPage) return undefined;
    const instagram = contactDetails.instagram;
    return {
      name: provider.displayName,
      onInstagram: instagram ? () => onPublicContactLink(`https://instagram.com/${instagram}`) : undefined,
    };
  }, [tonalPage, contactDetails.instagram, provider.displayName, onPublicContactLink]);
  // Glaze: every part on a soft card in a blush of their colour (heroes/GlazeHero).
  const glazePage = !!pageStyle.glazePage;
  const glaze = glazePage ? glazeColours(adaptiveAccentColor, OP.bg) : null;
  // Glaze's menu panel: on Glaze, and on a Custom page with its Product
  // Cards, in the same colours as the cards (page/ProviderPageServices).
  const glazeMenu = glaze ?? (pageStyle.serviceLayout === "glazeRail"
    ? glazeColours(isSolidHex(adaptiveAccentColor) ? adaptiveAccentColor : "#6E1F3F", isSolidHex(OP.bg) ? OP.bg : "#F6DDE3")
    : null);
  // Maison's and Glaze's portfolios book a tagged look, on their own pages
  // and wherever a Custom page picks them (Tall Looks, Moodboard).
  const looksBook = maison || glazePage || pageStyle.photoLayout === "maisonLooks" || pageStyle.photoLayout === "glazeBoard";
  const bookLook = useMemo(() => {
    if (!looksBook || !onBookLook || isLinkOnly) return undefined;
    const names: Record<string, string> = {};
    for (const service of Object.values(provider.categories).flat()) names[service.dbId] = service.name;
    return { names, onBook: onBookLook };
  }, [looksBook, onBookLook, isLinkOnly, provider.categories]);
  // Only a deposit the checkout actually takes: required, on a provider
  // who's paid through the app (a link-only provider's isn't applied here).
  const checkoutDeposit = useMemo(() => {
    const policies = provider.bookingPolicies;
    const depositAmount = policies?.depositAmount?.trim();
    return !isLinkOnly && provider.takesOnlinePayment && depositAmount && resolveDepositMode(policies) === "deposit_required"
      ? policies?.depositType === "percent" ? `${depositAmount}%` : `£${depositAmount}`
      : null;
  }, [provider.bookingPolicies, provider.takesOnlinePayment, isLinkOnly]);
  // Glaze: the service it puts forward (the band), its next free time, its
  // work photos, the band's photos and the menu card.
  const glazeService = useMemo(() => (glazePage && !isLinkOnly ? glazeFeatured(provider.categories) : null), [glazePage, isLinkOnly, provider.categories]);
  const glazeSlot = useGlazeNextFree(provider.id, glazeService, glazePage && !isLinkOnly && takingBookings && provider.takesOnlinePayment);
  const glazePhotos = useMemo(
    () => (glazePage ? workPortfolio.map(item => item.image_url).filter((uri): uri is string => !!uri) : []),
    [glazePage, workPortfolio],
  );
  // The band's photos, taking turns: the service's own, then their work.
  const glazeBandPhotos = useMemo(() => {
    if (!glazeService) return [];
    const own = [...(glazeService.images ?? []), glazeService.image].map(glazeImageUri).filter((uri): uri is string => !!uri);
    return [...new Set([...own, ...glazePhotos])].slice(0, 5);
  }, [glazeService, glazePhotos]);
  // The phone beside Glaze's menu: their picks for it, then their work from
  // the second photo on; and its "Tag me" photo, picked or the seventh.
  const glazeMenuPicks = useMemo(
    () => (glazePage ? pickedSpotPhotos(workPortfolio, photoPicks, "menu") : []),
    [glazePage, workPortfolio, photoPicks],
  );
  const glazeMenuPhotos = useMemo(
    () => (glazeMenuPicks.length > 0 ? [...new Set([...glazeMenuPicks, ...glazePhotos.slice(1)])] : glazePhotos.slice(1)),
    [glazeMenuPicks, glazePhotos],
  );
  const glazeTagMePhoto = useMemo(
    () => pickedSpotPhotos(workPortfolio, photoPicks, "tagMe")[0] ?? glazePhotos[6] ?? glazePhotos[0],
    [workPortfolio, photoPicks, glazePhotos],
  );
  const glazeCategories = useMemo<GlazeCategory[]>(() => {
    if (!glazePage || isLinkOnly) return [];
    return Object.entries(provider.categories)
      .filter(([, services]) => services.length > 0)
      .map(([name, services]) => ({
        name,
        from: tr("discover.page.glazeFrom", { price: Math.min(...services.map(service => service.price)) }),
        count: services.length,
        uri: services.map(service => glazeImageUri(service.image)).find((uri): uri is string => !!uri) ?? null,
      }))
      // A category with no photo of its own shows one of the photos picked
      // for beside the menu, or else one of their work photos.
      .map((category, index) => (category.uri || glazePhotos.length === 0 ? category
        : glazeMenuPicks.length > 0 ? { ...category, uri: glazeMenuPicks[index % glazeMenuPicks.length] ?? null }
          : { ...category, uri: glazePhotos[(index + 3) % glazePhotos.length] ?? null }));
  }, [glazePage, isLinkOnly, provider.categories, glazePhotos, glazeMenuPicks]);
  const facts = useMemo(() => {
    if (!maison) return [];
    const deposit = checkoutDeposit;
    const services = Object.values(provider.categories).flat();
    return maisonFacts({
      location: provider.location,
      openingHours: openingHoursLoading ? null : openingHours,
      deposit,
      patchTests: { needed: services.filter(service => service.patchTestRequired).length, of: services.length },
    });
  }, [maison, checkoutDeposit, provider.categories, provider.location, openingHours, openingHoursLoading]);
  const portfolio = (
    <ProviderPortfolioSection
      items={workPortfolio}
      loading={portfolioLoading}
      loadError={portfolioError}
      onRetry={onRetryPortfolio}
      palette={orderedPalette}
      onOpenImage={onOpenImage}
      bookLook={bookLook}
      tonal={tonalLooks}
      glaze={pageStyle.photoLayout === "glazeBoard" ? { name: provider.displayName } : undefined}
    />
  );

  // Each section of the page by its key, drawn in the provider's order
  // (Branding → Layout) or the style's own (page/sectionOrder.ts).
  const blocks: Record<PageBlockKey, React.ReactNode> = {
    // Classic: About and Policies are one card with a switch, at About's place.
    about: classicCombined ? (
      <>
        {/* About / Policy tabbed card */}
        <View ref={aboutCardRef} style={[styles.aboutCardShadowWrap, squareCards && styles.squareCard]}>
          <BlurView
            intensity={cardBlurIntensity}
            tint={cardBlurTint}
            style={[
              styles.aboutCard,
              { backgroundColor: cardBg, borderColor: OP.border },
              squareCards && styles.squareCard,
              // Room under the last line for the policy button, so it
              // never sits on top of the text.
              policyPages.length > 0 && styles.aboutCardWithPolicyFab,
            ]}
          >
            <LinearGradient
              colors={cardHighlightColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={[styles.cardHighlight, squareCards && styles.squareCard]}
            />
            {/* Tab switcher — only show if there are policy rows */}
            {(() => {
              if (!hasProviderPolicyInfo(provider)) return null;
              return (
                <View
                  style={[
                    styles.infoTabRow,
                    { borderBottomColor: OP.border },
                  ]}
                >
                  <TouchableOpacity
                    style={[
                      styles.infoTab,
                      infoTab === "about" && {
                        borderBottomColor: adaptiveAccentColor,
                        borderBottomWidth: 2,
                      },
                    ]}
                    onPress={() => setInfoTab("about")}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.infoTabText,
                        { color: infoTab === "about" ? OP.text : OP.sub },
                      ]}
                    >
                      {ownSectionTitle(provider.sectionTitles, "about") ?? tr('discover.profile.tab.about')}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[
                      styles.infoTab,
                      infoTab === "policy" && {
                        borderBottomColor: adaptiveAccentColor,
                        borderBottomWidth: 2,
                      },
                    ]}
                    onPress={() => setInfoTab("policy")}
                    activeOpacity={0.7}
                  >
                    <Text
                      style={[
                        styles.infoTabText,
                        { color: infoTab === "policy" ? OP.text : OP.sub },
                      ]}
                    >
                      {ownSectionTitle(provider.sectionTitles, "policies") ?? tr('discover.profile.tab.policy')}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })()}

            {infoTab === "about" ? (
              <>
                {!hasProviderPolicyInfo(provider) && (
                  <Text style={[styles.sectionTitle, { color: OP.text }]}>
                    {tr('discover.profile.relevantInfo')}
                  </Text>
                )}
                {/* Provider-WRITTEN bio: `translate` renders it via DynamicText so it
                    translates live to the active language when the paid
                    translation feature is enabled, and shows the original
                    English otherwise (the default in every current
                    build). Not legal/health copy, so routing it through
                    the dynamic path is safe. */}
                <AboutWithPortrait uri={provider.portraitUrl} name={provider.displayName} ringColor={OP.text}>
                  <ExpandableAboutText
                    text={provider.aboutText}
                    translate
                    textStyle={[styles.aboutText, { color: OP.sub }, bodyFont]}
                    linkStyle={styles.moreButton}
                    linkTextStyle={[styles.moreButtonText, { color: OP.text }]}
                    onCollapse={onAboutCollapse}
                  />
                </AboutWithPortrait>
              </>
            ) : (
              /* Policy tab content */
              (() => {
                const allRows = buildPolicyDisplayRows(
                  provider.bookingPolicies,
                  provider.cancellationNoticeHours,
                  { linkOnly: isLinkOnly },
                );
                // A long policy folds the provider's own notes behind "Read
                // more"; every rule line always shows (owner, 2026-12-08).
                const fold = foldPolicyNotes(allRows);
                const rows = classicNotesOpen ? allRows : fold.rows;
                return (
                  <View style={{ paddingTop: 8 }}>
                    {rows.map((row, i) => (
                      <View
                        key={i}
                        style={[
                          styles.policyRow,
                          i < rows.length - 1 && {
                            borderBottomColor: OP.sep,
                            borderBottomWidth: StyleSheet.hairlineWidth,
                          },
                        ]}
                      >
                        <View style={styles.policyIcon}>
                          <Ionicons
                            name={row.icon}
                            size={18}
                            color={OP.sub}
                          />
                        </View>
                        <View style={styles.policyRowText}>
                          <View style={styles.policyLabelRow}>
                            <Text
                              style={[styles.policyLabel, { color: OP.sub }]}
                            >
                              {row.label}
                            </Text>
                            {!!row.tag && (
                              <View
                                style={[
                                  styles.policyTag,
                                  { backgroundColor: adaptiveAccentColor },
                                ]}
                              >
                                <Text style={[styles.policyTagText, { color: onAccentInk(adaptiveAccentColor).text }]}>
                                  {row.tag}
                                </Text>
                              </View>
                            )}
                          </View>
                          <Text
                            style={[styles.policyValue, { color: OP.text }, bodyFont]}
                          >
                            {row.value}
                          </Text>
                          {row.notes?.map((note) => (
                            <Text
                              key={note}
                              style={[styles.policyNote, { color: OP.sub }, bodyFont]}
                            >
                              {note}
                            </Text>
                          ))}
                        </View>
                      </View>
                    ))}
                    {fold.folded ? (
                      <TouchableOpacity
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          setClassicNotesOpen(open => !open);
                        }}
                        activeOpacity={0.7}
                        hitSlop={8}
                        accessibilityRole="button"
                        style={styles.policyReadMore}
                      >
                        <Text style={[styles.policyReadMoreText, { color: OP.text }]}>
                          {classicNotesOpen ? tr('common.showLess') : tr('common.readMore')}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    {/* Link-only: the booking happens on their own
                        site, so CERVICED applies none of this. */}
                    {isLinkOnly && rows.length > 0 && (
                      <Text style={[styles.policyHandledNote, { color: OP.sub }]}>
                        {tr('discover.page.thesePoliciesAreHandledOnTheir')}
                      </Text>
                    )}
                  </View>
                );
              })()
            )}

            {/* Floating policy-photo button — bottom-right of the card,
                on top of whichever tab (or lack of tabs) is showing. This
                is the only way in for a provider who uploaded this photo
                but filled in none of the structured fields above (which
                is why the tab switcher itself doesn't gate on it). */}
            {policyPages.length > 0 ? (
              <TouchableOpacity
                activeOpacity={0.85}
                onPress={() => onOpenPolicyImage()}
                style={[
                  styles.policyImageFab,
                  { backgroundColor: adaptiveAccentColor },
                ]}
                accessibilityLabel={policyPages.length > 1 ? tr('discover.page.viewPolicyPagesA11y', { count: policyPages.length }) : tr('discover.profile.viewFullPolicyA11y')}
                accessibilityRole="button"
              >
                <Ionicons
                  name="document-text-outline"
                  size={20}
                  color={onAccentInk(adaptiveAccentColor).text}
                />
              </TouchableOpacity>
            ) : null}
          </BlurView>
        </View>
      </>
    ) : (
      !pageStyle.aboutInHero && pageStyle.aboutOnBand ? (
                  // Editorial: their About on a full-width band of the accent.
                  <View ref={aboutCardRef} collapsable={false}>
                    <AccentBandSection section="about" palette={orderedPalette} waves={false}>
                      <AboutWithPortrait uri={provider.portraitUrl} name={provider.displayName} ringColor={onAccentInk(adaptiveAccentColor).text}>
                        <ExpandableAboutText
                          text={provider.aboutText}
                          translate
                          textStyle={[styles.aboutText, { color: onAccentInk(adaptiveAccentColor).sub }, bodyFont]}
                          linkStyle={styles.moreButton}
                          linkTextStyle={[styles.moreButtonText, { color: onAccentInk(adaptiveAccentColor).text }]}
                          onCollapse={onAboutCollapse}
                        />
                      </AboutWithPortrait>
                    </AccentBandSection>
                  </View>
                ) : pageStyle.hero === "bentoTop" ? (
                  // Bento: their About in small heavy capitals over a block of
                  // their colour that jumps to the services, their photo beside it.
                  <View ref={aboutCardRef} collapsable={false} style={styles.bentoAbout}>
                    <BentoAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      accent={adaptiveAccentColor}
                      onBook={provider.isLinkOnly ? undefined : () => {
                        const services = jumpTargets.find(({ key }) => key === "services");
                        if (services) onScrollToSection(services.ref.current);
                      }}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.bentoAboutText, { color: sectionInk(aboutPalette).text }]}
                        linkStyle={styles.moreButton}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </BentoAbout>
                    {pageStyle.signOff && provider.aboutText?.trim() ? (
                      <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                    ) : null}
                  </View>
                ) : pageStyle.signpostPage ? (
                  // Signpost: their About on a band a step from the page under
                  // "Meet your artist", centred, with a pill of ways in.
                  <View ref={aboutCardRef} collapsable={false} style={styles.signpostAbout}>
                    <SignpostAbout
                      accent={adaptiveAccentColor}
                      page={OP.bg}
                      onMessage={onGetInTouch}
                      instagram={contactDetails.instagram || undefined}
                      onInstagram={contactDetails.instagram ? () => onPublicContactLink(`https://instagram.com/${contactDetails.instagram}`) : undefined}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.signpostAboutText, { color: signpostColours(adaptiveAccentColor, OP.bg).bandInk.text }]}
                        linkStyle={[styles.moreButton, styles.signpostMore]}
                        linkTextStyle={[styles.moreButtonText, { color: signpostColours(adaptiveAccentColor, OP.bg).bandInk.text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </SignpostAbout>
                    {pageStyle.signOff && provider.aboutText?.trim() ? (
                      <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                    ) : null}
                  </View>
                ) : glaze ? (
                  // Glaze: their About on the blush card with their portrait
                  // and a photo set into its words, then the four tiles and
                  // the card that goes through their categories.
                  <View ref={aboutCardRef} collapsable={false} style={styles.glazeAbout}>
                    {provider.aboutText?.trim() ? (
                      <GlazeAbout colours={glaze} title={ownSectionTitle(provider.sectionTitles, "about")}>
                        <GlazeAboutText text={provider.aboutText} colours={glaze} onCollapse={onAboutCollapse} />
                      </GlazeAbout>
                    ) : null}
                    <GlazeMenuCard
                      categories={glazeCategories}
                      photoUris={glazeMenuPhotos}
                      onSelect={(category) => {
                        onPickCategory?.(category);
                        onScrollToSection(servicesSectionRef.current);
                      }}
                      colours={glaze}
                    />
                    {pageStyle.signOff && provider.aboutText?.trim() ? (
                      <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                    ) : null}
                  </View>
                ) : tonal ? (
                  // Tonal: their About on a card, their portrait over it, all
                  // of it big (rhode's statement), folded behind Read more
                  // (owner, 2026-12-14: "add read more in tonal about me
                  // section", "keep typography in tonal still").
                  <View ref={aboutCardRef} collapsable={false} style={styles.tonalAbout}>
                    <TonalAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      lead=""
                      colours={tonal}
                      onMessage={onGetInTouch}
                    >
                      {provider.aboutText?.trim() ? (
                        <ExpandableAboutText
                          text={provider.aboutText}
                          translate
                          moreLabel={tr('common.readMore')}
                          lessLabel={tr('common.showLess')}
                          textStyle={[TONAL_ABOUT_TYPE, { color: tonal.ink }]}
                          linkStyle={[styles.moreButton, styles.tonalReadMore]}
                          linkTextStyle={[styles.moreButtonText, { color: tonal.ink }]}
                          onCollapse={onAboutCollapse}
                        />
                      ) : null}
                    </TonalAbout>
                    {pageStyle.signOff && provider.aboutText?.trim() ? (
                      <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                    ) : null}
                  </View>
                ) : pageStyle.blurPage ? (
                  // Blur: a photo of them with a cross drawn on it, their About
                  // beside it, the first sentence in heavy capitals, the rest light.
                  <View ref={aboutCardRef} collapsable={false} style={styles.blurAbout}>
                    <BlurAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      accent={blurRed(adaptiveAccentColor, aboutPalette.background)}
                      lead={blurAboutParts(provider.aboutText).lead ? (
                        <DynamicText style={[styles.blurAboutLead, { color: sectionInk(aboutPalette).text }]} text={blurAboutParts(provider.aboutText).lead} />
                      ) : null}
                    >
                      {blurAboutParts(provider.aboutText).rest ? (
                        <ExpandableAboutText
                          text={blurAboutParts(provider.aboutText).rest}
                          translate
                          textStyle={[styles.aboutText, styles.blurAboutText, { color: sectionInk(aboutPalette).sub }]}
                          linkStyle={styles.moreButton}
                          linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                          onCollapse={onAboutCollapse}
                        />
                      ) : null}
                    </BlurAbout>
                    {pageStyle.signOff && provider.aboutText?.trim() ? (
                      <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                    ) : null}
                  </View>
                ) : pageStyle.zinePage ? (
                  // Zine: their words in an outlined round box, with no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <ZineAbout colours={zineColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg)}>
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.zineAboutText, { color: zineColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg).ink }]}
                        linkStyle={styles.moreButton}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </ZineAbout>
                  </View>
                ) : pageStyle.afterglowPage ? (
                  // Afterglow: their portrait on two tilted cards beside "Meet
                  // Nia" and their words, signed, with no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <AfterglowAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      colours={afterglowColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg)}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.afterglowAboutText, { color: afterglowColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg).ink }, bodyFont]}
                        linkStyle={[styles.moreButton, styles.statementMore]}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </AfterglowAbout>
                  </View>
                ) : pageStyle.billboardPage ? (
                  // Billboard: their photo beside "MEET YOUR ARTIST" and their
                  // name in a script, their words centred under, no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <BillboardAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      colours={billboardColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg)}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.billboardAboutText, { color: billboardColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg).body }, bodyFont]}
                        linkStyle={[styles.moreButton, styles.statementMore]}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </BillboardAbout>
                  </View>
                ) : pageStyle.zebraPage ? (
                  // Zebra: "MEET YOUR" over what they do in a script and their
                  // words, beside their portrait in an arch, with no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <ZebraAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      kicker={palette.heroKicker}
                      colours={zebraColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg)}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.zebraAboutText, { color: zebraColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg).soft }, bodyFont]}
                        linkStyle={styles.moreButton}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </ZebraAbout>
                  </View>
                ) : pageStyle.afterDarkPage ? (
                  // After Dark: "INTRODUCING YOUR" and what they do in a glowing
                  // script over their words, beside two of their photos taped
                  // on, with no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <AfterDarkAbout
                      kicker={palette.heroKicker}
                      photos={aboutPhotos}
                      colours={afterDarkColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg)}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.afterDarkAboutText, { color: afterDarkColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg).soft }, bodyFont]}
                        linkStyle={[styles.moreButton, styles.statementMore]}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </AfterDarkAbout>
                  </View>
                ) : pageStyle.plushPage ? (
                  // Plush: their portrait in a fur ring beside "MEET <name>",
                  // signed "Yours, <name>", with no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <PlushAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      ink={sectionInk(aboutPalette).text}
                      colours={plushColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg)}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.plushAboutText, { color: sectionInk(aboutPalette).sub }, bodyFont]}
                        linkStyle={styles.moreButton}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </PlushAbout>
                  </View>
                ) : pageStyle.reelPage ? (
                  // Reel: their portrait in a ring of their colour beside their
                  // name in script over "YOUR HAIR ARTIST", with no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <ReelAbout
                      uri={provider.portraitUrl}
                      name={provider.displayName}
                      kicker={palette.heroKicker}
                      ink={sectionInk(aboutPalette).text}
                      colours={reelColours(adaptiveAccentColor, isSolidHex(aboutPalette.background) ? aboutPalette.background : OP.bg)}
                    >
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.statementAboutText, { color: sectionInk(aboutPalette).sub }, bodyFont]}
                        linkStyle={[styles.moreButton, styles.statementMore]}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </ReelAbout>
                    {pageStyle.signOff && provider.aboutText?.trim() ? (
                      <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                    ) : null}
                  </View>
                ) : pageStyle.hero === "statementTop" ? (
                  // Statement: their About beside a tall photo of them, under
                  // "YOUR LASH ARTIST" and their name in script, with no title above.
                  <View ref={aboutCardRef} collapsable={false} style={styles.statementAbout}>
                    <StatementAbout uri={provider.portraitUrl} name={provider.displayName} kicker={palette.heroKicker} ink={sectionInk(aboutPalette).text}>
                      <ExpandableAboutText
                        text={provider.aboutText}
                        translate
                        textStyle={[styles.aboutText, styles.statementAboutText, { color: sectionInk(aboutPalette).sub }, bodyFont]}
                        linkStyle={[styles.moreButton, styles.statementMore]}
                        linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                        onCollapse={onAboutCollapse}
                      />
                    </StatementAbout>
                    {pageStyle.signOff && provider.aboutText?.trim() ? (
                      <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                    ) : null}
                  </View>
                ) : !pageStyle.aboutInHero ? (
                  <View ref={aboutCardRef} collapsable={false}>
                    <PageSection section="about" palette={aboutPalette}>
                      {/* Parlour's top shows their logo, so A photo of you sits here, on the right (owner, 2026-12-23). */}
                      <AboutWithPortrait uri={provider.portraitUrl} name={provider.displayName} ringColor={sectionInk(aboutPalette).text} tall={!!pageStyle.tallPortrait} right={!!pageStyle.parlourPage}>
                        <ExpandableAboutText
                          text={provider.aboutText}
                          translate
                          textStyle={[styles.aboutText, { color: sectionInk(aboutPalette).sub }, pageStyle.parlourPage && [styles.parlourAboutText, { color: sectionInk(aboutPalette).text }], bodyFont, pageStyle.tallPortrait && styles.centredAbout, pageStyle.spacedAbout && [styles.centredAbout, styles.spacedAbout, { color: accentOnSheet(adaptiveAccentColor, aboutPalette.background, 4.5) }]]}
                          linkStyle={styles.moreButton}
                          linkTextStyle={[styles.moreButtonText, { color: sectionInk(aboutPalette).text }]}
                          onCollapse={onAboutCollapse}
                        />
                      </AboutWithPortrait>
                      {pageStyle.signOff && provider.aboutText?.trim() ? (
                        <AboutSignOff name={provider.displayName} palette={aboutPalette} />
                      ) : null}
                    </PageSection>
                  </View>
                ) : null
    ),
    policies: classicCombined ? null : (
      hasProviderPolicyInfo(provider) ? (
                  <View ref={policiesSectionRef} collapsable={false}>
                    {(() => {
                      const rows = buildPolicyDisplayRows(
                        provider.bookingPolicies,
                        provider.cancellationNoticeHours,
                        { linkOnly: isLinkOnly },
                      );
                      const footer = (ink: { text: string; sub: string }) =>
                        isLinkOnly && rows.length > 0 ? (
                          <Text style={[styles.policyHandledNote, { color: ink.sub }]}>
                            {tr('discover.page.thesePoliciesAreHandledOnTheir')}
                          </Text>
                        ) : null;
                      if (pageStyle.policies === "band") {
                        const ink = onAccentInk(adaptiveAccentColor);
                        return (
                          <AccentBandSection section="policies" palette={orderedPalette}>
                            <StyledPolicyList rows={rows} palette={orderedPalette} ink={ink} />
                            {footer(ink)}
                          </AccentBandSection>
                        );
                      }
                      if (glaze) {
                        // Glaze: the rows on the pale card, the title inside it.
                        return (
                          <GlazeCard colour={glaze.card} style={styles.glazePolicies}>
                            <PageSection section="policies" palette={policiesPalette} bare style={styles.glazePoliciesWords}>
                              <StyledPolicyList rows={rows} palette={policiesPalette} ink={{ text: glaze.ink, sub: glaze.soft }} />
                              {footer({ text: glaze.ink, sub: glaze.soft })}
                            </PageSection>
                          </GlazeCard>
                        );
                      }
                      if (pageStyle.afterDarkPage) {
                        // After Dark: the grid over one of their photos faded into the page.
                        const colours = afterDarkColours(adaptiveAccentColor, isSolidHex(policiesPalette.background) ? policiesPalette.background : OP.bg);
                        return (
                          <AfterDarkBackdrop uri={policiesPhoto} colours={colours}>
                            <PageSection section="policies" palette={policiesPalette} bare>
                              <StyledPolicyList rows={rows} palette={policiesPalette} ink={{ text: colours.ink, sub: colours.soft }} />
                              {footer({ text: colours.ink, sub: colours.soft })}
                            </PageSection>
                          </AfterDarkBackdrop>
                        );
                      }
                      if (tonal) {
                        // Tonal: the rows on their own soft card, as rhode's.
                        return (
                          <TonalCard colour={tonal.card} style={styles.tonalPolicies}>
                            <PageSection section="policies" palette={policiesPalette} bare>
                              <StyledPolicyList rows={rows} palette={policiesPalette} ink={{ text: tonal.ink, sub: tonal.ink }} />
                              {footer({ text: tonal.ink, sub: tonal.ink })}
                            </PageSection>
                          </TonalCard>
                        );
                      }
                      const bare = policiesBringOwnSurface(pageStyle);
                      // Latte's policies sit on their band, in its ink.
                      const ink = bare ? (banded ? sheetInk(policiesPalette.background) : pageInk) : sectionInk(policiesPalette);
                      return (
                        <PageSection section="policies" palette={policiesPalette} bare={bare}>
                          <StyledPolicyList rows={rows} palette={policiesPalette} ink={ink} />
                          {footer(ink)}
                        </PageSection>
                      );
                    })()}
                  </View>
                ) : null
    ),
    // A link-only provider's prices live on their own booking page: their
    // specialities take the price list's place.
    services: isLinkOnly ? (
      <ProviderSpecialitiesSection
        specialities={provider.specialties}
        textColor={pageInk.text}
        accent={adaptiveAccentColor}
      />
    ) : (
      <View
        style={[styles.servicesSection, pourBandStyle(servicesPalette)]}
        ref={servicesSectionRef}
        collapsable={false}
      >
          {bandEdge(servicesPalette)}
        {maison && facts.length > 0 ? (
          // Maison: the facts they've set in pale boxes, two across, before the menu.
          <View style={styles.maisonFacts}>
            <MaisonFacts
              facts={facts}
              box={maisonColours(adaptiveAccentColor, servicesPalette.background).box}
              ink={sheetInk(servicesPalette.background).text}
              sub={sheetInk(servicesPalette.background).sub}
              fontKey={pageStyle.titleFontKey}
            />
          </View>
        ) : null}
        {pageStyle.hero === "glamTop" ? (
          // Glam: a big bold script line and their Instagram before the services.
          <GlamSlay kicker={palette.heroKicker} instagram={provider.instagram} ink={sheetInk(servicesPalette.background).text} accent={adaptiveAccentColor} page={servicesPalette.background} />
        ) : null}
        {framesOwnSections(pageStyle) ? (
          // Stepped: the price list beside its rail, the title turned up it.
          // Desktop: in a window called services.txt.
          <SectionFrame section="services" palette={servicesPalette}>
            {!takingBookings && closureReason ? (
              <Text style={{ color: sheetInk(servicesPalette.background).sub, fontSize: 13, marginBottom: 10 }}>
                {tr('discover.page.notTakingBookings2')} {closureReason.toLowerCase()}
              </Text>
            ) : null}
            {renderServices()}
          </SectionFrame>
        ) : glazeMenu ? (
          // Glaze: the menu in its outlined panel, the tabs as its title.
          <GlazePanel colours={glazeMenu} label={sectionLabel(provider.sectionTitles, "services")}>
            {!takingBookings && closureReason ? (
              <Text style={[styles.glazeClosed, { color: glazeMenu.soft }]}>
                {tr('discover.page.notTakingBookings2')} {closureReason.toLowerCase()}
              </Text>
            ) : null}
            {renderServices()}
          </GlazePanel>
        ) : boxesServices(pageStyle) ? (
          // Velvet: the price list in the same outlined box as the policies.
          <PageSection section="services" palette={servicesPalette}>
            {!takingBookings && closureReason ? (
              <Text style={{ color: sheetInk(servicesPalette.background).sub, fontSize: 13, marginBottom: 10 }}>
                {tr('discover.page.notTakingBookings2')} {closureReason.toLowerCase()}
              </Text>
            ) : null}
            {renderServices()}
          </PageSection>
        ) : (
        <>
        {pageStyle.heading === "plain" ? (
          <Text style={[styles.sectionTitleNoCard, { color: sheetInk(servicesPalette.background).text }]}>
            {tr('discover.profile.services')}
          </Text>
        ) : (
          <>
          {pageStyle.divider && showsDividerAbove(servicesPalette, "services") ? <SectionDivider divider={pageStyle.divider} accent={adaptiveAccentColor} /> : null}
          <View
            style={[
              styles.styledServicesHeading,
              pageStyle.cards === "none" && [styles.styledServicesRule, { borderTopColor: pageInk.separator }],
              pageStyle.cards === "stripes" && styles.stripesServicesHeading,
              // Monogram: the script title centred, as it is in every other section's box.
              pageStyle.heading === "scriptLegend" && styles.centredServicesHeading,
            ]}
          >
            <PageSectionHeading section="services" palette={servicesPalette} />
          </View>
          </>
        )}

        {!takingBookings && closureReason ? (
          <Text style={{ color: sheetInk(servicesPalette.background).sub, fontSize: 13, marginBottom: 10 }}>
            {tr('discover.page.notTakingBookings2')} {closureReason.toLowerCase()}
          </Text>
        ) : null}

        {renderServices()}
        </>
        )}
        {pageStyle.cocoaPage && instagramHandle(provider.instagram ?? "") ? (
          // Cocoa: "Tag me on instagram" and two of their work photos as polaroids.
          <CocoaTagMe
            handle={instagramHandle(provider.instagram ?? "")}
            photos={selfiePhotos}
            ink={sheetInk(servicesPalette.background).text}
            glow={cocoaGlow(adaptiveAccentColor, servicesPalette.background)}
            onOpenInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
          />
        ) : null}
      </View>
    ),
    // Templates only: their policy pictures after the price list, in the
    // design Branding → Policy Pictures picks. Story puts them at the top
    // instead (drawn before the sections). Classic keeps them behind the
    // round button.
    policyPictures: (
      pageStyle.key !== "classic" && policyPages.length > 0 && policyPlacement === "afterServices" ? (
              <View ref={policyPagesRef} collapsable={false} style={pourBandStyle(policyPagesPalette)}>
                {bandEdge(policyPagesPalette)}
                {policyLook === "framed" || policyLook === "swipe" || policyLook === "fan" || policyLook === "peek" ? (
                  <PolicyPagesShowcase
                    urls={policyPages}
                    edges={policyEdges}
                    look={policyLook}
                    palette={policyPagesPalette}
                    onOpenPage={onOpenPolicyStory}
                    onOpenAll={() => onOpenPolicyImage()}
                  />
                ) : policyLook === "thumbs" || policyLook === "button" ? (
                  <PolicyPagesCompact
                    urls={policyPages}
                    look={policyLook}
                    palette={policyPagesPalette}
                    onOpenPage={onOpenPolicyStory}
                    onOpenAll={() => onOpenPolicyImage()}
                  />
                ) : (
                  <PolicyPagesInline
                    urls={policyPages}
                    edges={policyEdges}
                    look={policyLook}
                    palette={policyPagesPalette}
                    onOpen={() => onOpenPolicyImage()}
                  />
                )}
              </View>
            ) : null
    ),
    reviews: glaze ? (
      // Glaze: the reviews on white cards, then Tag me with their Instagram,
      // then the band booking the next free time.
      <View ref={reviewsSectionRef} collapsable={false} style={styles.glazeReviews}>
        {isLinkOnly ? null : (
          <GlazeReviews reviews={reviews} loading={reviewsLoading} colours={glaze} onSeeAll={onOpenReviews} title={ownSectionTitle(provider.sectionTitles, "reviews")} />
        )}
        {instagramHandle(provider.instagram ?? "") ? (
          <GlazeTagMe
            handle={instagramHandle(provider.instagram ?? "")}
            photoUri={glazeTagMePhoto}
            colours={glaze}
            onOpen={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
          />
        ) : null}
        {glazeService && glazeBandPhotos.length > 0 ? (
          <GlazeBand
            photoUris={glazeBandPhotos}
            service={glazeService.name}
            when={glazeSlot ? glazeWhen(glazeSlot) : null}
            detail={tr("discover.page.glazeWith", { duration: glazeService.duration, name: provider.displayName }) + (provider.location?.trim() ? ` · ${provider.location.trim()}` : "")}
            price={`£${glazeService.price}`}
            onBook={onBookLook ? () => onBookLook(glazeService.dbId) : undefined}
            colours={glaze}
          />
        ) : null}
      </View>
    ) : pageStyle.plushPage && !isLinkOnly ? (
      // Plush: the newest reviews as cards two across.
      <View ref={reviewsSectionRef} collapsable={false} style={styles.plushReviews}>
        <PlushReviews
          reviews={reviews}
          loading={reviewsLoading}
          ink={sheetInk(OP.bg).text}
          sub={sheetInk(OP.bg).sub}
          colours={plushColours(adaptiveAccentColor, OP.bg)}
          onSeeAll={onOpenReviews}
          title={sectionLabel(provider.sectionTitles, "reviews")}
          custom={ownSectionTitle(provider.sectionTitles, "reviews")}
        />
      </View>
    ) : isLinkOnly ? null : (
      <View ref={reviewsSectionRef} collapsable={false}>
        <ProviderReviewPreviewSection
          reviews={reviews}
          loading={reviewsLoading}
          palette={orderedPalette}
          onSeeAll={onOpenReviews}
        />
      </View>
    ),
    hoursContact: (
      pageStyle.reelPage ? (
              // Reel: the hours and the ways in, each in a box outlined in their colour.
              <ProviderReelHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.zinePage ? (
              // Zine: "Opening Hours" and "Find me" on a torn panel of newsprint.
              <ProviderZineHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.parlourPage ? (
              // Parlour: "Hours" and "Find me" as two columns under one hairline.
              <ProviderParlourHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.pinstripePage ? (
              // Pinstripe: "Opening Hours" and "Get in Touch" in two outlined boxes.
              <ProviderPinstripeHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.afterglowPage ? (
              // Afterglow: "open hours" and "find me" as two centred columns.
              <ProviderAfterglowHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.zebraPage ? (
              // Zebra: the ways in and the hours in two boxes on paper.
              <ProviderZebraHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.afterDarkPage ? (
              // After Dark: "Working hours" and "Find me" as two columns split by a fine rule.
              <ProviderAfterDarkHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.plushPage ? (
              // Plush: the hours and the ways in as two columns between fine rules.
              <ProviderPlushHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.bulletinPage ? (
              // Bulletin: the hours and the ways in side by side, each line in an outlined pill.
              <ProviderBulletinHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.cocoaPage ? (
              // Cocoa: the hours and contact in two boxes, their glowing titles in the line.
              <ProviderCocoaHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.blushPage ? (
              // Blush: the contact and hours in the deposit's wobbly ringed boxes.
              <ProviderBlushHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.mosaicPage || pageStyle.policies === "mosaicTable" ? (
              // Mosaic (and a Custom page with its Ruled Table policies): the
              // hours and the ways in, each its own table under its own title.
              <ProviderMosaicHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : glazePage ? (
              // Glaze: the page's foot on a card, the name very big at its foot.
              <ProviderGlazeFoot
                name={provider.displayName}
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : tonalPage ? (
              // Tonal: the page's foot on a card, rhode's footer columns.
              <ProviderTonalFoot
                name={provider.displayName}
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : maison ? (
              // Maison: the page's dark foot, the ways in and the hours under the wordmark.
              <ProviderMaisonFoot
                name={provider.displayName}
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.blurPage ? (
              // Blur: the ways in as stacked heavy capitals, the first in the
              // ink and the rest soft, ending on a message; then the hours.
              <>
                <ProviderBlurContact
                  contact={contactDetails}
                  palette={orderedPalette}
                  onOpenLink={onContactLink}
                  onOpenPublicLink={onPublicContactLink}
                  onGetInTouch={onGetInTouch}
                  scribble={<BlurScribble ink={sheetInk(OP.bg).text} width={66} height={45} />}
                />
                <ProviderOpeningHoursSection
                  openingHours={openingHours}
                  loading={openingHoursLoading}
                  palette={orderedPalette}
                />
              </>
            ) : pageStyle.hazePage ? (
              // Haze: the ways in two across beside small white circles, then the hours.
              <>
                <ProviderIconHoursContact
                  contact={contactDetails}
                  openingHours={null}
                  palette={orderedPalette}
                  onOpenLink={onContactLink}
                  onOpenPublicLink={onPublicContactLink}
                  onGetInTouch={onGetInTouch}
                  variant="haze"
                />
                <ProviderOpeningHoursSection
                  openingHours={openingHours}
                  loading={openingHoursLoading}
                  palette={orderedPalette}
                />
              </>
            ) : pageStyle.glamHoursContact ? (
              // Glam: hours and contact on glowing panels, a silver bar for the area.
              <ProviderGlamHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.iconHoursContact ? (
              // Statement: one section, each line beside an icon in a solid circle.
              <ProviderIconHoursContact
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.billboardPage ? (
              // Billboard: "Stay connected with us" over a dark card of the ways in and hours.
              <ProviderBillboardConnect
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                cutoutUri={provider.cutoutUrl}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.pairedHoursContact ? (
              // Collage: Contact and Opening hours side by side in ink tiles.
              <ProviderHoursContactPair
                contact={contactDetails}
                openingHours={openingHoursLoading ? null : openingHours}
                palette={orderedPalette}
                onOpenLink={onContactLink}
                onOpenPublicLink={onPublicContactLink}
                onGetInTouch={onGetInTouch}
              />
            ) : pageStyle.framedHoursContact ? (
              // Outline: Contact and Opening hours side by side, each in its own
              // frame under its own title. With no hours, Contact takes the width.
              <View style={styles.framedPair}>
                <ProviderContactSection
                  contact={contactDetails}
                  palette={orderedPalette}
                  onOpenLink={onContactLink}
                  onOpenPublicLink={onPublicContactLink}
                  onGetInTouch={onGetInTouch}
                  sectionStyle={styles.framedPairSide}
                  compact
                />
                <ProviderOpeningHoursSection
                  openingHours={openingHours}
                  loading={openingHoursLoading}
                  palette={orderedPalette}
                  sectionStyle={styles.framedPairSide}
                  compact
                />
              </View>
            ) : (
              <>
                <ProviderContactSection
                  contact={contactDetails}
                  palette={orderedPalette}
                  onOpenLink={onContactLink}
                  onOpenPublicLink={onPublicContactLink}
                  onGetInTouch={onGetInTouch}
                />

                <ProviderOpeningHoursSection
                  openingHours={openingHours}
                  loading={openingHoursLoading}
                  palette={orderedPalette}
                />
              </>
            )
    ),
    photos: portfolio,
    additionalInfo: (
      <ProviderAdditionalInfoSection
        groups={additionalInfo.groups}
        qualifications={provider.qualifications.trim()}
        goodToKnow={additionalInfo.goodToKnow}
        howToGetThere={additionalInfo.directions}
        venueItems={venuePortfolio}
        palette={orderedPalette}
        onOpenImage={onOpenImage}
      />
    ),
    ownSections: (
      <ProviderOwnSections sections={provider.ownSections} palette={orderedPalette} providerName={provider.displayName} />
    ),
  };

  return (
    // The sheet rises over the hero with its own large top corners (see
    // contentSheet.borderTopLeftRadius/Right), like a floating card.
    <View
      onLayout={onTopMeasured ? e => onTopMeasured(e.nativeEvent.layout.y) : undefined}
      style={[
        styles.contentSheet,
        // Latte: the sheet is the first band's colour, so its top reads as that band.
        { minHeight, backgroundColor: veilTheme ? veilTheme.sheetFill : banded ? topPalette.background : OP.bg },
        // With a background image, inset the sheet so the photo shows
        // along its sides — the content reads as a card floating over
        // the image rather than covering it edge to edge. A veil page
        // always floats: its sheet is a see-through glass card.
        (provider.backgroundImage || veilTheme) && !pageStyle.barePage ? styles.contentSheetFloating : null,
        // Sheer Floating/Boxed: no glass, the content straight on the veil.
        veilTheme ? (pageStyle.bareVeil ? styles.contentSheetBare : styles.contentSheetGlass) : null,
        // Typeset and Serenade: no content area; sections sit on the background colour.
        pageStyle.barePage ? styles.contentSheetBare : null,
        // Parlour: the sides and foot of the one panel the top starts.
        pageStyle.parlourPage ? parlourSheetStyle(parlourColours(adaptiveAccentColor, OP.bg)) : null,
        // Artist: the whole content inside one tall double-lined ring.
        pageStyle.cards === "oval" ? ovalSheetStyle() : null,
        // Torn Paper: a torn top, not rounded corners.
        pageStyle.cards === "torn" || pageStyle.cards === "cocoa" ? TORN_SHEET_STYLE : null,
        // Riviera's pinned Book bar sits over the foot: keep the last section clear of it.
        pageStyle.pinnedBookBar ? styles.contentSheetPinnedBar : null,
      ]}
    >
      {/* Torn Paper: the sheet's own top is torn, in the first band's colour. */}
      {/* Artist: the ring's second hairline. */}
      {pageStyle.cards === "oval" ? <OvalInnerRing /> : null}
      {bandEdge(topPalette)}
      {/* Posy's gingham and the other printed pages: under everything on the sheet. */}
      {pageStyle.pagePattern ? (
        <PagePattern pattern={pageStyle.pagePattern} accent={adaptiveAccentColor} onDark={isDarkColor(OP.bg)} style={styles.sheetPattern} />
      ) : null}
      {/* Cover: a bar of links to the main sections. Lounge: the
          same links between two fine rules. */}
      {pageStyle.jumpBar && pageStyle.jumpBarRuled ? (
        <RuledJumpBar
          sections={jumpTargets.map(({ key }) => key)}
          titles={provider.sectionTitles}
          sheet={sheetColour}
          onJump={(section) => {
            Haptics.selectionAsync().catch(() => {});
            onScrollToSection(jumpTargets.find(({ key }) => key === section)?.ref.current ?? null);
          }}
        />
      ) : pageStyle.jumpBar ? (
        <View
          style={[
            styles.jumpBar,
            { backgroundColor: adaptiveAccentColor },
            squareCards && styles.squareCard,
          ]}
        >
          {jumpTargets.map(({ key, ref }) => (
            <TouchableOpacity
              key={key}
              style={styles.jumpBarItem}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onScrollToSection(ref.current);
              }}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={tr('discover.page.goToA11y', { name: sectionLabel(provider.sectionTitles, key) })}
            >
              <Text
                style={[styles.jumpBarText, { color: onAccentInk(adaptiveAccentColor).text }]}
                numberOfLines={1}
                // Several titles share one pill-shaped row, so at a
                // larger text size they shrink to fit rather than
                // ending in "…".
                adjustsFontSizeToFit
                minimumFontScale={0.7}
              >
                {sectionLabel(provider.sectionTitles, key).toUpperCase()}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}

      {/* Templates only, when Branding → Policy Pictures is Story:
          their policy pictures as one story circle; a tap opens them full
          screen, one page at a time. Classic keeps the round button on
          the About card. */}
      {/* Pinstripe: "PLEASE READ ALL INFO BEFORE BOOKING" on a strip of their colour, straight under the top. */}
      {pageStyle.pinstripePage ? <PinstripeReadFirst colours={pinstripeColours(adaptiveAccentColor, OP.bg)} /> : null}

      {pageStyle.key !== "classic" && policyPlacement === "top" && policyPages.length > 0 ? (
        <View ref={policyPagesRef} collapsable={false}>
          <PolicyStoryRings
            urls={policyPages}
            accent={adaptiveAccentColor}
            sheet={OP.bg}
            onOpen={() => onOpenPolicyStory(0)}
          />
        </View>
      ) : null}

      {/* Branding → Layout → Section Reveal: on the client's profile each
          section plays its Rise or Unfold as it scrolls into view, once its
          own content has loaded. Everywhere else it's a plain wrapper. */}
      {order.map(key => (blocks[key] ? (
        <RevealOnScroll key={key} testID={`page-block-${key}`} ready={blockReady(key)}>
          {blocks[key]}
        </RevealOnScroll>
      ) : null))}

      {/* Arc: their name huge and faint under everything, cut by the page's edges. */}
      {pageStyle.arcPage ? <ArcGhostName name={provider.displayName} ink={sheetInk(OP.bg).text} /> : null}

      {/* Bulletin: "THANK YOU for Booking", pointing back up at the services. */}
      {pageStyle.bulletinPage && !isLinkOnly ? (
        <BulletinThankYou
          ink={sheetInk(OP.bg).text}
          sub={sheetInk(OP.bg).sub}
          onChooseService={() => onScrollToSection(servicesSectionRef.current)}
        />
      ) : null}

      {/* Pinstripe: "THANK YOU for Reading" over one of their photos fading up, and their Instagram. */}
      {pageStyle.pinstripePage ? (
        <PinstripeThankYou
          photoUri={selfiePhotos[0]}
          handle={instagramHandle(provider.instagram ?? "")}
          colours={pinstripeColours(adaptiveAccentColor, OP.bg)}
          onInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
        />
      ) : null}

      {/* Parlour: "Thank you for choosing me", and their Instagram. */}
      {pageStyle.parlourPage ? (
        <ParlourThankYou
          handle={instagramHandle(provider.instagram ?? "")}
          colours={parlourColours(adaptiveAccentColor, OP.bg)}
          onInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
        />
      ) : null}

      {/* Zine: "TAG ME in your selfies" and their handle, when they have an Instagram. */}
      {pageStyle.zinePage && instagramHandle(provider.instagram ?? "") ? (
        <ZineTagMe
          handle={instagramHandle(provider.instagram ?? "")}
          colours={zineColours(adaptiveAccentColor, OP.bg)}
          onInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
        />
      ) : null}

      {/* Afterglow: "thank you", and with their Instagram a line asking to be tagged. */}
      {pageStyle.afterglowPage && !isLinkOnly ? (
        <AfterglowThankYou
          handle={instagramHandle(provider.instagram ?? "")}
          colours={afterglowColours(adaptiveAccentColor, OP.bg)}
          onInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
        />
      ) : null}

      {/* Zebra: one of their photos, tilted, beside "THANK YOU for booking
          with me" and, with their Instagram, a tag asking to be tagged. */}
      {pageStyle.zebraPage && !isLinkOnly ? (
        <ZebraThankYou
          photoUri={selfiePhotos[0]}
          handle={instagramHandle(provider.instagram ?? "")}
          colours={zebraColours(adaptiveAccentColor, OP.bg)}
          onInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
        />
      ) : null}

      {/* After Dark: one of their photos taped on beside a glowing "Tag me". */}
      {pageStyle.afterDarkPage && instagramHandle(provider.instagram ?? "") ? (
        <AfterDarkTagMe
          photoUri={selfiePhotos[0]}
          handle={instagramHandle(provider.instagram ?? "")}
          colours={afterDarkColours(adaptiveAccentColor, OP.bg)}
          onInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
        />
      ) : null}

      {/* Plush: "Tag me" beside one of their photos, tilted, and a fur heart. */}
      {pageStyle.plushPage && instagramHandle(provider.instagram ?? "") ? (
        <PlushTagMe
          photoUri={selfiePhotos[0]}
          handle={instagramHandle(provider.instagram ?? "")}
          ink={sheetInk(OP.bg).text}
          sub={sheetInk(OP.bg).sub}
          colours={plushColours(adaptiveAccentColor, OP.bg)}
          onInstagram={() => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`)}
        />
      ) : null}

      {/* Reel: a little strip of two of their photos, "Thank you for booking
          with me", and with their Instagram "Tag me in your SELFIES". */}
      {pageStyle.reelPage && !isLinkOnly ? (
        <ReelThankYou
          photos={selfiePhotos}
          handle={instagramHandle(provider.instagram ?? "")}
          ink={sheetInk(OP.bg).text}
          sub={sheetInk(OP.bg).sub}
          colours={reelColours(adaptiveAccentColor, OP.bg)}
          onInstagram={instagramHandle(provider.instagram ?? "") ? () => onPublicContactLink(`https://instagram.com/${instagramHandle(provider.instagram ?? "")}`) : undefined}
        />
      ) : null}

      {/* The optional selfie sign-off, on any style: always the very foot of the page. */}
      {pageStyle.selfieSignOff ? (
        <View style={[pourBandStyle(signOffPalette), tonalPage && styles.tonalSignOff, glazePage && styles.glazeSignOff]}>
          {bandEdge(signOffPalette)}
          <SelfieSignOff photos={selfiePhotos} instagram={provider.instagram} palette={signOffPalette} />
        </View>
      ) : null}

      {/* Latte: the page ends on its deepest band, the lowest price and Book. */}
      {pour && !isLinkOnly && cheapest ? (
        <LatteBookBar
          palette={sectionPalette}
          price={`£${cheapest.price}`}
          serviceName={cheapest.name}
          onBook={() => onScrollToSection(servicesSectionRef.current)}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  policyReadMore: { alignSelf: "flex-start", marginTop: 10, paddingVertical: 2 },
  policyReadMoreText: { fontSize: 13, fontWeight: "600", textDecorationLine: "underline" },
  aboutCard: {
    padding: 22,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  // Shadow lives on this outer wrapper (not aboutCard) because overflow:hidden
  // on the same view as a shadow silently suppresses the shadow on iOS. The
  // wrapper stays overflow:visible so the shadow renders, while aboutCard
  // itself clips its BlurView/gradient/blur content to its rounded corners.
  aboutCardShadowWrap: {
    borderRadius: 26,
    marginBottom: 20,
    shadowColor: "#B87E92",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 3,
  },
  // The policy button's height plus its bottom offset (policyImageFab), so the
  // card's last line ends above the button instead of under it.
  aboutCardWithPolicyFab: {
    paddingBottom: 10 + 44,
  },
  centredServicesHeading: { alignItems: "center" },
  centredAbout: { textAlign: "center" },
  // Statement: the About on the page, its words centred and airy as on wispylash's.
  statementAbout: { marginBottom: 30 },
  bentoAbout: { marginTop: 8, marginBottom: 34 },
  blurAbout: { marginTop: 22, marginBottom: 26 },
  signpostAbout: { marginBottom: 30 },
  maisonFacts: { marginBottom: 26 },
  tonalAbout: { marginBottom: 22 },
  glazeAbout: { gap: 10, marginBottom: 22 },
  glazePolicies: { paddingHorizontal: 18, paddingTop: 22, paddingBottom: 12, marginBottom: 22 },
  // The card's own padding is the gap under the last row.
  glazePoliciesWords: { marginBottom: 0 },
  glazeReviews: { gap: 10, marginBottom: 22 },
  glazeClosed: { fontSize: 13, marginBottom: 10, paddingHorizontal: 4 },
  tonalReadMore: { marginTop: 10 },
  // Tonal: the sign-off clear of the foot card above it (owner, 2026-12-11: lower it).
  tonalSignOff: { marginTop: 30 },
  // Glaze: "Tag me to be featured" well clear of the Contact card above it (owner, 2026-12-17).
  glazeSignOff: { marginTop: 44 },
  tonalPolicies: { paddingHorizontal: 18, paddingTop: 6, paddingBottom: 10, marginBottom: 22 },
  signpostAboutText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11.5, lineHeight: 18, textAlign: "center" },
  signpostMore: { alignSelf: "center" },
  blurAboutLead: { fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 16, textTransform: "uppercase" },
  blurAboutText: { fontFamily: "Jost-Light", fontWeight: "400", fontSize: 11, lineHeight: 15.5, textTransform: "uppercase", marginTop: 10 },
  bentoAboutText: { fontFamily: "Montserrat-ExtraBold", fontWeight: "400", fontSize: 11, lineHeight: 16, textTransform: "uppercase" },
  statementAboutText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 12.5, lineHeight: 20, letterSpacing: 0.4, textAlign: "center" },
  statementMore: { alignSelf: "center" },
  parlourAboutText: { fontFamily: PARLOUR_BODY, fontWeight: "400", fontSize: 16, lineHeight: 25 },
  zineAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 13, lineHeight: 20 },
  afterglowAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 13, lineHeight: 21, textAlign: "center" },
  zebraAboutText: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11, lineHeight: 18 },
  billboardAboutText: { fontFamily: BILLBOARD_PLAIN, fontWeight: "400", fontSize: 15, lineHeight: 22, textAlign: "center" },
  afterDarkAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 11.5, lineHeight: 19, textAlign: "center" },
  plushAboutText: { fontFamily: "Jost-Regular", fontWeight: "400", fontSize: 12, lineHeight: 19 },
  plushReviews: { marginBottom: 34 },
  // Crossover: bbukks's About, widely spaced in the accent.
  spacedAbout: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 12, lineHeight: 22, letterSpacing: 1.8 },
  aboutText: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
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
  contentSheet: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 130, // clears the bottom nav pill while keeping the pink backdrop continuous
    // Rounded directly on the sheet itself (not just via the adjacent lip
    // strip above) so the top corners are never square regardless of how
    // the lip renders.
    borderTopLeftRadius: SHEET_LIP_RADIUS,
    borderTopRightRadius: SHEET_LIP_RADIUS,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  // Applied only when the provider has a background image: pulls the sheet in
  // from both edges so the photo stays visible down its sides.
  // The printed pattern follows the sheet's round top corners.
  sheetPattern: {
    borderTopLeftRadius: SHEET_LIP_RADIUS,
    borderTopRightRadius: SHEET_LIP_RADIUS,
    overflow: "hidden",
  },
  contentSheetPinnedBar: {
    paddingBottom: 210,
  },
  contentSheetFloating: {
    marginHorizontal: 10,
  },
  // Sheer: the sheet is see-through glass over the veil, edged in a hairline.
  contentSheetGlass: {
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    borderColor: "rgba(255,255,255,0.22)",
    shadowOpacity: 0,
    elevation: 0,
  },
  // Sheer Floating/Boxed: nothing under the content but the veil.
  framedPair: { flexDirection: "row", alignItems: "stretch", gap: 8 },
  framedPairSide: { flex: 1, paddingHorizontal: 10 },
  contentSheetBare: { backgroundColor: "transparent", borderWidth: 0, shadowOpacity: 0, elevation: 0 },
  infoTab: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderBottomWidth: 2,
    borderBottomColor: "transparent",
  },
  infoTabRow: {
    flexDirection: "row",
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginBottom: 12,
    marginHorizontal: -4,
  },
  infoTabText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  jumpBar: {
    flexDirection: "row",
    borderRadius: 100,
    marginBottom: 22,
    paddingHorizontal: 6,
  },
  jumpBarItem: {
    flex: 1,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  jumpBarText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    letterSpacing: 1.6,
  },
  moreButton: {
    alignSelf: "flex-start",
  },
  moreButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    fontWeight: "bold",
    // Color will be set dynamically using adaptiveAccentColor
  },
  policyHandledNote: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    marginTop: 10,
  },
  policyIcon: {
    width: 28,
    alignItems: "center",
  },
  // Services Section
  // Floating circular button, bottom-right of the About/Policy card — opens
  // the provider's uploaded policy photo. Absolutely positioned so it stays
  // put regardless of which tab (About/Policy) is active, or whether the
  // tab switcher is even showing (a provider can have this image with no
  // structured policy fields at all, in which case it's the only way in).
  policyImageFab: {
    position: "absolute",
    bottom: 10,
    right: 14,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  policyLabel: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    letterSpacing: 1,
    textTransform: "uppercase",
    marginBottom: 2,
  },
  policyLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  // The section's own note (and the no-show grace period) under its value.
  policyNote: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
    lineHeight: 18,
    marginTop: 3,
  },
  // Contact Section
  policyRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 12,
    gap: 14,
  },
  policyRowText: {
    flex: 1,
  },
  policyTag: {
    borderRadius: 4,
    paddingHorizontal: 5,
    paddingVertical: 1,
    marginBottom: 2,
  },
  policyTagText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 9,
    letterSpacing: 0.5,
    color: "#fff",
  },
  policyValue: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    fontWeight: "700",
  },
  sectionTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 18,
    marginBottom: 15,
  },
  sectionTitleNoCard: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 18,
    marginBottom: 15,
    paddingHorizontal: 20,
  },
  servicesSection: {
    marginBottom: 20,
  },
  // Every corner, not just borderRadius: the top highlight strips set their
  // own top-corner radii, which borderRadius: 0 alone doesn't override.
  squareCard: {
    borderRadius: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  styledServicesHeading: {
    alignSelf: "stretch",
  },
  styledServicesRule: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 22,
  },
  // Stripes: Services sits on the page between two strips, so its title
  // gets the room above it the strips give theirs (and Portfolio has),
  // instead of touching the foot of the Policies strip.
  stripesServicesHeading: {
    paddingTop: 18,
  },
});

// Memoised: ProviderProfileScreen holds dozens of bits of state (sheets,
// pop-ups, pickers), and without this every one of them redrew the whole
// page behind it. The screen hands this steady props for that reason (see
// "Keeping the page still" in ProviderProfileScreen.tsx).
export const ProviderPageSheet = React.memo(ProviderPageSheetInner);
