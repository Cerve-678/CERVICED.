import React from "react";
import {
  Alert,
  Animated,
  Linking,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import type { StyleProp, TextStyle, ViewInstance } from "react-native";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import type { LogoOrigin } from "../LogoZoomViewer";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";

import { BellIcon } from "../../../components/IconLibrary";
import { isDarkColor } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import {
  resolveProviderFontFamily,
  resolveProviderFontScale,
  resolveProviderNameLineHeight,
} from "../../../constants/providerFonts";
import type { ProviderStatKind } from "../../../types/database";
import { slotsPillText } from "../../../utils/slotsRowText";
import { RecommendBadge, type useProviderRecommend } from "../../social/ProviderRecommend";
import { ExpandableAboutText } from "../ExpandableAboutText";
import { AboutWithPortrait } from "./AboutPortrait";
import type { PageJumpTarget } from "./jumpTargets";
import {
  DETAILS_OWN_LINE,
  detailsInOneRow,
  detailsSideBySide,
  HERO_NAME_LINE_HEIGHT,
  HERO_NAME_SIZE,
  HeroLogo,
  HeroPills,
  heroNameFontStyle,
  pickedNameFont,
  ProfileHeroLayout,
} from "../ProfileHero";
import { BUSINESS_TYPE_ICON, BUSINESS_TYPE_LABEL } from "../profilePresentation";
import type { ProviderProfileData } from "../profileTypes";
import type { ProviderPagePalette } from "./providerPagePalette";
import type { HeroPhotoFrames } from "../HeroPhoto";
import { heroTopPadding } from "./heroTopPadding";
import { tr } from '../../../i18n';
import { useTranslation } from '../../../i18n';
import { nameLines } from "../heroes/nameLines";
import { withScriptRoom } from "../heroes/scriptRoom";
import { maisonBandWords } from "../heroes/MaisonHero";
import { BULLETIN_SLANT } from "../heroes/BulletinHero";
import { blushColours } from "../heroes/BlushHero";
import { GLAZE_REGULAR, type GlazeNext } from "../heroes/GlazeHero";
import { glazeFeatured, glazeImageUri, glazeWhen, useGlazeNextFree } from "../heroes/useGlazeNextFree";
import { NameText } from "../heroes/NameText";

const SERIF = "Prata-Regular";
const NAME_SIZE = HERO_NAME_SIZE;
const NAME_LINE_HEIGHT = HERO_NAME_LINE_HEIGHT;

export interface ProviderPageHeroProps {
  provider: ProviderProfileData;
  palette: ProviderPagePalette;
  /** The photos the hero shows (Editorial, Snapshot, Hush, Bow). */
  heroPhotoUris: string[];
  /** Each of those photos' own caption ("" when it has none): Moodboard's prints. */
  heroPhotoCaptions?: readonly string[];
  /** How the provider framed each of those photos, by URL. Memoized by the caller. */
  heroPhotoFrames: HeroPhotoFrames;
  isLinkOnly: boolean;
  /** False while they've closed their books: Glaze's top then shows no
   *  next free time. Left out where it isn't known (the developer preview). */
  takingBookings?: boolean;
  /** Where the app's back, bookmark and share buttons end, from the top of
   *  the screen, so a top that reaches them starts under them. Left out
   *  where nothing sits over the page (the website, the owner's preview). */
  headerBottom?: number | undefined;
  /** The website: nothing over the page, so the top starts higher. */
  onWebsite?: boolean;
  /** Recommend's badge on the logo, when the viewer has one to show. */
  recommendHeart: ReturnType<typeof useProviderRecommend>["heart"];
  /** The bell beside the availability pill. */
  bell: { enabled: boolean; loading: boolean; canSave: boolean };
  /** False on the website, which shows no stars or rating. */
  showRating?: boolean;
  /** The website: following a provider happens in the app, so tapping the
   *  pill or its bell says "Available in the app" for a moment instead. */
  updatesInAppOnly?: boolean;
  /** Where Arch and Framed carry their About, for scroll-back on collapse. */
  aboutCardRef: React.RefObject<ViewInstance | null>;
  onOpenHeroPhoto: (index: number) => void;
  onOpenLogo: (origin: LogoOrigin | null) => void;
  /** Cover's Book now: jumps to the price list. Not shown for link-only. */
  onBookNow: () => void;
  onToggleBell: () => void;
  onAboutCollapse: () => void;
  onGetInTouch: () => void;
  onOpenLinkOnlyBooking: () => void;
  onRecordStat: (kind: ProviderStatKind) => void;
  /** The sections this page links to (jumpTargets.ts): Planner's diary tabs. */
  jumpTargets?: readonly PageJumpTarget[];
  /** Scrolls the page to a section's view. */
  onScrollToSection?: (target: ViewInstance | null) => void;
}

/**
 * The top of a provider's page: logo, name, what they do and where, stars,
 * years, the availability pill with its bell and Instagram, or a link-only
 * provider's Book button and socials, all laid out by their page style.
 * Shared by the app's profile screen and the website.
 */
function ProviderPageHeroInner({
  provider,
  palette,
  heroPhotoUris,
  heroPhotoCaptions,
  heroPhotoFrames,
  isLinkOnly,
  takingBookings = true,
  headerBottom,
  onWebsite = false,
  recommendHeart,
  bell,
  showRating = true,
  updatesInAppOnly = false,
  aboutCardRef,
  onOpenHeroPhoto,
  onOpenLogo,
  onBookNow,
  onToggleBell,
  onAboutCollapse,
  onGetInTouch,
  onOpenLinkOnlyBooking,
  onRecordStat,
  jumpTargets,
  onScrollToSection,
}: ProviderPageHeroProps) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // The website's "Available in the app": a small bubble that pops up over
  // the pill for a moment, then fades (owner, 2026-12-07).
  const [showInAppNote, setShowInAppNote] = React.useState(false);
  const [pillWidth, setPillWidth] = React.useState(0);
  const [inAppPop] = React.useState(() => new Animated.Value(0));
  const inAppNoteTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  React.useEffect(() => () => {
    if (inAppNoteTimer.current) clearTimeout(inAppNoteTimer.current);
  }, []);
  const sayInApp = React.useCallback(() => {
    setShowInAppNote(true);
    inAppPop.stopAnimation();
    Animated.spring(inAppPop, { toValue: 1, friction: 6, tension: 160, useNativeDriver: Platform.OS !== "web" }).start();
    if (inAppNoteTimer.current) clearTimeout(inAppNoteTimer.current);
    inAppNoteTimer.current = setTimeout(() => {
      Animated.timing(inAppPop, { toValue: 0, duration: 180, useNativeDriver: Platform.OS !== "web" }).start(({ finished }) => {
        if (finished) setShowInAppNote(false);
      });
    }, 1800);
  }, [inAppPop]);
  const {
    OP,
    pageStyle,
    bodyFont,
    adaptiveAccentColor,
    accentFill,
    recommendBadgeTheme,
    cardBg,
    cardBlurIntensity,
    cardBlurTint,
    cardHighlightColors,
    heroBgColor,
    heroIsDark,
    heroText,
    heroSub,
    heroKicker,
    heroPillLabels,
    detailsOnCard,
    detailsShadow,
    detailsSub,
    detailsText,
    sheetColour,
  } = palette;
  // Maison's running band: their service names in menu order, then their area.
  const maisonTop = pageStyle.hero === "maisonTop";
  const bandWords = React.useMemo(
    () => (maisonTop ? maisonBandWords(Object.values(provider.categories).flat().map(service => service.name), provider.location) : []),
    [maisonTop, provider.categories, provider.location],
  );

  // Glaze: its white pill with the next free time for the first service on
  // the menu, only where the page can be booked from (the booking sheet
  // finds the same time; nothing is shown while it loads or when none is open).
  const glazeTop = pageStyle.hero === "glazeTop";
  const glazeService = React.useMemo(() => (glazeTop ? glazeFeatured(provider.categories) : null), [glazeTop, provider.categories]);
  const glazeSlot = useGlazeNextFree(provider.id, glazeService, glazeTop && !isLinkOnly && takingBookings && provider.takesOnlinePayment);
  const glazeNext = React.useMemo<GlazeNext | null>(() => (glazeService && glazeSlot
    ? {
        when: glazeWhen(glazeSlot),
        service: `${glazeService.name} · £${glazeService.price}`,
        uri: glazeImageUri(glazeService.image) ?? heroPhotoUris[0] ?? null,
        onPress: onBookNow,
      }
    : null), [glazeService, glazeSlot, heroPhotoUris, onBookNow]);

  const topPadding = heroTopPadding(pageStyle.hero, heroPhotoUris.length > 0, headerBottom, onWebsite);
  // Blush: its block of colour runs up to the top of the screen, under the
  // status bar and the buttons, rather than floating as a box below a strip
  // of page (owner, 2026-12-14: "the top section should extend so not be like
  // rectangle situation"). Painted well past the top, so pulling the page
  // down shows the colour, not a gap.
  const blushBlock = pageStyle.hero === "blushSlides"
    ? blushColours(adaptiveAccentColor, sheetColour ?? OP.card).block
    : null;

  return (
    <View style={{ paddingTop: topPadding }}>
      {blushBlock ? (
        <View pointerEvents="none" style={[styles.blushReach, { height: topPadding + BLUSH_REACH_PAST_TOP, backgroundColor: blushBlock }]} />
      ) : null}
      {/* The page style decides where the logo, the name and the
          words round them sit (ProfileHero.ProfileHeroLayout, shared
          with Branding's preview). Classic is the profile as it was. */}
      <ProfileHeroLayout
        pageStyle={pageStyle}
        pickedNameFont={pickedNameFont(provider.brandFont)}
        name={provider.displayName}
        kicker={heroKicker}
        location={provider.location}
        heroText={heroText}
        heroSub={heroSub}
        heroIsDark={heroIsDark}
        accent={adaptiveAccentColor}
        accentFill={accentFill}
        heroColour={heroBgColor ?? OP.hero}
        cardColour={OP.card}
        photoUris={heroPhotoUris}
        photoCaptions={heroPhotoCaptions}
        photoFrames={heroPhotoFrames}
        sheetColour={sheetColour}
        bandWords={bandWords}
        glazeNext={glazeNext}
        releaseDay={provider.scheduleReleaseDay}
        onOpenHeroPhoto={onOpenHeroPhoto}
        rating={showRating && !isLinkOnly && Number(provider.rating) > 0 ? String(provider.rating) : null}
        ratingHidden={!showRating}
        isVerified={provider.isVerified}
        // Link-only providers have no Services section to jump to.
        onBookNow={isLinkOnly ? undefined : onBookNow}
        // Planner: its diary tabs jump to the sections, all but the About it carries on the cover.
        sectionTitles={provider.sectionTitles}
        sectionTabs={jumpTargets && onScrollToSection
          ? jumpTargets.filter(({ key }) => key !== "about").map(({ key, ref }) => ({
              key,
              onPress: () => {
                Haptics.selectionAsync().catch(() => {});
                onScrollToSection(ref.current);
              },
            }))
          : undefined}
        hasLogo={!!provider.providerLogo?.uri}
        renderLogo={(size) => (
          <HeroLogo
            size={size}
            uri={provider.providerLogo?.uri}
            framing={provider.providerLogoFraming}
            name={provider.displayName}
            fallbackColor={provider.accentColor ?? "#AF9197"}
            accent={adaptiveAccentColor}
            heroText={heroText}
            pageStyle={pageStyle}
            onPress={(origin) => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
              onOpenLogo(origin);
            }}
            accessibilityLabel={tr('discover.page.logoA11y', { name: provider.displayName })}
            badge={recommendHeart ? <RecommendBadge {...recommendHeart} theme={recommendBadgeTheme} /> : null}
          />
        )}
        renderName={({ scale, letterSpacing }) => {
          const pickedFont = pickedNameFont(provider.brandFont);
          const nameStyle: TextStyle = pageStyle.heroNameFont
            // A parts style letters the name in its own face (Noir's
            // Gloock), or in the font they picked once they pick one.
            ? heroNameFontStyle(pageStyle.heroNameFont, NAME_SIZE * scale, pickedFont, pageStyle.nameCase ?? null)
            : {
                fontFamily: resolveProviderFontFamily(provider.brandFont),
                // Thin scripts are drawn larger so they read at the same size.
                // Each hero layout sets its own size (Cover's is 1.6×).
                fontSize: NAME_SIZE * resolveProviderFontScale(provider.brandFont) * scale,
                // Scripts loop high (f, k), so their line is taller.
                lineHeight: resolveProviderNameLineHeight(
                  provider.brandFont,
                  NAME_SIZE * resolveProviderFontScale(provider.brandFont) * scale,
                ),
                ...(letterSpacing ? { letterSpacing } : null),
              };
          return (
          <>
              {/* Name + verified */}
              <View style={styles.providerNameRow}>
                <NameText
                  style={withScriptRoom([
                    styles.providerDisplayName,
                    { color: heroText, ...nameStyle },
                    heroIsDark && styles.heroTextShadow,
                  ])}
                  numberOfLines={nameLines(provider.displayName, 5)}
                  adjustsFontSizeToFit
                >
                  {letterName(provider.displayName, "asWritten", pageStyle.nameCase ?? null)}
                </NameText>
                {provider.isVerified && (
                  <Ionicons
                    name="checkmark-circle"
                    size={18}
                    color={heroIsDark ? "#FFFFFF" : "#007AFF"}
                  />
                )}
              </View>

              {/* SERVICE TYPE · LOCATION · business-type glyph, in small
                  caps. The business type is the icon rather than its words
                  — "HOME STUDIO" is long next to a service and a city, and
                  BUSINESS_TYPE_ICON already carries the same meaning on
                  search cards, so the two surfaces now read the same way.
                  Laid out as a row rather than inline text so the glyph can
                  be optically centred against the caps (which sit high in
                  their line box) instead of riding the text baseline. */}
          </>
          );
        }}
        meta={
          <>
              {pageStyle.heroPills ? (
                // Cover: what they do, where, and how they work, as white
                // pills under the name instead of one line of small caps.
                <HeroPills labels={heroPillLabels} />
              ) : (
                <View style={styles.providerMetaRow}>
                  <Text
                    style={[
                      styles.providerMeta,
                      { color: heroSub },
                      heroIsDark && styles.heroTextShadow,
                    ]}
                    numberOfLines={2}
                  >
                    {/* Every type they actually have services under, so a
                        lashes-and-brows business doesn't read as only one.
                        serviceTypes is already ordered by their declared set
                        and already excludes types with nothing in them. */}
                    {(provider.serviceTypes.length
                      ? provider.serviceTypes
                          .map((serviceType) =>
                            serviceType === "OTHER"
                              ? provider.customServiceType || "SERVICE"
                              : serviceType,
                          )
                          .join(" · ")
                      : provider.providerService === "OTHER"
                        ? provider.customServiceType || "SERVICE"
                        : provider.providerService
                    ).toUpperCase()}
                    {provider.location
                      ? ` · ${provider.location.toUpperCase()}`
                      : ""}
                    {provider.businessType ? " · " : ""}
                  </Text>
                  {provider.businessType ? (
                    <Ionicons
                      name={BUSINESS_TYPE_ICON[provider.businessType] as keyof typeof Ionicons.glyphMap}
                      size={13}
                      color={heroSub}
                      style={styles.providerMetaIcon}
                      accessibilityLabel={BUSINESS_TYPE_LABEL[provider.businessType]}
                    />
                  ) : null}
                </View>
              )}
          </>
        }
        details={
          <>
              {/* Rating inline — not for a link-only provider: their
                  bookings happen elsewhere, so there are no CERVICED
                  reviews to rate them from. */}
              {/* On Duet's card they lead the line, left of the years. Cover
                  Story leaves them off: its cover prints the rating. */}
              {showRating && !isLinkOnly && !detailsInOneRow(pageStyle) && (
              <View style={[styles.ratingRow, (detailsOnCard || detailsSideBySide(pageStyle)) && styles.detailsInline]}>
                {[1, 2, 3, 4, 5].map((star) => (
                  <Ionicons key={star} name={Number(provider.rating) >= star - 0.25 ? "star" : Number(provider.rating) >= star - 0.75 ? "star-half" : "star-outline"} size={12} color={Number(provider.rating) > 0 ? "#D7A900" : detailsSub} />
                ))}
                <Text
                  style={[
                    styles.ratingInline,
                    { color: detailsText },
                    detailsShadow && styles.heroTextShadow,
                  ]}
                >
                  {provider.rating}
                </Text>
              </View>
              )}

              {/* Years experience (optional) */}
              {provider.yearsExperience && !detailsInOneRow(pageStyle) ? (
                <Text
                  style={[
                    styles.yearsExp,
                    { color: detailsSub },
                    detailsShadow && styles.heroTextShadow,
                    (detailsOnCard || detailsSideBySide(pageStyle)) && styles.detailsInline,
                    glazeTop && styles.glazeYears,
                  ]}
                >
                  {provider.yearsExperience} {detailsOnCard ? "yrs" : "years"} experience
                </Text>
              ) : null}

              {/* Slots + bell. The pill says when this provider's diary
                  opens — "New slots drop on the 5th" — or, without a
                  release day, "Stay updated" beside the bell that delivers
                  their updates. See slotsPillText. On Duet's card it
                  takes a line of its own under the stars and years. */}
              <View style={detailsOnCard ? DETAILS_OWN_LINE : undefined}>
              {(() => {
                if (isLinkOnly) {
                  // In place of the availability pill: Book (their own
                  // page, opened inside CERVICED) with their socials and
                  // messaging beside it in the accent colour.
                  const onAccentHero = isDarkColor(accentFill) ? "#FFFFFF" : "#1B2740";
                  const socialButton = (
                    key: string,
                    icon: keyof typeof Ionicons.glyphMap,
                    label: string,
                    onPress: () => void,
                  ) => (
                    <TouchableOpacity
                      key={key}
                      style={[styles.linkOnlySocialButton, { backgroundColor: accentFill }]}
                      onPress={() => { Haptics.selectionAsync().catch(() => {}); onPress(); }}
                      activeOpacity={0.8}
                      accessibilityLabel={label}
                      accessibilityRole="button"
                    >
                      <Ionicons name={icon} size={20} color={onAccentHero} />
                    </TouchableOpacity>
                  );
                  return (
                    <View style={styles.linkOnlyBookBlock}>
                      <View style={styles.linkOnlyBookRow}>
                        <TouchableOpacity
                          style={[styles.linkOnlyBookButton, { backgroundColor: OP.card, borderColor: OP.border }]}
                          onPress={onOpenLinkOnlyBooking}
                          activeOpacity={0.85}
                          accessibilityRole="button"
                          accessibilityLabel={tr('discover.profile.linkOnlyBookA11y', { name: provider.displayName })}
                        >
                          <Text style={[styles.linkOnlyBookText, { color: OP.text }]}>BOOK</Text>
                          <Ionicons name="open-outline" size={15} color={OP.text} />
                        </TouchableOpacity>
                        {provider.instagram
                          ? socialButton("instagram", "logo-instagram", `Open @${provider.instagram} on Instagram`, () => {
                              onRecordStat("instagram_tap");
                              Linking.openURL(`https://instagram.com/${provider.instagram}`).catch(() => {
                                Alert.alert(tr('discover.profile.instagramFailed'), tr('discover.profile.tryAgainMoment'));
                              });
                            })
                          : null}
                        {provider.tiktok
                          ? socialButton("tiktok", "logo-tiktok", `Open @${provider.tiktok} on TikTok`, () => {
                              Linking.openURL(`https://www.tiktok.com/@${provider.tiktok.replace(/^@/, "")}`).catch(() => {
                                Alert.alert(tr('discover.profile.tiktokFailed'), tr('discover.profile.tryAgainMoment'));
                              });
                            })
                          : null}
                        {socialButton("message", "chatbubble-outline", `Message ${provider.displayName}`, onGetInTouch)}
                      </View>
                      <Text
                        style={[styles.linkOnlyCaption, { color: detailsSub }, detailsShadow && styles.heroTextShadow]}
                      >
                        {tr('discover.profile.linkOnlyCaption')}
                      </Text>
                    </View>
                  );
                }
                const pillText = slotsPillText(provider.scheduleReleaseDay, provider.scheduleReleaseTime);
                // The bell subscribes to this provider's release
                // notification, but it is also the general "tell me when
                // this provider opens up" control, so it renders for every
                // provider — not only the ones with a release day set. It
                // used to sit inside this block's early return and vanished
                // whenever there was no availability headline to print.
                // Instagram, then TikTok, each its own button beside the pill.
                const tiktokHandle = (provider.tiktok ?? "").trim().replace(/^@/, "");
                const outsideSocials: {
                  key: string;
                  icon: keyof typeof Ionicons.glyphMap;
                  url: string;
                  label: string;
                  failed: string;
                }[] = [
                  ...(provider.instagram
                    ? [{
                        key: "instagram",
                        icon: "logo-instagram" as const,
                        url: `https://instagram.com/${provider.instagram}`,
                        label: tr('discover.profile.openInstagramA11y', { handle: provider.instagram }),
                        failed: tr('discover.profile.instagramFailed'),
                      }]
                    : []),
                  ...(tiktokHandle
                    ? [{
                        key: "tiktok",
                        icon: "logo-tiktok" as const,
                        url: `https://www.tiktok.com/@${tiktokHandle}`,
                        label: tr('discover.profile.openTiktokA11y', { handle: tiktokHandle }),
                        failed: tr('discover.profile.tiktokFailed'),
                      }]
                    : []),
                ];
                return (
                // Instagram and TikTok sit OUTSIDE the pill, as their own
                // buttons beside it. Inside, it read as part of the availability
                // statement — a third element in a row that says "when you
                // can book" — when it's really a link off to another app.
                // The bell stays in: it acts on this provider's
                // availability, which is exactly what the pill is about.
                <View style={[styles.slotsRowOuter, (detailsInOneRow(pageStyle) || detailsSideBySide(pageStyle)) && styles.detailsInline]}>
                  {updatesInAppOnly && showInAppNote ? (
                    <Animated.View
                      pointerEvents="none"
                      accessibilityLiveRegion="polite"
                      style={[
                        styles.inAppPopWrap,
                        pillWidth > 0 && { width: pillWidth },
                        {
                          opacity: inAppPop,
                          transform: [
                            { translateY: inAppPop.interpolate({ inputRange: [0, 1], outputRange: [4, 0] }) },
                            { scale: inAppPop.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] }) },
                          ],
                        },
                      ]}
                    >
                      <View style={[styles.inAppPop, { backgroundColor: OP.text }]}>
                        <Text style={[styles.inAppPopText, { color: OP.bg }]}>{tr('discover.page.availableInApp')}</Text>
                      </View>
                      <View style={[styles.inAppPopArrow, { borderTopColor: OP.text }]} />
                    </Animated.View>
                  ) : null}
                  <BlurView
                    intensity={cardBlurIntensity}
                    tint={cardBlurTint}
                    onLayout={updatesInAppOnly ? event => setPillWidth(event.nativeEvent.layout.width) : undefined}
                    style={[
                      styles.slotsRow,
                      { backgroundColor: cardBg, borderColor: OP.border },
                    ]}
                  >
                    <LinearGradient
                      colors={cardHighlightColors}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 0, y: 1 }}
                      style={styles.slotsCardHighlight}
                    />
                    <Text
                      style={[styles.slotsText, { color: OP.sub }]}
                      onPress={updatesInAppOnly ? sayInApp : undefined}
                      accessibilityRole={updatesInAppOnly ? "button" : undefined}
                    >
                      {pillText}
                    </Text>
                    <TouchableOpacity
                      style={styles.bellButtonInline}
                      onPress={updatesInAppOnly ? sayInApp : onToggleBell}
                      disabled={!updatesInAppOnly && (!bell.canSave || bell.loading)}
                      activeOpacity={0.8}
                      accessibilityLabel={tr('discover.home.notificationsA11y')}
                      accessibilityRole="button"
                      accessibilityState={{ selected: bell.enabled, disabled: !updatesInAppOnly && (!bell.canSave || bell.loading) }}
                    >
                      <BellIcon
                        size={16}
                        color={bell.enabled ? "#4CAF50" : OP.sub}
                      />
                    </TouchableOpacity>
                  </BlurView>
                  {outsideSocials.map(social => (
                    <TouchableOpacity
                      key={social.key}
                      style={styles.instagramButtonOutside}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        Linking.openURL(social.url).catch(() => {
                          Alert.alert(social.failed, tr('discover.profile.tryAgainMoment'));
                        });
                      }}
                      activeOpacity={0.8}
                      accessibilityLabel={social.label}
                      accessibilityRole="button"
                    >
                      <BlurView
                        intensity={cardBlurIntensity}
                        tint={cardBlurTint}
                        style={[
                          styles.instagramButtonSurface,
                          outsideSocials.length > 1 && styles.socialButtonSurfaceNarrow,
                          { backgroundColor: cardBg, borderColor: OP.border },
                        ]}
                      >
                        <LinearGradient
                          colors={cardHighlightColors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 0, y: 1 }}
                          style={styles.slotsCardHighlight}
                        />
                        <Ionicons name={social.icon} size={20} color={OP.sub} />
                      </BlurView>
                    </TouchableOpacity>
                  ))}
                </View>
                );
              })()}
              </View>
          </>
        }
        portraitUri={provider.portraitUrl}
        cutoutUri={provider.cutoutUrl}
        about={
          pageStyle.hero === "mosaicAbout" ? (
            // Mosaic: their About in small capitals in the square under
            // "ABOUT"; its photo of them sits beside it, so no portrait here.
            provider.aboutText?.trim() ? (
              <View ref={aboutCardRef} collapsable={false}>
                <ExpandableAboutText
                  text={provider.aboutText}
                  translate
                  textStyle={[styles.mosaicAboutText, { color: heroText }]}
                  linkStyle={styles.moreButton}
                  linkTextStyle={[styles.moreButtonText, styles.mosaicMore, { color: heroText }]}
                  onCollapse={onAboutCollapse}
                />
              </View>
            ) : null
          ) : pageStyle.hero === "bulletinTop" ? (
            // Bulletin: their About slanted and centred under the photos.
            provider.aboutText?.trim() ? (
              <View ref={aboutCardRef} collapsable={false}>
                <ExpandableAboutText
                  text={provider.aboutText}
                  translate
                  textStyle={[styles.bulletinAboutText, BULLETIN_SLANT, { color: heroSub }]}
                  linkStyle={[styles.moreButton, styles.cocoaMoreButton]}
                  linkTextStyle={[styles.moreButtonText, { color: heroText }]}
                  onCollapse={onAboutCollapse}
                />
              </View>
            ) : null
          ) : pageStyle.hero === "cocoaTorn" ? (
            // Cocoa: their About in small capitals in its rounded box.
            provider.aboutText?.trim() ? (
              <View ref={aboutCardRef} collapsable={false}>
                <ExpandableAboutText
                  text={provider.aboutText}
                  translate
                  textStyle={[styles.cocoaAboutText, { color: heroSub }]}
                  linkStyle={[styles.moreButton, styles.cocoaMoreButton]}
                  linkTextStyle={[styles.moreButtonText, styles.mosaicMore, { color: heroText }]}
                  onCollapse={onAboutCollapse}
                />
              </View>
            ) : null
          ) : pageStyle.aboutInHero ? (
            // Arch and Framed carry their About up here, so the page
            // doesn't repeat it as a section.
            <View ref={aboutCardRef} collapsable={false}>
              <AboutWithPortrait uri={provider.portraitUrl} name={provider.displayName} ringColor={heroText} above={pageStyle.hero === "masthead" || pageStyle.hero === "sideBySide"}>
                <ExpandableAboutText
                  text={provider.aboutText}
                  translate
                  textStyle={[styles.heroAboutText, { color: heroText }, heroIsDark && styles.heroTextShadow, bodyFont]}
                  linkStyle={styles.moreButton}
                  linkTextStyle={[styles.moreButtonText, { color: heroText }]}
                  onCollapse={onAboutCollapse}
                />
              </AboutWithPortrait>
            </View>
          ) : null
        }
      />
    </View>
  );
}

/** How far past the top of the page Blush's colour is painted (see blushBlock). */
const BLUSH_REACH_PAST_TOP = 1000;

const styles = StyleSheet.create({
  blushReach: { position: "absolute", top: -BLUSH_REACH_PAST_TOP, left: 0, right: 0 },
  // Inline Bell Button
  bellButtonInline: {
    padding: 4,
    borderRadius: 12,
    backgroundColor: "rgba(255, 255, 255, 0.3)",
  },
  // The years beside the pills on Duet's card: no gap under them there.
  detailsInline: { marginBottom: 0 },
  // Mosaic: small capitals in the square under "ABOUT".
  mosaicAboutText: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 15, letterSpacing: 0.5, textTransform: "uppercase" },
  mosaicMore: { fontSize: 10, letterSpacing: 0.8 },
  // Cocoa: small spaced capitals, centred, in the rounded box.
  cocoaAboutText: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 16, letterSpacing: 1.4, textTransform: "uppercase", textAlign: "center" },
  cocoaMoreButton: { alignSelf: "center" },
  // Bulletin: a slanted line of plain text, centred.
  bulletinAboutText: { fontFamily: "Montserrat-Medium", fontSize: 11.5, lineHeight: 16, textAlign: "center" },
  heroAboutText: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 6,
  },
  heroTextShadow: {
    textShadowColor: "rgba(0,0,0,0.55)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  instagramButtonOutside: {
    borderRadius: 20,
  },
  instagramButtonSurface: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    overflow: "hidden",
    paddingHorizontal: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  // With Instagram and TikTok both beside the pill, each is a little
  // narrower so the pill keeps room for its words.
  socialButtonSurfaceNarrow: { paddingHorizontal: 12 },
  // The same container as the availability pill beside it — same blurred
  // surface, same border, same 20pt corners, same height (from the row's
  // "stretch") — not a round button sitting next to one.
  linkOnlyBookBlock: {
    alignItems: "center",
    gap: 10,
    marginBottom: 4,
  },
  linkOnlyBookButton: {
    height: 46,
    // The primary action takes every spare point in the row; the fixed-size
    // contact/social controls still fit on every screen width.
    flex: 1,
    borderRadius: 23,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  linkOnlyBookRow: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  linkOnlyBookText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 15,
    letterSpacing: 1,
  },
  linkOnlyCaption: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    fontWeight: "600",
  },
  linkOnlySocialButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: "center",
    justifyContent: "center",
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
  providerDisplayName: {
    fontFamily: SERIF,
    fontSize: NAME_SIZE,
    lineHeight: NAME_LINE_HEIGHT,
    textAlign: "center",
    // It shares a row with the verified tick, and a row doesn't wrap a child
    // that can't shrink: a long name at a larger text size ran off both edges.
    flexShrink: 1,
  },
  providerMeta: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "800",
    fontSize: 12,
    letterSpacing: 1.2,
    textAlign: "center",
    flexShrink: 1,
  },
  // Caps sit high in their line box, so centring the glyph on the row leaves
  // it looking a touch low against the letterforms — nudged up to match.
  providerMetaIcon: {
    marginTop: -1,
  },
  // Row wrapper so the business-type glyph sits beside the caps line rather
  // than inside it. marginBottom moves here from providerMeta — the row now
  // owns the spacing below the whole line.
  providerMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 10,
  },
  providerNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  ratingInline: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "800",
    fontSize: 13,
    marginLeft: 4,
  },
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    marginBottom: 8,
  },
  slotsCardHighlight: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  slotsRow: {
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
  // Holds the availability pill and, beside it, the Instagram and TikTok
  // buttons.
  // marginBottom moves here from slotsRow so the pair share one gap below.
  // "stretch", not "center": it makes the Instagram button exactly as tall as
  // the pill whatever the pill happens to measure. The pill's height is
  // content-driven (bell icon + padding + border), so any fixed number on the
  // button is a guess that drifts the moment the pill's contents change.
  slotsRowOuter: {
    flexDirection: "row",
    alignItems: "stretch",
    gap: 8,
    marginBottom: 4,
    zIndex: 5, // the website's in-app bubble sits over the line above
  },
  // The website's "Available in the app" bubble, centred over the pill.
  inAppPopWrap: {
    position: "absolute",
    bottom: "100%",
    left: 0,
    marginBottom: 6,
    alignItems: "center",
    zIndex: 10,
  },
  inAppPop: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  inAppPopText: {
    fontSize: 12,
    fontWeight: "600",
  },
  inAppPopArrow: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 6,
    borderLeftColor: "transparent",
    borderRightColor: "transparent",
  },
  slotsText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 11,
    textAlign: "center",
    zIndex: 2, // Above overlays
    // The pill clips its contents; without this a long line at a larger text
    // size pushed the bell out of the pill and cut the words off.
    flexShrink: 1,
  },
  // Glaze's top: in its own letters, under the tagline's.
  glazeYears: { fontFamily: GLAZE_REGULAR, fontWeight: "400", fontSize: 14, lineHeight: 21, letterSpacing: 0 },
  yearsExp: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "800",
    fontSize: 12,
    textAlign: "center",
    marginBottom: 10,
    opacity: 0.9,
    letterSpacing: 0.4,
  },
});

// Memoised: ProviderProfileScreen holds dozens of bits of state (sheets,
// pop-ups, pickers), and without this every one of them redrew the whole
// page behind it. The screen hands this steady props for that reason (see
// "Keeping the page still" in ProviderProfileScreen.tsx).
export const ProviderPageHero = React.memo(ProviderPageHeroInner);

/** How each top letters the About it carries, for Branding's Preview to
 *  draw it the same way. `ink` is which of the top's inks it takes. */
export const HERO_ABOUT_STYLES = {
  inHero: { text: [styles.heroAboutText], ink: "text" },
  mosaicAbout: { text: [styles.mosaicAboutText], ink: "text" },
  bulletinTop: { text: [styles.bulletinAboutText, BULLETIN_SLANT], ink: "sub" },
  cocoaTorn: { text: [styles.cocoaAboutText], ink: "sub" },
} as const satisfies Record<string, { text: readonly StyleProp<TextStyle>[]; ink: "text" | "sub" }>;
