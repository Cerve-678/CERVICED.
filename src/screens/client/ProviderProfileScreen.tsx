import React, {
  useState,
  useCallback,
  useMemo,
  useRef,
  useEffect,
} from "react";
import { useBookmarkStore } from "../../stores/useBookmarkStore";
import {
  ProviderRecommendLayer,
  useProviderRecommend,
} from "../../features/social/ProviderRecommend";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  Animated,
  Linking,
  Modal,
  Pressable,
  Keyboard,
  TextInput,
  Platform,
  findNodeHandle,
  UIManager,
  useWindowDimensions,
} from "react-native";
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import type { ViewInstance } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
// expo-image instead of RN's Image — adds disk+memory caching so portfolio/
// logo/hero images aren't re-downloaded from scratch on every visit to a
// provider's profile (RN's plain Image has no app-level cache). contentFit/
// transition replace resizeMode/fadeDuration; transition={0} keeps the same
// "no fade, avoid flicker on unrelated re-renders" intent as fadeDuration={0}.
import { Image } from "expo-image";
import { VeilBackdrop } from "../../features/providers/heroes/SheerHero";
import { VelvetCurtain } from "../../features/providers/heroes/VelvetHero";
import { SpotlightSatin } from "../../features/providers/heroes/SpotlightHero";
import { BarePageWash } from "../../features/providers/page/BarePageWash";
import { HazeBackdrop } from "../../features/providers/heroes/HazeHero";
import DateTimePicker from "@react-native-community/datetimepicker";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { SafeAreaView, WindowControlsInsetProvider } from "../../components/SafeArea";
import { BlurView } from "expo-blur";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import ProfileHeroBackdrop, { ProfileHeroFrontMotion, ProfileHeroPageMotion } from "../../features/providers/ProfileHeroBackdrop";
import { useSheetTop } from "../../features/providers/page/useSheetTop";
import { FullImageViewer } from "../../components/FullImageViewer";
import { LogoZoomViewer, type LogoOrigin } from "../../features/providers/LogoZoomViewer";
import { policyImageEdges, policyImageUrls } from "../../features/providers/policyImages";
import { PolicyStoryViewer, usePolicyEdgeColours } from "../../features/providers/PolicyPages";
import { StackScreenProps } from "@react-navigation/stack";
import { useFocusEffect, usePreventRemove } from "@react-navigation/native";
import { useHideTabBar } from "../../navigation/useHideTabBar";

// Correct icon imports - using your IconLibrary.tsx
import { Ionicons } from "@expo/vector-icons";
import {
  BookmarkIcon,
  ShareIcon,
  BellIcon,
} from "../../components/IconLibrary";
import { useCart } from "../../contexts/CartContext";
import { useAuth } from "../../contexts/AuthContext";

// Navigation types
import { HomeStackParamList } from "../../navigation/types";
import { navigationRef } from "../../navigation/navigationRef";

// Theme imports
import { useTheme } from "../../contexts/ThemeContext";
import { resolveProviderFontFamily } from "../../constants/providerFonts";
import { ThemedBackground } from "../../components/ThemedBackground";
import { KeyboardDismissView } from "../../components/KeyboardDismissView";
import { useAppDialog } from "../../components/AppDialog";
import { FLOATING_TAB_BAR_CLEARANCE } from "../../components/IslandPillTabBar";
import {
  getProviderDepositPoliciesByDisplayNames,
  getMyWaitlist,
  joinWaitlist,
  leaveWaitlist,
  updateMyWaitlistDates,
  type MyWaitlistPlace,
  setProviderFollowNotify,
  recordProviderStat,
  addMyExternalBooking,
  getPublicProviderAddress,
  type PublicProviderAddress,
} from "../../services/databaseService";
import type { ProviderStatKind } from "../../types/database";
import { DidYouBookSheet, type DidYouBookResult } from "../../features/providers/DidYouBookSheet";
import { toUserMessage } from "../../utils/userFacingError";
import type { DirectoryListingDetail } from "../../services/directoryListingService";
import { AvailabilityService } from "../../services/AvailabilityService";
import { BookingSheet, type BookingSheetResult } from "../../features/bookings/BookingSheet";
import { useBeforeYouBook } from "../../features/bookings/BeforeYouBookSheet";
import { MultiBookingSheet, type MultiBookingSheetResult } from "../../features/bookings/MultiBookingSheet";
import { AddOnPickerModal } from "../../features/bookings/AddOnPickerModal";
import type { ClientPromotion } from "../../types/database";
import {
  accentOnSheet,
  blend,
  parseThemeKey,
  resolveProviderTheme,
  withAlpha,
  isDarkColor,
  type ProviderThemeTokens,
} from "../../constants/providerThemes";
import { onAccentInk, sheetInk } from "../../features/providers/ProfilePageStyle";
import { nameWindowScreen } from "../../constants/pageMotion";
import { logger } from "../../utils/logger";
import { mapsUrlFor } from "../../utils/mapsLink";
import { dateToYMD, formatShortDate, formatLongDate, formatTime12, ordinalSuffix } from "../../utils/dateUtils";
import { releaseTimeLabel } from "../../utils/bookingHorizon";
import type { ProviderProfileService } from "../../features/providers/profileTypes";
import { useProviderProfileData } from "../../features/providers/useProviderProfileData";
import { ProviderReviewsModal } from "../../features/providers/ProviderReviewsModal";
import { useReportReview } from "../../features/safety/useReportReview";
import { ProviderContactSheet } from "../../features/providers/ProviderContactSheet";
import { providerContactOptions } from "../../features/providers/contactOptions";
import { useProviderPagePalette } from "../../features/providers/page/providerPagePalette";
import { ProviderPageHero } from "../../features/providers/page/ProviderPageHero";
import { ProviderPageSheet } from "../../features/providers/page/ProviderPageSheet";
import { PinnedBarServiceText, pinnedBarServices, type PinnedBarLine } from "../../features/providers/page/PinnedBarServices";
import { ProviderPageServices, type ProviderPageServicesProps } from "../../features/providers/page/ProviderPageServices";
import { keepIfSameItems, keepIfShallowEqual, keepWhileSource } from "../../utils/keepIfUnchanged";
import { revealIfScrolledPast } from "../../features/providers/ExpandableAboutText";
import { heroPhotoPickLimit } from "../../constants/pageStyles";
import { heroPhotoFramesOf } from "../../features/providers/HeroPhoto";
import { heroPhotosForPage } from "../../features/providers/heroPhotos";
import { pageJumpTargets, wantsSectionLinks } from "../../features/providers/page/jumpTargets";
import { resolveBlockOrder } from "../../features/providers/page/sectionOrder";
import { shouldShowBookingCta } from "../../features/providers/bookingCtaVisibility";
import { openExternalBookingPage, waitUntilBackFromBrowser } from "../../features/providers/externalBookingLink";
import {
  listingAsksDidYouBook,
  listingCategoryLabel,
  listingDidYouBookServices,
  listingInstagramUrl,
  listingLink,
  listingNotice,
  listingServiceKind,
  listingViewerCanSave,
} from "../../features/providers/directoryListings";
import { ListingInitialBadge } from "../../components/ListingInitialBadge";
import { JoinNudgeBar, JoinNudgeSideToast } from "../../features/providers/JoinNudgeBar";
import { additionalInfoGroups, goodToKnowText, howToGetThere } from "../../features/providers/additionalInfo";
import { WAITLIST_HOLD_MINUTES } from "../../constants/waitlist";
import { WaitlistTicket } from "../../features/bookings/WaitlistTicket";
import { WaitlistDatesSheet } from "../../features/bookings/WaitlistDatesSheet";
import { useWaitlistHoldActions } from "../../features/bookings/useWaitlistHoldActions";
import { durationToMinutes } from "../../features/cart/presentation";
import { ProviderProfileQrSheet } from "../../features/providers/ProviderProfileQrSheet";
import { readableDialog, readableSheet } from '../../constants/readableWidth';
import { tr, useTranslation } from '../../i18n';
import Reanimated, { useSharedValue } from "react-native-reanimated";
import { PageIntroOverlay } from "../../features/providers/page/motion/PageIntroOverlay";
import { usePageIntro } from "../../features/providers/page/motion/usePageIntro";
import { PageRevealContext, type PageRevealContextValue } from "../../features/providers/page/motion/RevealOnScroll";

type ProviderProfileScreenProps = StackScreenProps<
  HomeStackParamList,
  "ProviderProfile"
>;

// Static/demo services carry numeric ids — only a real UUID resolves to a
// services row and is safe to pass on for per-service buffer/duration lookups.
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The offers panel covers most, not all, of the width — derived from the live
 *  window rather than a value frozen at module load. */
const sidePanelWidth = (screenWidth: number) => screenWidth * 0.85;

// Hero → content transition: the logo/name/rating/slots float directly over the photo;
// the content sheet starts right after them, rising over the photo with a rounded lip.
const SHEET_LIP_RADIUS = 36;
/** The native stack's bar under the status bar, where the back, bookmark and share buttons sit. */
const NAV_BAR_HEIGHT = Platform.OS === "ios" ? 44 : 56;

type ServiceData = ProviderProfileService;

// Success Message Component
/** The structured half of the cart confirmation. The service, when it is,
 *  and what it costs are three different kinds of fact, and joining them with
 *  newlines into one centred paragraph made the client re-read the whole block
 *  to find any one of them. Optional: the "redirecting to checkout" variant
 *  has no booking to summarise and still passes a plain message. */
interface SuccessDetails {
  service: string;
  addOnCount: number;
  when?: string | undefined;
  total: string;
  /** Out-of-hours: added to the cart, but the provider still has to accept. */
  isRequest?: boolean | undefined;
}

interface SuccessMessageProps {
  isVisible: boolean;
  title: string;
  message: string;
  details?: SuccessDetails | undefined;
  type: "cart" | "checkout";
  onClose: () => void;
  onViewCart?: (() => void) | undefined;
  animation: Animated.Value;
  adaptiveAccentColor: string;
}
const SuccessMessage: React.FC<SuccessMessageProps> = React.memo(
  ({
    isVisible,
    title,
    message,
    details,
    type,
    onClose,
    onViewCart,
    animation,
    adaptiveAccentColor,
  }) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
    // The card was hardcoded light (light blur tint, white gradient, black
    // text), so in dark mode it appeared as a white slab. Follow the app
    // theme like every other surface instead.
    const { isDarkMode, palette: P } = useTheme();

    // Hooks must run before any early return — `if (!isVisible) return null`
    // used to sit above this useMemo, so the hook count changed between
    // renders (a Rules of Hooks violation React can throw on). The visibility
    // check now happens after every hook has run.
    const scaleStyle = useMemo(
      () => ({
        transform: [
          {
            scale: animation.interpolate({
              inputRange: [0, 1],
              outputRange: [0.8, 1],
            }),
          },
        ],
        opacity: animation,
      }),
      [animation],
    );

    if (!isVisible) return null;

    return (
      <View style={styles.successOverlay}>
        <Animated.View style={[styles.successContainer, scaleStyle]}>
          <BlurView
            intensity={40}
            tint={isDarkMode ? "dark" : "light"}
            style={styles.successBlur}
          >
            <LinearGradient
              colors={
                isDarkMode
                  ? ["rgba(37,34,32,0.92)", "rgba(37,34,32,0.78)"]
                  : ["rgba(255,255,255,0.9)", "rgba(255,255,255,0.7)"]
              }
              style={styles.successGradient}
            />

            {/* A ring rather than a filled disc, and smaller. The old solid
                60pt circle was the loudest thing on a card whose actual job
                is to confirm three quiet facts. */}
            <View
              style={[styles.successIcon, { borderColor: adaptiveAccentColor }]}
            >
              <Text style={[styles.successIconText, { color: adaptiveAccentColor }]}>✓</Text>
            </View>

            <Text style={[styles.successTitle, { color: P.text }]}>{title}</Text>

            {details ? (
              <View style={styles.successDetails}>
                <Text style={[styles.successService, { color: P.text }]} numberOfLines={2}>
                  {details.service}
                </Text>
                {details.addOnCount > 0 && (
                  <Text style={[styles.successAddOns, { color: P.sub }]}>
                    + {details.addOnCount} add-on{details.addOnCount > 1 ? "s" : ""}
                  </Text>
                )}

                {details.when && (
                  <View style={[styles.successRow, { borderTopColor: P.border }]}>
                    <Text style={[styles.successRowLabel, { color: P.sub }]}>{tr('maintenance.add.when')}</Text>
                    <Text style={[styles.successRowValue, { color: P.text }]} numberOfLines={2}>
                      {details.when}
                    </Text>
                  </View>
                )}

                <View style={[styles.successRow, { borderTopColor: P.border }]}>
                  <Text style={[styles.successRowLabel, { color: P.sub }]}>{tr('discover.profile.success.total')}</Text>
                  <Text style={[styles.successRowValue, { color: adaptiveAccentColor }]}>
                    {details.total}
                  </Text>
                </View>

                {/* Same amber the cart uses for a request, and for the same
                    reason: this one isn't confirmed by being paid for. */}
                {details.isRequest && (
                  <Text style={styles.successRequestNote}>
                    {tr('discover.profile.success.requestNote')}
                  </Text>
                )}
              </View>
            ) : (
              <Text style={[styles.successMessage, { color: P.sub }]}>{message}</Text>
            )}

            {/* Action Buttons */}
            <View style={styles.successButtons}>
              <TouchableOpacity
                style={[
                  styles.successCloseButton,
                  {
                    borderColor: isDarkMode ? "rgba(255,255,255,0.25)" : "rgba(0,0,0,0.2)",
                    backgroundColor: isDarkMode ? "rgba(255,255,255,0.08)" : "rgba(255,255,255,0.3)",
                  },
                ]}
                onPress={onClose}
                activeOpacity={0.8}
              >
                <Text
                  style={[styles.successCloseText, { color: P.text }]}
                  numberOfLines={1}
                >
                  {tr('discover.profile.success.keepBrowsing')}
                </Text>
              </TouchableOpacity>

              {type === "cart" && onViewCart && (
                <TouchableOpacity
                  style={[
                    styles.successViewCartButton,
                    { backgroundColor: adaptiveAccentColor },
                  ]}
                  onPress={onViewCart}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.successViewCartText, { color: onAccentInk(adaptiveAccentColor).text }]} numberOfLines={1}>
                    {tr('discover.profile.success.viewCart')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          </BlurView>
        </Animated.View>
      </View>
    );
  },
);
SuccessMessage.displayName = "SuccessMessage";

// Notification Alert Component
interface NotificationAlertProps {
  isVisible: boolean;
  message: string;
  onHide: () => void;
  slideAnimation: Animated.Value;
  isActive: boolean;
  isBookmark: boolean;
}

const NotificationAlert: React.FC<NotificationAlertProps> = React.memo(
  ({ isVisible, message, onHide, slideAnimation, isActive, isBookmark }) => {
    const { width: screenWidth } = useWindowDimensions();
    const slideStyle = useMemo(
      () => ({
        transform: [
          {
            translateX: slideAnimation.interpolate({
              inputRange: [0, 100],
              outputRange: [0, screenWidth],
            }),
          },
        ],
      }),
      [slideAnimation, screenWidth],
    );

    // Match the state of the action that triggered this toast.
    const notificationColors = useMemo(() => {
      if (isActive) {
        return {
          gradient: ["rgba(76, 175, 80, 0.9)", "rgba(76, 175, 80, 0.7)"], // Green when enabled
          iconColor: "#fff",
          textColor: "#fff",
        };
      } else {
        return {
          gradient: ["rgba(128, 128, 128, 0.9)", "rgba(100, 100, 100, 0.7)"], // Gray when disabled
          iconColor: "#fff",
          textColor: "#fff",
        };
      }
    }, [isActive]);

    if (!isVisible) return null;

    return (
      <Animated.View style={[styles.notificationAlert, { width: Math.min(screenWidth - 24, isBookmark ? 260 : 420) }, slideStyle]}>
        <BlurView intensity={20} tint="light" style={styles.notificationBlur}>
          <LinearGradient
            colors={notificationColors.gradient as [string, string]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.notificationGradient}
          />
          <View style={styles.notificationContent}>
            <BellIcon size={16} color={notificationColors.iconColor} />
            <Text
              style={[
                styles.notificationText,
                { color: notificationColors.textColor },
              ]}
            >
              {message}
            </Text>
          </View>
        </BlurView>
      </Animated.View>
    );
  },
);

NotificationAlert.displayName = "NotificationAlert";

// ── Offers Modal ─────────────────────────────────────────────────────────────
interface OffersSidePanelProps {
  isVisible: boolean;
  onClose: () => void;
  slideAnim: Animated.Value;
  promotions: ClientPromotion[];
  providerName: string;
  adaptiveAccentColor: string;
  themeTokens: ProviderThemeTokens;
  /** Booking controls stay hidden until ownership is known and never appear
   * on the provider's own public profile. */
  canBookProvider: boolean;
  onBookOffer: (promo: ClientPromotion) => void;
}

const OffersSidePanel: React.FC<OffersSidePanelProps> = React.memo(
  ({
    isVisible,
    onClose,
    slideAnim,
    promotions,
    providerName,
    adaptiveAccentColor,
    themeTokens,
    canBookProvider,
    onBookOffer,
  }) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
    const { width: screenWidth } = useWindowDimensions();
    const OP = themeTokens;
    const panelInk = sheetInk(OP.bg);
    const panelSurface = isDarkColor(OP.bg) ? blend(OP.card, '#000000', 0.05) : OP.surface;

    const [copiedCode, setCopiedCode] = useState<string | null>(null);

    const handleCopyCode = useCallback(async (code: string) => {
      await Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    }, []);

    const formatDate = (iso: string) =>
      new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      });

    if (!isVisible) return null;

    return (
      <>
        {/* Scrim behind the panel */}
        <TouchableOpacity
          style={styles.sidePanelBackdrop}
          onPress={onClose}
          activeOpacity={1}
        />

        {/* Sliding panel from the right */}
        <Animated.View
          style={[
            styles.sidePanelContainer,
            { width: sidePanelWidth(screenWidth), backgroundColor: OP.bg, transform: [{ translateX: slideAnim }] },
          ]}
        >
          <SafeAreaView style={{ flex: 1 }}>
            {/* Header */}
            <View
              style={[
                offersStyles.header,
                {
                  borderBottomColor: panelInk.separator,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                },
              ]}
            >
              <View>
                <Text style={[offersStyles.headerTitle, { color: panelInk.text }]}>
                  {tr('discover.offers.title')}
                </Text>
                <Text style={[offersStyles.headerSub, { color: panelInk.sub }]}>
                  {providerName} — {promotions.length} active{" "}
                  {promotions.length === 1 ? "offer" : "offers"}
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  offersStyles.closeButton,
                  {
                    backgroundColor: OP.surface,
                    borderColor: panelInk.border,
                    borderWidth: StyleSheet.hairlineWidth,
                  },
                ]}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={[offersStyles.closeText, { color: panelInk.sub }]}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>

            {/* List */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={offersStyles.listContent}
            >
              {promotions.length === 0 ? (
                <View
                  style={[
                    offersStyles.emptyCard,
                    {
                      backgroundColor: OP.card,
                      borderColor: OP.border,
                      borderWidth: StyleSheet.hairlineWidth,
                    },
                  ]}
                >
                  <Text style={[offersStyles.emptyText, { color: OP.sub }]}>
                    {tr('discover.profile.offers.none')}
                  </Text>
                </View>
              ) : (
                promotions.map((promo) => (
                  <View
                    key={promo.id}
                    style={[
                      offersStyles.offerCard,
                      {
                        backgroundColor: OP.card,
                        borderColor: OP.border,
                        borderWidth: StyleSheet.hairlineWidth,
                      },
                    ]}
                  >
                    {(promo.discount_text ||
                      promo.discount_percent ||
                      promo.discount_amount) && (
                      <View
                        style={[
                          offersStyles.discountBadge,
                          { backgroundColor: adaptiveAccentColor },
                        ]}
                      >
                        <Text style={[offersStyles.discountText, { color: onAccentInk(adaptiveAccentColor).text }]}>
                          {promo.discount_text ||
                            (promo.discount_percent
                              ? `${promo.discount_percent}% OFF`
                              : `£${promo.discount_amount} OFF`)}
                        </Text>
                      </View>
                    )}

                    <Text style={[offersStyles.offerTitle, { color: OP.text }]}>
                      {promo.title}
                    </Text>

                    {promo.description ? (
                      <Text
                        style={[
                          offersStyles.offerDescription,
                          { color: OP.sub },
                        ]}
                      >
                        {promo.description}
                      </Text>
                    ) : null}

                    {promo.service_category ? (
                      <View
                        style={[
                          offersStyles.categoryChip,
                          {
                            backgroundColor: panelSurface,
                            borderColor: OP.border,
                            borderWidth: StyleSheet.hairlineWidth,
                          },
                        ]}
                      >
                        <Text
                          style={[offersStyles.categoryText, { color: OP.sub }]}
                        >
                          {promo.service_category}
                        </Text>
                      </View>
                    ) : null}

                    <Text style={[offersStyles.validity, { color: OP.sub }]}>
                      {tr('discover.profile.offerValid', { from: formatDate(promo.valid_from), until: formatDate(promo.valid_until) })}
                    </Text>

                    {promo.promo_code ? (
                      <TouchableOpacity
                        style={[
                          offersStyles.promoRow,
                          {
                            backgroundColor: panelSurface,
                            borderColor: OP.border,
                            borderWidth: StyleSheet.hairlineWidth,
                          },
                        ]}
                        onPress={() => handleCopyCode(promo.promo_code!)}
                        activeOpacity={0.7}
                      >
                        <Text
                          style={[offersStyles.promoLabel, { color: OP.sub }]}
                        >
                          {tr('discover.profile.offers.code')}
                        </Text>
                        <Text
                          style={[offersStyles.promoCode, { color: OP.text }]}
                        >
                          {promo.promo_code}
                        </Text>
                        <Text
                          style={[
                            offersStyles.promoCopy,
                            {
                              color:
                                copiedCode === promo.promo_code
                                  ? adaptiveAccentColor
                                  : OP.sub,
                            },
                          ]}
                        >
                          {copiedCode === promo.promo_code ? "COPIED" : "COPY"}
                        </Text>
                      </TouchableOpacity>
                    ) : null}

                    {canBookProvider && (
                      <TouchableOpacity
                        style={[
                          offersStyles.bookBtn,
                          { backgroundColor: adaptiveAccentColor },
                        ]}
                        onPress={() => {
                          Haptics.impactAsync(
                            Haptics.ImpactFeedbackStyle.Medium,
                          ).catch(() => {});
                          onBookOffer(promo);
                        }}
                        activeOpacity={0.85}
                      >
                        <Text style={[offersStyles.bookBtnText, { color: onAccentInk(adaptiveAccentColor).text }]}>{tr('discover.image.bookNow')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                ))
              )}
            </ScrollView>
          </SafeAreaView>
        </Animated.View>
      </>
    );
  },
);

OffersSidePanel.displayName = "OffersSidePanel";

const offersStyles = StyleSheet.create({
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingVertical: 18,
  },
  headerTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 20,
    fontWeight: "700",
    marginBottom: 2,
  },
  headerSub: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 12,
    opacity: 0.7,
  },
  closeButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  closeText: {
    fontSize: 14,
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 40,
    gap: 10,
  },
  emptyCard: {
    borderRadius: 14,
    padding: 28,
    alignItems: "center",
  },
  emptyText: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 14,
    opacity: 0.6,
  },
  offerCard: {
    borderRadius: 14,
    padding: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  discountBadge: {
    alignSelf: "flex-start",
    borderRadius: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    marginBottom: 10,
  },
  discountText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 11,
    color: "#fff",
    fontWeight: "800",
    letterSpacing: 0.5,
  },
  offerTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 6,
  },
  offerDescription: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
    opacity: 0.7,
  },
  categoryChip: {
    alignSelf: "flex-start",
    borderRadius: 5,
    paddingHorizontal: 8,
    paddingVertical: 3,
    marginBottom: 8,
  },
  categoryText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 9,
    letterSpacing: 0.3,
    opacity: 0.7,
  },
  validity: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 11,
    marginBottom: 12,
    opacity: 0.5,
    textTransform: "uppercase",
    letterSpacing: 0.3,
  },
  promoRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  promoLabel: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    opacity: 0.5,
  },
  promoCode: {
    flex: 1,
    fontFamily: "BakbakOne-Regular",
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: 2,
  },
  promoCopy: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.5,
  },
  bookBtn: {
    marginTop: 12,
    borderRadius: 22,
    paddingVertical: 12,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    elevation: 4,
  },
  bookBtnText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    color: "#fff",
    letterSpacing: 0.5,
  },
});

// ── Unclaimed Provider View ──────────────────────────────────────────────────
// Read-only page for an imported-but-unclaimed listing (is_claimed = false):
// a business that hasn't joined CERVICED, which clients reach from Search
// (see directoryListings.ts). Deliberately has no services/availability/
// booking UI at all — those don't exist for a row nobody has onboarded yet.
// Its job is to show enough to recognise the business, send the client to
// the business's own page or Instagram, let them nudge it to join (the same
// join nudge a link-only provider's page has), and offer the owner a way to
// claim it.
//
// It's CERVICED's page, not the business's, so it follows the viewer's own
// colours and dark mode rather than a provider theme. The band behind the top
// is a fixed CERVICED colour, never the business's.
const LISTING_HERO = {
  light: ["#3F1E36", "#7A4A6C"] as const,
  dark: ["#2E3A4E", "#1E1B21"] as const,
};

function UnclaimedProviderView({
  provider,
  currentUserId,
  canAskDidYouBook,
  onOpenPageThenAsk,
  onClaim,
}: {
  provider: DirectoryListingDetail;
  currentUserId: string | null | undefined;
  /** The viewer can save a "Did you book?" note (signed in, client hat). */
  canAskDidYouBook: boolean;
  /** Opens the page in the in-app browser and asks "Did you book?" once the
   *  client is back — the same flow as a link-only provider's Book. */
  onOpenPageThenAsk: (url: string) => void;
  onClaim: () => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const insets = useSafeAreaInsets();
  const { palette: P, isDarkMode } = useTheme();
  const link = listingLink(provider.website);
  const instagramUrl = listingInstagramUrl(provider.instagram);
  const kind = listingServiceKind(provider.customServiceType, provider.serviceCategory);
  const longName = provider.displayName.length > 20;

  const [nudgePending, setNudgePending] = useState(false);
  const [nudgeSent, setNudgeSent] = useState(false);
  const [footerHeight, setFooterHeight] = useState(0);

  const openLink = () => {
    if (!link) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    if (listingAsksDidYouBook(link, canAskDidYouBook)) {
      onOpenPageThenAsk(link.url);
      return;
    }
    const opening = link.opensInApp ? openExternalBookingPage(link.url) : Linking.openURL(link.url);
    opening.catch((error: unknown) => {
      logger.error("[ProviderProfile] listing link failed to open", error);
      Alert.alert(tr('discover.profile.pageOpenFailed'), tr('discover.profile.tryAgainMoment'));
    });
  };

  const openInstagram = () => {
    if (!instagramUrl) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    Linking.openURL(instagramUrl).catch((error: unknown) => {
      logger.error("[ProviderProfile] listing Instagram failed to open", error);
      Alert.alert(tr('discover.profile.instagramFailed'), tr('discover.profile.tryAgainMoment'));
    });
  };

  // Same record as a link-only provider's nudge: record_provider_stat
  // 'join_nudge', at most one per client per business per day. The team
  // messages the most-nudged listings (Admin → Nudged businesses).
  const nudge = async () => {
    if (nudgePending || nudgeSent) return;
    if (!currentUserId) {
      Alert.alert(tr('discover.profile.nudgeSignInTitle'), tr('discover.profile.nudgeSignIn'));
      return;
    }
    setNudgePending(true);
    try {
      await recordProviderStat([provider.id], "join_nudge");
      setNudgeSent(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (error) {
      logger.warn("[ProviderProfile] could not record listing nudge", error);
      Alert.alert(tr('discover.profile.nudgeFailed'), tr('discover.profile.tryAgainMoment'));
    } finally {
      setNudgePending(false);
    }
  };

  const nudgeBottom = footerHeight + 12;

  return (
    <ThemedBackground>
      <FocusAwareStatusBar barStyle="light-content" />
      <LinearGradient
        colors={isDarkMode ? LISTING_HERO.dark : LISTING_HERO.light}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.6, y: 1 }}
        style={[unclaimedStyles.hero, { height: insets.top + 194 }]}
      />

      {/* Back is the screen's native header (white, set in the header
          effect), so the page draws no back button of its own. */}
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={[unclaimedStyles.scroll, { paddingTop: insets.top + 76 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Below the header row so the back arrow never covers it. */}
        <View style={unclaimedStyles.pillRow}>
          <View style={unclaimedStyles.pill}>
            <Text style={unclaimedStyles.pillText}>{tr('discover.notOnCerviced')}</Text>
          </View>
        </View>
        <View
          style={[
            unclaimedStyles.sheet,
            { backgroundColor: P.bg, paddingBottom: 58 + 32 },
          ]}
        >
          <View style={[unclaimedStyles.logoRing, { backgroundColor: P.bg }]}>
            {provider.logoUrl ? (
              <Image
                source={{ uri: provider.logoUrl }}
                style={[unclaimedStyles.logo, { backgroundColor: P.surface }]}
                contentFit="cover"
                transition={0}
              />
            ) : (
              <ListingInitialBadge
                name={provider.displayName}
                dark={isDarkMode}
                fontSize={34}
                style={unclaimedStyles.logo}
              />
            )}
          </View>

          <Text
            style={[unclaimedStyles.name, { color: P.text, fontSize: longName ? 18 : 22 }]}
            numberOfLines={2}
          >
            {provider.displayName}
          </Text>

          <View style={unclaimedStyles.chips}>
            <View style={[unclaimedStyles.chip, { backgroundColor: P.accentDim }]}>
              <Text style={[unclaimedStyles.chipText, { color: P.accentText }]}>
                {listingCategoryLabel(provider.serviceCategory)}
              </Text>
            </View>
            {kind && (
              <View style={[unclaimedStyles.chip, { backgroundColor: P.accentDim }]}>
                <Text style={[unclaimedStyles.chipText, { color: P.accentText }]}>{kind}</Text>
              </View>
            )}
            {provider.locationText && (
              <View style={[unclaimedStyles.chip, { backgroundColor: P.surface }]}>
                <Text style={[unclaimedStyles.chipText, { color: P.sub }]}>{provider.locationText}</Text>
              </View>
            )}
          </View>

          {(link || instagramUrl) && (
            <View style={unclaimedStyles.actions}>
              {link ? (
                <TouchableOpacity
                  style={[unclaimedStyles.primaryButton, { backgroundColor: P.accent }]}
                  onPress={openLink}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                >
                  <Text style={[unclaimedStyles.primaryButtonText, { color: P.onAccent }]}>{link.label}</Text>
                  <Ionicons name="open-outline" size={15} color={P.onAccent} />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[unclaimedStyles.primaryButton, { backgroundColor: P.accent }]}
                  onPress={openInstagram}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={tr('discover.profile.openInstagramA11y', { handle: provider.instagram ?? '' })}
                >
                  <Ionicons name="logo-instagram" size={16} color={P.onAccent} />
                  <Text style={[unclaimedStyles.primaryButtonText, { color: P.onAccent }]}>{tr('discover.profile.openTheirInstagram')}</Text>
                </TouchableOpacity>
              )}
              {link && instagramUrl && (
                <TouchableOpacity
                  style={[unclaimedStyles.roundButton, { backgroundColor: P.card, borderColor: P.border }]}
                  onPress={openInstagram}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                  accessibilityLabel={tr('discover.profile.openInstagramA11y', { handle: provider.instagram ?? '' })}
                >
                  <Ionicons name="logo-instagram" size={20} color={P.text} />
                </TouchableOpacity>
              )}
            </View>
          )}

          {provider.aboutText && (
            <Text style={[unclaimedStyles.about, { color: P.sub }]}>{provider.aboutText}</Text>
          )}

          <View style={[unclaimedStyles.noticeCard, { backgroundColor: P.surface, borderColor: P.border }]}>
            <Text style={[unclaimedStyles.noticeText, { color: P.sub }]}>
              {listingNotice(!!link)}
            </Text>
          </View>
        </View>
      </ScrollView>

      <View
        style={[unclaimedStyles.footer, { backgroundColor: P.bg, paddingBottom: insets.bottom + 16, borderTopColor: P.sep }]}
        onLayout={e => setFooterHeight(e.nativeEvent.layout.height)}
      >
        <TouchableOpacity
          style={[unclaimedStyles.claimButton, { borderColor: P.border }]}
          onPress={onClaim}
          activeOpacity={0.85}
        >
          <Text style={[unclaimedStyles.claimButtonText, { color: P.text }]}>
            {tr('discover.profile.claimIt')}
          </Text>
        </TouchableOpacity>
      </View>

      {footerHeight > 0 && (
        <JoinNudgeSideToast
          bottom={nudgeBottom}
          businessName={provider.displayName}
          sent={nudgeSent}
          pending={nudgePending}
          sentLabel={tr('discover.profile.nudged')}
          onNudge={() => { void nudge(); }}
        />
      )}
    </ThemedBackground>
  );
}

const unclaimedStyles = StyleSheet.create({
  hero: { position: "absolute", top: 0, left: 0, right: 0 },
  pillRow: {
    height: 44,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
  },
  pill: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.18)",
  },
  pillText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
  },
  scroll: { flexGrow: 1 },
  sheet: { ...readableSheet,
    flexGrow: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
  },
  logoRing: {
    width: 96,
    height: 96,
    borderRadius: 30,
    padding: 5,
    marginTop: -48,
  },
  logo: { width: 86, height: 86, borderRadius: 26 },
  name: {
    fontFamily: "BakbakOne-Regular",
    marginTop: 12,
  },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 10 },
  chip: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  chipText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    fontWeight: "700",
  },
  actions: { flexDirection: "row", gap: 8, marginTop: 20 },
  primaryButton: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 16,
    minHeight: 50,
    paddingHorizontal: 14,
  },
  primaryButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 14,
    flexShrink: 1,
  },
  roundButton: {
    width: 50,
    height: 50,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  about: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 16,
  },
  noticeCard: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    marginTop: 18,
  },
  noticeText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    lineHeight: 21,
  },
  footer: { paddingHorizontal: 20, paddingTop: 12, borderTopWidth: StyleSheet.hairlineWidth },
  claimButton: {
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    alignItems: "center",
  },
  claimButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
  },
});

// ── Provider Profile Skeleton ────────────────────────────────────────────────
// Borrows the real page's layout styles so nothing jumps when the data lands.
// The provider's theme isn't known yet, so it stays on the pale 'app' preset
// even in dark mode: the page never follows the viewer's dark mode, and the
// back button's tint already assumes this background.
function ProviderProfileSkeleton() {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { height: screenHeight } = useWindowDimensions();
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, {
          toValue: 1,
          duration: 900,
          useNativeDriver: true,
        }),
        Animated.timing(shimmer, {
          toValue: 0,
          duration: 900,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);
  const opacity = shimmer.interpolate({
    inputRange: [0, 1],
    outputRange: [0.5, 1],
  });
  const skeletonTheme = resolveProviderTheme("app");
  const bone = { backgroundColor: "rgba(126,102,103,0.16)" };
  const card = {
    backgroundColor: skeletonTheme.card,
    borderColor: skeletonTheme.border,
  };

  return (
    <ThemedBackground style={{ backgroundColor: skeletonTheme.bg }}>
      <FocusAwareStatusBar barStyle="dark-content" />
      <View
        style={styles.skeletonShell}
        accessible
        accessibilityRole="progressbar"
        accessibilityLabel={tr('discover.profile.loadingA11y')}
      >
        <Animated.View style={[styles.heroInfoWrap, { opacity }]}>
          <View style={styles.logoContainer}>
            <View style={[styles.logoWrapper, styles.skeletonLogo, bone]} />
          </View>
          <View style={styles.providerInfoCenter}>
            <View style={styles.providerNameRow}>
              <View style={[styles.skeletonName, bone]} />
            </View>
            <View style={styles.providerMetaRow}>
              <View style={[styles.skeletonMeta, bone]} />
            </View>
            <View style={styles.ratingRow}>
              <View style={[styles.skeletonRating, bone]} />
            </View>
            <View style={styles.slotsRowOuter}>
              <View style={[styles.skeletonSlots, bone]} />
            </View>
          </View>
        </Animated.View>

        <View
          style={[
            styles.contentSheet,
            { minHeight: screenHeight, backgroundColor: skeletonTheme.bg },
          ]}
        >
          <Animated.View style={{ opacity }}>
            <View style={styles.aboutCardShadowWrap}>
              <View style={[styles.aboutCard, card]}>
                <View style={[styles.skeletonAboutTitle, bone]} />
                <View style={[styles.skeletonAboutLine, bone]} />
                <View style={[styles.skeletonAboutLine, bone]} />
                <View style={[styles.skeletonAboutLineShort, bone]} />
              </View>
            </View>

            <View style={styles.servicesSection}>
              <View style={styles.skeletonSectionTitleRow}>
                <View style={[styles.skeletonSectionTitle, bone]} />
              </View>
              <View style={[styles.categoryTabs, styles.skeletonCategoryRow]}>
                {[92, 76, 104].map((width) => (
                  <View key={width} style={[styles.skeletonCategory, bone, { width }]} />
                ))}
              </View>
              <View style={styles.categoryServicesContainer}>
                {["first", "second", "third"].map((row) => (
                  <View key={row} style={[styles.serviceItemCard, card]}>
                    <View style={styles.serviceItem}>
                      <View style={[styles.serviceImageContainer, bone]} />
                      <View style={styles.serviceInfo}>
                        <View style={[styles.skeletonServiceName, bone]} />
                        <View style={[styles.skeletonServiceLine, bone]} />
                        <View style={[styles.skeletonServiceDetail, bone]} />
                      </View>
                      <View style={[styles.skeletonBook, bone]} />
                    </View>
                  </View>
                ))}
              </View>
            </View>
          </Animated.View>
        </View>
      </View>
    </ThemedBackground>
  );
}

/**
 * The profile's status bar. At the top of the page the hero sits behind the
 * clock; once scrolled, the header background does. The scrolled flag is held
 * here and set through `setScrolledRef` from the scroll handler, so crossing
 * the threshold re-renders only this, never the whole screen.
 */
const ProfileStatusBar = React.memo(function ProfileStatusBar({
  heroIsDark,
  headerIsDark,
  setScrolledRef,
}: {
  heroIsDark: boolean;
  headerIsDark: boolean;
  setScrolledRef: React.MutableRefObject<((scrolled: boolean) => void) | null>;
}) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    setScrolledRef.current = setScrolled;
    return () => {
      setScrolledRef.current = null;
    };
  }, [setScrolledRef]);
  const dark = scrolled ? headerIsDark : heroIsDark;
  return <FocusAwareStatusBar barStyle={dark ? "light-content" : "dark-content"} />;
});

// Main Component
const ProviderProfileScreen: React.FC<ProviderProfileScreenProps> = ({
  navigation,
  route,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { theme, palette: appPalette } = useTheme();
  // Measured per render, not captured at module load: the offers panel rests
  // one panel-width offscreen and the full-screen image modal pages by width.
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const [serviceTileGridWidth, setServiceTileGridWidth] = useState(0);

  const providerId = route.params?.providerId ?? "";
  // A resolved `null` is meaningful (this viewer owns no provider); an
  // unresolved or failed lookup stays `undefined` so the hook retains its
  // authenticated fallback check.
  const { myProviderId, myProviderIdStatus, hatState } = useAuth();
  // Who's signed in, for a directory listing's page (see listingViewerId).
  const { session } = useAuth();
  const viewerOwnershipHint =
    myProviderIdStatus === "resolved" ? myProviderId : undefined;
  const {
    provider,
    providerDbId,
    loading,
    loadFailed,
    unclaimedProvider,
    reviews,
    reviewsLoading,
    reviewsLoadedAll,
    promotions,
    portfolio,
    portfolioLoading,
    portfolioError,
    reloadPortfolio,
    openingHours,
    openingHoursLoading,
    takingBookings,
    closureReason,
    currentUserId,
    currentUserName,
    isOwnProvider,
    viewerChecked,
    isNotificationsEnabled,
    setIsNotificationsEnabled,
    loadAllReviews,
  } = useProviderProfileData(providerId, viewerOwnershipHint);
  // AuthContext normally knows ownership before this screen mounts, allowing
  // Book to paint with the service card. The slower per-profile result stays
  // authoritative and can withdraw it if session state is stale.
  const canBookProvider = shouldShowBookingCta({
    providerDbId,
    myProviderId,
    myProviderIdStatus,
    isOwnProvider,
    viewerChecked,
  });
  // Only the MyPublicProfile route (navigation/types.ts) carries asPreview;
  // this component is typed by the ProviderProfile route it mostly serves.
  const asOwnPreview = (route.params as { asPreview?: boolean } | undefined)?.asPreview === true;
  // Where the back, bookmark and share buttons end, so a page top that
  // reaches them starts under them (heroTopPadding). The owner's preview
  // has no header, so nothing moves there.
  const { top: safeTop } = useSafeAreaInsets();
  const headerBottom = asOwnPreview ? undefined : safeTop + NAV_BAR_HEIGHT;
  // The owner's logo preview shows the Book buttons as clients see them
  // (user, 2026-11-22), for looking at only: they don't respond to a tap
  // (user, 2026-11-23).
  // Booking needs the provider's Stripe setup finished: a booking can't be
  // paid for before then. Link-only providers take bookings on their own
  // site, so their Book stays. The owner's own preview shows Book either way
  // (user, 2026-12-02: "I can't see the book button" in the preview), since
  // it's there to show how the page looks, and its Book can't be tapped.
  const onlineBookingOpen = provider ? provider.isLinkOnly || provider.takesOnlinePayment : false;
  const canBookNow = canBookProvider && onlineBookingOpen;
  const showBookButtons =
    (canBookProvider && onlineBookingOpen) || (asOwnPreview && viewerChecked && providerDbId !== null);

  // A provider-only account reaches this screen by scanning someone's QR code.
  // It sees what clients see, but Bookings, Cart and Chat don't exist in the
  // provider tabs, and saved providers belong to a client profile.
  const viewingOtherAsProvider = hatState.active === "provider" && !isOwnProvider;
  const reportReview = useReportReview(hatState.active);
  const canSaveProvider =
    viewerChecked && canBookProvider && providerDbId !== null && !viewingOtherAsProvider;
  // A listing page doesn't load the profile viewer context (that's for a real
  // provider row), so who's signed in comes from the session.
  const listingViewerId = currentUserId ?? session?.user?.id ?? null;
  const listingCanSave = listingViewerCanSave(listingViewerId, hatState.active);

  // Link-only provider (booking_mode 'external'): Book opens their own page,
  // and there's no price list, rating or reviews on this profile.
  const isLinkOnly = provider?.isLinkOnly ?? false;
  const [didYouBookVisible, setDidYouBookVisible] = useState(false);
  // Bumped on every open so the sheet remounts with a fresh question.
  const [didYouBookKey, setDidYouBookKey] = useState(0);
  const [joinNudgePending, setJoinNudgePending] = useState(false);
  const [joinNudgeSent, setJoinNudgeSent] = useState(false);
  // The bar's ✕ — hides it for this visit only; it's back next time.
  const [joinNudgeDismissed, setJoinNudgeDismissed] = useState(false);

  // Counters behind a link-only provider's Analytics. Never for the owner
  // looking at their own profile; a failed count is logged, never shown.
  const recordStat = useCallback(
    (kind: ProviderStatKind) => {
      if (!providerDbId || isOwnProvider || !isLinkOnly) return;
      recordProviderStat([providerDbId], kind).catch((error: unknown) => {
        logger.warn(`[ProviderProfile] couldn't record ${kind}`, error);
      });
    },
    [providerDbId, isOwnProvider, isLinkOnly],
  );
  const profileViewRecordedFor = useRef<string | null>(null);
  useEffect(() => {
    if (!isLinkOnly || !viewerChecked || isOwnProvider || !providerDbId) return;
    if (profileViewRecordedFor.current === providerDbId) return;
    profileViewRecordedFor.current = providerDbId;
    recordStat("profile_view");
  }, [isLinkOnly, viewerChecked, isOwnProvider, providerDbId, recordStat]);

  // How the page looks, all of it derived from the provider's saved branding
  // (page style, theme colours, card surfaces, hero ink). Shared with the
  // website through features/providers/page/providerPagePalette.
  const palette = useProviderPagePalette(provider);
  const {
    pageStyle,
    bodyFont,
    baseTheme,
    veilTheme,
    OP,
    squareCards,
    policyLook,
    policyPlacement,
    adaptiveAccentColor,
    recommendBadgeTheme,
    cardBg,
    cardBlurTint,
    cardBlurIntensity,
    cardHighlightColors,
    sectionPalette,
    pageInk,
    SV,
    serviceSurfaceStyle,
    heroBgColor,
    heroIsDark,
    heroText,
    heroSub,
    detailsOnCard,
    sheetColour,
    detailsText,
    detailsSub,
    detailsShadow,
    heroKicker,
    heroPillLabels,
  } = palette;
  const sheetAccent = accentOnSheet(adaptiveAccentColor, OP.bg);

  // ===== CRITICAL: CART CONTEXT INTEGRATION =====
  const { addToCart, totalItems } = useCart();

  // The floating tab bar is hidden on this screen by default (it has no
  // business sitting over the multi-select "Book" bar on a screen most
  // visits never touch the cart from) and only reappears once something is
  // actually added to cart *during this visit*. Deliberately NOT keyed off
  // global `totalItems` — arriving here with items already in the cart from
  // a previous visit/provider should still start hidden, so this is a local
  // per-mount flag, not a reflection of overall cart state. Every fresh
  // mount (new navigation push — Becca/Search/Explore/Home all land here)
  // gets its own state, so entry is always hidden regardless of source.
  const [addedThisVisit, setAddedThisVisit] = useState(false);
  const prevTotalItemsRef = useRef(totalItems);
  useEffect(() => {
    if (totalItems > prevTotalItemsRef.current) {
      setAddedThisVisit(true);
    }
    prevTotalItemsRef.current = totalItems;
  }, [totalItems]);

  // The bar comes back as soon as a booking succeeds, without leaving this
  // screen. "Hidden again on return" is handled separately: addedThisVisit is
  // plain component state, so a fresh mount (navigating back in here is
  // always a new push — see the stack registrations in each tab navigator)
  // starts at false regardless of global cart contents.
  useHideTabBar(!addedThisVisit);

  // The macro service type (LASHES / BROWS / ...) whose menu is on screen.
  // A provider with one type never sees the switch, so this just stays on it.
  const [selectedServiceType, setSelectedServiceType] = useState(() =>
    provider ? provider.serviceTypes[0] ?? "" : "",
  );

  const [selectedCategory, setSelectedCategory] = useState(() =>
    provider
      ? Object.keys(
          provider.categoriesByType[provider.serviceTypes[0] ?? ""] ??
            provider.categories,
        )[0] || ""
      : "",
  );

  // Long service lists (20+ in one category) used to just keep un-collapsing
  // in place, making the whole profile page one continuous scroll. "Show all"
  // now opens a dedicated fullscreen sheet instead — the inline list always
  // stays capped.
  const SERVICES_COLLAPSED_LIMIT = 6;
  const [showAllServicesModal, setShowAllServicesModal] = useState(false);

  // When Supabase data loads and updates provider, reset to the first
  // available service type, then the first category WITHIN it. Both are kept
  // rather than reset outright so a re-fetch (a save, a pull-to-refresh)
  // doesn't yank the client back to the top of the menu they were reading.
  useEffect(() => {
    if (!provider) return;
    const firstType = provider.serviceTypes[0] ?? "";
    setSelectedServiceType((prev) =>
      prev && provider.categoriesByType[prev] ? prev : firstType,
    );
  }, [provider]);

  // Counted once per data change rather than on every render — this screen
  // re-renders on plenty of state unrelated to the menu (select mode,
  // expanded rows, add-on picks).
  const serviceCountsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [serviceType, byCategory] of Object.entries(
      provider?.categoriesByType ?? {},
    )) {
      counts[serviceType] = Object.values(byCategory).reduce(
        (total, list) => total + list.length,
        0,
      );
    }
    return counts;
  }, [provider?.categoriesByType]);

  // Category is scoped to the selected type, so it has to be re-validated
  // whenever EITHER changes — a category name valid under Lashes may not
  // exist under Brows, and would otherwise leave the list empty.
  useEffect(() => {
    if (!provider) return;
    const withinType =
      provider.categoriesByType[selectedServiceType] ?? provider.categories;
    const firstCat = Object.keys(withinType)[0] || "";
    setSelectedCategory((prev) => (prev && withinType[prev] ? prev : firstCat));
  }, [provider, selectedServiceType]);
  // Ref, not state — scrolling must NOT re-render this large screen (that full
  // re-render on the first scroll hung the UI thread). The header reacts to it
  // imperatively via setOptions in handleScroll.
  const isScrolledRef = useRef(false);
  const setStatusBarScrolledRef = useRef<((scrolled: boolean) => void) | null>(null);
  const [infoTab, setInfoTab] = useState<"about" | "policy">("about");
  // Ownership and viewer identity come from the hook's authenticated,
  // non-cacheable viewer request. viewerChecked remains a separate gate so
  // deep-linked booking UI never auto-opens before that check settles.
  const [userWaitlistMap, setUserWaitlistMap] = useState<
    Record<string, MyWaitlistPlace>
  >({});
  // service.dbId -> "has a bookable slot in the next 14 days". The Waitlist
  // button only makes sense once we've confirmed there's genuinely nothing
  // to book soon — absent from this map means "still checking", not "full".
  const [serviceNearTermAvailability, setServiceNearTermAvailability] =
    useState<Record<string, boolean>>({});
  // service.dbId -> "has a bookable slot anywhere in the provider's whole
  // booking window" (not just the next 14 days). This is the only check
  // strict enough to disable Book itself — a service with nothing in the
  // next 14 days can still have real openings further out, which the 14-day
  // map above deliberately doesn't distinguish (it only gates the Waitlist
  // affordance, where "nothing soon" is the right question to ask).
  const [serviceFullyBooked, setServiceFullyBooked] =
    useState<Record<string, boolean>>({});
  const [waitlistModal, setWaitlistModal] = useState<{
    visible: boolean;
    service: ServiceData | null;
  }>({ visible: false, service: null });
  const [waitlistNotes, setWaitlistNotes] = useState("");
  const [waitlistJoining, setWaitlistJoining] = useState(false);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);
  const [leaveConfirmEntry, setLeaveConfirmEntry] =
    useState<MyWaitlistPlace | null>(null);
  // The client's waitlist ticket, opened from their "2nd in line" chip, by
  // place id so a reload shows its latest state; and its Change dates sheet.
  const [ticketPlaceId, setTicketPlaceId] = useState<string | null>(null);
  const [ticketNow, setTicketNow] = useState(() => Date.now());
  const [datesSheetPlace, setDatesSheetPlace] = useState<MyWaitlistPlace | null>(null);
  const [datesBusy, setDatesBusy] = useState(false);
  const [datesError, setDatesError] = useState<string | null>(null);
  // Set once the client's waitlist places have been read for this page, so
  // a "slot opened" notification can tell a held slot from one that's gone.
  const [waitlistLoaded, setWaitlistLoaded] = useState(false);
  const [holdBusyId, setHoldBusyId] = useState<string | null>(null);
  const [waitlistDateMode, setWaitlistDateMode] = useState<"anytime" | "range">(
    "anytime",
  );
  const [waitlistDateFrom, setWaitlistDateFrom] = useState<Date | null>(null);
  const [waitlistDateTo, setWaitlistDateTo] = useState<Date | null>(null);
  const [showDatePickerFrom, setShowDatePickerFrom] = useState(false);
  const [showDatePickerTo, setShowDatePickerTo] = useState(false);
  const [showNotification, setShowNotification] = useState(false);
  const [showReviewsModal, setShowReviewsModal] = useState(false);
  const handleOpenReviews = useCallback(() => setShowReviewsModal(true), []);
  const [showBookingSheet, setShowBookingSheet] = useState(false);
  // Services selected via multi-select "Select" mode, passed to
  // MultiBookingSheet when the floating bar's "Book" is tapped — shown and
  // scheduled together as one group, unlike the single-service BookingSheet
  // above.
  const [showMultiBookingSheet, setShowMultiBookingSheet] = useState(false);
  const [multiBookingServices, setMultiBookingServices] = useState<ServiceData[]>([]);
  const [showOffersModal, setShowOffersModal] = useState(false);
  const [showSuccessMessage, setShowSuccessMessage] = useState(false);
  const [successMessageData, setSuccessMessageData] = useState<{
    title: string;
    message: string;
    details?: SuccessDetails | undefined;
    type: "cart" | "checkout";
  } | null>(null);
  const [selectedService, setSelectedService] = useState<ServiceData | null>(
    null,
  );
  const [notificationMessageType, setNotificationMessageType] = useState<
    "bell" | "bookmark"
  >("bell");

  // Keep the hot profile request to ten reviews; the virtualized modal asks
  // the hook for the larger bounded set only when the client opens it.
  useEffect(() => {
    if (
      showReviewsModal &&
      providerDbId &&
      !reviewsLoadedAll &&
      !reviewsLoading
    ) {
      void loadAllReviews();
    }
  }, [
    loadAllReviews,
    providerDbId,
    reviewsLoadedAll,
    reviewsLoading,
    showReviewsModal,
  ]);

  // Where the content sheet starts, so the hero finish and the moving
  // background are laid out over the part of the top that shows, and the
  // cartoons that live on the edge of the page stand on it. Measured only
  // without a photo (the finish is behind it), and only a real change
  // re-renders.
  const [sheetTop, handleSheetTop] = useSheetTop();

  // Scroll plumbing for the offers "Book Now" jump-to-services behaviour
  const scrollRef = useRef<ScrollViewInstance>(null);
  const servicesSectionRef = useRef<ViewInstance>(null);
  // Where the About/Policy card sits, and how far down the reader is, so
  // collapsing a long About from its bottom can bring the card back into view
  // instead of leaving them stranded further down the page. A ref, like
  // isScrolledRef, so tracking it never re-renders this screen.
  const aboutCardRef = useRef<ViewInstance>(null);
  const scrollYRef = useRef(0);
  // The same offset for the sections' Rise/Unfold (RevealOnScroll), read on
  // the UI thread, so scrolling still never re-renders this screen.
  const revealScrollY = useSharedValue(0);
  const handleAboutCollapse = useCallback(() => {
    revealIfScrolledPast({
      scroll: scrollRef.current,
      target: aboutCardRef.current,
      scrollY: scrollYRef.current,
      // Same clearance the Services jump uses for the floating header.
      topInset: 90,
    });
  }, []);

  // The Cover page style's bar of section links scrolls to these.
  const policiesSectionRef = useRef<ViewInstance>(null);
  const reviewsSectionRef = useRef<ViewInstance>(null);
  const scrollToSection = useCallback((target: ViewInstance | null) => {
    const scrollNode = scrollRef.current;
    if (!scrollNode || !target) return;
    // Static UIManager.measureLayout with node handles, as the Services jump
    // does — see the note there on why not the instance method.
    const scrollHandle = findNodeHandle(scrollNode);
    const targetHandle = findNodeHandle(target);
    if (!scrollHandle || !targetHandle) return;
    UIManager.measureLayout(
      targetHandle,
      scrollHandle,
      () => {},
      (_x: number, y: number) => scrollNode.scrollTo({ y: Math.max(y - 90, 0), animated: true }),
    );
  }, []);
  // Studio's Book now, in its hero.
  const jumpToServices = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    scrollToSection(servicesSectionRef.current);
  }, [scrollToSection]);
  // Riviera's pinned Book bar goes once it's tapped: it has done its job of
  // taking them to Services (owner, 2026-11-19). It comes back on the next
  // provider's page. Its ✕ closes it without going to Services (2026-11-22).
  const [pinnedBookBarDismissed, setPinnedBookBarDismissed] = useState(false);
  useEffect(() => {
    setPinnedBookBarDismissed(false);
  }, [providerId]);
  const pressPinnedBook = useCallback(() => {
    setPinnedBookBarDismissed(true);
    jumpToServices();
  }, [jumpToServices]);

  // Animation references - properly typed and persistent
  const slideRightAnimation = useRef<Animated.Value>(
    new Animated.Value(100),
  ).current;
  const successAnimation = useRef<Animated.Value>(
    new Animated.Value(0),
  ).current;
  const offersTabSlide = useRef<Animated.Value>(new Animated.Value(80)).current;
  const offersPanelSlide = useRef<Animated.Value>(
    new Animated.Value(sidePanelWidth(screenWidth)),
  ).current;


  // Venue/workspace shots are stamped with their own category by
  // InfoRegScreen's "Address & venue photos" uploader. They're a picture of
  // the room, not of the provider's work, so they render inside Additional
  // Information at the foot of the profile rather than sitting in the
  // Portfolio grid between finished results — same reasoning as the rest of
  // that card: facts about the business, not samples of the work. Explore
  // already excludes them from the discovery feed. The two halves arrive
  // already separated by getProviderPortfolio's own SQL, each with its own
  // row cap, so there is nothing left to divide here.
  const { work: workPortfolio, venue: venuePortfolio } = portfolio;
  // A profile route can stay mounted while the provider adds photos elsewhere.
  // Refresh its gallery whenever the viewer returns to it after the first visit.
  const portfolioFocusedId = useRef<string | null>(null);
  useFocusEffect(useCallback(() => {
    if (!providerDbId) return;
    if (portfolioFocusedId.current === providerDbId) void reloadPortfolio();
    else portfolioFocusedId.current = providerDbId;
  }, [providerDbId, reloadPortfolio]));
  // The photos the hero shows: Editorial (1), Snapshot (3) and Hush (3) open
  // on the ones picked in Branding → Your Photos, topped up with the newest.
  // Bow, which has nothing to pick, keeps its newest photo.
  const heroPickLimit = heroPhotoPickLimit(pageStyle);
  const heroPhotoItems = useMemo(
    () => heroPhotosForPage(workPortfolio, heroPickLimit),
    [heroPickLimit, workPortfolio],
  );
  const heroPhotoUris = useMemo(() => heroPhotoItems.map((item) => item.image_url), [heroPhotoItems]);
  const heroPhotoCaptions = useMemo(() => heroPhotoItems.map((item) => item.caption ?? ""), [heroPhotoItems]);
  // How the provider framed each of them in Branding → Your Photos.
  const heroPhotoFrames = useMemo(() => heroPhotoFramesOf(heroPhotoItems), [heroPhotoItems]);
  // A salon/studio on "Always visible" shows its full address in Contact
  // instead of the area. The server decides who qualifies and returns null for
  // everyone else, so the area stays the default and a failed fetch just
  // leaves it there.
  const [publicAddress, setPublicAddress] = useState<PublicProviderAddress | null>(null);
  useEffect(() => {
    setPublicAddress(null);
    if (!providerDbId || isLinkOnly) return;
    let cancelled = false;
    getPublicProviderAddress(providerDbId)
      .then((address) => { if (!cancelled) setPublicAddress(address); })
      .catch((error: unknown) => logger.error("[ProviderProfile] public address load failed:", error));
    return () => { cancelled = true; };
  }, [providerDbId, isLinkOnly]);

  const contactDetails = useMemo(() => ({
    location: publicAddress?.fullAddress ?? provider?.location ?? "",
    locationMapUrl: publicAddress ? mapsUrlFor(publicAddress) : null,
    phone: provider?.phone ?? "",
    whatsapp: provider?.whatsapp ?? "",
    email: provider?.email ?? "",
    instagram: provider?.instagram ?? "",
    website: provider?.website ?? "",
    tiktok: provider?.tiktok ?? "",
  }), [
    publicAddress,
    provider?.location,
    provider?.phone,
    provider?.whatsapp,
    provider?.email,
    provider?.instagram,
    provider?.website,
    provider?.tiktok,
  ]);

  // ── Additional Information ──────────────────────────────────────────────────
  // Built in features/providers/additionalInfo, shared with the provider's own
  // preview on Policies & Info so the two can't drift apart.
  // pageStyle is rebuilt each render; only its key and hero change the groups.
  const { key: pageStyleKey, hero: pageStyleHero } = pageStyle;
  const additionalInfo = useMemo(() => provider
    ? {
        groups: additionalInfoGroups(provider, { key: pageStyleKey, hero: pageStyleHero }),
        goodToKnow: goodToKnowText(provider),
        directions: howToGetThere(provider),
      }
    : { groups: [], goodToKnow: '', directions: '' },
  [provider, pageStyleKey, pageStyleHero]);


  // Slide in the offers tab from the right when promotions are available
  useEffect(() => {
    if (promotions.length > 0) {
      Animated.spring(offersTabSlide, {
        toValue: 0,
        useNativeDriver: true,
        tension: 60,
        friction: 10,
        delay: 600,
      }).start();
    } else {
      offersTabSlide.setValue(80);
    }
  }, [promotions.length, offersTabSlide]);

  // The client's live places on this provider's waitlists, with their real
  // place in line. A place whose hold ended (status 'expired') isn't one:
  // the service offers Waitlist again so they can rejoin.
  const loadWaitlistMap = useCallback(async () => {
    if (!currentUserId || !providerDbId) return;
    try {
      const places = await getMyWaitlist();
      const map: Record<string, MyWaitlistPlace> = {};
      places
        .filter((place) => place.providerId === providerDbId && (place.status === "waiting" || place.status === "notified"))
        .forEach((place) => {
          map[place.serviceId ?? "__any__"] = place;
        });
      setUserWaitlistMap(map);
      setWaitlistLoaded(true);
    } catch (error) {
      logger.warn("[ProviderProfile] waitlist places failed to load", error);
    }
  }, [currentUserId, providerDbId]);
  useFocusEffect(
    useCallback(() => {
      void loadWaitlistMap();
    }, [loadWaitlistMap]),
  );

  // Check near-term availability per service so the Waitlist button (or,
  // when waitlists are off, the plain "no openings" note) only shows once a
  // service is confirmed to have nothing bookable soon — otherwise it
  // decorated every service unconditionally. Runs regardless of the
  // waitlist toggle since the fully-booked note doesn't depend on it.
  //
  // Fired alongside a second, much wider check (the provider's whole
  // booking window, clamped internally by hasNearTermAvailabilityForServices
  // to what the provider has opened — rolling window or monthly release, see
  // utils/bookingHorizon) — that's the only one
  // strict enough to disable Book itself, since "nothing in 14 days" is not
  // the same claim as "nothing ever."
  useEffect(() => {
    if (!provider || !providerDbId) return;
    const allServices = Object.values(provider.categories).flat();
    if (allServices.length === 0) return;
    let cancelled = false;
    const serviceRequests = allServices
      .filter((service) => !!service.dbId)
      .map((service) => ({ serviceId: service.dbId as string }));
    if (serviceRequests.length === 0) return;

    const NEAR_TERM_HORIZON_DAYS = 14;
    const FULL_BOOKING_HORIZON_DAYS = 180;
    // One server call answers both horizons (the 14-day one comes from each
    // service's earliest free day). It's the same check the bell's "has
    // space again" alert uses, so Fully Booked here can't disagree with it.
    AvailabilityService.hasNearTermAvailabilityForServices(
      serviceRequests,
      FULL_BOOKING_HORIZON_DAYS,
      NEAR_TERM_HORIZON_DAYS,
    )
      .then((fullWindowById) => {
        if (cancelled) return;
        const nearTermById = fullWindowById.secondary ?? fullWindowById;
        setServiceNearTermAvailability((prev) => ({
          ...prev,
          ...Object.fromEntries(nearTermById),
        }));
        setServiceFullyBooked((prev) => ({
          ...prev,
          ...Object.fromEntries(
            Array.from(fullWindowById.entries()).map(([id, hasAvailability]) => [id, !hasAvailability])
          ),
        }));
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [provider, providerDbId]);

  const openOffersPanel = useCallback(() => {
    setShowOffersModal(true);
    Animated.spring(offersPanelSlide, {
      toValue: 0,
      useNativeDriver: true,
      tension: 55,
      friction: 11,
    }).start();
  }, [offersPanelSlide]);

  const closeOffersPanel = useCallback(() => {
    Animated.spring(offersPanelSlide, {
      toValue: sidePanelWidth(screenWidth),
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start(() => setShowOffersModal(false));
  }, [offersPanelSlide, screenWidth]);

  // Show notification popup from right
  const rightNotificationRun = useRef<Animated.CompositeAnimation | null>(null);
  const showRightNotification = useCallback(() => {
    // A quick second tap (bell on, off, on) starts a new toast while the last
    // one is still showing. Stop that one first: an interrupted animation still
    // calls its end callback, which used to hide the toast that just appeared.
    rightNotificationRun.current?.stop();
    setShowNotification(true);
    // Reset animation - start from right edge
    slideRightAnimation.setValue(100);

    // Animate notification slide in from right
    const run = Animated.sequence([
      Animated.spring(slideRightAnimation, {
        toValue: 0,
        useNativeDriver: true,
        tension: 120,
        friction: 8,
      }),
      Animated.delay(2800),
      Animated.timing(slideRightAnimation, {
        toValue: 100,
        duration: 300,
        useNativeDriver: true,
      }),
    ]);
    rightNotificationRun.current = run;
    run.start(({ finished }) => {
      // Only the toast that ran to the end hides itself; a stopped one leaves
      // the newer toast alone.
      if (finished && rightNotificationRun.current === run) setShowNotification(false);
    });
  }, [slideRightAnimation]);

  const [isNotificationLoading, setIsNotificationLoading] = useState(false);
  const handleNotificationToggle = useCallback(async () => {
    if (!canSaveProvider || !providerDbId || isNotificationLoading) return;
    const newState = !isNotificationsEnabled;
    setIsNotificationLoading(true);
    try {
      // Verify ownership and save before displaying a successful subscription.
      await setProviderFollowNotify(providerDbId, newState);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      setIsNotificationsEnabled(newState);
      setNotificationMessageType("bell");
      showRightNotification();
    } catch (error) {
      logger.error("Error updating follow notifications:", error);
    } finally {
      setIsNotificationLoading(false);
    }
  }, [canSaveProvider, providerDbId, isNotificationLoading, isNotificationsEnabled,
    setIsNotificationsEnabled, showRightNotification]);
  const heroBell = useMemo(
    () => ({ enabled: isNotificationsEnabled, loading: isNotificationLoading, canSave: canSaveProvider }),
    [isNotificationsEnabled, isNotificationLoading, canSaveProvider],
  );

  // Bookmark toggle handler
  const {
    isBookmarked: isBookmarkedFn,
    addBookmark,
    removeBookmark,
  } = useBookmarkStore();
  const [isBookmarkLoading, setIsBookmarkLoading] = useState(false);
  const [expandedServices, setExpandedServices] = useState<
    Set<string | number>
  >(new Set());

  // Multi-select ("Select" mode) — lets a client pick several services from
  // this provider (even across category tabs) and add them all to the cart
  // at once, unscheduled. Kept at this top level (not local to
  // renderServiceCategoryBlock's closure) because switching category tabs
  // unmounts that closure's rendered services entirely — a selection made in
  // one category must survive a tab switch to another.
  const [selectMode, setSelectMode] = useState(false);
  const [selectedServiceIds, setSelectedServiceIds] = useState<Set<string>>(
    new Set()
  );

  // Add-ons chosen per selected service, keyed by service dbId — filled in
  // by the popup below rather than a later step in MultiBookingSheet, so the
  // client decides extras for a service the moment they check it rather than
  // walking a second, separate "any extras?" pass afterwards.
  const [addOnsBySelectedService, setAddOnsBySelectedService] = useState<
    Record<string, { id: string | number; name: string; price: number }[]>
  >({});
  const [addOnPickerService, setAddOnPickerService] = useState<ServiceData | null>(null);

  // Confirm before leaving this screen with an in-progress selection or an
  // open booking sheet — otherwise a back-swipe silently drops services the
  // client had already picked. usePreventRemove (not a plain
  // navigation.addListener('beforeRemove', ...)) — this screen's stack is
  // react-navigation's native-stack, where a manual beforeRemove listener
  // can desync from the native back gesture (screen removed natively but
  // not from JS state); usePreventRemove is the hook that actually
  // coordinates with native-stack to prevent that. showConfirm is the
  // app's own themed bottom-sheet dialog (AppDialog), not the OS Alert.
  const { showAlert, showConfirm, DialogHost } = useAppDialog();
  const { holdForDetails, beforeYouBookSheet } = useBeforeYouBook();
  // Recommend, for a client who has had a completed appointment here: a
  // one-time bar, then a thumbs-up badge on the logo with a menu under it.
  const recommend = useProviderRecommend({
    providerId: providerDbId,
    providerName: provider?.displayName ?? "",
    enabled: canSaveProvider && hatState.active === "client",
    onError: showAlert,
  });
  const recommendHeart = recommend.heart;

  const refuseBookingAsProvider = useCallback((): boolean => {
    if (!viewingOtherAsProvider) return false;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
      () => {},
    );
    showAlert(
      tr('discover.profile.providerAccountTitle'),
      tr('discover.profile.providerAccount'),
      "center",
    );
    return true;
  }, [viewingOtherAsProvider, showAlert]);
  // A client can ask a link-only provider to take bookings on CERVICED. The
  // database records at most one nudge per client/provider/day, so rapid taps
  // or a stale app state cannot inflate the provider's Analytics.
  const handleJoinNudge = useCallback(async () => {
    if (!providerDbId || !isLinkOnly || isOwnProvider || joinNudgePending || joinNudgeSent) return;
    setJoinNudgePending(true);
    try {
      await recordProviderStat([providerDbId], 'join_nudge');
      setJoinNudgeSent(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (error) {
      logger.warn('[ProviderProfile] could not record join nudge', error);
      showAlert(tr('discover.profile.nudgeFailed'), tr('discover.profile.tryAgainMoment'));
    } finally {
      setJoinNudgePending(false);
    }
  }, [providerDbId, isLinkOnly, isOwnProvider, joinNudgePending, joinNudgeSent, showAlert]);
  const hasUnsavedSelection =
    (selectMode && selectedServiceIds.size > 0) || showMultiBookingSheet;
  usePreventRemove(hasUnsavedSelection, ({ data }) => {
    showConfirm(
      tr('discover.profile.discardTitle'),
      undefined,
      [
        { text: tr('common.continue'), style: "cancel" },
        {
          text: tr('discover.profile.discard'),
          style: "destructive",
          onPress: () => {
            setSelectedServiceIds(new Set());
            setSelectMode(false);
            setShowMultiBookingSheet(false);
            setAddOnsBySelectedService({});
            navigation.dispatch(data.action);
          },
        },
      ],
    );
  });
  // usePreventRemove's native-side block (react-native-screens'
  // preventNativeDismiss) is meant to stop the iOS edge-swipe before it
  // completes, but in practice the swipe was still removing the screen
  // immediately and only showing the confirm dialog afterwards — too late
  // to actually block anything. Disabling the gesture outright while there's
  // something to lose sidesteps that native race entirely: the client can
  // only leave via the explicit back button, which calls navigation.goBack()
  // — a plain synchronous JS call that usePreventRemove's beforeRemove
  // listener intercepts correctly, no native coordination required.
  useEffect(() => {
    navigation.setOptions({ gestureEnabled: !hasUnsavedSelection });
  }, [navigation, hasUnsavedSelection]);

  const [serviceImageModal, setServiceImageModal] = useState<{
    visible: boolean;
    images: any[];
    currentIndex: number;
    key: number;
  }>({ visible: false, images: [], currentIndex: 0, key: 0 });

  // The fullscreen viewer's FlatList uses `initialScrollIndex`, which React
  // Native only honours on a component's first mount — since this Modal's
  // contents stay mounted across opens, reopening with a different index
  // (e.g. tapping a different portfolio photo) would silently keep showing
  // wherever the list last scrolled to. Bumping `key` on every open forces a
  // fresh FlatList each time so it lands on the right image.
  const [showPolicyImage, setShowPolicyImage] = useState(false);
  // Every page of the detailed policy, in order (the old single image too).
  const policyPages = useMemo(() => policyImageUrls(provider?.bookingPolicies), [provider?.bookingPolicies]);
  // Each page's edge colours, so the pages can run into the page around them.
  const savedPolicyEdges = useMemo(() => policyImageEdges(provider?.bookingPolicies), [provider?.bookingPolicies]);
  const policyEdges = usePolicyEdgeColours(policyPages, savedPolicyEdges);
  // The page the story view is open on (the rings at the top), or null.
  const [policyStoryIndex, setPolicyStoryIndex] = useState<number | null>(null);
  const policyPagesRef = useRef<ViewInstance>(null);

  // Cover's section links, only for sections this profile actually shows.
  const jumpTargets = useMemo(
    () => provider
      ? pageJumpTargets(provider, wantsSectionLinks(pageStyle), policyPages.length, {
          about: aboutCardRef,
          services: servicesSectionRef,
          policies: policiesSectionRef,
          policyPages: policyPagesRef,
          reviews: reviewsSectionRef,
        }, provider.sectionOrder ? resolveBlockOrder(provider.sectionOrder, pageStyle) : null)
      : [],
    [provider, pageStyle, policyPages.length],
  );

  const [showFullLogo, setShowFullLogo] = useState(false);
  const [logoOrigin, setLogoOrigin] = useState<LogoOrigin | null>(null);
  const openFullLogo = useCallback((origin: LogoOrigin | null) => {
    setLogoOrigin(origin);
    setShowFullLogo(true);
  }, []);
  const openImageViewer = useCallback((images: any[], currentIndex: number) => {
    setServiceImageModal((prev) => ({
      visible: true,
      images,
      currentIndex,
      key: prev.key + 1,
    }));
  }, []);
  const openHeroPhoto = useCallback(
    (index: number) => openImageViewer(heroPhotoUris.map((uri) => ({ uri })), index),
    [heroPhotoUris, openImageViewer],
  );
  const closeImageViewer = useCallback(() => {
    setServiceImageModal((prev) => ({
      visible: false,
      images: [],
      currentIndex: 0,
      key: prev.key,
    }));
  }, []);

  // Get real-time bookmark status from store
  const providerIsBookmarked = isBookmarkedFn(providerDbId ?? providerId);

  const handleBookmarkToggle = useCallback(async () => {
    if (isBookmarkLoading || !canSaveProvider) return;
    // Saving yourself to "Your Providers" is the bookmark equivalent of
    // booking yourself — the list is for providers you want to come back to
    // as a client, and your own profile is always one tap away in provider
    // mode anyway.
    if (isOwnProvider) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      showAlert(
        tr('discover.profile.ownTitle'),
        tr('discover.profile.ownCantSave'),
        "center",
      );
      return;
    }

    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsBookmarkLoading(true);

    try {
      if (providerIsBookmarked) {
        await removeBookmark(providerDbId ?? providerId);
        logger.log("Bookmark removed:", providerId);
        setNotificationMessageType("bookmark"); // BOOKMARK MESSAGE TYPE

        // Show slide-in message
        setShowNotification(true);
        slideRightAnimation.setValue(100);

        Animated.sequence([
          Animated.spring(slideRightAnimation, {
            toValue: 0,
            useNativeDriver: true,
            tension: 120,
            friction: 8,
          }),
          Animated.delay(2000),
          Animated.timing(slideRightAnimation, {
            toValue: 100,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setShowNotification(false);
        });
      } else {
        await addBookmark(providerDbId ?? providerId);
        logger.log("Provider bookmarked:", providerId);
        setNotificationMessageType("bookmark"); // BOOKMARK MESSAGE TYPE

        // Show slide-in message
        setShowNotification(true);
        slideRightAnimation.setValue(100);

        Animated.sequence([
          Animated.spring(slideRightAnimation, {
            toValue: 0,
            useNativeDriver: true,
            tension: 120,
            friction: 8,
          }),
          Animated.delay(2000),
          Animated.timing(slideRightAnimation, {
            toValue: 100,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start(() => {
          setShowNotification(false);
        });
      }
    } catch (error) {
      logger.error("Bookmark toggle failed:", error);
      Alert.alert(tr('common.error'), tr('discover.profile.bookmarkFailed'));
    } finally {
      setIsBookmarkLoading(false);
    }
  }, [
    providerIsBookmarked,
    isBookmarkLoading,
    canSaveProvider,
    providerId,
    providerDbId,
    addBookmark,
    removeBookmark,
    slideRightAnimation,
    isOwnProvider,
    showAlert,
  ]);

  // Share (header): the provider's page as a QR with its link, to copy or
  // pass on. It used to share a placeholder URL that went nowhere.
  const [qrSheetVisible, setQrSheetVisible] = useState(false);
  const handleShare = useCallback(() => {
    if (!provider) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setQrSheetVisible(true);
  }, [provider]);

  const closeWaitlistModal = useCallback(() => {
    setWaitlistModal({ visible: false, service: null });
    setWaitlistNotes("");
    setWaitlistDateMode("anytime");
    setWaitlistDateFrom(null);
    setWaitlistDateTo(null);
    setShowDatePickerFrom(false);
    setShowDatePickerTo(false);
    setWaitlistError(null);
  }, []);

  const handleOpenDatePicker = useCallback(
    (which: "from" | "to") => {
      if (Platform.OS === "android") {
         
        const {
          DateTimePickerAndroid,
        } = require("@react-native-community/datetimepicker"); // eslint-disable-line @typescript-eslint/no-require-imports -- Android-only module
        DateTimePickerAndroid.open({
          value:
            (which === "from" ? waitlistDateFrom : waitlistDateTo) ??
            new Date(),
          mode: "date",
          minimumDate:
            which === "to" ? (waitlistDateFrom ?? new Date()) : new Date(),
          onChange: (_: unknown, date?: Date) => {
            if (date) {
              if (which === "from") setWaitlistDateFrom(date);
              else setWaitlistDateTo(date);
            }
          },
        });
      } else {
        const alreadyOpen = showDatePickerFrom || showDatePickerTo;
        setShowDatePickerFrom(false);
        setShowDatePickerTo(false);
        if (alreadyOpen) {
          setTimeout(() => {
            if (which === "from") setShowDatePickerFrom(true);
            else setShowDatePickerTo(true);
          }, 200);
        } else {
          if (which === "from") setShowDatePickerFrom(true);
          else setShowDatePickerTo(true);
        }
      }
    },
    [waitlistDateFrom, waitlistDateTo, showDatePickerFrom, showDatePickerTo],
  );

  const handleJoinWaitlist = useCallback(async () => {
    if (!provider || !providerDbId || !currentUserId || !waitlistModal.service)
      return;
    // "Date range" with no dates used to join for any date without saying so.
    if (waitlistDateMode === "range" && !waitlistDateFrom) {
      setWaitlistError(tr('discover.profile.pickFirstDay'));
      return;
    }
    Keyboard.dismiss();
    setWaitlistJoining(true);
    try {
      let preferredDates: string[] | undefined;
      if (waitlistDateMode === "range" && waitlistDateFrom) {
        // Local calendar dates: toISOString() went through UTC and could
        // slip a day back during British Summer Time.
        const fromStr = dateToYMD(waitlistDateFrom);
        preferredDates = waitlistDateTo
          ? [fromStr, dateToYMD(waitlistDateTo)]
          : [fromStr];
      }
      await joinWaitlist({
        providerId: providerDbId,
        userId: currentUserId,
        serviceId: waitlistModal.service.dbId,
        serviceNameSnapshot: waitlistModal.service.name,
        providerNameSnapshot: provider.displayName,
        ...(currentUserName ? { userNameSnapshot: currentUserName } : {}),
        ...(preferredDates ? { preferredDates } : {}),
        ...(waitlistNotes.trim() ? { notes: waitlistNotes.trim() } : {}),
      });
      closeWaitlistModal();
      await loadWaitlistMap();
    } catch {
      setWaitlistError(tr('discover.profile.waitlistSaveFailed'));
    }
    setWaitlistJoining(false);
  }, [
    provider,
    providerDbId,
    currentUserId,
    currentUserName,
    waitlistModal.service,
    waitlistNotes,
    waitlistDateMode,
    waitlistDateFrom,
    waitlistDateTo,
    closeWaitlistModal,
    loadWaitlistMap,
  ]);

  const handleLeaveWaitlist = useCallback(async (entry: MyWaitlistPlace) => {
    try {
      await leaveWaitlist(entry.id);
      setUserWaitlistMap((prev) => {
        const next = { ...prev };
        delete next[entry.serviceId ?? "__any__"];
        return next;
      });
    } catch {
      Alert.alert(tr('common.error'), tr('discover.profile.waitlistLeaveFailed'));
    }
  }, []);

  const ticketPlace = useMemo(
    () => (ticketPlaceId ? Object.values(userWaitlistMap).find((place) => place.id === ticketPlaceId) ?? null : null),
    [ticketPlaceId, userWaitlistMap],
  );
  const openWaitlistTicket = useCallback((place: MyWaitlistPlace) => {
    setTicketNow(Date.now());
    setTicketPlaceId(place.id);
  }, []);
  const closeWaitlistTicket = useCallback(() => {
    setDatesSheetPlace(null);
    setTicketPlaceId(null);
  }, []);
  // A held slot's price and length, for its ticket, from this page's own
  // services.
  const ticketService = useMemo(() => {
    if (!provider || !ticketPlace?.serviceId) return null;
    const match = Object.values(provider.categories).flat().find((service) => service.dbId === ticketPlace.serviceId);
    return match ? { price: match.price, durationMinutes: durationToMinutes(match.duration) } : null;
  }, [provider, ticketPlace?.serviceId]);
  // Confirm & pay (to the Cart) and Pass it on, the same as from Bookings.
  const openCart = useCallback(() => navigation.getParent()?.navigate("Cart" as never), [navigation]);
  const { confirmAndPay, passOnHold } = useWaitlistHoldActions({
    showAlert, showConfirm, setBusyId: setHoldBusyId, openCart, reload: loadWaitlistMap, context: "ProviderProfile",
  });
  // The dialog host sits outside the ticket's Modal, so the ticket closes
  // before anything that asks or alerts.
  const confirmAndPayFromTicket = useCallback((place: MyWaitlistPlace) => {
    closeWaitlistTicket();
    void confirmAndPay(place);
  }, [closeWaitlistTicket, confirmAndPay]);
  const passFromTicket = useCallback((place: MyWaitlistPlace) => {
    closeWaitlistTicket();
    setTimeout(() => passOnHold(place), 350);
  }, [closeWaitlistTicket, passOnHold]);
  // Arriving from a "slot opened" notification (or the Activity Centre) with
  // the hold's booking id: open its ticket and countdown here, or say it has
  // gone if its time ran out first.
  const holdParamHandled = useRef<string | null>(null);
  const openWaitlistHoldId = route.params?.openWaitlistHoldId;
  useEffect(() => {
    if (!openWaitlistHoldId || !waitlistLoaded || holdParamHandled.current === openWaitlistHoldId) return;
    holdParamHandled.current = openWaitlistHoldId;
    const held = Object.values(userWaitlistMap).find((place) => place.holdBookingId === openWaitlistHoldId);
    if (held) {
      openWaitlistTicket(held);
    } else {
      showAlert(tr('discover.profile.slotGoneTitle'), tr('discover.profile.slotGone', { minutes: WAITLIST_HOLD_MINUTES }));
    }
    navigation.setParams({ openWaitlistHoldId: undefined } as never);
  }, [openWaitlistHoldId, waitlistLoaded, userWaitlistMap, openWaitlistTicket, showAlert, navigation]);
  // Leave asks first. The ticket and its dates sheet close before the
  // confirm opens: iOS shows one Modal at a time, and a second can't present
  // while the first is still sliding away.
  const leaveFromTicket = useCallback((place: MyWaitlistPlace) => {
    setDatesSheetPlace(null);
    setTicketPlaceId(null);
    setTimeout(() => setLeaveConfirmEntry(place), 350);
  }, []);
  const saveWaitlistDates = useCallback(async (place: MyWaitlistPlace, dates: string[] | null) => {
    setDatesBusy(true);
    setDatesError(null);
    try {
      await updateMyWaitlistDates(place.id, dates);
      setDatesSheetPlace(null);
      await loadWaitlistMap();
    } catch (error) {
      setDatesError(toUserMessage(error, "Couldn't save your dates. Try again.", "ProviderProfile.saveWaitlistDates"));
    } finally {
      setDatesBusy(false);
    }
  }, [loadWaitlistMap]);

  const handleConfirmLeave = useCallback(async () => {
    if (!leaveConfirmEntry) return;
    const entry = leaveConfirmEntry;
    setLeaveConfirmEntry(null);
    await handleLeaveWaitlist(entry);
  }, [leaveConfirmEntry, handleLeaveWaitlist]);

  // Get In Touch → in-app chat, or the communication-options sheet when
  // you're looking at your own profile.
  const [contactSheetVisible, setContactSheetVisible] = useState(false);

  // Tapping a published contact row. On your own profile these rows stay
  // fully visible and keep their normal affordance — greying them out made
  // the card read as broken to the one person who filled it in, and it's
  // genuinely useful to see exactly what a client sees. The tap itself is
  // what's blocked: firing an SMS or email to yourself is never what was
  // meant, so it raises the same centred dialog every other own-profile
  // action uses. Instagram and Website deliberately do NOT come through
  // here — those are public pages, and opening your own is a real action,
  // not an attempt to contact yourself.
  const handleContactLink = useCallback(
    (url: string) => {
      if (isOwnProvider) {
        Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Warning,
        ).catch(() => {});
        showAlert(
          tr('discover.profile.ownTitle'),
          tr('discover.profile.ownContact'),
          "center",
        );
        return;
      }
      Linking.openURL(url).catch(() => {
        Alert.alert(tr('discover.profile.openFailed'), tr('discover.profile.tryAgainMoment'));
      });
    },
    [isOwnProvider, showAlert],
  );
  const handlePublicContactLink = useCallback((url: string) => {
    Linking.openURL(url).catch(() => {
      Alert.alert(tr('discover.profile.openFailed'), tr('discover.profile.tryAgainMoment'));
    });
  }, []);

  const handleGetInTouch = useCallback(() => {
    if (!provider || !providerDbId) {
      Alert.alert(tr('discover.profile.notAvailable'), tr('discover.profile.stillLoading'));
      return;
    }
    // get_or_create_provider_conversation raises self_conversation_not_allowed
    // for this, and ProviderChatScreen had no handling for it — the client
    // landed on a permanently empty thread with the raw Postgres message in
    // the logs and nothing on screen. Stop before navigating.
    //
    // This used to raise an OS Alert reading "That's your profile — your
    // contact options are in the Contact section below", which was both an
    // out-of-app system dialog on a heavily themed screen AND a dead end that
    // told you to go and scroll somewhere. Show the options themselves
    // instead, in the app's own bottom sheet.
    if (isOwnProvider || viewingOtherAsProvider) {
      setContactSheetVisible(true);
      return;
    }
    navigation.navigate("ProviderChat", {
      providerId: provider.id,
      providerDbId,
      providerName: provider.displayName,
      promptMode: "enquiry",
    });
  }, [provider, providerDbId, navigation, isOwnProvider, viewingOtherAsProvider]);

  // The communication options this provider publishes (features/providers/
  // contactOptions, shared with the website's Get In Touch).
  const contactOptions = useMemo(() => (provider ? providerContactOptions(provider) : []), [provider]);

  // Configure the navigation header with your gradient and icons
  React.useLayoutEffect(() => {
    // The owner tapping their logo on My Profile: the page alone, no header
    // and no buttons. They close it by swiping (MyPublicProfile's options).
    if (asOwnPreview) {
      navigation.setOptions({ headerShown: false });
      return;
    }
    // A "Not on CERVICED yet" listing: the native back only, white over the
    // listing's dark band. Bookmark and Share need a real provider, so a
    // listing shows neither rather than two buttons that do nothing.
    if (!provider && unclaimedProvider) {
      navigation.setOptions({
        headerShown: true,
        headerTransparent: true,
        headerTintColor: "#FFFFFF",
        headerBackButtonDisplayMode: 'minimal',
        headerTitle: "",
        headerRight: () => null,
        headerBackground: () => null,
      });
      return;
    }
    navigation.setOptions({
      headerShown: true,
      headerTransparent: true,
      // The system back control, not a hand-drawn one. It carries the
      // platform chevron, the interactive back-swipe affordance and the
      // long-press history menu; a TouchableOpacity calling goBack() looks
      // similar and reproduces none of it. Tinted to this provider's own
      // palette (OP) like the title beside it, so it stays readable over
      // whatever cover photo sits behind the transparent header, and set to
      // 'minimal' so the stack's headerBackTitle ("Explore", "Home", …)
      // doesn't print next to the chevron.
      headerTintColor: isScrolledRef.current ? pageInk.text : heroText,
      headerBackButtonDisplayMode: 'minimal',
      headerTitle:
        isScrolledRef.current && provider ? provider.displayName : "",
      headerTitleStyle: {
        fontFamily: resolveProviderFontFamily(provider?.brandFont),
        fontSize: 17,
        color: isScrolledRef.current ? pageInk.text : heroText,
      },
      headerRight: () => (
        <View style={styles.navHeaderActions}>
          <TouchableOpacity
            style={[
              styles.headerActionButton,
              providerIsBookmarked && styles.headerActionButtonActive,
            ]}
            onPress={handleBookmarkToggle}
            activeOpacity={0.7}
            disabled={isBookmarkLoading || !canSaveProvider}
            accessibilityLabel={
              providerIsBookmarked ? tr('discover.profile.removeBookmarkA11y') : tr('discover.profile.bookmarkA11y')
            }
            accessibilityRole="button"
          >
            <BookmarkIcon
              size={18}
              color={providerIsBookmarked ? adaptiveAccentColor : "#000"}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.headerActionButton}
            onPress={handleShare}
            activeOpacity={0.7}
            accessibilityLabel={tr('common.share')}
            accessibilityRole="button"
          >
            <ShareIcon size={18} color="#000" />
          </TouchableOpacity>
        </View>
      ),
      headerBackground: () =>
        isScrolledRef.current ? (
          <View
            style={[
              styles.headerBackgroundContainer,
              { backgroundColor: OP.bg },
            ]}
          />
        ) : null,
      headerStyle: {
        height: 120, // Increased from default to push the header background down
        borderBottomWidth: 0,
        elevation: 0,
        shadowOpacity: 0,
        // Rounded corners are iOS-only here — react-native-screens' Android
        // header implementation uses clipToOutline for overflow:'hidden' +
        // borderRadius, and that same outline appears to also govern the
        // native header's touch-dispatch region for headerRight/headerLeft,
        // which is what was making the bookmark/share buttons unresponsive
        // on Android despite rendering fine. iOS's UINavigationBar has no
        // such coupling, so it keeps the rounding.
        ...(Platform.OS === "ios"
          ? {
              borderBottomLeftRadius: 30,
              borderBottomRightRadius: 30,
              overflow: "hidden" as const,
            }
          : null),
      },
    });
  }, [
    navigation,
    provider,
    providerIsBookmarked,
    isBookmarkLoading,
    adaptiveAccentColor,
    handleBookmarkToggle,
    canSaveProvider,
    handleShare,
    OP.bg,
    pageInk.text,
    heroText,
    provider?.brandFont,
    asOwnPreview,
    unclaimedProvider,
  ]);
  const handleScroll = useCallback(
    (event: any) => {
      scrollYRef.current = event.nativeEvent.contentOffset.y;
      revealScrollY.value = event.nativeEvent.contentOffset.y;
      const scrolled = event.nativeEvent.contentOffset.y > 100;
      if (scrolled === isScrolledRef.current) return; // only act on threshold cross
      isScrolledRef.current = scrolled;
      // Scrolled: the header background (OP.bg) is what sits behind the
      // clock. At the top the hero is back. ProfileStatusBar picks the colour
      // for each; only that tiny component re-renders.
      setStatusBarScrolledRef.current?.(scrolled);
      // Update ONLY the header — no parent state, so scrolling never re-renders
      // this large screen (the fix for the first-scroll freeze).
      navigation.setOptions({
        headerTitle: scrolled && provider ? provider.displayName : "",
        headerTintColor: scrolled ? pageInk.text : heroText,
        headerTitleStyle: {
          fontFamily: resolveProviderFontFamily(provider?.brandFont),
          fontSize: 17,
          color: scrolled ? pageInk.text : heroText,
        },
        headerBackground: () =>
          scrolled ? (
            <View
              style={[
                styles.headerBackgroundContainer,
                { backgroundColor: OP.bg },
              ]}
            />
          ) : null,
      });
    },
    [navigation, provider, OP.bg, pageInk.text, heroText, revealScrollY],
  );

  // Show success message with animation
  const showSuccessMessageWithAnimation = useCallback(
    (
      title: string,
      message: string,
      type: "cart" | "checkout",
      details?: SuccessDetails,
    ) => {
      setSuccessMessageData({ title, message, type, ...(details ? { details } : {}) });
      setShowSuccessMessage(true);

      // Animate in
      Animated.spring(successAnimation, {
        toValue: 1,
        useNativeDriver: true,
        tension: 150,
        friction: 8,
      }).start();
    },
    [successAnimation],
  );

  // Hide success message with animation
  const hideSuccessMessage = useCallback(() => {
    Animated.timing(successAnimation, {
      toValue: 0,
      duration: 200,
      useNativeDriver: true,
    }).start(() => {
      setShowSuccessMessage(false);
      setSuccessMessageData(null);
    });
  }, [successAnimation]);

  /// UPDATED ProviderProfile Cart Handlers - Replace these functions in your ProviderProfileScreen

  // ===== UPDATED CART HANDLERS FOR COMPATIBILITY =====
  // Every Book on a link-only profile lands here. When the client comes back
  // from their page we ask whether they booked, so the booking can sit in
  // their Upcoming list. Not asked of the owner previewing their own link, or
  // of a signed-out browser (there's nowhere to save the answer).
  // Opens a booking page in the in-app browser and, once the client is back,
  // asks "Did you book?" when `ask` is true. Shared by link-only profiles and
  // directory listings, so both get the same sheet at the same moment.
  const openPageThenAskDidYouBook = useCallback(
    (url: string, ask: boolean) =>
      openExternalBookingPage(url)
        .then(waitUntilBackFromBrowser)
        .then(() => {
          if (!ask) return;
          // Let the browser sheet finish dismissing — iOS drops a modal
          // presented in the same tick another is closing.
          setTimeout(() => {
            setDidYouBookKey(k => k + 1);
            setDidYouBookVisible(true);
          }, 400);
        }),
    [],
  );

  const continueToLinkOnlyBooking = useCallback((url: string) => {
    recordStat("book_tap");
    openPageThenAskDidYouBook(url, canSaveProvider).catch((error: unknown) => {
      logger.error('[ProviderProfile] external booking link failed to open', error);
      Alert.alert(tr('discover.profile.bookingLinkFailed'), tr('discover.profile.tryAgainMoment'));
    });
  }, [recordStat, canSaveProvider, openPageThenAskDidYouBook]);

  // A listing's booking page or website (the listing view only calls this
  // when listingAsksDidYouBook says to ask).
  const openListingPageThenAsk = useCallback((url: string) => {
    openPageThenAskDidYouBook(url, true).catch((error: unknown) => {
      logger.error('[ProviderProfile] listing link failed to open', error);
      Alert.alert(tr('discover.profile.pageOpenFailed'), tr('discover.profile.tryAgainMoment'));
    });
  }, [openPageThenAskDidYouBook]);

  const openLinkOnlyBooking = useCallback(() => {
    const url = provider?.externalBookingUrl;
    if (!url) return;
    if (refuseBookingAsProvider()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    // Straight to their page, inside the app — no "you're leaving" step
    // (product owner, 2026-10-18).
    continueToLinkOnlyBooking(url);
  }, [provider?.externalBookingUrl, continueToLinkOnlyBooking, refuseBookingAsProvider]);

  const handleDidYouBookSubmit = useCallback(
    async (result: DidYouBookResult) => {
      // A link-only provider's row, or a directory listing's.
      const entryProviderId = providerDbId ?? unclaimedProvider?.id ?? null;
      if (!entryProviderId) return;
      try {
        await addMyExternalBooking({ providerId: entryProviderId, ...result });
      } catch (error) {
        showAlert(
          tr('discover.profile.addExternalFailed'),
          toUserMessage(error, "Please try again in a moment.", "ProviderProfile.addExternalBooking"),
        );
        throw error;
      }
      setDidYouBookVisible(false);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      const canOpenBookings = navigation.getState?.()?.routeNames?.includes("Bookings") ?? false;
      // The sheet is a native modal; wait for it to close before the dialog.
      setTimeout(() => {
        showConfirm(
          tr('discover.profile.externalAddedTitle'),
          tr('discover.profile.externalAdded'),
          canOpenBookings
            ? [
                { text: tr('common.done'), style: "cancel" },
                { text: tr('discover.profile.viewBookings'), onPress: () => navigation.navigate("Bookings" as never) },
              ]
            : [{ text: tr('common.done'), style: "cancel" }],
        );
      }, 400);
    },
    [providerDbId, unclaimedProvider?.id, showAlert, showConfirm, navigation],
  );

  const handleQuickBook = useCallback(
    async (service: ServiceData, promo?: ClientPromotion) => {
      logger.log("Quick Book - Redirecting to checkout:", service.name);
      if (!provider) return;

    if (isOwnProvider) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      showAlert(tr('discover.profile.ownTitle'), tr('discover.profile.ownCantBook'), "center");
      return;
    }
    if (refuseBookingAsProvider()) return;

      // Providers with an external booking link are fully bypassed from
      // Cerviced's in-app booking — hand off to their own booking page
      // instead of adding to cart. See tryOpenExternalBooking below, which
      // handleBook uses for the same check on the non-Quick-Book path.
      if (provider.isLinkOnly) {
        openLinkOnlyBooking();
        return;
      }

      try {
        // Actually resolve "next available" to a real date+time instead of
        // just claiming one in the toast — the cart item now carries it, so
        // this service arrives already scheduled. Never blocks Quick Book on
        // failure: falls back to the old unscheduled-add behavior below.
        // Runs alongside the deposit-policy check (independent lookups).
        const uuidServiceId =
          service.dbId && UUID_RE.test(service.dbId) ? service.dbId : undefined;
        const providerDisplayName = provider.displayName ?? provider.providerName;
        const [slot, depositPolicies] = await Promise.all([
          AvailabilityService.resolveNextAvailableSlot(
            providerDbId ?? providerDisplayName,
            service.duration,
            uuidServiceId,
          ).catch(() => null),
          getProviderDepositPoliciesByDisplayNames([providerDisplayName]).catch(
            () => ({}) as Record<string, import("../../services/databaseService").ProviderDepositPolicy>
          ),
        ]);
        // Quick Book skips the payment-choice step entirely, so if the
        // provider requires a deposit (no "pay in full" option) that has to
        // be forced here too — otherwise this fast path would silently let
        // a client pay in full against the provider's own policy.
        const requiresDepositOnly = !!depositPolicies[providerDisplayName]?.depositOnly;

        // Create cart item for immediate checkout
        const cartItem = {
          providerName: provider.providerName,
          providerDisplayName: provider.displayName,
          providerSlug: provider.id,
          providerId: providerDbId ?? undefined,
          // Carry the offer's code into the cart so "Book Now" on a promo
          // actually applies it, instead of silently landing at full price.
          initialPromoCode: promo?.promo_code ?? undefined,
          providerImage: provider.providerLogo,
          providerService: provider.providerService,
          service: {
            // dbId is the real services.id UUID — carrying it into the cart
            // (and from there into bookings.service_id) is what lets
            // per-service buffer/duration lookups and waitlist matching work.
            id: service.dbId || service.id,
            name: service.name,
            price: service.price,
            duration: service.duration,
            description: service.description,
            addOns: [],
          },
          quantity: 1,
          selectedOptions: {},
          forceNewInstance: true,
          ...(slot ? { selectedDate: slot.date, selectedTime: slot.time } : {}),
          ...(requiresDepositOnly ? { isDepositOnly: true } : {}),
          // Both booking sheets stamp this so the resulting booking row
          // remembers the policy that was in force even if the provider
          // edits it later. Quick Book skips the sheets entirely, so without
          // this it produced bookings with policy_snapshot null — the one
          // checkout path that left no record of the policy the client was
          // charged under. (It is a record of fact, not of consent; consent
          // is still the cart's own Terms checkbox.)
          ...(provider.bookingPolicies
            ? { policySnapshot: provider.bookingPolicies as Record<string, unknown> }
            : {}),
        };

        // Add to cart
        addToCart(cartItem);

        // Show redirecting message and navigate to cart for immediate checkout
        const slotLabel = slot
          ? `${formatShortDate(slot.date)} at ${formatTime12(slot.time)}`
          : null;
        showSuccessMessageWithAnimation(
          "Redirecting to Checkout...",
          slotLabel
            ? `${service.name} booked for ${slotLabel}. Taking you to checkout.`
            : `${service.name} added to cart. Taking you to checkout to pick a time.`,
          "checkout",
        );

        // Navigate to Cart screen within the same stack
        setTimeout(() => {
          hideSuccessMessage();
          // Navigate to CartMain within the current stack for proper back navigation
          navigation.navigate("CartMain");
        }, 1500);
      } catch (error) {
        logger.error("Error in Quick Book:", error);
        Alert.alert(
          tr('common.error'),
          tr('discover.profile.quickBookFailed'),
        );
      }
    },
    [
      provider,
      providerDbId,
      addToCart,
      showSuccessMessageWithAnimation,
      hideSuccessMessage,
      navigation,
      isOwnProvider,
      showAlert,
      openLinkOnlyBooking,
      refuseBookingAsProvider,
    ],
  );

  // Providers with an external booking link (Fresha, Treatwell, Acuity, etc.)
  // are fully bypassed from Cerviced's in-app booking flow — every "Book"
  // entry point checks this first and hands off to their own booking page
  // instead of opening the cart/BookingSheet. Returns true if it handled the
  // tap (caller should stop), false if the caller should proceed in-app.
  const tryOpenExternalBooking = useCallback((): boolean => {
    if (!provider?.isLinkOnly) return false;
    openLinkOnlyBooking();
    return true;
  }, [provider?.isLinkOnly, openLinkOnlyBooking]);

  // Offers "Book Now" — when the offer's eligibility narrows to exactly one
  // service, skip straight to checkout via the same flow as Quick Book.
  // promo.service_ids is the actual scoping field (null/empty means "every
  // service", same convention BookingSheet/CartScreen use for promo
  // eligibility) — promo.service_category is only the provider's own macro
  // category (HAIR/NAILS/...), the same value for every promo this provider
  // creates, not a key into provider.categories (which is that provider's
  // own custom per-service category_name groupings, a different vocabulary
  // entirely) — so it must NOT be used to index provider.categories.
  const handleBookOffer = useCallback(
    (promo: ClientPromotion) => {
      closeOffersPanel();
      if (!provider) return;

      const allServices = Object.values(provider.categories).flat();
      const eligibleServices =
        promo.service_ids && promo.service_ids.length > 0
          ? allServices.filter((s) => promo.service_ids!.includes(s.dbId))
          : allServices; // no service_ids restriction → applies to every service

      if (eligibleServices.length === 1) {
        const target = eligibleServices[0]!;
        setTimeout(() => handleQuickBook(target, promo), 350); // let the panel slide out first
        return;
      }

      // Multiple eligible services and no in-app service list to send them
      // to anyway — go straight to the provider's own booking page, same as
      // every other "Book" entry point.
      if (tryOpenExternalBooking()) return;

      // Nothing safe to auto-pick — land the client on Services instead.
      // Pre-select the category only if the eligible set happens to live
      // entirely inside one of the provider's own categories.
      const matchedCategories = new Set(
        Object.entries(provider.categories)
          .filter(([, services]) => services.some((s) => eligibleServices.includes(s)))
          .map(([name]) => name),
      );
      if (matchedCategories.size === 1) {
        setSelectedCategory([...matchedCategories][0]!);
      }
      setTimeout(() => {
        const scrollNode = scrollRef.current;
        const section = servicesSectionRef.current;
        if (!scrollNode || !section) return;
        // Calling `section.measureLayout(...)` as an instance method still
        // logged "ref.measureLayout must be called with a ref to a native
        // component" at runtime (scrollTo happened to still work despite the
        // warning, which is how it went unnoticed). The static
        // `UIManager.measureLayout(target, relativeTo, onFail, onSuccess)`
        // form below takes plain node handles for both sides — via
        // findNodeHandle on each — instead of invoking measureLayout as a
        // method on the ref itself, which sidesteps that native-component
        // check entirely.
        const scrollHandle = findNodeHandle(scrollNode);
        const sectionHandle = findNodeHandle(section);
        if (!scrollHandle || !sectionHandle) return;
        UIManager.measureLayout(
          sectionHandle,
          scrollHandle,
          () => {},
          (_x: number, y: number) =>
            scrollNode.scrollTo({ y: Math.max(y - 90, 0), animated: true }),
        );
      }, 350);
    },
    [closeOffersPanel, provider, handleQuickBook, tryOpenExternalBooking],
  );

  const handleBook = useCallback((service: ServiceData) => {
    // Every booking entry point funnels through one of these handlers, so
    // the own-profile block lives here as well as on the buttons — Explore's
    // "Book Now" deep link (route.params.openServiceId), an offer panel and
    // Becca can all reach a service without a button press.
    if (isOwnProvider) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      showAlert(tr('discover.profile.ownTitle'), tr('discover.profile.ownCantBook'), "center");
      return;
    }
    if (refuseBookingAsProvider()) return;
    if (!takingBookings) {
      showAlert(tr('discover.profile.notTakingTitle'), closureReason ? tr('discover.profile.notTakingReason', { reason: closureReason.toLowerCase() }) : tr('discover.profile.notTaking'), "center");
      return;
    }
    if (tryOpenExternalBooking()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    const openBookingSheet = () => {
      try {
        setSelectedService(service);
        setShowBookingSheet(true);
      } catch (error) {
        logger.error("Error opening booking sheet:", error);
        Alert.alert(tr('common.error'), tr('discover.profile.bookingOptionsFailed'));
      }
    };
    if (holdForDetails(openBookingSheet)) return;
    openBookingSheet();
  }, [tryOpenExternalBooking, isOwnProvider, showAlert, refuseBookingAsProvider, takingBookings, closureReason, holdForDetails]);

  // Maison's Book this look: the photo's tagged service, through handleBook.
  // Glaze's menu card: picks a category, moving to the service type that holds
  // it first, so the menu never lands on a name its type doesn't have.
  const handlePickCategory = useCallback((category: string) => {
    if (!provider) return;
    const owner = Object.keys(provider.categoriesByType).find(type => provider.categoriesByType[type]?.[category]);
    if (owner) setSelectedServiceType(owner);
    setSelectedCategory(category);
  }, [provider]);

  const handleBookLook = useCallback((serviceId: string) => {
    if (!provider) return;
    const match = Object.values(provider.categories).flat().find((s) => s.dbId === serviceId);
    if (match) handleBook(match);
  }, [provider, handleBook]);

  // ───────────────── Multi-select: add several services to cart at once ────
  const toggleSelectMode = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setSelectMode((v) => !v);
  }, []);

  // Checking a service on opens the add-on popup immediately when it has
  // any — the client decides extras right there, taps Done, and lands back
  // here free to keep selecting. Unchecking just drops it (and whatever
  // add-ons were chosen for it) with no popup.
  const toggleServiceSelected = useCallback((service: ServiceData) => {
    const dbId = service.dbId;
    setSelectedServiceIds((prev) => {
      const next = new Set(prev);
      if (next.has(dbId)) {
        next.delete(dbId);
        setAddOnsBySelectedService((prevAddOns) => {
          if (!(dbId in prevAddOns)) return prevAddOns;
          const nextAddOns = { ...prevAddOns };
          delete nextAddOns[dbId];
          return nextAddOns;
        });
      } else {
        next.add(dbId);
        if ((service.addOns?.length ?? 0) > 0) {
          Haptics.selectionAsync().catch(() => {});
          setAddOnPickerService(service);
        }
      }
      return next;
    });
  }, []);

  // Turning select mode off always clears any in-progress selection, so
  // re-entering it later never shows stale checkmarks. addOnsBySelectedService
  // is deliberately NOT cleared here — exiting select mode is exactly what
  // happens on the way into BookingSheet for a single-service selection (see
  // handleBookSelected), and that sheet still needs to read this render's
  // popup pick via `initial`. It's cleared on successful submit instead (see
  // handleBookingSheetSubmit/handleMultiBookingSheetSubmit) and fresh on
  // re-entering select mode below.
  useEffect(() => {
    if (!selectMode) setSelectedServiceIds(new Set());
  }, [selectMode]);

  // Re-entering select mode always starts from a clean slate.
  useEffect(() => {
    if (selectMode) setAddOnsBySelectedService({});
  }, [selectMode]);

  // Commits the popup's picks (possibly empty — choosing nothing is valid)
  // and closes it, landing the client back on the service list to keep
  // selecting. Doesn't touch selectedServiceIds — the service was already
  // checked on before the popup opened.
  const handleAddOnPickerDone = useCallback(
    (selected: { id: string | number; name: string; price: number }[]) => {
      const dbId = addOnPickerService?.dbId;
      if (dbId) {
        setAddOnsBySelectedService((prev) => {
          if (selected.length > 0) return { ...prev, [dbId]: selected };
          if (!(dbId in prev)) return prev;
          const next = { ...prev };
          delete next[dbId];
          return next;
        });
      }
      setAddOnPickerService(null);
    },
    [addOnPickerService]
  );

  // Defensive: if a selected service resolves to fully-booked after the
  // async availability check settles, drop it from the selection (and any
  // add-ons chosen for it) rather than letting the client add an unbookable
  // service to their cart.
  useEffect(() => {
    setSelectedServiceIds((prev) => {
      if (prev.size === 0) return prev;
      const dropped = [...prev].filter((id) => serviceFullyBooked[id] === true);
      if (dropped.length === 0) return prev;
      setAddOnsBySelectedService((prevAddOns) => {
        const next = { ...prevAddOns };
        dropped.forEach((id) => delete next[id]);
        return next;
      });
      const next = new Set([...prev].filter((id) => serviceFullyBooked[id] !== true));
      return next;
    });
  }, [serviceFullyBooked]);

  // BookingSheet's `initial` prop — populated only when selectedService came
  // through select mode's add-on popup; a normal direct "Book" tap has
  // nothing in addOnsBySelectedService for it, so this resolves to
  // undefined. Computed as its own memo (rather than inline in the JSX prop)
  // so the addOnsBySelectedService[...] narrowing isn't lost to
  // exactOptionalPropertyTypes.
  const bookingSheetInitial = useMemo(() => {
    if (!selectedService) return undefined;
    const addOns = addOnsBySelectedService[selectedService.dbId];
    return addOns ? { selectedAddOns: addOns } : undefined;
  }, [selectedService, addOnsBySelectedService]);

  // Flattened across every category (not just the currently-viewed one) so
  // a selection made in "Hair", then continued in "Nails" after switching
  // tabs, is still complete when the client taps "Book".
  const selectedServicesFlat = useMemo(() => {
    if (!provider) return [];
    return Object.values(provider.categories)
      .flat()
      .filter((s) => selectedServiceIds.has(s.dbId));
  }, [provider, selectedServiceIds]);

  const selectedTotal = useMemo(
    () => selectedServicesFlat.reduce((sum, s) => sum + s.price, 0),
    [selectedServicesFlat]
  );

  // Opens MultiBookingSheet with every selected service shown together,
  // ready to schedule as one group — see handleMultiBookingSheetSubmit for
  // what happens on submit. Deliberately does NOT clear the selection or
  // exit select mode here — closing the sheet without submitting (X /
  // backdrop) should land the client right back where they were, same
  // services still checked, free to add more before trying again. Only a
  // successful submit clears the selection (see handleMultiBookingSheetSubmit).
  //
  // Exactly one service selected is routed through the normal single-service
  // BookingSheet/handleBookingSheetSubmit path instead — a "group" of one is
  // just a normal booking, and the multi sheet's grouped-summary UI has
  // nothing to show with a single item. Select mode is exited here (rather
  // than inside handleBookingSheetSubmit, which is generic and used outside
  // select mode too) so cancelling this sheet doesn't leave the client
  // stranded in select mode with nothing selected.
  const handleBookSelected = useCallback(() => {
    if (!provider || selectedServicesFlat.length === 0) return;
    if (isOwnProvider) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      showAlert(tr('discover.profile.ownTitle'), tr('discover.profile.ownCantBook'), "center");
      return;
    }
    if (refuseBookingAsProvider()) return;
    // Defensive only — the "Select" entry point is already hidden for these
    // providers (see tryOpenExternalBooking's other call sites).
    if (tryOpenExternalBooking()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setShowAllServicesModal(false);
    const openSheets = () => {
      if (selectedServicesFlat.length === 1) {
        // BookingSheet reads addOnsBySelectedService via `initial` above before
        // this clears it, so the single popup pick still carries through.
        setSelectedService(selectedServicesFlat[0]!);
        setShowBookingSheet(true);
        setSelectedServiceIds(new Set());
        setSelectMode(false);
        return;
      }
      setMultiBookingServices(selectedServicesFlat);
      setShowMultiBookingSheet(true);
    };
    // This bar can sit inside the "All Services" sheet just closed above.
    if (holdForDetails(openSheets, { afterModalCloses: true })) return;
    openSheets();
  }, [provider, selectedServicesFlat, tryOpenExternalBooking, isOwnProvider, showAlert, refuseBookingAsProvider, holdForDetails]);

  // Floating "N selected • £total — Book" bar. Rendered from two places (the
  // main screen and the fullscreen "All Services" sheet, which is a separate
  // Modal render tree) — a shared helper keeps both in sync instead of
  // duplicating the JSX. `bottomOffset` differs per call site: the main
  // screen instance sits directly under IslandPillTabBar's floating pill
  // (it's an overlay on every tab-stack screen, not a docked bar, so it
  // covers whatever's underneath it — see FLOATING_TAB_BAR_CLEARANCE's own
  // comment), while the "All Services" sheet instance is already inside a
  // SafeAreaView that applies the home-indicator inset to it, so it only
  // needs a small resting gap on top of that.
  const renderSelectionBar = (bottomOffset: number) => (
    <BlurView
      intensity={cardBlurIntensity}
      tint={cardBlurTint}
      style={[
        styles.selectionBar,
        { bottom: bottomOffset, backgroundColor: cardBg, borderColor: OP.border },
      ]}
    >
      <Text style={[styles.selectionBarText, { color: OP.text }]}>
        {tr('discover.profile.selectedBar', { count: selectedServicesFlat.length, total: `£${selectedTotal.toFixed(2)}` })}
      </Text>
      <TouchableOpacity
        disabled={isOwnProvider}
        style={[
          styles.selectionBarButton,
          {
            backgroundColor: isOwnProvider
              ? withAlpha(OP.sub, 0.18)
              : adaptiveAccentColor,
          },
        ]}
        onPress={handleBookSelected}
        activeOpacity={0.85}
        accessibilityState={{ disabled: isOwnProvider }}
      >
        <Text
          style={[
            styles.selectionBarButtonText,
            isOwnProvider && { color: OP.sub },
          ]}
        >
          {isOwnProvider ? tr('discover.profile.yourProfile') : tr('beautyProfile.hello.book')}
        </Text>
      </TouchableOpacity>
    </BlurView>
  );

  // Arriving from Explore's "Book Now" on your OWN card. The openServiceId
  // path below already blocks (handleBook raises the dialog), but only once
  // the services have loaded AND the id actually matches one of them — a
  // portfolio-backed card carries no serviceId at all, and a stale id
  // matches nothing, so on those routes the provider landed on a silent
  // profile with no explanation for why Book Now did nothing. The intent
  // flag is enough to answer that on its own, so it's handled here rather
  // than being made a fourth special case inside the match effect.
  const ownProfileBookIntentHandled = useRef(false);
  useEffect(() => {
    if (ownProfileBookIntentHandled.current) return;
    if (!route.params?.bookIntent || !viewerChecked || !isOwnProvider) return;
    ownProfileBookIntentHandled.current = true;
    // Same beat the auto-open below waits for, and for the same reason: the
    // dialog appearing before the profile has rendered reads as an error on
    // the previous screen rather than an answer about this one.
    const timer = setTimeout(() => {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
        () => {},
      );
      showAlert(tr('discover.profile.ownTitle'), tr('discover.profile.ownCantBook'), "center");
    }, 500);
    return () => clearTimeout(timer);
  }, [route.params?.bookIntent, viewerChecked, isOwnProvider, showAlert]);

  // Arriving with route.params.openServiceId (e.g. tapping "Book Now" on a
  // specific service card in Explore) — open that exact service's booking
  // modal automatically once the provider's services have loaded, instead
  // of leaving the client to find it themselves in the list below. This is
  // the ONLY thing that makes Explore's "Book Now" behave like the regular
  // per-service "Book" button below (both end up calling the same
  // handleBook → BookingSheet); if this effect fails to find a match, the
  // client silently lands on a bare profile with nothing auto-opened,
  // which looks like a broken/different flow even though no other code
  // path diverges — so a miss is logged rather than swallowed silently.
  const openServiceIdHandled = useRef(false);
  useEffect(() => {
    if (openServiceIdHandled.current) return;
    // Your own profile is answered by the book-intent effect above — letting
    // this one run too would fire the identical dialog a second time.
    if (isOwnProvider) return;
    const targetId = route.params?.openServiceId;
    // Never auto-fire for external-booking providers — handleBook would
    // silently open their booking page the moment this screen mounts, before
    // the client has even seen the profile. Let them tap Book themselves.
    if (!targetId || !provider || provider.isLinkOnly) return;
    // Wait for the owner check before auto-opening anything (see viewerChecked).
    if (!viewerChecked) return;
    const allServices = Object.values(provider.categories).flat();
    const match = allServices.find((s) => s.dbId === targetId);
    if (match) {
      openServiceIdHandled.current = true;
      // Give the client a beat to actually see the provider's profile
      // before BookingSheet slides up over it — without this, the sheet
      // opens the instant provider.categories finishes loading, so the
      // profile screen is never visible even for a moment; it reads as the
      // sheet popping up immediately rather than as a normal navigation.
      setTimeout(() => handleBook(match), 500);
    } else if (allServices.length > 0) {
      // Provider's services have finished loading and none match — this id
      // will never resolve on a future provider update either, so stop
      // retrying and leave a trace instead of failing silently forever.
      openServiceIdHandled.current = true;
      logger.error(
        '[ProviderProfileScreen] openServiceId did not match any of this provider\'s services — Explore\'s Book Now could not auto-open BookingSheet.',
        { targetId, providerId: provider.id }
      );
    }
    // else: provider.categories may still be loading — leave the ref unset
    // so this effect re-checks on the next provider update.
  }, [route.params?.openServiceId, provider, handleBook, viewerChecked, isOwnProvider]);

  const handleBookingSheetSubmit = useCallback(
    (service: ServiceData, result: BookingSheetResult) => {
      logger.log("BookingSheet submit - Adding to cart:", service.name, result);
      if (!provider) return;

      try {
        const addOnsTotal = result.selectedAddOns.reduce(
          (sum, addOn) => sum + addOn.price,
          0,
        );
        const totalPrice = service.price + addOnsTotal;

        const cartItem = {
          providerName: provider.providerName,
          providerDisplayName: provider.displayName,
          providerSlug: provider.id,
          providerId: providerDbId ?? undefined,
          initialPromoCode: result.promoCode,
          providerImage: provider.providerLogo,
          providerService: provider.providerService,
          service: {
            // dbId is the real services.id UUID — see handleQuickBook for why
            // this must flow through instead of the local numeric id.
            id: service.dbId || service.id,
            name: service.name,
            price: service.price,
            duration: service.duration,
            description: service.description,
            // CRITICAL: Add-ons must be in service object for CartContext
            addOns: result.selectedAddOns,
          },
          quantity: 1,
          selectedOptions: {},
          forceNewInstance: true, // Always create new instance
          selectedDate: result.date,
          selectedTime: result.time,
          notes: result.notes || undefined,
          isDepositOnly: result.isDepositOnly,
          policySnapshot: result.policySnapshot,
          // Present only when the sheet's "scheduling conflict" confirmation
          // was accepted for this exact date/time.
          emergencyRequest: result.emergencyRequest,
        };

        // Add to cart context
        addToCart(cartItem);

        // Success copy, one fact per line rather than a single run-on
        // sentence — with long-form dates the old concatenated version read
        // as an unbroken wall of text.
        const when = result.date
          ? `${formatLongDate(result.date)} at ${formatTime12(result.time)}`
          : undefined;

        showSuccessMessageWithAnimation(
          result.emergencyRequest ? "Request added" : "Added to cart",
          // Kept only as the accessible/fallback reading of the card; the
          // structured `details` below is what actually renders.
          [service.name, when, `Total: £${totalPrice.toFixed(2)}`]
            .filter(Boolean)
            .join("\n"),
          "cart",
          {
            service: service.name,
            addOnCount: result.selectedAddOns.length,
            total: `£${totalPrice.toFixed(2)}`,
            ...(when ? { when } : {}),
            ...(result.emergencyRequest ? { isRequest: true } : {}),
          },
        );
        setAddOnsBySelectedService({});
      } catch (error) {
        logger.error("Error adding service to cart:", error);
        Alert.alert(
          tr('common.error'),
          tr('discover.profile.addServiceFailed'),
        );
      }
    },
    [provider, providerDbId, addToCart, showSuccessMessageWithAnimation],
  );

  // Submit from MultiBookingSheet — adds every scheduled item from the
  // group in one pass, mirroring handleBookingSheetSubmit's per-item field
  // mapping, then shows one combined success message.
  const handleMultiBookingSheetSubmit = useCallback(
    (result: MultiBookingSheetResult) => {
      if (!provider) return;
      try {
        result.items.forEach(({ service, selectedAddOns, date, time, isSeparate, emergencyRequest }) => {
          addToCart({
            providerName: provider.providerName,
            providerDisplayName: provider.displayName,
            providerSlug: provider.id,
            providerId: providerDbId ?? undefined,
            providerImage: provider.providerLogo,
            providerService: provider.providerService,
            service: {
              id: service.dbId || service.id,
              name: service.name,
              price: service.price,
              duration: service.duration,
              description: service.description,
              addOns: selectedAddOns,
            },
            quantity: 1,
            selectedOptions: {},
            forceNewInstance: true,
            selectedDate: date,
            selectedTime: time,
            notes: result.notes || undefined,
            isDepositOnly: result.isDepositOnly,
            // A separated item never carries the batch id — it's a
            // singleton regardless of whether the sheet minted one for its
            // grouped siblings.
            bookingBatchId: isSeparate ? undefined : result.groupBatchId,
              policySnapshot: result.policySnapshot,
            // Only ever set on a separately-scheduled item — the group
            // picker can't produce a by-request time.
            emergencyRequest,
          });
        });

        setShowMultiBookingSheet(false);
        // Only clear the selection/exit select mode once the booking has
        // actually gone through — a cancelled sheet leaves both untouched
        // (see handleBookSelected).
        setSelectedServiceIds(new Set());
        setSelectMode(false);
        setAddOnsBySelectedService({});
        // Match the single-service path: show the toast and let the user
        // tap "View Cart" (handleViewCart) themselves rather than
        // auto-navigating away after a timeout.
        const requestCount = result.items.filter(i => i.emergencyRequest).length;
        showSuccessMessageWithAnimation(
          "Added to cart",
          `${result.items.length} services scheduled and added to your cart.`,
          "cart",
          {
            service: `${result.items.length} services`,
            addOnCount: result.items.reduce((n, i) => n + i.selectedAddOns.length, 0),
            total: `£${result.items
              .reduce(
                (sum, i) =>
                  sum + i.service.price + i.selectedAddOns.reduce((n, a) => n + a.price, 0),
                0,
              )
              .toFixed(2)}`,
            // Any one of them being a request is what the client needs to
            // know — the cart card names which.
            ...(requestCount > 0 ? { isRequest: true } : {}),
          },
        );
      } catch (error) {
        logger.error("Error adding multi-booking to cart:", error);
        Alert.alert(tr('common.error'), tr('discover.profile.addServicesFailed'));
      }
    },
    [provider, providerDbId, addToCart, showSuccessMessageWithAnimation],
  );

  const handleViewCart = useCallback(() => {
    try {
      hideSuccessMessage();
      logger.log("Navigating to cart tab");

      const parent = navigation.getParent();
      if (parent) {
        parent.navigate("Cart", { screen: "CartMain" }); // Navigate to Cart tab and CartMain screen
      }
    } catch (error) {
      logger.error("Cart navigation error:", error);
      Alert.alert(tr('common.somethingWentWrong'), tr('discover.profile.cartNavFailed'));
    }
  }, [hideSuccessMessage, navigation]);

  // reviews is now state — seeded with defaults above, overwritten by Supabase fetch in useEffect

  const notificationMessage = useMemo(() => {
    // No hardcoded line breaks: a forced second line can't shrink to fit, so a
    // long provider name pushed the text past the toast's edge and got clipped.
    // Let it wrap to whatever width the toast actually has.
    if (notificationMessageType === "bell") {
      const fullName = provider?.providerName ?? "this provider";
      // Name what the client actually signed up to receive. "Notifications
      // enabled" says nothing about WHEN anything arrives — for a provider
      // who drops their diary on a fixed day, that day IS the notification.
      const releaseDay = provider?.scheduleReleaseDay;
      if (!isNotificationsEnabled) {
        return `You'll no longer be notified about ${fullName}`;
      }
      // The bell is the one switch for this provider's updates: space opening
      // up after they're fully booked (process_follow_openings_alerts), their
      // offers and announcements, and — with a release day — each new month.
      return releaseDay != null
        ? `You'll hear when ${fullName} opens a new month on the ${ordinalSuffix(releaseDay)} at ${releaseTimeLabel(provider?.scheduleReleaseTime)}, when space opens up, and about their announcements and offers`
        : `Stay updated — you'll hear when ${fullName} has space open up, and about their announcements and offers`;
    } else {
      return providerIsBookmarked
        ? `Added to Your Providers`
        : `Removed from Your Providers`;
    }
  }, [
    notificationMessageType,
    isNotificationsEnabled,
    providerIsBookmarked,
    provider?.providerName,
    provider?.scheduleReleaseDay,
    provider?.scheduleReleaseTime,
  ]);

  // ── Keeping the page still while a sheet or pop-up opens ──
  // The hero, the page sheet and the price list are memoised, so they only
  // redraw when something they show changes. These are what they're handed:
  // steady callbacks here, and below the early returns (where hooks can't
  // go) the values rebuilt each render are kept through utils/keepIfUnchanged
  // whenever they come out the same.
  const toggleServiceExpanded = useCallback((serviceId: string | number) =>
    setExpandedServices((prev) => {
      const next = new Set(prev);
      if (next.has(serviceId)) {
        next.delete(serviceId);
      } else {
        next.add(serviceId);
      }
      return next;
    }), []);
  const openWaitlistJoin = useCallback((service: ServiceData) => {
    setWaitlistNotes("");
    setWaitlistModal({ visible: true, service });
  }, []);
  const openAllServices = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setShowAllServicesModal(true);
  }, []);
  const openPolicyImage = useCallback(() => setShowPolicyImage(true), []);
  const categoryNamesRef = useRef<string[] | null>(null);
  const inlineServicesListRef = useRef<ServiceData[] | null>(null);
  const inlineShowAllRef = useRef<{ count: number; onPress: () => void } | null>(null);
  const inlineServicesPropsRef = useRef<ProviderPageServicesProps | null>(null);
  const renderInlineServicesRef = useRef<{ source: ProviderPageServicesProps; value: () => React.ReactElement } | null>(null);

  // Branding → Layout: the intro that plays the first time a client opens
  // this page in a visit, and how the sections below arrive as they scroll.
  const { intro: pageIntroKey, reveal: pageRevealKey } = parseThemeKey(provider?.profileTheme);
  const introPhotos = useMemo(
    () => (portfolioLoading ? null : workPortfolio.map(item => item.image_url)),
    [portfolioLoading, workPortfolio],
  );
  const pageIntro = usePageIntro({
    providerId: provider?.id ?? null,
    intro: pageIntroKey,
    reveal: pageRevealKey,
    photos: introPhotos,
  });
  const revealContext = useMemo<PageRevealContextValue | null>(
    () => (pageIntro.revealsMove && pageRevealKey !== "still"
      ? { scrollY: revealScrollY, enabled: pageIntro.revealEnabled, viewportHeight: screenHeight, kind: pageRevealKey }
      : null),
    [pageIntro.revealsMove, pageIntro.revealEnabled, pageRevealKey, revealScrollY, screenHeight],
  );

  if (loading || !provider) {
    // Unclaimed row — render the minimal read-only card instead of the
    // full booking profile. Checked before "not found" since this is the
    // one case where !provider is expected, not an error.
    if (!loading && unclaimedProvider) {
      return (
        <>
        <UnclaimedProviderView
          provider={unclaimedProvider}
          currentUserId={listingViewerId}
          canAskDidYouBook={listingCanSave}
          onOpenPageThenAsk={openListingPageThenAsk}
          onClaim={() => {
            // ClaimProvider is a root-stack screen, several levels above
            // wherever this tab screen sits — navigating via the root ref
            // (rather than this screen's own `navigation`, whose parent
            // chain doesn't reliably reach the root stack from every tab)
            // is the same pattern notificationTapHandler.ts uses to jump to
            // a screen outside the current tab.
            if (navigationRef.isReady()) {
              (navigationRef as any).navigate("ClaimProvider", {
                providerId: unclaimedProvider.id,
              });
            }
          }}
        />
        {/* The same "Did you book?" sheet and dialogs as a link-only
            provider's profile. */}
        {listingCanSave && (
          <DidYouBookSheet
            key={didYouBookKey}
            visible={didYouBookVisible}
            providerName={unclaimedProvider.displayName}
            logoUrl={unclaimedProvider.logoUrl}
            services={listingDidYouBookServices(unclaimedProvider.customServiceType, unclaimedProvider.serviceCategory)}
            accentColor={appPalette.accent}
            tokens={{
              text: appPalette.text,
              sub: appPalette.sub,
              border: appPalette.border,
              surface: appPalette.surface,
              bg: appPalette.bg,
            }}
            onSubmit={handleDidYouBookSubmit}
            onClose={() => setDidYouBookVisible(false)}
          />
        )}
        <DialogHost />
        </>
      );
    }
    // Show skeleton while loading, error text only when not found
    if (!loading && !provider) {
      return (
        <View style={[styles.loading, { backgroundColor: OP.bg }]}>
          <Text style={{ color: pageInk.sub, fontFamily: "Jura-VariableFont_wght" }}>
            {loadFailed
              ? tr('discover.profile.loadFailed')
              : tr('discover.profile.notFound')}
          </Text>
        </View>
      );
    }
    return <ProviderProfileSkeleton />;
  }

  // Categories belonging to the type currently selected in the switch. Falls
  // back to the flat all-types map for a provider whose services predate
  // service_category entirely.
  const categoriesForType =
    provider.categoriesByType[selectedServiceType] ?? provider.categories;
  const categoryNamesForType = keepIfSameItems(categoryNamesRef, Object.keys(categoriesForType));
  const selectedCategoryServices = categoriesForType[selectedCategory] ?? [];
  const visibleServices = selectedCategoryServices.slice(
    0,
    SERVICES_COLLAPSED_LIMIT,
  );

  // Image viewer content, shared between the standalone top-level <Modal>
  // (used from the main profile page) and an internal overlay rendered
  // inside the "All Services" sheet's own <Modal> (used when a photo is
  // tapped from in there). Never both at once — see the two render sites.
  const renderImageViewerOverlay = () => (
    <View style={styles.imageModalOverlay}>
      <TouchableOpacity
        style={[StyleSheet.absoluteFill, { zIndex: 0 }]}
        activeOpacity={1}
        onPress={closeImageViewer}
      />
      {serviceImageModal.images.length > 0 && (
        <FlatList
          key={serviceImageModal.key}
          data={serviceImageModal.images}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          initialScrollIndex={serviceImageModal.currentIndex}
          getItemLayout={(_, index) => ({
            length: screenWidth,
            offset: screenWidth * index,
            index,
          })}
          keyExtractor={(_, i) => `modal-img-${i}`}
          renderItem={({ item }) => (
            <Image
              source={item}
              style={{ width: screenWidth, height: screenHeight * 0.85 }}
              contentFit="contain"
              transition={0}
            />
          )}
          style={{ width: screenWidth, flexGrow: 0, zIndex: 1 }}
        />
      )}
      <TouchableOpacity style={styles.imageModalClose} onPress={closeImageViewer}>
        <Text style={{ color: "#fff", fontSize: 18, fontWeight: "700" }}>✕</Text>
      </TouchableOpacity>
    </View>
  );


  // Category tabs + service cards — shared by the capped inline list and the
  // fullscreen "Show all" sheet, so the two never drift out of sync. Pass
  // `onShowAll` to get the trailing expand button (inline view); pass null
  // for the sheet, which already shows everything. `runAction` is how the
  // sheet closes itself before Book or Waitlist opens their own modal.
  const serviceBlockProps = (
    services: ServiceData[],
    showAll: ProviderPageServicesProps["showAll"],
    runAction?: (action: () => void) => void,
  ): ProviderPageServicesProps => ({
    provider,
    palette,
    services,
    showAll,
    runAction,
    selectedServiceType,
    serviceCountsByType,
    onSelectServiceType: setSelectedServiceType,
    categoryNames: categoryNamesForType,
    selectedCategory,
    onSelectCategory: setSelectedCategory,
    listWidth: serviceTileGridWidth,
    onListWidth: setServiceTileGridWidth,
    expandedServiceIds: expandedServices,
    onToggleExpanded: toggleServiceExpanded,
    onOpenImages: openImageViewer,
    canBook: showBookButtons,
    onlineBookingPending: provider && !asOwnPreview ? !onlineBookingOpen : false,
    bookDisplayOnly: asOwnPreview,
    takingBookings,
    serviceFullyBooked,
    serviceNearTermAvailability,
    onBook: handleBook,
    selectMode,
    onToggleSelectMode: toggleSelectMode,
    selectedServiceIds,
    addOnsBySelectedService,
    onToggleServiceSelected: toggleServiceSelected,
    onEditAddOns: setAddOnPickerService,
    waitlistPlaces: userWaitlistMap,
    onOpenHeldPlace: openWaitlistTicket,
    onOpenWaitlistPlace: openWaitlistTicket,
    onJoinWaitlist: openWaitlistJoin,
  });
  const showAllFor = (onShowAll: (() => void) | null): ProviderPageServicesProps["showAll"] =>
    onShowAll && selectedCategoryServices.length > SERVICES_COLLAPSED_LIMIT
      ? { count: selectedCategoryServices.length, onPress: onShowAll }
      : null;
  const renderServiceCategoryBlock = (
    services: ServiceData[],
    onShowAll: (() => void) | null,
    runAction?: (action: () => void) => void,
  ) => <ProviderPageServices {...serviceBlockProps(services, showAllFor(onShowAll), runAction)} />;
  // A pinned Book bar uses the square buttons too, on a style that has both.
  const squareButtons = pageStyle.buttonShape === "square";

  // The price list as it sits on the page; "See all" opens the full sheet.
  // The pinned bar takes turns through their services, the cheapest first,
  // by name, price and length as the menu shows them. No business name
  // (user, 2026-11-23: "shouldn't have business name, and should interchange
  // with the service recommendations").
  const pinnedBarLines: PinnedBarLine[] = pageStyle.pinnedBookBar
    ? pinnedBarServices(Object.values(provider.categories).flat()).map(service => ({
        key: service.dbId || String(service.id),
        name: service.name,
        detail: service.duration ? `£${service.price} · ${service.duration}` : `£${service.price}`,
      }))
    : [];

  // The price list on the page, kept the same between renders while nothing
  // in it changed, so ProviderPageSheet (which draws it) can skip too.
  const inlineShowAll = showAllFor(openAllServices);
  const inlineServicesProps = keepIfShallowEqual(
    inlineServicesPropsRef,
    {
      ...serviceBlockProps(
        keepIfSameItems(inlineServicesListRef, visibleServices),
        inlineShowAll ? keepIfShallowEqual(inlineShowAllRef, inlineShowAll) : null,
      ),
    },
  );
  const renderInlineServices = keepWhileSource(
    renderInlineServicesRef,
    inlineServicesProps,
    props => () => <ProviderPageServices {...props} />,
  );

  return (
    <SafeAreaProvider>
    <WindowControlsInsetProvider>
      <ThemedBackground>
        {/* Hero photo/gradient — full-bleed backdrop; the rounded sheet below overlaps
            up onto its lower edge for a seamless card-over-photo transition.
            Always rendered so the app's themed background never shows through. */}
        {provider.backgroundImage ? (
          <>
            <Image
              source={{ uri: provider.backgroundImage }}
              style={[styles.heroImage, { opacity: 0.88 }]}
              contentFit="cover"
              transition={0}
            />
            <LinearGradient
              colors={["rgba(0,0,0,0.38)", "rgba(0,0,0,0.18)", "transparent"]}
              locations={[0, 0.35, 0.62]}
              style={styles.heroImage}
            />
          </>
        ) : (
          <ProfileHeroBackdrop
            colors={provider.hasCustomGradient ? provider.gradient : [baseTheme.hero, baseTheme.bg]}
            finish={parseThemeKey(provider.profileTheme).finish}
            motion={parseThemeKey(provider.profileTheme).motion}
            frontMotionDrawnSeparately
            barePage={!!pageStyle.barePage}
            ground={sheetTop}
            contentArea={baseTheme.bg}
            style={styles.heroImage}
          />
        )}
        {/* Sheer: the black veil over the whole backdrop, behind the hero and
            the see-through content sheet alike. */}
        {veilTheme ? <VeilBackdrop style={styles.heroImage} /> : null}
        {/* Velvet: a curtain of soft light down the whole page. */}
        {/* Typeset and Serenade: no content area; the background colour fills the page. */}
        {/* Haze: their photo blurred into soft colour behind the whole page. */}
        {pageStyle.hazePage ? (
          <HazeBackdrop uri={heroPhotoUris[0] ?? provider.backgroundImage} colour={OP.bg} accent={adaptiveAccentColor} style={styles.heroImage} />
        ) : pageStyle.barePage ? <BarePageWash colour={OP.bg} overPhoto={!!provider.backgroundImage && pageStyle.key !== "serenade"} style={styles.heroImage} /> : null}
        {pageStyle.curtainPage ? <VelvetCurtain heroColour={pageStyle.barePage ? OP.bg : provider.hasCustomGradient ? provider.gradient[0] ?? baseTheme.hero : baseTheme.hero} style={styles.heroImage} /> : null}
        {/* Spotlight: satin in the page colour down the whole page. */}
        {pageStyle.satinPage ? <SpotlightSatin colour={OP.bg} style={styles.heroImage} /> : null}

        {/* Driven by this provider's hero, not theme.statusBar: their profile
            theme never follows the viewer's dark mode, so reading the viewer's
            setting put dark, invisible icons over a black hero in light mode.
            handleScroll switches it to the header background's answer once
            that covers the safe area. The scrolled flag lives in
            ProfileStatusBar, not here -- a boolean in this screen's state
            re-renders the whole screen, which is the first-scroll freeze this
            screen already fixed. It used to be StatusBar.setBarStyle, which
            bypasses the component stack: React Native then didn't know the
            colour had changed, so it stuck after going back. */}
        <ProfileStatusBar
          heroIsDark={heroIsDark}
          headerIsDark={isDarkColor(OP.bg)}
          setScrolledRef={setStatusBarScrolledRef}
        />

        {/* Notification Alert */}
        <NotificationAlert
          isVisible={showNotification}
          message={notificationMessage}
          isBookmark={notificationMessageType === "bookmark"}
          onHide={() => setShowNotification(false)}
          slideAnimation={slideRightAnimation}
          isActive={notificationMessageType === "bookmark" ? providerIsBookmarked : isNotificationsEnabled}
        />

        {/* Success Message */}
        {successMessageData && (
          <SuccessMessage
            isVisible={showSuccessMessage}
            title={successMessageData.title}
            message={successMessageData.message}
            {...(successMessageData.details ? { details: successMessageData.details } : {})}
            type={successMessageData.type}
            onClose={hideSuccessMessage}
            onViewCart={
              successMessageData.type === "cart" ? handleViewCart : undefined
            }
            animation={successAnimation}
            adaptiveAccentColor={adaptiveAccentColor}
          />
        )}

        {/* Add-Ons Modal */}
        <BookingSheet
          isVisible={showBookingSheet}
          onClose={() => setShowBookingSheet(false)}
          mode="add"
          service={selectedService}
          // Only populated when this service came through select mode's
          // add-on popup (a select-mode selection of exactly one service
          // still routes here, not to MultiBookingSheet) — a normal direct
          // "Book" tap has nothing in this map, so `initial` is undefined.
          initial={bookingSheetInitial}
          onSubmit={(result) => selectedService && handleBookingSheetSubmit(selectedService, result)}
          adaptiveAccentColor={palette.bookingSheetAccent}
          backgroundColor={palette.bookingSheetColour}
          providerIdentifier={
            providerDbId ?? provider?.displayName ?? provider?.providerName ?? ""
          }
          providerDisplayName={provider?.displayName ?? provider?.providerName ?? ""}
          providerKey={provider?.providerName ?? ""}
          providerServiceCategory={provider?.providerService}
          bookingPolicies={provider?.bookingPolicies ?? null}
          showPolicyPagesCard={pageStyle.key !== "classic"}
        />

        {/* Multi-service booking modal — for services picked via "Select" mode */}
        <MultiBookingSheet
          isVisible={showMultiBookingSheet}
          onClose={() => setShowMultiBookingSheet(false)}
          services={multiBookingServices}
          initialAddOnsByService={addOnsBySelectedService}
          onSubmit={handleMultiBookingSheetSubmit}
          adaptiveAccentColor={palette.bookingSheetAccent}
          backgroundColor={palette.bookingSheetColour}
          providerIdentifier={
            providerDbId ?? provider?.displayName ?? provider?.providerName ?? ""
          }
          providerDisplayName={provider?.displayName ?? provider?.providerName ?? ""}
          bookingPolicies={provider?.bookingPolicies ?? null}
        />

        {/* Add-on popup — opens the instant a service with add-ons is
            checked in select mode (see toggleServiceSelected), not a step
            inside either booking sheet. */}
        <AddOnPickerModal
          visible={!!addOnPickerService}
          serviceName={addOnPickerService?.name ?? ""}
          addOns={addOnPickerService?.addOns ?? []}
          initialSelected={
            addOnPickerService ? addOnsBySelectedService[addOnPickerService.dbId] ?? [] : []
          }
          accentColor={adaptiveAccentColor}
          tokens={{ text: pageInk.text, sub: pageInk.sub, border: pageInk.border, surface: OP.surface, bg: OP.bg }}
          onDone={handleAddOnPickerDone}
        />

        {isLinkOnly && (
          <DidYouBookSheet
            key={didYouBookKey}
            visible={didYouBookVisible}
            providerName={provider.displayName}
            logoUrl={provider.providerLogo?.uri ?? null}
            logoFraming={provider.providerLogoFraming}
            services={provider.specialties}
            accentColor={adaptiveAccentColor}
            tokens={{ text: pageInk.text, sub: pageInk.sub, border: pageInk.border, surface: OP.surface, bg: OP.bg }}
            onSubmit={handleDidYouBookSubmit}
            onClose={() => setDidYouBookVisible(false)}
          />
        )}

        {/* App-styled confirm dialog (leave-with-selection prompt, etc.) —
            not the OS Alert. */}
        <DialogHost />
        {beforeYouBookSheet}

        {provider ? (
          <ProviderProfileQrSheet
            visible={qrSheetVisible}
            providerSlug={provider.id}
            providerName={provider.displayName}
            // Only live providers open here for clients (getProviderBySlug filters has_gone_live).
            isLive
            viewer={isOwnProvider ? "owner" : "visitor"}
            accentColor={adaptiveAccentColor}
            backgroundColor={OP.card}
            textColor={OP.text}
            subtextColor={OP.sub}
            borderColor={OP.border}
            onClose={() => setQrSheetVisible(false)}
          />
        ) : null}

        {/* Communication options — what "Get In Touch" opens on your own
            profile, where in-app chat isn't possible. Themed with this
            provider's own palette (OP) like every other surface here, rather
            than an OS Alert dropped on top of it. */}
        <ProviderContactSheet
          visible={contactSheetVisible}
          onClose={() => setContactSheetVisible(false)}
          title={tr('discover.profile.contactSheet.title')}
          subtitle={tr('discover.profile.contactSheet.sub')}
          emptyText={tr('discover.profile.contactSheet.empty')}
          options={contactOptions}
          // Read-only, like the Contact card rows behind it — this sheet only
          // ever renders on your own profile, so every option here would be a
          // message to yourself. The dialog is another native modal, so it
          // can't be presented in the same tick this one is dismissed — iOS
          // drops the second presentation and nothing appears. Wait for the
          // dismissal to finish first.
          onPick={(option) => {
            setContactSheetVisible(false);
            setTimeout(() => handleContactLink(option.url), 350);
          }}
          colors={{ surface: OP.card, card: OP.card, border: OP.border, text: OP.text, sub: OP.sub }}
        />

        {/* Reviews Modal */}
        <ProviderReviewsModal
          isVisible={showReviewsModal}
          onClose={() => setShowReviewsModal(false)}
          reviews={reviews}
          providerName={provider?.providerName ?? ""}
          adaptiveAccentColor={adaptiveAccentColor}
          providerGradient={provider?.gradient ?? OP.gradient}
          squareCards={squareCards}
          onReportReview={reportReview}
        />

        {/* Offers side panel */}
        <OffersSidePanel
          isVisible={showOffersModal}
          onClose={closeOffersPanel}
          slideAnim={offersPanelSlide}
          promotions={promotions}
          providerName={provider?.providerName ?? ""}
          adaptiveAccentColor={adaptiveAccentColor}
          themeTokens={OP}
          canBookProvider={canBookNow}
          onBookOffer={handleBookOffer}
        />

        {/* The provider's detailed policy document, scrollable when it's
            long — the same viewer the client's booking detail opens. */}
        <FullImageViewer
          uris={policyPages}
          visible={showPolicyImage}
          onClose={() => setShowPolicyImage(false)}
          label={tr('discover.profile.policyDocument')}
        />
        <PolicyStoryViewer
          urls={policyPages}
          edges={policyEdges}
          startIndex={policyStoryIndex}
          title={provider ? tr('discover.profile.policyTitle', { name: provider.displayName }) : tr('discover.profile.tab.policy')}
          onClose={() => setPolicyStoryIndex(null)}
          onZoom={() => {
            // One modal closes before the next opens: two at once can leave
            // the new one behind the old on Android.
            setPolicyStoryIndex(null);
            setTimeout(() => setShowPolicyImage(true), 300);
          }}
        />

        {/* A tap on the profile circle zooms the logo in over the page. */}
        <LogoZoomViewer
          uri={provider.providerLogo?.uri}
          framing={provider.providerLogoFraming}
          visible={showFullLogo}
          onClose={() => setShowFullLogo(false)}
          origin={logoOrigin}
          accessibilityName={provider.displayName}
        />

        {/* Fullscreen service image carousel modal — hidden whenever the "All
            Services" sheet is open, since that sheet renders this same
            content as an internal overlay instead (see renderImageViewerOverlay
            above). Never both, or we're back to two stacked native Modals. */}
        <Modal
          visible={serviceImageModal.visible && !showAllServicesModal}
          transparent statusBarTranslucent navigationBarTranslucent
          animationType="fade"
          onRequestClose={closeImageViewer}
        >
          {renderImageViewerOverlay()}
        </Modal>

        {/* All Services — fullscreen sheet. Replaces the old inline
            "un-collapse in place" behaviour, which just made the whole
            profile page one long continuous scroll for a big category. */}
        <Modal
          visible={showAllServicesModal}
          animationType="slide"
          presentationStyle="pageSheet"
          onRequestClose={() => setShowAllServicesModal(false)}
        >
          {/* Gated on showAllServicesModal (not just Modal's own `visible`) —
              RN's Modal doesn't unmount its children when hidden, so without
              this every service card (Book button, waitlist state, image
              carousels, all of it) would stay permanently double-mounted:
              once here and once in the inline capped list below. */}
          {showAllServicesModal && (
            <View style={[styles.modalBackground, { backgroundColor: OP.bg }]}>
              <SafeAreaView style={styles.modalSafeArea}>
                <View style={[styles.modalHeader, { borderBottomColor: pageInk.border }]}>
                  <View style={styles.modalHeaderContent}>
                    <View>
                      <Text style={[styles.modalTitle, { color: pageInk.text }]}>{tr('discover.profile.allServices')}</Text>
                      <Text style={[styles.modalSubtitle, { color: pageInk.sub }]}>
                        {selectedCategory} • {selectedCategoryServices.length}{" "}
                        service
                        {selectedCategoryServices.length === 1 ? "" : "s"}
                      </Text>
                    </View>
                    {/* Select mode toggles from the inline services header
                        below — one entry point, not a duplicate control
                        here too. selectMode is shared top-level state, so
                        checkboxes still show up in this sheet once it's on. */}
                    <TouchableOpacity
                      style={[
                        styles.modalCloseButton,
                        { backgroundColor: adaptiveAccentColor },
                      ]}
                      onPress={() => setShowAllServicesModal(false)}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.modalCloseText, { color: onAccentInk(adaptiveAccentColor).text }]}>✕</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <ScrollView
                  style={styles.modalContent}
                  showsVerticalScrollIndicator={false}
                  contentContainerStyle={styles.modalScrollContent}
                >
                  {renderServiceCategoryBlock(selectedCategoryServices, null, (action) => {
                    setShowAllServicesModal(false);
                    // Match the pageSheet slide animation. React Native cannot
                    // reliably present BookingSheet while this Modal is still
                    // being dismissed, and Android has no Modal.onDismiss hook.
                    setTimeout(action, 350);
                  })}
                </ScrollView>
                {canBookNow && selectMode && selectedServicesFlat.length > 0 && renderSelectionBar(16)}
              </SafeAreaView>

              {/* Image viewer as an internal overlay, not a second <Modal> —
                  tapping a photo in here shouldn't kick you back out to find
                  the service again just to see it. */}
              {serviceImageModal.visible && (
                <View style={StyleSheet.absoluteFill}>
                  {renderImageViewerOverlay()}
                </View>
              )}
            </View>
          )}
        </Modal>

        {/* Waitlist Join Modal — centered popup */}
        <Modal
          visible={waitlistModal.visible}
          transparent statusBarTranslucent navigationBarTranslucent
          animationType="fade"
          onRequestClose={closeWaitlistModal}
        >
          <KeyboardDismissView style={styles.waitlistPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={closeWaitlistModal}
            />
            <View
              style={[
                styles.waitlistPopupCard,
                { backgroundColor: OP.bg, borderColor: pageInk.border },
              ]}
            >
              {/* Header row */}
              <View style={styles.waitlistPopupHeader}>
                <View
                  style={[
                    styles.waitlistPopupIconWrap,
                    { backgroundColor: adaptiveAccentColor + "18" },
                  ]}
                >
                  <Ionicons
                    name="time-outline"
                    size={20}
                    color={sheetAccent}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.waitlistPopupTitle, { color: pageInk.text }]}>
                    {tr('discover.profile.joinWaitlist')}
                  </Text>
                  {waitlistModal.service && (
                    <Text
                      style={[
                        styles.waitlistPopupService,
                        { color: sheetAccent },
                      ]}
                      numberOfLines={1}
                    >
                      {waitlistModal.service.name}
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  onPress={closeWaitlistModal}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  activeOpacity={0.6}
                >
                  <Ionicons name="close" size={20} color={pageInk.sub} />
                </TouchableOpacity>
              </View>

              <Text style={[styles.waitlistPopupSub, { color: pageInk.sub }]}>
                If a slot that suits you is offered to you, it's held for {WAITLIST_HOLD_MINUTES} minutes to confirm and pay, deposit and fee included. If you don't pay in time, you come off the waitlist and can rejoin.
              </Text>

              {/* Availability toggle */}
              <Text style={[styles.waitlistPopupLabel, { color: pageInk.sub }]}>
                {tr('discover.home.availability')}
              </Text>
              <View
                style={[
                  styles.waitlistSegment,
                  { backgroundColor: OP.surface, borderColor: pageInk.border },
                ]}
              >
                <TouchableOpacity
                  style={[
                    styles.waitlistSegmentBtn,
                    waitlistDateMode === "anytime" && {
                      backgroundColor: adaptiveAccentColor,
                    },
                  ]}
                  onPress={() => setWaitlistDateMode("anytime")}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.waitlistSegmentText,
                      {
                        color: waitlistDateMode === "anytime" ? onAccentInk(adaptiveAccentColor).text : pageInk.sub,
                      },
                    ]}
                  >
                    {tr('discover.profile.anytime')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.waitlistSegmentBtn,
                    waitlistDateMode === "range" && {
                      backgroundColor: adaptiveAccentColor,
                    },
                  ]}
                  onPress={() => setWaitlistDateMode("range")}
                  activeOpacity={0.8}
                >
                  <Text
                    style={[
                      styles.waitlistSegmentText,
                      { color: waitlistDateMode === "range" ? onAccentInk(adaptiveAccentColor).text : pageInk.sub },
                    ]}
                  >
                    {tr('discover.profile.dateRange')}
                  </Text>
                </TouchableOpacity>
              </View>

              {/* Date range rows */}
              {waitlistDateMode === "range" && (
                <View
                  style={[styles.waitlistDateBlock, { borderColor: pageInk.border }]}
                >
                  <TouchableOpacity
                    style={[
                      styles.waitlistDateRow,
                      { borderBottomColor: pageInk.separator },
                    ]}
                    onPress={() => handleOpenDatePicker("from")}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={15}
                      color={pageInk.sub}
                    />
                    <Text style={[styles.waitlistDateLabel, { color: pageInk.sub }]}>
                      {tr('discover.profile.from')}
                    </Text>
                    <Text
                      style={[
                        styles.waitlistDateValue,
                        {
                          color: waitlistDateFrom ? pageInk.text : pageInk.sub,
                          opacity: waitlistDateFrom ? 1 : 0.5,
                        },
                      ]}
                    >
                      {waitlistDateFrom
                        ? waitlistDateFrom.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : tr('discover.profile.selectDate')}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={13}
                      color={pageInk.sub}
                      style={{ opacity: 0.4 }}
                    />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.waitlistDateRow}
                    onPress={() => handleOpenDatePicker("to")}
                    activeOpacity={0.7}
                  >
                    <Ionicons
                      name="calendar-outline"
                      size={15}
                      color={pageInk.sub}
                    />
                    <Text style={[styles.waitlistDateLabel, { color: pageInk.sub }]}>
                      {tr('discover.profile.to')}
                    </Text>
                    <Text
                      style={[
                        styles.waitlistDateValue,
                        {
                          color: waitlistDateTo ? pageInk.text : pageInk.sub,
                          opacity: waitlistDateTo ? 1 : 0.5,
                        },
                      ]}
                    >
                      {waitlistDateTo
                        ? waitlistDateTo.toLocaleDateString("en-GB", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })
                        : tr('discover.profile.selectDate')}
                    </Text>
                    <Ionicons
                      name="chevron-forward"
                      size={13}
                      color={pageInk.sub}
                      style={{ opacity: 0.4 }}
                    />
                  </TouchableOpacity>
                </View>
              )}

              {/* iOS inline date pickers — onChange only updates value, Done button closes */}
              {Platform.OS === "ios" &&
                showDatePickerFrom &&
                waitlistDateMode === "range" && (
                  <View>
                    <TouchableOpacity
                      style={[
                        styles.waitlistPickerDone,
                        { borderBottomColor: pageInk.border },
                      ]}
                      onPress={() => setShowDatePickerFrom(false)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.waitlistPickerDoneText,
                          { color: sheetAccent },
                        ]}
                      >
                        {tr('common.done')}
                      </Text>
                    </TouchableOpacity>
                    <DateTimePicker
                      value={waitlistDateFrom ?? new Date()}
                      mode="date"
                      display="spinner"
                      minimumDate={new Date()}
                      onChange={(_, date) => {
                        if (date) setWaitlistDateFrom(date);
                      }}
                      themeVariant={isDarkColor(OP.bg) ? "dark" : "light"}
                    />
                  </View>
                )}
              {Platform.OS === "ios" &&
                showDatePickerTo &&
                waitlistDateMode === "range" && (
                  <View>
                    <TouchableOpacity
                      style={[
                        styles.waitlistPickerDone,
                        { borderBottomColor: pageInk.border },
                      ]}
                      onPress={() => setShowDatePickerTo(false)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.waitlistPickerDoneText,
                          { color: sheetAccent },
                        ]}
                      >
                        {tr('common.done')}
                      </Text>
                    </TouchableOpacity>
                    <DateTimePicker
                      value={
                        waitlistDateTo ??
                        (waitlistDateFrom
                          ? new Date(waitlistDateFrom.getTime() + 7 * 86400000)
                          : new Date())
                      }
                      mode="date"
                      display="spinner"
                      minimumDate={waitlistDateFrom ?? new Date()}
                      onChange={(_, date) => {
                        if (date) setWaitlistDateTo(date);
                      }}
                      themeVariant={isDarkColor(OP.bg) ? "dark" : "light"}
                    />
                  </View>
                )}

              {/* Notes */}
              <Text
                style={[
                  styles.waitlistPopupLabel,
                  { color: pageInk.sub, marginTop: 16 },
                ]}
              >
                NOTES (OPTIONAL)
              </Text>
              <TextInput
                style={[
                  styles.waitlistNotesField,
                  {
                    color: pageInk.text,
                    backgroundColor: OP.surface,
                    borderColor: pageInk.border,
                  },
                ]}
                value={waitlistNotes}
                onChangeText={setWaitlistNotes}
                placeholder={tr('discover.profile.waitlistNotesPlaceholder')}
                placeholderTextColor={pageInk.sub}
                multiline
                maxLength={280}
                returnKeyType="done"
                onSubmitEditing={Keyboard.dismiss}
              />

              {waitlistError ? (
                <Text style={[styles.waitlistErrorText, { color: "#FF3B30" }]}>
                  {waitlistError}
                </Text>
              ) : waitlistDateMode === "range" && !waitlistDateFrom ? (
                // Join stays off until there's a first day to wait for.
                <Text style={[styles.waitlistErrorText, { color: pageInk.sub }]}>
                  {tr('discover.profile.pickFirstDay')}
                </Text>
              ) : null}

              {/* Action buttons */}
              <View style={styles.waitlistPopupActions}>
                <TouchableOpacity
                  style={[
                    styles.waitlistPopupCancelBtn,
                    { borderColor: pageInk.border },
                  ]}
                  onPress={closeWaitlistModal}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[styles.waitlistPopupCancelText, { color: pageInk.sub }]}
                  >
                    {tr('common.cancel')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.waitlistPopupConfirmBtn,
                    {
                      backgroundColor: adaptiveAccentColor,
                      opacity: waitlistJoining || (waitlistDateMode === "range" && !waitlistDateFrom) ? 0.5 : 1,
                    },
                  ]}
                  onPress={handleJoinWaitlist}
                  disabled={waitlistJoining || (waitlistDateMode === "range" && !waitlistDateFrom)}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.waitlistJoinConfirmText, { color: onAccentInk(adaptiveAccentColor).text }]}>
                    {waitlistJoining ? tr('discover.profile.joining') : tr('discover.profile.joinWaitlist')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardDismissView>
        </Modal>

        {/* The client's waitlist ticket, from their "2nd in line" chip: place
            in line, dates, Change dates and Leave. A held slot is paid for
            from Bookings, so its buttons hand over there (to the Cart from
            its ticket). Change dates opens on top, so the dates sheet is
            rendered inside the ticket's Modal. */}
        <WaitlistTicket
          place={ticketPlace}
          nowMs={ticketNow}
          busy={datesBusy || (!!ticketPlace && holdBusyId === ticketPlace.id)}
          service={ticketService}
          onClose={closeWaitlistTicket}
          onConfirmAndPay={confirmAndPayFromTicket}
          onPass={passFromTicket}
          onChangeDates={(place) => { setDatesError(null); setDatesSheetPlace(place); }}
          onLeave={leaveFromTicket}
          onHoldEnded={() => { setTicketNow(Date.now()); void loadWaitlistMap(); }}
        >
          <WaitlistDatesSheet
            place={datesSheetPlace}
            busy={datesBusy}
            error={datesError}
            onClose={() => setDatesSheetPlace(null)}
            onSave={(place, dates) => { void saveWaitlistDates(place, dates); }}
            onLeave={leaveFromTicket}
          />
        </WaitlistTicket>

        {/* Waitlist Leave Confirmation Modal */}
        <Modal
          visible={leaveConfirmEntry !== null}
          transparent statusBarTranslucent navigationBarTranslucent
          animationType="fade"
          onRequestClose={() => setLeaveConfirmEntry(null)}
        >
          <View style={styles.waitlistPopupBackdrop}>
            <TouchableOpacity
              style={StyleSheet.absoluteFill}
              activeOpacity={1}
              onPress={() => setLeaveConfirmEntry(null)}
            />
            <View
              style={[
                styles.leavePopupCard,
                { backgroundColor: OP.bg, borderColor: pageInk.border },
              ]}
            >
              <View
                style={[
                  styles.leavePopupIconWrap,
                  { backgroundColor: "#FF950018" },
                ]}
              >
                <Ionicons name="exit-outline" size={22} color="#FF9500" />
              </View>
              <Text style={[styles.leavePopupTitle, { color: pageInk.text }]}>
                {tr('discover.profile.leaveTitle')}
              </Text>
              {leaveConfirmEntry && (
                <Text
                  style={[
                    styles.leavePopupService,
                    { color: sheetAccent },
                  ]}
                  numberOfLines={1}
                >
                  {leaveConfirmEntry.serviceName}
                </Text>
              )}
              <Text style={[styles.leavePopupBody, { color: pageInk.sub }]}>
                {tr('discover.profile.leaveBody')}
              </Text>
              <View style={styles.waitlistPopupActions}>
                <TouchableOpacity
                  style={[
                    styles.waitlistPopupCancelBtn,
                    { borderColor: pageInk.border },
                  ]}
                  onPress={() => setLeaveConfirmEntry(null)}
                  activeOpacity={0.7}
                >
                  <Text
                    style={[styles.waitlistPopupCancelText, { color: pageInk.sub }]}
                  >
                    {tr('discover.profile.keepSpot')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.leavePopupLeaveBtn}
                  onPress={handleConfirmLeave}
                  activeOpacity={0.8}
                >
                  <Text style={styles.leavePopupLeaveText}>{tr('discover.profile.leave')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Floating offers pull-out tab — fixed to right edge, slides in when deals are available */}
        {promotions.length > 0 && (
          <Animated.View
            style={[
              styles.offersFloatTab,
              { transform: [{ translateX: offersTabSlide }] },
            ]}
          >
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                openOffersPanel();
              }}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={
                  provider.hasCustomGradient
                    ? [
                        provider.gradient[0],
                        provider.gradient[1] ?? provider.gradient[0],
                      ]
                    : [adaptiveAccentColor, adaptiveAccentColor + "CC"]
                }
                start={{ x: 0, y: 0 }}
                end={{ x: 0, y: 1 }}
                style={styles.offersFloatTabGradient}
              >
                <Text style={styles.offersFloatCount}>{promotions.length}</Text>
                <Text style={styles.offersFloatLabel}>{tr('discover.offers.title')}</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        )}

        {/* Multi-select "N selected • Book" bar — floats above the
            scrollable content so it stays visible while the client keeps
            browsing other categories to add more. Not inside any
            SafeAreaView (it's a sibling of the one below, rendered before
            it), and this screen sits under IslandPillTabBar's floating pill
            — needs FLOATING_TAB_BAR_CLEARANCE or the pill covers it and
            "Book" becomes untappable. */}
        {canBookNow && selectMode && selectedServicesFlat.length > 0 && renderSelectionBar(FLOATING_TAB_BAR_CLEARANCE)}

        {/* Riviera's pinned bar: the name, the lowest price and Book, which
            jumps to Services and then goes. Not while selecting several (that
            bar takes this spot), and never for a link-only provider (no
            services here). */}
        {pageStyle.pinnedBookBar && !pinnedBookBarDismissed && showBookButtons && !provider.isLinkOnly && !selectMode && pinnedBarLines.length > 0 ? (
          <View style={[styles.pinnedBookBar, squareButtons && styles.pinnedBookBarSquare, { bottom: FLOATING_TAB_BAR_CLEARANCE, backgroundColor: OP.card, borderColor: OP.border }]}>
            <View style={styles.pinnedBookText}>
              <PinnedBarServiceText
                lines={pinnedBarLines}
                nameStyle={[styles.pinnedBookName, { color: OP.text }, bodyFont]}
                detailStyle={[styles.pinnedBookPrice, { color: OP.sub }, bodyFont]}
              />
            </View>
            <TouchableOpacity
              style={[styles.pinnedBookButton, squareButtons && styles.squareButton, { backgroundColor: adaptiveAccentColor }]}
              onPress={pressPinnedBook}
              disabled={asOwnPreview}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={tr('discover.profile.bookWithA11y', { name: provider.displayName })}
            >
              <Text style={[styles.pinnedBookButtonText, squareButtons && styles.squareButtonText, { color: onAccentInk(adaptiveAccentColor).text }]}>{tr('beautyProfile.hello.book')}</Text>
            </TouchableOpacity>
            {/* Close it without going to Services (user, 2026-11-22). */}
            <TouchableOpacity
              style={styles.pinnedBookClose}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setPinnedBookBarDismissed(true);
              }}
              disabled={asOwnPreview}
              activeOpacity={0.6}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={tr('common.close')}
            >
              <Ionicons name="close" size={18} color={OP.sub} />
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Join nudge — a link-only provider can't be booked here, so this
            never shares the spot with the selection bar above. */}
        {isLinkOnly && viewerChecked && currentUserId && !isOwnProvider && !joinNudgeDismissed && (
          <JoinNudgeBar
            bottom={FLOATING_TAB_BAR_CLEARANCE}
            businessName={provider.displayName}
            sent={joinNudgeSent}
            pending={joinNudgePending}
            onNudge={() => { void handleJoinNudge(); }}
            onDismiss={() => setJoinNudgeDismissed(true)}
          />
        )}

        {/* No bottom edge inset — the pink sheet must run under the home indicator */}
        {/* While an intro plays the page waits under it, then settles in. */}
        <Reanimated.View style={[styles.safeArea, pageIntro.contentStyle]}>
        <PageRevealContext.Provider value={revealContext}>
        <SafeAreaView style={styles.safeArea} edges={[]}>
          <ScrollView
            ref={scrollRef}
            style={styles.content}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.scrollContent}
            scrollEventThrottle={16}
            onScroll={handleScroll}
            // Touching the page closes Recommend's menu and bubble.
            onTouchStart={recommend.dismissFloating}
            nestedScrollEnabled={true}
          >
            {/* A page with no content area: the moving background over the
                page's own colour, which hid it, and behind the top. */}
            {provider.backgroundImage ? null : (
              <ProfileHeroPageMotion
                colors={provider.hasCustomGradient ? provider.gradient : [baseTheme.hero, baseTheme.bg]}
                motion={parseThemeKey(provider.profileTheme).motion}
                ground={sheetTop}
                barePage={!!pageStyle.barePage}
                pageColour={OP.bg}
              />
            )}
            {/* Logo + profile info — floats directly over the hero photo/gradient */}
            <ProviderPageHero
              provider={provider}
              palette={palette}
              heroPhotoUris={heroPhotoUris}
              heroPhotoCaptions={heroPhotoCaptions}
              heroPhotoFrames={heroPhotoFrames}
              isLinkOnly={isLinkOnly}
              takingBookings={takingBookings}
              headerBottom={headerBottom}
              recommendHeart={recommendHeart}
              bell={heroBell}
              aboutCardRef={aboutCardRef}
              onOpenHeroPhoto={openHeroPhoto}
              onOpenLogo={openFullLogo}
              onBookNow={jumpToServices}
              jumpTargets={jumpTargets}
              onScrollToSection={scrollToSection}
              onToggleBell={handleNotificationToggle}
              onAboutCollapse={handleAboutCollapse}
              onGetInTouch={handleGetInTouch}
              onOpenLinkOnlyBooking={openLinkOnlyBooking}
              onRecordStat={recordStat}
            />
            {/* The butterfly flies over the top rather than behind it, so the
                logo or the name can't hide it, and under the back, bookmark
                and share buttons rather than behind them. The cartoons that
                sit on the edge go in front too, so the top's own blocks
                can't cover them. */}
            {provider.backgroundImage ? null : (
              <ProfileHeroFrontMotion
                colors={provider.hasCustomGradient ? provider.gradient : [baseTheme.hero, baseTheme.bg]}
                motion={parseThemeKey(provider.profileTheme).motion}
                ground={sheetTop}
                below={headerBottom}
                pageColour={pageStyle.barePage ? OP.bg : undefined}
              />
            )}
            <ProviderPageSheet
              provider={provider}
              palette={palette}
              isLinkOnly={isLinkOnly}
              takingBookings={takingBookings}
              closureReason={closureReason}
              minHeight={screenHeight}
              renderServices={renderInlineServices}
              additionalInfo={additionalInfo}
              contactDetails={contactDetails}
              reviews={reviews}
              reviewsLoading={reviewsLoading}
              openingHours={openingHours}
              openingHoursLoading={openingHoursLoading}
              workPortfolio={workPortfolio}
              venuePortfolio={venuePortfolio}
              portfolioLoading={portfolioLoading}
              portfolioError={portfolioError}
              onRetryPortfolio={reloadPortfolio}
              policyPages={policyPages}
              policyEdges={policyEdges}
              jumpTargets={jumpTargets}
              aboutCardRef={aboutCardRef}
              policiesSectionRef={policiesSectionRef}
              servicesSectionRef={servicesSectionRef}
              reviewsSectionRef={reviewsSectionRef}
              policyPagesRef={policyPagesRef}
              onScrollToSection={scrollToSection}
              onAboutCollapse={handleAboutCollapse}
              onOpenPolicyStory={setPolicyStoryIndex}
              onOpenPolicyImage={openPolicyImage}
              onOpenReviews={handleOpenReviews}
              onContactLink={handleContactLink}
              onPublicContactLink={handlePublicContactLink}
              onGetInTouch={handleGetInTouch}
              onOpenImage={openImageViewer}
              onBookLook={handleBookLook}
              onPickCategory={handlePickCategory}
              onTopMeasured={provider.backgroundImage ? undefined : handleSheetTop}
            />
          </ScrollView>
        </SafeAreaView>
        </PageRevealContext.Provider>
        </Reanimated.View>

        {/* Last, so the bar, bubble and menu sit over the page. */}
        <ProviderRecommendLayer
          {...recommend.layer}
          bottomOffset={FLOATING_TAB_BAR_CLEARANCE}
          theme={recommendBadgeTheme}
        />

        {pageIntro.overlay ? (
          <PageIntroOverlay
            intro={pageIntro.overlay.intro}
            status={pageIntro.overlay.status}
            photos={pageIntro.overlay.photos}
            name={provider.displayName}
            fontFamily={resolveProviderFontFamily(provider.brandFont)}
            colours={{
              hero: (provider.hasCustomGradient ? provider.gradient[0] : undefined) ?? baseTheme.hero,
              sheet: OP.bg,
              nameWindow: nameWindowScreen(OP.bg, pageInk.text, !!pageStyle.barePage),
              accent: adaptiveAccentColor,
            }}
            focusY={screenHeight * 0.32}
            onClearing={pageIntro.onClearing}
            onDone={pageIntro.onDone}
          />
        ) : null}
      </ThemedBackground>
    </WindowControlsInsetProvider>
    </SafeAreaProvider>
  );
};


const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  heroImage: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  safeArea: {
    flex: 1,
  },

  // Navigation Header Styles - Seamless Transition
  headerBackgroundContainer: {
    flex: 1,
    overflow: "hidden",
  },
  navHeaderBackground: {
    flex: 1,
    // Extend to create seamless transition from status bar
    marginTop: -60, // Back to original value
    paddingTop: 60, // Back to original value
    opacity: 1, // Full opacity for seamless blend
  },
  navHeaderActions: {
    flexDirection: "row",
    gap: 15,
    marginRight: 15,
  },
  headerActionButton: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.25)",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
  },
  headerActionButtonActive: {
    backgroundColor: "rgba(255,255,255,0.4)",
    borderColor: "rgba(255,255,255,0.5)",
    shadowColor: "rgba(0,0,0,0.15)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },

  // Content Styles
  content: {
    flex: 1,
  },
  scrollContent: {
    // No padding here — the sheet itself carries the bottom padding so its pink
    // backdrop extends all the way down instead of exposing the screen behind it.
  },
  heroInfoWrap: {
    paddingTop: 100, // clears the status bar / back button over the hero photo
  },
  // The loading skeleton's logo slot: the same box ProfileHero's HeroLogo draws in.
  logoContainer: {
    alignItems: "center",
    marginBottom: 20,
    marginTop: 0,
  },
  logoWrapper: {
    position: "relative",
    width: 148,
    height: 148,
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
  skeletonShell: {
    flex: 1,
    overflow: "hidden",
  },
  // Each bone sits inside the same line box as the text it stands in for, so
  // the hero is the same height before and after the data arrives.
  skeletonLogo: {
    borderRadius: 74,
  },
  skeletonName: {
    width: 210,
    height: 28,
    marginVertical: 6,
    borderRadius: 9,
  },
  skeletonMeta: {
    width: 170,
    height: 10,
    marginVertical: 3,
    borderRadius: 5,
  },
  skeletonRating: {
    width: 96,
    height: 12,
    marginVertical: 2,
    borderRadius: 6,
  },
  skeletonSlots: {
    width: 190,
    height: 36,
    borderRadius: 20,
  },
  skeletonAboutTitle: {
    width: "44%",
    height: 14,
    marginBottom: 17,
    borderRadius: 7,
  },
  skeletonAboutLine: {
    height: 11,
    marginBottom: 9,
    borderRadius: 6,
  },
  skeletonAboutLineShort: {
    width: "62%",
    height: 11,
    marginBottom: 9,
    borderRadius: 6,
  },
  skeletonSectionTitleRow: {
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  skeletonSectionTitle: {
    width: 96,
    height: 18,
    borderRadius: 7,
  },
  skeletonCategoryRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 8,
  },
  skeletonCategory: {
    height: 38,
    borderRadius: 22,
  },
  skeletonServiceName: {
    width: "70%",
    height: 12,
    marginBottom: 9,
    borderRadius: 6,
  },
  skeletonServiceLine: {
    width: "95%",
    height: 10,
    marginBottom: 9,
    borderRadius: 5,
  },
  skeletonServiceDetail: {
    width: "45%",
    height: 10,
    borderRadius: 5,
  },
  skeletonBook: {
    width: 72,
    height: 34,
    borderRadius: 20,
  },
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  providerInfoCenter: {
    alignItems: "center",
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  providerNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 4,
  },
  providerHandle: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 14,
    textAlign: "center",
    opacity: 0.7,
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
  ratingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 3,
    marginBottom: 8,
  },
  infoTagRow: {
    flexDirection: "row",
    gap: 8,
    flexWrap: "wrap",
    justifyContent: "center",
    marginBottom: 14,
  },
  infoTagPill: {
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  infoTagText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  // Holds the availability pill and, beside it, the Instagram button.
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
  },
  // Riviera's pinned bar, over the foot of the page above the tab bar.
  pinnedBookBar: {
    position: "absolute",
    left: 16,
    right: 16,
    zIndex: 998,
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
  pinnedBookText: { flex: 1, minWidth: 0 },
  pinnedBookClose: { width: 30, height: 30, marginLeft: -4, alignItems: "center", justifyContent: "center" },
  pinnedBookBarSquare: { borderRadius: 6 },
  squareButton: { borderRadius: 2 },
  squareButtonText: { textTransform: "uppercase", letterSpacing: 1.4 },
  pinnedBookName: { fontFamily: "BakbakOne-Regular", fontSize: 14 },
  pinnedBookPrice: { fontSize: 12, marginTop: 2 },
  pinnedBookButton: { height: 46, paddingHorizontal: 24, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  pinnedBookButtonText: { fontFamily: "BakbakOne-Regular", fontSize: 14, color: "#FFFFFF" },
  providerNameLarge: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 28,
    color: "#000",
    marginBottom: 15,
    textAlign: "center",
    textShadowColor: "rgba(255,255,255,0.5)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 15,
  },
  stars: {
    flexDirection: "row",
    gap: 3,
  },
  ratingText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 16,
    color: "#000",
    fontWeight: "bold",
  },
  serviceTag: {
    borderRadius: 25,
    marginBottom: 15,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    shadowColor: "rgba(0,0,0,0.1)",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.2,
    shadowRadius: 6,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  serviceTagBlur: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
  },

  // Enhanced Slots Content with Inline Bell
  slotsContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },


  // Notification Alert Styles
  notificationAlert: {
    position: "absolute",
    top: 120,
    right: 12,
    zIndex: 1000,
    borderRadius: 20,
    overflow: "hidden",
    // Was 70% of the screen, which wasn't enough room for a real provider name
    // in either the enabled or the disabled message — the tail of the sentence
    // ran under the toast's clipped (overflow: hidden) edge.
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  notificationBlur: {
    paddingHorizontal: 16, // Reduced padding
    paddingVertical: 12, // Reduced padding
    position: "relative",
  },
  notificationGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  notificationContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10, // Reduced gap
    zIndex: 1,
  },
  notificationText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 14,
    flexShrink: 1,
    minWidth: 0,
    flexWrap: "wrap",
    // Let native font metrics size each line, including accessibility scaling.
    paddingVertical: 2,
    textAlign: "left",
  },

  serviceText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 14,
    color: "#000",
    fontWeight: "bold",
    letterSpacing: 0.5,
  },
  locationText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 16,
    color: "#000",
    marginBottom: 15,
    textAlign: "center",
    fontWeight: "bold",
    textShadowColor: "rgba(255,255,255,0.3)",
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 2,
  },

  slotsoutcard: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 28,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.4)",
    shadowColor: "rgba(0,0,0,0.1)",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },

  // Enhanced 3D Glass Effects
  cardShadow: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    height: 20,
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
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
  aboutCard: {
    padding: 22,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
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

  servicesSection: {
    marginBottom: 20,
  },
  categoryTabs: {
    marginBottom: 20,
    maxHeight: 60, // Increased to accommodate animation
    paddingHorizontal: 20,
  },

  categoryServicesContainer: {
    gap: 15,
    paddingHorizontal: 20,
  },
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
  // Every corner, not just borderRadius: the top highlight strips set their
  // own top-corner radii, which borderRadius: 0 alone doesn't override.
  squareCard: {
    borderRadius: 0,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  serviceItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 15,
  },
  serviceImageContainer: {
    position: "relative",
    width: 60,
    height: 60,
    borderRadius: 30,
    overflow: "hidden",
    marginRight: 15,
  },
  serviceImageOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    opacity: 0.3,
  },
  serviceInfo: {
    flex: 1,
    marginRight: 15,
  },
  imageModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    alignItems: "center",
  },
  imageModalClose: {
    position: "absolute",
    top: 60,
    right: 20,
    zIndex: 10,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "rgba(0,0,0,0.55)",
    alignItems: "center",
    justifyContent: "center",
  },
  imageModalFull: {
    width: "100%",
    height: "80%",
  },

  // Enhanced Action Buttons with Reflective Effects
  actionButtons: {
    flexDirection: "column",
    gap: 10, // Increased gap since there are only 2 buttons now
    minWidth: 90,
  },
  actionButtonBlur: {
    paddingVertical: 8,
    paddingHorizontal: 14,
    alignItems: "center",
    backgroundColor: "rgba(255,255,255,0.15)",
    position: "relative",
  },
  buttonReflection: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    height: "50%",
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
  },
  quickBookButton: {
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    shadowColor: "rgba(0,0,0,0.1)",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  quickBookButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    color: "#000",
    fontWeight: "600",
    opacity: 0.9,
    zIndex: 1,
  },

  // Communication-options sheet (Get In Touch on your own profile)

  policyRowDivider: {
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  // Floating circular button, bottom-right of the About/Policy card — opens
  // the provider's uploaded policy photo. Absolutely positioned so it stays
  // put regardless of which tab (About/Policy) is active, or whether the
  // tab switcher is even showing (a provider can have this image with no
  // structured policy fields at all, in which case it's the only way in).
  contactCard: {
    padding: 22,
    borderRadius: 26,
    marginBottom: 20,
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
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  contactRowLabel: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
    fontWeight: "800",
  },
  contactRowText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
    fontWeight: "700",
    flex: 1,
    textAlign: "right",
    paddingLeft: 16,
  },
  contactRowAction: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
    fontWeight: "800",
  },
  contactText: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 12,
    marginBottom: 8,
  },
  contactButton: {
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: "center",
    marginTop: 16,
    shadowColor: "#B87E92",
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  contactButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    letterSpacing: 0.6,
    color: "#fff",
  },

  modalContainer: { ...readableSheet,
    flex: 1,
    marginTop: 100, // Start modal below status bar
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    overflow: "hidden",
  },
  modalBackground: {
    flex: 1,
  },
  modalSafeArea: {
    flex: 1,
  },
  modalHeader: {
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.1)",
  },
  modalHeaderContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  modalTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 22,
    color: "#000",
    marginBottom: 4,
  },
  modalSubtitle: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 14,
    color: "rgba(0,0,0,0.85)",
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  modalCloseText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "bold",
  },
  modalContent: { ...readableDialog,
    flex: 1,
    paddingHorizontal: 20,
  },
  modalScrollContent: {
    paddingVertical: 20,
    paddingBottom: 40,
  },


  // Success Message Styles
  successOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "center",
    alignItems: "center",
    // The card's side gap lives here, not on the card. With the gap as the
    // card's own margin AND the overlay centring by alignItems, the card had
    // no width to be a percentage OF — so everything inside it that asked for
    // "100%" collapsed to its own content instead of filling the card.
    paddingHorizontal: 24,
    zIndex: 2000,
  },
  successContainer: {
    // Explicit width so the rows and the button pair inside have something
    // real to divide up; capped so it doesn't sprawl on a tablet.
    width: "100%",
    maxWidth: 380,
    borderRadius: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 15,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  successBlur: {
    paddingHorizontal: 22,
    paddingTop: 24,
    paddingBottom: 20,
    alignItems: "center",
    position: "relative",
  },
  successGradient: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  successIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 2,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 14,
  },
  successIconText: {
    fontSize: 20,
    fontWeight: "bold",
  },
  successDetails: { width: "100%", marginBottom: 22 },
  successService: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 16,
    textAlign: "center",
  },
  successAddOns: { fontSize: 12.5, textAlign: "center", marginTop: 3 },
  successRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    marginTop: 10,
  },
  successRowLabel: {
    fontSize: 10.5,
    fontWeight: "700",
    letterSpacing: 0.4,
    textTransform: "uppercase",
  },
  successRowValue: { flex: 1, fontSize: 14, fontWeight: "700", textAlign: "right" },
  successRequestNote: {
    color: "#FF9500",
    fontSize: 11.5,
    lineHeight: 16,
    fontWeight: "600",
    textAlign: "center",
    marginTop: 12,
  },
  // Colour for these comes from the theme at render time (see SuccessMessage).
  successTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 19,
    marginBottom: 16,
    textAlign: "center",
  },
  successMessage: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 16,
    textAlign: "center",
    lineHeight: 22,
    marginBottom: 25,
  },
  successButtons: {
    flexDirection: "row",
    gap: 10,
    width: "100%",
  },
  successCloseButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  successCloseText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    fontWeight: "bold",
  },
  successViewCartButton: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 6,
  },
  successViewCartText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    color: "#fff",
    fontWeight: "bold",
  },

  // ── Floating Offers Pull-Out Tab ────────────────────────────────────────────
  offersFloatTab: {
    position: "absolute",
    right: 0,
    top: 220,
    zIndex: 999, // always floats above the content sheet
    borderTopLeftRadius: 16,
    borderBottomLeftRadius: 16,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: -3, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 20,
  },
  offersFloatTabGradient: {
    paddingTop: 10,
    paddingBottom: 10,
    paddingLeft: 14,
    paddingRight: 10,
    alignItems: "center",
    minWidth: 54,
  },
  offersFloatCount: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 20,
    fontWeight: "800",
    color: "#fff",
    lineHeight: 22,
  },
  offersFloatLabel: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 8,
    color: "rgba(255,255,255,0.85)",
    letterSpacing: 1.2,
    marginTop: 2,
  },

  // ── Multi-select floating bar ───────────────────────────────────────────────
  selectionBar: {
    position: "absolute",
    left: 16,
    right: 16,
    // bottom set per call site (see renderSelectionBar) — the main-screen
    // instance needs to clear the floating pill tab bar, the modal instance
    // doesn't.
    zIndex: 999, // matches offersFloatTab — always floats above content
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 12,
    paddingHorizontal: 18,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 10,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  selectionBarText: {
    fontSize: 14,
    fontWeight: "600",
  },
  selectionBarButton: {
    borderRadius: 16,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  selectionBarButtonText: {
    color: "#fff",
    fontSize: 13,
    fontWeight: "700",
  },

  // ── Offers Side Panel ───────────────────────────────────────────────────────
  sidePanelBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.45)",
    zIndex: 300,
  },
  sidePanelContainer: {
    position: "absolute",
    top: 0,
    right: 0,
    bottom: 0,
    zIndex: 301,
    shadowColor: "#000",
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.25,
    shadowRadius: 16,
    elevation: 24,
  },

  waitlistRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  waitlistBadge: {
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  waitlistBadgeText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    letterSpacing: 0.3,
  },
  waitlistLeaveText: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 10,
    opacity: 0.6,
  },

  // Waitlist — centered popup modal
  waitlistPopupBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.52)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 22,
  },
  waitlistPopupCard: { ...readableDialog,
    width: "100%",
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 22,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.18,
    shadowRadius: 28,
    elevation: 12,
  },
  waitlistPopupHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  waitlistPopupIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  waitlistPopupTitle: { fontFamily: "BakbakOne-Regular", fontSize: 17 },
  waitlistPopupService: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 12,
    marginTop: 1,
  },
  waitlistPopupSub: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 13,
    marginBottom: 16,
    opacity: 0.7,
  },
  waitlistPopupLabel: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 8,
  },
  waitlistSegment: {
    flexDirection: "row",
    borderRadius: 12,
    borderWidth: 1,
    padding: 3,
    marginBottom: 14,
  },
  waitlistSegmentBtn: {
    flex: 1,
    borderRadius: 9,
    paddingVertical: 9,
    alignItems: "center",
  },
  waitlistSegmentText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  waitlistDateBlock: {
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 2,
    overflow: "hidden",
  },
  waitlistDateRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 13,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  waitlistDateLabel: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 11,
    width: 32,
    letterSpacing: 0.3,
  },
  waitlistDateValue: {
    flex: 1,
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 13,
  },
  waitlistPickerDone: {
    alignItems: "flex-end",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  waitlistPickerDoneText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 14,
    letterSpacing: 0.3,
  },
  waitlistNotesField: {
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 14,
    minHeight: 72,
    textAlignVertical: "top",
    marginBottom: 18,
  },
  waitlistErrorText: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 12,
    marginBottom: 10,
    textAlign: "center",
  },
  waitlistPopupActions: { flexDirection: "row", gap: 10 },
  waitlistPopupCancelBtn: {
    flex: 1,
    borderRadius: 14,
    borderWidth: 1,
    paddingVertical: 13,
    alignItems: "center",
  },
  waitlistPopupCancelText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  waitlistPopupConfirmBtn: {
    flex: 1.6,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
  },
  waitlistJoinConfirmText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    color: "#fff",
    letterSpacing: 0.4,
  },

  // Leave waitlist confirmation popup
  leavePopupCard: {
    width: "100%",
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 24,
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 24,
    elevation: 10,
  },
  leavePopupIconWrap: {
    width: 52,
    height: 52,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  leavePopupTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 20,
    letterSpacing: 0.2,
    marginBottom: 6,
    textAlign: "center",
  },
  leavePopupService: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    letterSpacing: 0.3,
    marginBottom: 10,
    textAlign: "center",
  },
  leavePopupBody: {
    fontFamily: "Jura-VariableFont_wght",
    fontWeight: "700",
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
    opacity: 0.75,
    marginBottom: 22,
    paddingHorizontal: 6,
  },
  leavePopupLeaveBtn: {
    flex: 1,
    borderRadius: 14,
    paddingVertical: 13,
    alignItems: "center",
    backgroundColor: "#FF3B30",
  },
  leavePopupLeaveText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    color: "#fff",
    letterSpacing: 0.4,
  },
});

export default ProviderProfileScreen;
