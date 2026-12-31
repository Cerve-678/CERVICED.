/**
 * My Services — where a provider manages their catalogue and their work.
 *
 * This screen has been two wrong things already. It started as a near-1:1
 * replica of the client-facing profile, which was redundant the moment you
 * notice InfoRegScreen's editor already has a real PREVIEW modal. It was then
 * a grid of status tiles — which read like a dashboard but wasn't one, because
 * every tile's tap landed in the same 7,254-line InfoReg document. A screen
 * whose only verb is "open the big form" has no reason to exist.
 *
 * So it manages things directly now. Services are listed by category and
 * edited in place: change a price, add a service, hide one that isn't on offer
 * this month — without reposting the whole profile. Portfolio photos are added
 * and removed here too. Those are the two things a provider touches weekly.
 *
 * The remaining links are links because their destinations are already real,
 * focused screens rather than sections of the big form: Schedule
 * (ProviderScheduleScreen), Policies (PoliciesScreen, in the Business Details
 * hub) and Branding (BrandingScreen).
 *
 * Two graphs show which services clients book, because that reports back on the
 * catalogue managed here. Revenue and the full detail are still
 * ProviderAnalyticsScreen's job.
 *
 * Status comes from the shared features/providers/goLiveStatus module, which
 * ProviderHomeScreen's setup card also uses. That sharing is the point: the
 * old "Profile Health 5/7" card scored a different, softer list with no
 * schedule item at all, so a provider could be told they were ready for
 * clients while the server was still refusing to publish them.
 */
import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Animated,
  NativeSyntheticEvent,
  NativeScrollEvent,
  type ViewInstance,
  useWindowDimensions,
} from 'react-native';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
// Gesture-handler's TouchableOpacity rather than react-native's, for the same
// reason NotificationsScreen uses it: react-native's runs its own touch
// responder, so a swipe that hasn't crossed the pan threshold yet can still
// land as a tap and open the editor.
import { TouchableOpacity as GestureTouchableOpacity } from 'react-native-gesture-handler';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../../components/SafeArea';
import { LinearGradient } from 'expo-linear-gradient';
import ProfileHeroBackdrop, { ProfileHeroFrontMotion } from '../../features/providers/ProfileHeroBackdrop';
import { useSheetTop } from '../../features/providers/page/useSheetTop';
import { LogoCircle } from '../../components/FramedLogo';
import { BlurView } from 'expo-blur';
import Svg, { Circle as SvgCircle } from 'react-native-svg';
import { useFocusEffect, useIsFocused } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  getCachedProviderData,
  loadProviderFromSupabase,
  providerRowToRegistrationData,
  uploadToStorage,
} from '../../services/providerRegistrationService';
import type { ProviderRegistrationData } from '../../services/providerRegistrationService';
import {
  addPortfolioItem,
  createMyService,
  deletePortfolioItem,
  refreshCachedProviderProfile,
  getMyProviderSaverCount,
  getMyProviderProfile,
  getMyServiceBookingRows,
  getProviderRecentBookings,
  getMyServiceCatalogue,
  getProviderPortfolio,
  getMyProviderTermsText,
  getProviderReviews,
  setMyServiceActive,
  updateMyService,
  type MyServiceDraft,
  getMyUnseenFullyBooked,
  markFullyBookedSeen,
  type UnseenFullyBooked,
  getProviderSpecialties,
} from '../../services/databaseService';
import FullyBookedCertificate from '../../features/providers/FullyBookedCertificate';
import type { DbPortfolioItem, DbService } from '../../types/database';
import { accentOnLightSurfaces, accentOnSheet, backgroundPhotoBlur, parseThemeKey, resolveProviderTheme, withAlpha, isDarkColor, blend, NEUTRAL_CARD, SHEET_BG } from '../../constants/providerThemes';
import { onAccentInk, readableInk } from '../../features/providers/ProfilePageStyle';
import { AvailabilityService } from '../../services/AvailabilityService';
import type { AvailabilitySummary } from '../../services/AvailabilityService';
import AvailabilityCard from '../../features/providers/AvailabilityCard';
import ProviderPayoutSummaryCard from '../../features/payments/ProviderPayoutSummaryCard';
import { mapDbBookingToConfirmed } from '../../services/bookingService';
import { useTodaySchedule } from '../../features/providers/useTodaySchedule';
import { bookingCardsLead } from '../../features/providers/todaySchedule';
import {
  TodayBookingCards,
  TodaySummaryCard,
  type TodayCardsPalette,
} from '../../features/providers/TodayScheduleCards';
import type { BookingWithAddOns } from '../../types/database';
import { ProviderProfileQrSheet } from '../../features/providers/ProviderProfileQrSheet';
import { STRIPE_CONNECT_PAYOUTS_ENABLED } from '../../constants/featureFlags';
import { ThemedBackground } from '../../components/ThemedBackground';
import { CoachMarkTour, type CoachMarkStep } from '../../components/CoachMarkTour';
import { TOUR_KEYS } from '../../utils/coachMarkTours';
import { resolveTourForUser, recordTourSeen } from '../../services/tourService';
import { myProfileTourSteps, type MyProfileTourKey } from '../../features/providers/myProfileTour';
import { useDarkTopArea } from '../../contexts/StatusBarTintContext';
import { logger } from '../../utils/logger';
import { toUserMessage } from '../../utils/userFacingError';
import ServiceBookingCharts from '../../features/providers/ServiceBookingCharts';
import { SERVICE_BOOKING_LOOKBACK_DAYS, summariseServiceBookings, type ServiceBookingSummary } from '../../features/providers/serviceBookingSummary';
import { buildPolicyDisplayRows } from '../../utils/policyDisplay';
import { formatDurationMinutes } from '../../utils/dateUtils';
import { toReleaseDay, toReleaseTime, type BookingHorizonSettings } from '../../utils/bookingHorizon';
import { describeReleaseQuickView } from '../../features/providers/releaseQuickView';
import { ManageScheduleRows } from '../../features/providers/ManageScheduleRows';
import { RecentBookingRow } from '../../features/providers/RecentBookingRow';
import { RECENT_ACTIVITY_PREVIEW } from '../../features/providers/recentBookingActivity';
import { useCalendarViewPreference } from '../../features/provider-bookings/calendarViewPreference';
import type { PackFormKind } from '../../features/info-packs/PackFormHint';
import ServiceEditorSheet, {
  EMPTY_SERVICE_VALUE,
  toEditorValue,
  type ServiceEditorPalette,
  type ServiceEditorValue,
} from '../../features/providers/ServiceEditorSheet';
import { descriptionProblem, hasNoTags, type DescriptionProblem } from '../../features/providers/serviceTags';
import {
  fetchGoLiveStatus,
  deriveAutomationsSet,
  goLiveCardLeads,
  type GoLiveStatus,
} from '../../features/providers/goLiveStatus';
import {
  buildSetupChecklist,
  buildSetupHeadline,
  deriveSetupExtras,
  firstMissingLine,
  type SetupExtras,
} from '../../features/providers/setupChecklist';
import { SetupProgressBar } from '../../features/providers/SetupProgressBar';
import { splitPortfolioByKind } from '../../features/providers/venuePhotos';
import { mapProviderReviews, type ProviderReviewItem } from '../../features/providers/reviewPresentation';
import { useReportReview } from '../../features/safety/useReportReview';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';


// Hero → content transition, inherited from the client-facing profile.
const SHEET_LIP_RADIUS = 36;

// Portfolio rail: portrait tiles, sized so a third one peeks past the card's
// right edge and the strip reads as scrollable without a scrollbar.
const PHOTO_GAP = 10;
const PHOTO_W = 108;
const PHOTO_H = 136;

// Half-width cards, two to a row, same padding.
const HALF_GAP = 12;
/** Half-width tile, measured per render rather than captured at module
 *  load, so the paired tiles still split the row after a rotation. */
const halfWidth = (screenWidth: number) => (screenWidth - 40 - HALF_GAP) / 2;

// Setup ring on the status card. Radius is inset by half the stroke so the
// band sits fully inside the SVG box rather than clipping at its edge.
const RING_SIZE = 118;
const RING_STROKE = 11;
const RING_RADIUS = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRC = 2 * Math.PI * RING_RADIUS;

/** Attention colours. Only the two "something's outstanding" tones are fixed:
 *  amber has to read as amber whatever accent a provider picks, same reasoning
 *  as AvailabilityCard's dots. A healthy profile is drawn in the provider's own
 *  accent instead of a success green — nothing on this screen is a traffic
 *  light, and the green read as an alert of its own. */
const TONE_COLOR = {
  blocked: '#FF9500',
  stalled: '#FF9500',
} as const;

/** The two halves of this screen: how the profile is doing, and the service
 *  catalogue itself. Everything service-related lives under 'services'. */
type ProfileTab = 'dashboard' | 'services';

const PROFILE_TABS: { key: ProfileTab; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
  { key: 'dashboard', get label() { return tr('providerProfile.myProfile.tab.dashboard'); }, icon: 'grid-outline' },
  { key: 'services', get label() { return tr('providerProfile.myProfile.tab.services'); }, icon: 'pricetags-outline' },
];

const MAX_REVIEW_PREVIEWS = 2;
// The Deposits & rules tile lists this many rules (deposit first, as
// buildPolicyDisplayRows orders them), then "+N more". The full list is one
// tap away in Policies.
const MAX_POLICY_PREVIEWS = 3;
const MAX_PORTFOLIO_TILES = 9;
// Enough to fill the rail's first view; the rest load with the lower cards.
const PORTFOLIO_FIRST_TILES = 3;
// The longest the lower cards wait on the first wave before loading anyway.
const LOWER_SECTIONS_MAX_WAIT_MS = 1500;

interface DashPalette {
  text: string;
  sub: string;
  border: string;
  sep: string;
  /** cardBg as it actually appears over the content sheet, flattened to an
   *  opaque colour. Swipeable rows need a solid fill (the Hide action sitting
   *  behind a translucent row would show through it), and this keeps them the
   *  same visible colour as every frosted card around them. */
  card: string;
  cardBg: string;
  blurTint: 'light' | 'dark';
  blurIntensity: number;
  highlight: [string, string];
  accent: string;
}

/** A full-width card: eyebrow, title, optional headline value, and whatever
 *  detail belongs underneath. Tappable as a whole when `onPress` is given. */
const DashCard = React.memo(function DashCard({
  palette,
  eyebrow,
  title,
  value,
  onPress,
  children,
}: {
  palette: DashPalette;
  eyebrow: string;
  title: string;
  value?: string | undefined;
  onPress?: (() => void) | undefined;
  children?: React.ReactNode;
}) {
  const handlePress = useCallback(() => {
    if (!onPress) return;
    Haptics.selectionAsync().catch(() => {});
    onPress();
  }, [onPress]);

  const body = (
    <BlurView
      intensity={palette.blurIntensity}
      tint={palette.blurTint}
      style={[
        styles.dashCard,
        { backgroundColor: palette.cardBg, borderColor: palette.border },
      ]}
    >
      <LinearGradient
        colors={palette.highlight}
        start={{ x: 0, y: 0 }}
        end={{ x: 0, y: 1 }}
        style={styles.cardHighlight}
      />
      <View style={styles.dashHeader}>
        <View style={styles.dashHeaderText}>
          <Text style={[styles.dashEyebrow, { color: palette.sub }]} numberOfLines={1}>
            {eyebrow}
          </Text>
          <Text
            style={[styles.dashTitle, { color: palette.text }]}
          >
            {title}
          </Text>
        </View>
        {value ? <Text style={[styles.dashValue, { color: palette.accent }]}>{value}</Text> : null}
        {onPress ? (
          <Ionicons name="chevron-forward" size={16} color={palette.sub} />
        ) : null}
      </View>
      {children}
    </BlurView>
  );

  if (!onPress) return <View style={styles.dashCardShadow}>{body}</View>;
  return (
    <View style={styles.dashCardShadow}>
      <TouchableOpacity activeOpacity={0.75} onPress={handlePress}>
        {body}
      </TouchableOpacity>
    </View>
  );
});

/** Nothing here yet — said as the consequence for clients, not as a scold. */
const DashEmpty = React.memo(function DashEmpty({
  palette,
  text,
}: {
  palette: DashPalette;
  text: string;
}) {
  return <Text style={[styles.dashEmpty, { color: palette.sub }]}>{text}</Text>;
});

/**
 * Shown on the first open on this device; after that the cached profile paints
 * straight away. It borrows the real page's layout styles so nothing jumps when
 * the data lands. The provider's theme is unknown here, so the top stays on the
 * app's background and only the sheet, always pale on the real page, is fixed.
 */
function ProviderProfileLoadingShell({ isDarkMode }: { isDarkMode: boolean }) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const pulse = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const animation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0, duration: 900, useNativeDriver: true }),
      ]),
    );
    animation.start();
    return () => animation.stop();
  }, [pulse]);

  const opacity = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1] });
  const heroBone = { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.14)' : 'rgba(126,102,103,0.18)' };
  const sheetBone = { backgroundColor: 'rgba(126,102,103,0.14)' };
  const tileWidth = { width: halfWidth(screenWidth) };

  return (
    <ThemedBackground>
      <SafeAreaView style={styles.container} edges={['top']}>
        <View
          style={styles.profileLoadingShell}
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={tr('providerProfile.myProfile.loadingA11y')}
        >
          <Animated.View style={[styles.profileHeader, { opacity }]}>
            <View style={styles.identityRow}>
              <View style={styles.identityText}>
                <View style={[styles.profileLoadingName, heroBone]} />
                <View style={[styles.profileLoadingHandle, heroBone]} />
              </View>
              <View style={[styles.avatar, styles.profileLoadingAvatar, heroBone]} />
            </View>
            <View style={styles.statRow}>
              {['services', 'photos', 'reviews'].map(stat => (
                <View key={stat} style={styles.stat}>
                  <View style={[styles.profileLoadingStatValue, heroBone]} />
                  <View style={[styles.profileLoadingStatLabel, heroBone]} />
                </View>
              ))}
            </View>
            <View style={styles.actionRow}>
              <View style={[styles.primaryAction, heroBone]} />
              {['schedule', 'branding', 'qr'].map(action => (
                <View key={action} style={[styles.circleAction, styles.profileLoadingCircle, heroBone]} />
              ))}
            </View>
          </Animated.View>

          <View style={[styles.contentSheet, { backgroundColor: SHEET_BG }]}>
            <View style={[styles.contentSheetClip, { minHeight: screenHeight, backgroundColor: SHEET_BG }]}>
              <Animated.View style={{ opacity }}>
                <View style={[styles.tabBar, styles.profileLoadingTabBar, sheetBone]}>
                  <View style={styles.profileLoadingTabSelected} />
                  <View style={styles.profileLoadingTab} />
                </View>

                <View style={[styles.profileLoadingLabel, sheetBone]} />
                <View style={[styles.dashCard, styles.profileLoadingCard]}>
                  <View style={[styles.profileLoadingCardTitle, sheetBone]} />
                  <View style={[styles.profileLoadingLine, sheetBone]} />
                  <View style={[styles.profileLoadingLineShort, sheetBone]} />
                </View>

                <View style={[styles.profileLoadingLabel, sheetBone]} />
                <View style={styles.halfRow}>
                  <View style={[styles.tintCard, styles.profileLoadingTile, sheetBone, tileWidth]} />
                  <View style={[styles.tintColumn, tileWidth]}>
                    <View style={[styles.tintCardShort, styles.profileLoadingTile, sheetBone]} />
                    <View style={[styles.tintCardShort, styles.profileLoadingTile, sheetBone]} />
                  </View>
                </View>
              </Animated.View>
            </View>
          </View>
        </View>
      </SafeAreaView>
    </ThemedBackground>
  );
}

const formatServicePrice = (service: DbService): string =>
  `£${service.price}${service.price_max ? `–£${service.price_max}` : ''}`;

type SwipeableHandle = SwipeableMethods;

/** Lets the screen keep one row swiped open at a time across every category,
 *  the way Mail does, without each card knowing about the others. */
interface RowSwipeRegistry {
  register: (id: string, ref: SwipeableHandle | null) => void;
  willOpen: (id: string) => void;
  closed: (id: string) => void;
}

/** One line of a category's price list. Tapping opens the editor. Hiding a
 *  live service is a swipe, since a price-list row has no spare room for a
 *  control, and the editor carries the same switch for anyone who never
 *  swipes. A hidden row isn't swipeable: it has its own "Show to clients"
 *  button, because bringing a service back is why anyone opens the fold. */
const ServiceRow = React.memo(function ServiceRow({
  service,
  palette,
  busy,
  onEdit,
  onToggleActive,
  swipe,
}: {
  service: DbService;
  palette: DashPalette;
  busy: boolean;
  onEdit: (service: DbService) => void;
  onToggleActive: (service: DbService) => void;
  swipe: RowSwipeRegistry;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // Put back for the provider and still without its real price and time: it
  // says what it needs where those two would be, since neither is true yet.
  const unfinished = service.needs_attention === true;
  const hidden = !service.is_active;
  const faded = hidden && !unfinished;
  const price = unfinished ? '' : formatServicePrice(service);
  const duration = unfinished ? '' : formatDurationMinutes(service.duration_minutes);
  const swipeRef = useRef<SwipeableHandle | null>(null);
  // Stable, so a re-render doesn't detach and re-register this row with the
  // screen's open-row registry.
  const attachSwipeable = useCallback(
    (ref: SwipeableHandle | null) => {
      swipeRef.current = ref;
      swipe.register(service.id, ref);
    },
    [swipe, service.id],
  );

  const row = (
    <GestureTouchableOpacity
      style={[styles.serviceRow, { backgroundColor: palette.card }]}
      activeOpacity={0.5}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        onEdit(service);
      }}
      accessibilityRole="button"
      accessibilityLabel={[service.name, price, duration, unfinished ? tr('providerSetup.recovered.cardNote') : '', hidden ? 'hidden from clients' : '']
        .filter(Boolean)
        .join(', ')}
      accessibilityHint={tr('providerProfile.myProfile.row.opensEditor')}
      accessibilityActions={hidden ? undefined : [{ name: 'hide', label: tr('providerProfile.myProfile.row.hideAction') }]}
      onAccessibilityAction={() => onToggleActive(service)}
    >
      <View style={[styles.serviceRowRule, { backgroundColor: palette.sep }]} />
      <View style={styles.serviceRowLine}>
        {unfinished ? (
          <View style={styles.serviceRowBadge}>
            <Text style={styles.serviceRowBadgeText}>!</Text>
          </View>
        ) : null}
        <Text style={[styles.serviceRowName, { color: faded ? palette.sub : palette.text }]}>
          {service.name}
        </Text>
        <View style={styles.serviceRowLeader}>
          <View style={[styles.serviceRowLeaderDots, { borderColor: palette.border }]} />
        </View>
        <Text style={[styles.serviceRowPrice, { color: faded ? palette.sub : palette.text }]}>
          {price}
        </Text>
      </View>
      <View style={styles.serviceRowMeta}>
        {duration ? (
          <Text style={[styles.serviceRowMetaText, { color: palette.sub }]}>{duration}</Text>
        ) : null}
        {service.patch_test_required ? (
          <View style={[styles.serviceRowTag, { backgroundColor: withAlpha(palette.sub, 0.12) }]}>
            <Text style={[styles.serviceRowTagText, { color: palette.sub }]}>PATCH TEST</Text>
          </View>
        ) : null}
        {unfinished ? (
          <Text style={[styles.serviceRowShowText, styles.serviceRowNote]}>
            {tr('providerSetup.recovered.cardNote')}
          </Text>
        ) : null}
        {faded ? (
          busy ? (
            <ActivityIndicator size="small" color={palette.sub} style={styles.serviceRowShow} />
          ) : (
            <GestureTouchableOpacity
              style={styles.serviceRowShow}
              activeOpacity={0.5}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                onToggleActive(service);
              }}
              accessibilityRole="button"
              accessibilityLabel={tr('providerProfile.myProfile.row.showA11y', { service: service.name })}
            >
              <Text style={[styles.serviceRowShowText, { color: palette.accent }]}>
                {tr('providerProfile.myProfile.row.show')}
              </Text>
            </GestureTouchableOpacity>
          )
        ) : null}
      </View>
    </GestureTouchableOpacity>
  );

  if (hidden) return row;

  return (
    <Swipeable
      ref={attachSwipeable}
      renderRightActions={() => (
        <TouchableOpacity
          style={[styles.serviceRowHide, { backgroundColor: palette.text }]}
          activeOpacity={0.75}
          onPress={() => {
            swipeRef.current?.close();
            Haptics.selectionAsync().catch(() => {});
            onToggleActive(service);
          }}
          accessibilityRole="button"
          accessibilityLabel={tr('providerProfile.myProfile.row.hideA11y', { service: service.name })}
        >
          <Ionicons name="eye-off-outline" size={17} color={palette.card} />
          <Text style={[styles.serviceRowHideText, { color: palette.card }]}>{tr('providerProfile.myProfile.row.hide')}</Text>
        </TouchableOpacity>
      )}
      overshootRight={false}
      onSwipeableWillOpen={() => swipe.willOpen(service.id)}
      onSwipeableClose={() => swipe.closed(service.id)}
    >
      {row}
    </Swipeable>
  );
});

/** One category as a price list: what's on the menu, then what isn't, folded
 *  away underneath so a retired service never sits between two live ones.
 *  The fold starts open when nothing in the category is live, since the
 *  hidden services are then all the card has to show. One that still needs its
 *  price and time is listed with the live ones, so it can't be missed. */
const ServiceCategoryCard = React.memo(function ServiceCategoryCard({
  name,
  items,
  palette,
  togglingId,
  onAdd,
  onEdit,
  onToggleActive,
  swipe,
}: {
  name: string;
  items: DbService[];
  palette: DashPalette;
  togglingId: string | null;
  onAdd: (categoryName: string) => void;
  onEdit: (service: DbService) => void;
  onToggleActive: (service: DbService) => void;
  swipe: RowSwipeRegistry;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const live = useMemo(() => items.filter(service => service.is_active), [items]);
  const listed = useMemo(() => items.filter(service => service.is_active || service.needs_attention), [items]);
  const hidden = useMemo(() => items.filter(service => !service.is_active && !service.needs_attention), [items]);
  const [showHidden, setShowHidden] = useState(listed.length === 0);

  const renderRow = (service: DbService) => (
    <ServiceRow
      key={service.id}
      service={service}
      palette={palette}
      busy={togglingId === service.id}
      onEdit={onEdit}
      onToggleActive={onToggleActive}
      swipe={swipe}
    />
  );

  return (
    <View style={styles.dashCardShadow}>
      <View style={[styles.menuCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <LinearGradient
          colors={palette.highlight}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.cardHighlight}
        />
        <View style={styles.menuCardHeader}>
          <Text style={[styles.menuCardTitle, { color: palette.text }]} numberOfLines={2}>
            {name}
          </Text>
          <Text style={[styles.menuCardCount, { color: palette.sub }]}>
            {live.length === 0 ? tr('providerProfile.myProfile.menu.empty') : tr('providerProfile.myProfile.menu.count', { count: live.length })}
          </Text>
        </View>

        {listed.map(renderRow)}

        {hidden.length > 0 ? (
          <TouchableOpacity
            style={styles.menuCardFold}
            activeOpacity={0.5}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setShowHidden(open => !open);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: showHidden }}
            accessibilityLabel={tr('providerProfile.myProfile.menu.hidden', { count: hidden.length })}
          >
            <View style={[styles.serviceRowRule, { backgroundColor: palette.sep }]} />
            <Text style={[styles.menuCardFoldText, { color: palette.sub }]}>
              {hidden.length} {tr('providerProfile.myProfile.row.hiddenA11y')}
            </Text>
            <Ionicons
              name={showHidden ? 'chevron-down' : 'chevron-forward'}
              size={15}
              color={palette.sub}
            />
          </TouchableOpacity>
        ) : null}

        {showHidden ? hidden.map(renderRow) : null}

        <TouchableOpacity
          style={styles.menuCardAdd}
          activeOpacity={0.5}
          onPress={() => onAdd(name)}
          accessibilityRole="button"
          accessibilityLabel={tr('providerProfile.myProfile.menu.addA11y', { category: name })}
        >
          <View style={[styles.serviceRowRule, { backgroundColor: palette.sep }]} />
          <Ionicons name="add" size={16} color={palette.accent} />
          <Text style={[styles.menuCardAddText, { color: palette.accent }]} numberOfLines={1}>
            {tr('providerProfile.ui.addTo', { name })}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

/** Shown before this many rows of the findability card fold away. */
const FINDABILITY_ROWS_SHOWN = 4;

const DESCRIPTION_PROBLEM_LABEL: Record<Exclude<DescriptionProblem, null>, string> = {
  'missing': 'No description',
  'too-short': 'Short description',
  'repeats-name': 'Description repeats the name',
  'looks-like-typing': 'Description looks like stray typing',
};

/** What stops clients finding a live service, as the short phrases the card
 *  lists under its name. Empty = nothing to fix. */
function findabilityGaps(service: DbService): string[] {
  const gaps: string[] = [];
  if (hasNoTags({
    styleTags: service.tags,
    techniqueTags: service.technique_tags,
    outcomeTags: service.outcome_tags,
    occasionTags: service.occasion_tags,
    trendNames: service.trend_names,
  })) gaps.push('No tags');
  const problem = descriptionProblem(service.description, service.name);
  if (problem) gaps.push(DESCRIPTION_PROBLEM_LABEL[problem]);
  if (!service.audiences?.length) gaps.push('Who it’s for');
  return gaps;
}

/** "Help clients find your services": the live services Search can barely
 *  see, each one tap from the editor, which suggests the fix (tags read from
 *  the name, pre-ticked; a template description to use). Nothing is changed
 *  for the provider — they accept each one by saving. Gone once every live
 *  service has tags, a real description and a who's-it-for. */
const FindabilityCard = React.memo(function FindabilityCard({
  services,
  palette,
  onEdit,
}: {
  services: DbService[];
  palette: DashPalette;
  onEdit: (service: DbService) => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const needing = useMemo(
    () => services
      .filter(service => service.is_active)
      .map(service => ({ service, gaps: findabilityGaps(service) }))
      .filter(row => row.gaps.length > 0),
    [services],
  );
  const [showAll, setShowAll] = useState(false);
  if (needing.length === 0) return null;
  const shown = showAll ? needing : needing.slice(0, FINDABILITY_ROWS_SHOWN);
  const folded = needing.length - shown.length;

  return (
    <View style={styles.dashCardShadow}>
      <View style={[styles.menuCard, { backgroundColor: palette.card, borderColor: palette.border }]}>
        <LinearGradient
          colors={palette.highlight}
          start={{ x: 0, y: 0 }}
          end={{ x: 0, y: 1 }}
          style={styles.cardHighlight}
        />
        {/* The title over its line, not beside it: the line is a whole
            sentence, and beside the title it took the row and squeezed the
            title down to a letter a line. */}
        <View style={[styles.menuCardHeader, styles.menuCardHeaderStacked]}>
          <Text style={[styles.menuCardTitle, { color: palette.text }]}>{tr('providerProfile.ui.helpClientsFindYourServices')}</Text>
          <Text style={[styles.menuCardCount, styles.menuCardNote, { color: palette.sub }]}>
            {needing.length === 1
              ? tr('providerProfile.ui.n1ServiceIsHardToFind')
              : tr('providerProfile.ui.hardToFind', { count: needing.length })}
          </Text>
        </View>

        {shown.map(({ service, gaps }) => (
          <TouchableOpacity
            key={service.id}
            style={styles.serviceRow}
            activeOpacity={0.5}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onEdit(service);
            }}
            accessibilityRole="button"
            accessibilityLabel={`${service.name}: ${gaps.join(', ')}`}
            accessibilityHint={tr('providerProfile.ui.opensTheEditorWithSuggestions')}
          >
            <View style={[styles.serviceRowRule, { backgroundColor: palette.sep }]} />
            <View style={styles.serviceRowLine}>
              <Text style={[styles.serviceRowName, { color: palette.text }]}>{service.name}</Text>
              <Ionicons name="chevron-forward" size={15} color={palette.sub} />
            </View>
            <View style={styles.serviceRowMeta}>
              <Text style={[styles.serviceRowMetaText, { color: palette.sub }]}>{gaps.join(' · ')}</Text>
            </View>
          </TouchableOpacity>
        ))}

        {folded > 0 || showAll ? (
          <TouchableOpacity
            style={styles.menuCardFold}
            activeOpacity={0.5}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setShowAll(open => !open);
            }}
            accessibilityRole="button"
            accessibilityState={{ expanded: showAll }}
          >
            <View style={[styles.serviceRowRule, { backgroundColor: palette.sep }]} />
            <Text style={[styles.menuCardFoldText, { color: palette.sub }]}>
              {showAll ? tr('providerProfile.ui.showFewer') : tr('providerProfile.ui.nMore', { count: folded })}
            </Text>
            <Ionicons name={showAll ? 'chevron-down' : 'chevron-forward'} size={15} color={palette.sub} />
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
});

interface Props {
  navigation: any;
}

export default function ProviderMyProfileScreen({ navigation }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { theme, isDarkMode } = useTheme();
  // Measured per render, not captured at module load: the paired tiles and the
  // quick-action row both divide the screen width between them.
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { user, myBookingMode } = useAuth();
  const [providerData, setProviderData] = useState<ProviderRegistrationData | null>(null);
  const [providerId, setProviderId] = useState<string | null>(null);
  const [providerSlug, setProviderSlug] = useState<string | null>(null);
  const [services, setServices] = useState<DbService[]>([]);
  // Services put back for the provider that still need a price and time:
  // Edit Profile carries a "!" until they're done.
  const servicesNeedAttention = useMemo(() => services.some(s => s.needs_attention === true), [services]);
  // The catalogue loads after the top of the page, so the hero's Services
  // count reads "—" until it lands rather than claiming 0 and then jumping.
  const [servicesLoaded, setServicesLoaded] = useState(false);
  // Work photos only — venue/workspace shots aren't portfolio photos to a
  // client (they render inside Additional Information on the profile and never
  // appear in Explore) and they're added and removed in Business Profile's
  // "Address photos" grid, not here. getProviderPortfolio now excludes them in
  // SQL unless asked for, so this screen never fetches what it can't show.
  const [workPhotos, setWorkPhotos] = useState<DbPortfolioItem[]>([]);
  // Profile-Health-only, not part of the shared go-live fetch (Home never
  // renders these, and workPhotos is already fetched here for the grid
  // below — reusing it avoids a duplicate portfolio_items query).
  const [termsSet, setTermsSet] = useState(false);
  const [automationsSet, setAutomationsSet] = useState(false);
  const [reviews, setReviews] = useState<ProviderReviewItem[]>([]);
  const reportReview = useReportReview('provider');
  const [isLoading, setIsLoading] = useState(true);
  const [availability, setAvailability] = useState<AvailabilitySummary | null>(null);
  // How far ahead clients can book, for the release-date quick view. Re-read
  // with the profile on every focus, so a change in Scheduling shows on return.
  const [bookingHorizon, setBookingHorizon] = useState<BookingHorizonSettings | null>(null);
  const [availabilityLoading, setAvailabilityLoading] = useState(true);
  // null means "not answered yet" — a failed read must never render as an
  // all-false checklist telling a live provider they've done nothing.
  const [goLive, setGoLive] = useState<GoLiveStatus | null>(null);
  // providers.review_count, not reviews.length: the reviews query is capped at
  // a page, so counting the rows we happened to fetch would tell a provider
  // with 40 reviews that they have 20. This is also the exact number clients
  // see on their card in search, which is the number worth reporting back.
  const [reviewCount, setReviewCount] = useState<number | null>(null);
  // How many clients have saved this provider — the cheapest real performance
  // number on the screen, and the way into the full analytics.
  const [bookmarkCount, setBookmarkCount] = useState<number | null>(null);
  // What clients actually book, busiest first — the one thing on this screen
  // that reports back on the catalogue rather than describing it.
  const [serviceBookings, setServiceBookings] = useState<ServiceBookingSummary | null>(null);
  // The latest bookings by when they were made, for Recent activity above
  // Manage. Empty until loaded, and the card isn't drawn while it's empty.
  const [recentBookings, setRecentBookings] = useState<BookingWithAddOns[]>([]);

  // Editor state. editingId is the row being changed, or null for a new
  // service in editingCategory.
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingCategory, setEditingCategory] = useState<string>('');
  const [editorInitial, setEditorInitial] = useState<ServiceEditorValue>(EMPTY_SERVICE_VALUE);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const [profileQrVisible, setProfileQrVisible] = useState(false);
  // Shown once per fill: marked seen as it closes, so a refocus doesn't bring it back.
  const [certificate, setCertificate] = useState<UnseenFullyBooked | null>(null);
  // Closed on this device. Covers the mark-seen call failing or still being in
  // flight when the screen refocuses, so it can't pop up a second time.
  const closedCertificates = useRef(new Set<string>());

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getMyUnseenFullyBooked()
        .then((row) => {
          if (active && row && !closedCertificates.current.has(row.fillId)) setCertificate(row);
        })
        .catch((err) => logger.warn('[MyProfile] fully booked certificate check failed:', err));
      return () => { active = false; };
    }, []),
  );

  const closeCertificate = useCallback((then?: () => void) => {
    const shown = certificate;
    setCertificate(null);
    if (shown) {
      closedCertificates.current.add(shown.fillId);
      markFullyBookedSeen(shown.fillId).catch((err) => logger.error('[MyProfile] marking certificate seen failed:', err));
    }
    then?.();
  }, [certificate]);

  // Which half of the sheet is showing. Not navigation state: both halves read
  // the same already-loaded data, so switching must not refetch or reset the
  // scroll position the way pushing a screen would.
  const [tab, setTab] = useState<ProfileTab>('dashboard');
  // The setup checklist's six suggestion rows (contact, pricing, About You,
  // booking settings, branding, comms). Null until read, or if the specialty
  // read fails: the card then leaves those rows out rather than showing them
  // as not done.
  const [setupExtras, setSetupExtras] = useState<SetupExtras | null>(null);
  // The card waits for that read (success or failure) so its ring and its
  // place on the page are worked out once, over all the rows, instead of
  // jumping when the extras land.
  const [extrasSettled, setExtrasSettled] = useState(false);

  // The cards below the fold (schedule, payouts, the rest of the portfolio
  // rail) wait for the top of the page; see the load below. Once released it
  // stays released, since a refocus refreshes behind what's already shown.
  const [lowerSectionsReady, setLowerSectionsReady] = useState(false);

  // Reload data every time the screen comes into focus
  useFocusEffect(
    useCallback(() => {
      let active = true;
      let lowerSectionsStarted = false;
      let lowerSectionsTask: ReturnType<typeof setTimeout> | null = null;
      let lowerSectionsTimer: ReturnType<typeof setTimeout> | null = null;

      // Returning providers can render their saved profile before the live
      // request finishes. Supabase still refreshes every field below; this
      // merely removes the empty spinner from the route transition.
      // Only when nothing is on screen yet: on a refocus the screen already
      // holds live data, and swapping in the (possibly stale) saved copy
      // flashed old theme/services before the live read swapped them back —
      // or, if the cache read lost the race, left the stale copy showing.
      if (user?.id) {
        getCachedProviderData(user.id)
          .then(cached => {
            if (!cached || !active) return;
            setProviderData(prev => prev ?? cached);
            setIsLoading(false);
          })
          .catch(() => {});
      }

      const load = async () => {
        // Don't blank the screen on refocus — isLoading is only true on the
        // very first mount (useState(true)). On later focuses we keep what's
        // on screen and refresh behind it instead of flashing a spinner every
        // time you tab back.
        try {
          if (!user?.id) {
            if (active) setProviderData(null);
            return;
          }

          const profile = await getMyProviderProfile();
          if (!active) return;

          if (!profile) {
            // No provider row: a brand-new signup, or an offline draft that
            // never reached the server, so the saved draft is all there is.
            const draft = await getCachedProviderData(user.id);
            if (active) setProviderData(draft);
            return;
          }

          // The hero and the Deposits & rules tile read only the provider row.
          // This used to wait for the full registration record as well, which
          // is every service with its images and add-ons plus the street
          // address. Nothing on this screen shows those, and that read was
          // what kept the whole page on its loading shell.
          setProviderData(providerRowToRegistrationData(profile));
          setBookingHorizon({
            booking_window_days: profile.booking_window_days,
            schedule_release_day: toReleaseDay(profile.automation_settings?.scheduleReleaseDay),
            schedule_release_time: toReleaseTime(profile.automation_settings?.scheduleReleaseTime),
          });
          setIsLoading(false);
          setProviderId(profile.id);
          setProviderSlug(profile.slug);
          setReviewCount(profile.review_count ?? 0);
          setAutomationsSet(deriveAutomationsSet(profile));

          // First wave: what's on screen when the page opens. The go-live
          // reads and the terms flag are here because together with the
          // portfolio they decide whether the setup card sits at the top or
          // the bottom; arriving late would move the page under the reader.
          const firstWave: Promise<unknown>[] = [
            getProviderPortfolio(profile.id)
              .then(({ work }) => {
                if (active) setWorkPhotos(work);
              })
              .catch(() => {}),

            getProviderSpecialties(profile.id)
              .then(list => {
                if (!active) return;
                setSetupExtras(deriveSetupExtras(profile, list.length));
                setExtrasSettled(true);
              })
              .catch(err => {
                logger.error('[MyServices] specialties load failed:', err);
                if (!active) return;
                setSetupExtras(null);
                setExtrasSettled(true);
              }),

            getMyProviderTermsText()
              .then(text => {
                if (active) setTermsSet(text.trim().length > 0);
              })
              .catch(err => {
                logger.error('[MyServices] terms status load failed:', err);
              }),

            getMyProviderSaverCount()
              .then(count => {
                if (active) setBookmarkCount(count);
              })
              .catch(err => {
                logger.error('[MyServices] bookmark count load failed:', err);
              }),

            getProviderRecentBookings(profile.id, RECENT_ACTIVITY_PREVIEW)
              .then(rows => {
                if (active) setRecentBookings(rows);
              })
              .catch(err => {
                logger.error('[MyServices] recent bookings load failed:', err);
              }),

            getMyServiceBookingRows(SERVICE_BOOKING_LOOKBACK_DAYS)
              .then(rows => {
                if (active) setServiceBookings(summariseServiceBookings(rows));
              })
              .catch(err => {
                logger.error('[MyServices] service bookings load failed:', err);
              }),

            getProviderReviews(profile.id, { limit: 20 })
              .then(dbReviews => {
                if (!active) return;
                // Same mapper as the client's view of this profile, so an
                // anonymous review reads "Anonymous" here too.
                setReviews(mapProviderReviews(dbReviews));
              })
              .catch(err => {
                logger.error('[MyServices] reviews load failed:', err);
              }),

            // Passed the profile we already hold, so this costs the three
            // status reads and not a fourth lookup of the same row.
            fetchGoLiveStatus(profile)
              .then(status => {
                if (active) setGoLive(status);
              })
              .catch(err => {
                logger.error('[MyServices] go-live status load failed:', err);
                if (active) setGoLive(null);
              }),
          ];

          // Second wave: the cards below the fold, the Services tab, and the
          // rest of the portfolio photos. Held back so they don't share the
          // connection (and a busy database) with the first wave. Released
          // when that wave lands, or after LOWER_SECTIONS_MAX_WAIT_MS, so one
          // slow read can't keep the schedule card waiting indefinitely.
          const startLowerSections = () => {
            if (!active || lowerSectionsStarted) return;
            lowerSectionsStarted = true;
            if (lowerSectionsTimer) clearTimeout(lowerSectionsTimer);
            // A tick for the first wave to render before this lower-priority work.
            lowerSectionsTask = setTimeout(() => {
              if (!active) return;
              setLowerSectionsReady(true);

              // No setAvailabilityLoading(true) here: it starts true for the
              // first load, and flipping it back on every refocus swapped the
              // whole schedule card for its placeholder each time you tabbed
              // back. Later focuses refresh behind what's already shown.
              AvailabilityService.getAvailabilitySummary(profile.id, {
                includeExtendedSearch: false,
              })
                .then(summary => {
                  if (active) setAvailability(summary);
                })
                .catch(() => {
                  if (active) setAvailability(null);
                })
                .finally(() => {
                  if (active) setAvailabilityLoading(false);
                });

              void getMyServiceCatalogue(profile.id)
                .then(catalogue => {
                  if (!active) return;
                  setServices(catalogue.services);
                  setServicesLoaded(true);
                })
                .catch(error => {
                  logger.error('[MyServices] catalogue load failed:', error);
                })
                // Last, and only to refresh the saved copy the profile editor
                // paints from when it opens. It reads the services again in
                // the editor's shape, so it goes after this screen's own.
                .then(() => (active ? loadProviderFromSupabase(user.id, profile) : null))
                .catch(error => {
                  logger.warn('[MyServices] saved profile refresh failed:', error);
                });
            }, 0);
          };
          lowerSectionsTimer = setTimeout(startLowerSections, LOWER_SECTIONS_MAX_WAIT_MS);
          void Promise.allSettled(firstWave).then(startLowerSections);
        } catch (e) {
          logger.error('[MyServices] load failed:', e);
        } finally {
          if (active) setIsLoading(false);
        }
      };
      void load();
      return () => {
        active = false;
        if (lowerSectionsTimer) clearTimeout(lowerSectionsTimer);
        if (lowerSectionsTask) clearTimeout(lowerSectionsTask);
      };
    }, [user?.id]),
  );

  const serviceType = useMemo(() => {
    if (!providerData) return '';
    return providerData.providerService === 'OTHER'
      ? providerData.customServiceType
      : providerData.providerService;
  }, [providerData]);

  /** Services grouped for display, plus the real breakdown of what's in the
   *  catalogue. Live and hidden are counted separately: a provider with eight
   *  services, three of them switched off, is not offering eight things — and
   *  a single total would hide exactly the fact they came here to check. */
  const catalogue = useMemo(() => {
    const groups = new Map<string, DbService[]>();
    for (const service of services) {
      const list = groups.get(service.category_name);
      if (list) list.push(service);
      else groups.set(service.category_name, [service]);
    }
    const live = services.filter(service => service.is_active);
    const prices = live.map(service => service.price).filter(p => Number.isFinite(p) && p > 0);
    const priceLabel =
      prices.length === 0
        ? null
        : (() => {
            const min = Math.min(...prices);
            const max = Math.max(...prices);
            return min === max ? `£${min}` : `£${min}–£${max}`;
          })();

    return {
      groups: Array.from(groups, ([name, items]) => ({ name, items })),
      liveCount: live.length,
      hiddenCount: services.length - live.length,
      priceLabel,
    };
  }, [services]);

  const policyRows = useMemo(() => {
    if (!providerData) return [];
    return buildPolicyDisplayRows(
      providerData.bookingPolicies,
      providerData.cancellationNoticeHours,
      { linkOnly: myBookingMode === 'external', showNoDeposit: true },
    );
  }, [providerData, myBookingMode]);

  /** goLive plus the Profile-Health-only fields it never fetches itself
   *  (see GoLiveStatus's portfolioSet/termsSet doc comment) — merged here
   *  rather than inside fetchGoLiveStatus so that fetch stays free of a
   *  portfolio_items query ProviderHomeScreen would never use, reusing the
   *  workPhotos this screen already loads for its own grid instead. */
  const goLiveWithHealth = useMemo<GoLiveStatus | null>(
    () => goLive
      ? {
          ...goLive,
          portfolioSet: workPhotos.length > 0,
          termsSet,
          automationsSet: myBookingMode === 'external' ? undefined : automationsSet,
        }
      : null,
    [goLive, workPhotos, termsSet, automationsSet, myBookingMode],
  );

  /** The grouped setup checklist the card summarises (spec:
   *  docs/superpowers/specs/2026-12-02-go-live-checklist-groups-design.md).
   *  The ring and the bar both read its ratio: every row counts, suggestions
   *  included, since a live provider missing one hasn't finished setting up.
   *  Whether clients can actually book is the headline's job, taken straight
   *  from has_gone_live — never re-derived from this number. */
  const checklist = useMemo(
    () => (goLiveWithHealth && extrasSettled ? buildSetupChecklist(goLiveWithHealth, setupExtras) : null),
    [goLiveWithHealth, setupExtras, extrasSettled],
  );
  const setup = useMemo(() => {
    const ratio = checklist?.ratio ?? 0;
    const word = !goLive || !checklist
      ? '—'
      : goLive.isLive
        ? ratio === 1
          ? 'Excellent'
          : 'Live'
        : checklist.done < checklist.total
          ? 'Setup'
          : 'Almost';
    return { ratio, percent: Math.round(ratio * 100), word };
  }, [goLive, checklist]);
  const topService = serviceBookings?.ranked[0] ?? null;
  const averageRating = providerData?.rating ?? 0;
  // Falls back to the rows in hand only while the count hasn't arrived, so an
  // in-flight load never briefly claims "0 reviews" under a visible one.
  const totalReviews = reviewCount ?? reviews.length;

  const handleEditProfile = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('EditProfile');
  }, [navigation]);

  // The payout card hapticks on its own press, so this only navigates.
  const handleOpenPayments = useCallback(() => {
    navigation.navigate('Payments');
  }, [navigation]);

  const [calendarView, setCalendarView] = useCalendarViewPreference(user?.id);
  const releaseQuickView = useMemo(
    () => (bookingHorizon ? describeReleaseQuickView(bookingHorizon) : undefined),
    [bookingHorizon],
  );
  // Where the release day is set (and also in Edit Profile).
  const handleOpenRelease = useCallback(() => {
    navigation.navigate('Scheduling');
  }, [navigation]);

  const handleEditSchedule = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('ProviderSchedule');
  }, [navigation]);

  const handleEditBranding = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('Branding');
  }, [navigation]);

  // Keep a fresh copy of the profile as clients see it ready while My Profile
  // is open, so the logo tap below opens it with the profile already drawn.
  // Refreshed on every focus, so coming back from Edit Profile
  // picks the edit up. Not before go-live: clients can't see it yet.
  const isLiveForPreview = goLive?.isLive !== false;
  useFocusEffect(
    useCallback(() => {
      if (!providerSlug || !isLiveForPreview) return;
      refreshCachedProviderProfile(providerSlug).catch((error: unknown) => {
        logger.warn('Could not warm own profile for the logo preview:', error);
      });
    }, [providerSlug, isLiveForPreview]),
  );

  // Tapping the logo shows the profile exactly as clients see it. Clients
  // can't open it at all before go-live, so say that rather than open a
  // "Provider not found" page. Unknown status (load failed) still opens it,
  // same as the QR sheet.
  const handleOpenClientView = useCallback(() => {
    if (!providerSlug) return;
    Haptics.selectionAsync().catch(() => {});
    if (goLive?.isLive === false) {
      Alert.alert(
        tr('providerProfile.home.notLive'),
        tr('providerProfile.ui.clientsWillSeeYourProfileOnce'),
      );
      return;
    }
    navigation.navigate('MyPublicProfile', { providerId: providerSlug, asPreview: true });
  }, [navigation, providerSlug, goLive?.isLive]);

  // ── First-visit spotlight tour ─────────────────────────────────────────
  // Rings what's at the top of My Profile when it opens. A target that isn't
  // drawn, or is off screen (the go-live card once it has moved down the
  // page), is skipped by CoachMarkTour itself. My Profile stays mounted as a
  // tab and the tour is a full-screen Modal, so it waits for focus, the same
  // as Home's tour.
  const isFocused = useIsFocused();
  const [showTour, setShowTour] = useState(false);
  const [tourStepKeys, setTourStepKeys] = useState<string[] | null>(null);
  const tourCheckedRef = useRef(false);
  const tourTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tourLogoRef = useRef<ViewInstance>(null);
  const tourEditRef = useRef<ViewInstance>(null);
  const tourShortcutsRef = useRef<ViewInstance>(null);
  const tourTabsRef = useRef<ViewInstance>(null);
  const tourStatusRef = useRef<ViewInstance>(null);
  const tourIsLive = goLive?.isLive === true;
  const tourHasQr = !!providerId;
  const tourSteps = useMemo<CoachMarkStep[]>(() => {
    const refs: Record<MyProfileTourKey, React.RefObject<ViewInstance | null>> = {
      logo: tourLogoRef,
      edit: tourEditRef,
      shortcuts: tourShortcutsRef,
      tabs: tourTabsRef,
      status: tourStatusRef,
    };
    return myProfileTourSteps({ isLive: tourIsLive, hasQrButton: tourHasQr }).map(step => ({
      ...step,
      target: { ref: refs[step.key] },
    }));
  }, [tourIsLive, tourHasQr]);
  const profileReady = !!providerData && !isLoading;
  useEffect(() => {
    // Only once the page itself is drawn: before that there is nothing to
    // ring, and the loading shell would be what got spotlighted.
    if (tourCheckedRef.current || !user?.id || !profileReady) return;
    tourCheckedRef.current = true;
    const userId = user.id;
    void (async () => {
      const decision = await resolveTourForUser(TOUR_KEYS.PROVIDER_MY_PROFILE, tourSteps, userId);
      if (!decision.show) return;
      setTourStepKeys(decision.steps.map(step => step.key));
      // Recorded on show, not on finish — see tourService.
      void recordTourSeen(TOUR_KEYS.PROVIDER_MY_PROFILE, userId, decision.stampVersion);
      // Lets the header and the go-live card finish laying out first.
      tourTimerRef.current = setTimeout(() => setShowTour(true), 700);
    })();
  }, [user?.id, profileReady, tourSteps]);
  useEffect(() => () => {
    if (tourTimerRef.current) clearTimeout(tourTimerRef.current);
  }, []);
  const visibleTourSteps = useMemo(
    () => (tourStepKeys ? tourSteps.filter(step => tourStepKeys.includes(step.key)) : []),
    [tourSteps, tourStepKeys],
  );
  const finishTour = useCallback(() => setShowTour(false), []);

  // Today's two cards. They haptick on their own presses, so these only
  // navigate.
  const todaySchedule = useTodaySchedule(providerId);

  // Also Recent activity's rows, which hold the same raw rows.
  const handleOpenBooking = useCallback(
    (booking: BookingWithAddOns) => {
      // The cards hold raw rows; the detail screen reads a ConfirmedBooking, and
      // shows no client or service on anything else.
      navigation.navigate('BookingDetail', { bookingId: booking.id, booking: mapDbBookingToConfirmed(booking) });
    },
    [navigation],
  );

  // The day itself lives on the Home tab's calendar, the same jump Add
  // Booking makes after saving.
  const handleOpenTodayDay = useCallback(
    (ymd: string) => {
      navigation.getParent()?.navigate('ProviderHome', {
        screen: 'ProviderHomeMain',
        params: { jumpToDate: ymd },
      });
    },
    [navigation],
  );

  // See all is booking history's History tab, whose filter starts on All —
  // not a separate recent-activity list.
  const handleOpenRecentActivity = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('BookingHistory', { initialTab: 'history' });
  }, [navigation]);

  const handleOpenAnalytics = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('Analytics');
  }, [navigation]);

  const handleEditPolicies = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('Policies');
  }, [navigation]);

  const handleSelectTab = useCallback((next: ProfileTab) => {
    Haptics.selectionAsync().catch(() => {});
    setTab(next);
  }, []);

  const handleOpenChecklist = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    navigation.navigate('SetupChecklist');
  }, [navigation]);

  /** The reference's routine row. Every tile pushes on THIS stack (or switches
   *  tab), so nothing here lands at a bare tab root with a dead back button. */
  const quickActions = useMemo<
    { key: string; label: string; icon: keyof typeof Ionicons.glyphMap; onPress: () => void }[]
  >(
    () => [
      {
        key: 'business-info',
        label: tr('providerProfile.myProfile.quick.businessInfo'),
        icon: 'business-outline',
        onPress: () => navigation.navigate('BusinessInfo'),
      },
      {
        key: 'payments',
        label: tr('providerProfile.myProfile.quick.payments'),
        icon: 'card-outline',
        onPress: () => navigation.navigate('Payments'),
      },
      {
        key: 'schedule',
        label: tr('providerProfile.myProfile.quick.schedule'),
        icon: 'calendar-outline',
        onPress: () => navigation.navigate('Scheduling'),
      },
      {
        key: 'packs',
        label: tr('providerProfile.myProfile.quick.infoPacks'),
        icon: 'documents-outline',
        onPress: () => navigation.navigate('InfoPacks'),
      },
      {
        key: 'clientele',
        label: tr('providerProfile.services.clientele'),
        icon: 'people-outline',
        onPress: () => navigation.navigate('Clientele'),
      },
    ],
    [navigation],
  );

  // ── Service editing ─────────────────────────────────────────────────────

  const openNewService = useCallback((categoryName: string) => {
    Haptics.selectionAsync().catch(() => {});
    setEditingId(null);
    setEditingCategory(categoryName);
    setEditorInitial(EMPTY_SERVICE_VALUE);
    setEditorOpen(true);
  }, []);

  const openEditService = useCallback((service: DbService) => {
    setEditingId(service.id);
    setEditingCategory(service.category_name);
    const value = toEditorValue(service);
    // A service put back for the provider opens with its price and time blank
    // (the stored ones are placeholders) and set to show once it's saved.
    setEditorInitial(service.needs_attention
      ? { ...value, price: '', hours: '', minutes: '', isActive: true }
      : value);
    setEditorOpen(true);
  }, []);

  const closeEditor = useCallback(() => setEditorOpen(false), []);

  const handleSaveService = useCallback(
    async (draft: MyServiceDraft, then?: PackFormKind) => {
      if (!providerId) return;
      setSaving(true);
      try {
        if (editingId) {
          const updated = await updateMyService(editingId, draft);
          setServices(prev => prev.map(s => (s.id === updated.id ? { ...s, ...updated } : s)));
        } else {
          const created = await createMyService(providerId, editingCategory, draft);
          setServices(prev => [...prev, created]);
        }
        setEditorOpen(false);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        // From the editor's Info Pack / Form tip: saved, now open it.
        if (then) navigation.navigate(then === 'packs' ? 'InfoPacks' : 'ProviderIntakeForm');
      } catch (e) {
        logger.error('[MyServices] save service failed:', e);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        Alert.alert(
          tr('providerProfile.portfolio.saveFailedTitle'),
          toUserMessage(e, "That didn't save. Please try again.", 'MyServices.saveService'),
        );
      } finally {
        setSaving(false);
      }
    },
    [providerId, editingId, editingCategory, navigation],
  );

  const handleToggleActive = useCallback(async (service: DbService) => {
    const next = !service.is_active;
    setTogglingId(service.id);
    // Optimistic: the eye flips immediately and reverts if the write fails,
    // rather than sitting unchanged while a provider taps it again.
    setServices(prev => prev.map(s => (s.id === service.id ? { ...s, is_active: next } : s)));
    try {
      await setMyServiceActive(service.id, next);
    } catch (e) {
      setServices(prev =>
        prev.map(s => (s.id === service.id ? { ...s, is_active: service.is_active } : s)),
      );
      logger.error('[MyServices] toggle service failed:', e);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      Alert.alert(
        tr('providerProfile.myProfile.updateFailedTitle'),
        toUserMessage(e, "That didn't save. Please try again.", 'MyServices.toggleService'),
      );
    } finally {
      setTogglingId(null);
    }
  }, []);

  // One swiped-open row at a time across every category, like Mail: opening a
  // second row closes whichever was open, wherever it is on the screen.
  const rowSwipeablesRef = useRef<Map<string, SwipeableHandle>>(new Map());
  const openRowIdRef = useRef<string | null>(null);
  const rowSwipe = useMemo<RowSwipeRegistry>(
    () => ({
      register: (id, ref) => {
        if (ref) rowSwipeablesRef.current.set(id, ref);
        else rowSwipeablesRef.current.delete(id);
      },
      willOpen: id => {
        if (openRowIdRef.current && openRowIdRef.current !== id) {
          rowSwipeablesRef.current.get(openRowIdRef.current)?.close();
        }
        openRowIdRef.current = id;
      },
      closed: id => {
        if (openRowIdRef.current === id) openRowIdRef.current = null;
      },
    }),
    [],
  );

  // ── Portfolio ───────────────────────────────────────────────────────────

  const handleAddPhotos = useCallback(async () => {
    if (!user?.id || !providerId) return;
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(tr('providerProfile.portfolio.permissionTitle'), tr('providerProfile.portfolio.permissionBody'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;

    setPhotoUploading(true);
    // Each photo uploads independently so one failure in a multi-select
    // doesn't silently drop the rest — same shape as the InfoReg uploader.
    await Promise.all(
      result.assets.map(async asset => {
        try {
          const ext = asset.uri.split('.').pop()?.toLowerCase() ?? 'jpg';
          const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
          // fetch(localUri).blob() is unreliable for file:// URIs in React
          // Native — uploadToStorage reads via expo-file-system instead.
          const publicUrl = await uploadToStorage('portfolio', path, asset.uri);
          const ratio = asset.width && asset.height ? asset.width / asset.height : 1;
          const item = await addPortfolioItem(providerId, publicUrl, ratio);
          setWorkPhotos(prev => [item, ...prev]);
        } catch (e) {
          logger.error('[MyServices] portfolio upload failed:', e);
          Alert.alert(
            tr('providerProfile.portfolio.uploadFailedTitle'),
            toUserMessage(e, 'Could not upload one of those photos.', 'MyServices.addPhotos'),
          );
        }
      }),
    );
    setPhotoUploading(false);
  }, [user?.id, providerId]);


  const handleRemovePhoto = useCallback((item: DbPortfolioItem) => {
    Alert.alert(tr('providerProfile.portfolio.removeTitle'), tr('providerProfile.portfolio.removeBody'), [
      { text: tr('common.cancel'), style: 'cancel' },
      {
        text: tr('common.remove'),
        style: 'destructive',
        onPress: async () => {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
          setWorkPhotos(prev => prev.filter(p => p.id !== item.id));
          try {
            await deletePortfolioItem(item.id);
          } catch (e) {
            setWorkPhotos(prev => [item, ...prev]);
            logger.error('[MyServices] portfolio delete failed:', e);
            Alert.alert(
              tr('providerProfile.portfolio.removeFailedTitle'),
              toUserMessage(e, "That didn't save. Please try again.", 'MyServices.removePhoto'),
            );
          }
        },
      },
    ]);
  }, []);

  // ── Theme ───────────────────────────────────────────────────────────────

  const PP = useMemo(
    () => resolveProviderTheme(providerData?.profileTheme),
    [providerData?.profileTheme],
  );
  // Shared, so the flattened colour below can never drift from the frosted one.
  const cardAlpha = PP.isDark ? 0.82 : 0.98;
  const cardBg = withAlpha(PP.card, cardAlpha);
  // Cards sit on the solid content sheet, where blurring adds nothing, so
  // cardBg's visible colour is just the card and the sheet blended.
  const cardSolid = blend(PP.card, PP.bg, 1 - cardAlpha);
  // The quieter line falls back to the main ink wherever it wouldn't read (Smoke).
  const pageInk = readableInk(PP.bg);
  const cardBlurTint = PP.isDark ? ('dark' as const) : ('light' as const);
  const cardBlurIntensity = PP.isDark ? 35 : 25;
  const cardHighlightColors = useMemo(
    () =>
      (PP.isDark
        ? ['rgba(255,255,255,0.08)', 'transparent']
        : ['rgba(255,255,255,0.3)', 'transparent']) as [string, string],
    [PP.isDark],
  );
  const rawAccentColor = providerData?.accentColor || PP.accent;
  const accentColor = accentOnLightSurfaces(rawAccentColor, PP.bg, PP.card);
  // Links drawn straight on the page (See all, Edit profile): a pale accent on
  // a pale page (pale gold on Milk) is deepened until it reads.
  const pageAccent = accentOnSheet(accentColor, PP.bg, isDarkColor(PP.bg) ? 7 : 4.5);
  // The reference's black pill, flipped on dark themes so it stays the
  // highest-contrast thing on the card instead of sinking into it.
  const inkBg = PP.isDark ? '#F2F0F0' : '#101010';
  const inkText = PP.isDark ? '#101010' : '#FFFFFF';
  // Two washes of the provider's own accent rather than the reference's fixed
  // lilac/peach — this screen wears the provider's branding, not ours.
  const tintStrong = isDarkColor(PP.bg) ? cardSolid : withAlpha(accentColor, PP.isDark ? 0.24 : 0.16);
  const tintSoft = isDarkColor(PP.bg) ? cardSolid : withAlpha(accentColor, PP.isDark ? 0.12 : 0.07);

  const dashPalette = useMemo<DashPalette>(
    () => ({
      text: PP.text,
      sub: PP.sub,
      border: PP.border,
      sep: PP.sep,
      card: cardSolid,
      cardBg,
      blurTint: cardBlurTint,
      blurIntensity: cardBlurIntensity,
      highlight: cardHighlightColors,
      accent: accentColor,
    }),
    [
      PP.text,
      PP.sub,
      PP.border,
      PP.sep,
      cardSolid,
      cardBg,
      cardBlurTint,
      cardBlurIntensity,
      cardHighlightColors,
      accentColor,
    ],
  );

  const todayPalette = useMemo<TodayCardsPalette>(
    () => ({
      card: cardSolid,
      text: PP.text,
      sub: PP.sub,
      border: PP.border,
      accent: pageAccent,
      pageText: pageInk.text,
      pageSub: pageInk.sub,
    }),
    [cardSolid, PP.text, PP.sub, PP.border, pageAccent, pageInk.text, pageInk.sub],
  );

  const editorPalette = useMemo<ServiceEditorPalette>(
    () => ({
      bg: PP.bg,
      card: cardBg,
      text: PP.text,
      sub: PP.sub,
      border: PP.border,
      accent: accentColor,
    }),
    [PP.bg, cardBg, PP.text, PP.sub, PP.border, accentColor],
  );

  // Mirror the client-facing hero logic exactly for visual parity: a
  // background photo always forces the dark (white-text) treatment, since the
  // overlay under it guarantees contrast regardless of the photo's brightness.
  const heroBgColor = providerData?.hasCustomGradient ? providerData?.gradient[0] : PP.hero;
  const heroIsDark =
    !!providerData?.backgroundImage || (heroBgColor ? isDarkColor(heroBgColor) : true);
  const heroText = heroIsDark ? '#FFFFFF' : '#26201E';
  // The hero runs under the safe area, so the root status bar strip has to
  // follow it rather than the theme's isDark token — Black pairs a true-black
  // hero with a pale card, so isDark is false there. Gated on the profile
  // actually rendering: the loading and empty states below fall back to the
  // pale ThemedBackground, and heroIsDark defaults to true with no data, which
  // would otherwise flash a dark strip over them.
  const heroSub = heroIsDark ? 'rgba(255,255,255,0.96)' : 'rgba(38,32,30,0.78)';

  // Threshold, not per-frame state: this flips at most once per direction, so
  // scrolling never re-renders the screen on every event. The value is where
  // the scrolling cards first cover the status bar — worth confirming on a
  // device, since it depends on the identity header's rendered height.
  const [contentUnderStatusBar, setContentUnderStatusBar] =
    useState(false);
  const pastHeroRef = useRef(false);
  // Where the content sheet starts on screen: the scroll view's top (below
  // the status bar) plus the sheet's place in it. The hero finish and the
  // moving background are laid out over the part above it; guessed from the
  // width they landed behind this screen's short top.
  const [scrollTop, setScrollTop] = useState<number | undefined>(undefined);
  const [sheetY, onSheetY] = useSheetTop();
  const sheetTop = scrollTop !== undefined && sheetY !== undefined ? scrollTop + sheetY : undefined;
  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const past = e.nativeEvent.contentOffset.y > 100;
    if (past === pastHeroRef.current) return;
    pastHeroRef.current = past;
    setContentUnderStatusBar(past);
  }, []);

  // The hero runs under the safe area, so the status bar has to follow it
  // rather than the theme's isDark token — Black pairs a true-black hero with
  // a pale card, so isDark is false there.
  //
  // Once the content sheet scrolls beneath the clock, follow that sheet's
  // brightness. It may be black even when the card and hero are pale.
  useDarkTopArea(
    !isLoading && !!providerData && (contentUnderStatusBar ? isDarkColor(PP.bg) : heroIsDark),
  );


  if (isLoading && !providerData) return <ProviderProfileLoadingShell isDarkMode={isDarkMode} />;

  if (!providerData) {
    return (
      <ThemedBackground>
        <SafeAreaView style={styles.container} edges={['top']}>
          <View style={styles.emptyState}>
            <Ionicons
              name="storefront-outline"
              size={72}
              color={theme.text + '30'}
              style={{ marginBottom: 16 }}
            />
            <Text style={[styles.emptyTitle, { color: theme.text }]}>{tr('providerProfile.myProfile.empty.title')}</Text>
            <Text style={[styles.emptySubtitle, { color: theme.text + '66' }]}>
              {tr('providerProfile.myProfile.empty.body')}
            </Text>
            <TouchableOpacity
              style={[styles.setupButton, { backgroundColor: '#007AFF' }]}
              onPress={handleEditProfile}
            >
              <Text style={styles.setupButtonText}>{tr('providerProfile.myProfile.empty.cta')}</Text>
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </ThemedBackground>
    );
  }

  const headline = goLiveWithHealth && checklist ? buildSetupHeadline(goLiveWithHealth, checklist) : null;
  // 'liveWithExtras' reads the same as 'live' here — it's encouragement, not
  // a warning, since the provider is already bookable either way.
  const toneColor =
    headline && (headline.tone === 'blocked' || headline.tone === 'stalled')
      ? TONE_COLOR[headline.tone]
      : accentColor;

  /* The go-live card. It leads the dashboard (under Today's leading card)
     until setup is 80% done and clients can book, then drops to the bottom:
     at that point it's a receipt, not an instruction. While the profile is
     still loading it stays on top, where it always used to be. */
  const statusLeads = goLiveCardLeads(setup.percent, goLive?.isLive ?? false);
  const todaySummaryCard = todaySchedule ? (
    <TodaySummaryCard
      schedule={todaySchedule}
      palette={todayPalette}
      onOpenBooking={handleOpenBooking}
      onOpenDay={handleOpenTodayDay}
    />
  ) : null;
  const todayBookingCards = todaySchedule ? (
    <TodayBookingCards
      schedule={todaySchedule}
      palette={todayPalette}
      onOpenBooking={handleOpenBooking}
    />
  ) : null;
  const cardsOnTop = todaySchedule ? bookingCardsLead(todaySchedule) : false;

  const statusSection = (
    <>
      {/* ── Status hero ────────────────────────────────────────
          A ring instead of a bare checklist: the headline answers
          "am I bookable", the ring answers "how far off", and the
          steps stay one tap away rather than always occupying the
          top of the screen for a provider who's already live. */}
      {headline && goLiveWithHealth ? (
        <View ref={tourStatusRef} collapsable={false} style={styles.dashCardShadow}>
          <BlurView
            intensity={cardBlurIntensity}
            tint={cardBlurTint}
            style={[styles.statusCard, { backgroundColor: cardBg, borderColor: PP.border }]}
          >
            <LinearGradient
              colors={cardHighlightColors}
              start={{ x: 0, y: 0 }}
              end={{ x: 0, y: 1 }}
              style={styles.cardHighlight}
            />
            <View style={styles.statusHeader}>
              <View style={[styles.statusDot, { backgroundColor: toneColor }]} />
              <Text style={[styles.dashEyebrow, { color: PP.sub }]}>{tr('providerProfile.myProfile.status.eyebrow')}</Text>
            </View>

            <View style={styles.statusBody}>
              <View style={styles.ringWrap}>
                <Svg width={RING_SIZE} height={RING_SIZE}>
                  <SvgCircle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    stroke={withAlpha(toneColor, PP.isDark ? 0.22 : 0.16)}
                    strokeWidth={RING_STROKE}
                  />
                  <SvgCircle
                    cx={RING_SIZE / 2}
                    cy={RING_SIZE / 2}
                    r={RING_RADIUS}
                    fill="none"
                    stroke={toneColor}
                    strokeWidth={RING_STROKE}
                    strokeDasharray={`${RING_CIRC} ${RING_CIRC}`}
                    strokeDashoffset={RING_CIRC * (1 - setup.ratio)}
                    strokeLinecap="round"
                    rotation={-90}
                    originX={RING_SIZE / 2}
                    originY={RING_SIZE / 2}
                  />
                </Svg>
                <View style={styles.ringLabel} pointerEvents="none">
                  <Text style={[styles.ringValue, { color: PP.text }]}>{setup.percent}%</Text>
                  <Text style={[styles.ringUnit, { color: PP.sub }]}>/100%</Text>
                  <Text style={[styles.ringWord, { color: toneColor }]}>{setup.word}</Text>
                </View>
              </View>

              <View style={styles.statusText}>
                <Text style={[styles.statusTitle, { color: PP.text }]}>{headline.title}</Text>
                <Text style={[styles.statusDetail, { color: PP.sub }]} numberOfLines={4}>
                  {headline.detail ??
                    (goLiveWithHealth.isLive
                      ? 'Clients can find you in search and book your services.'
                      : 'Finish the steps below and your profile publishes itself.')}
                </Text>
                <TouchableOpacity
                  style={[styles.inkPill, { backgroundColor: inkBg }]}
                  onPress={handleOpenChecklist}
                  activeOpacity={0.85}
                  accessibilityRole="button"
                >
                  <Text style={[styles.inkPillText, { color: inkText }]}>
                    {tr('providerProfile.setup.seeFull')}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>

            {checklist ? (
              <View style={styles.stepList}>
                {/* One line per group; every row and what's missing in it
                    is on the Setup checklist page this opens. */}
                <SetupProgressBar checklist={checklist} tone={toneColor} labelColor={PP.sub} />
                {checklist.groups.map(group => (
                  <TouchableOpacity
                    key={group.key}
                    onPress={handleOpenChecklist}
                    activeOpacity={0.7}
                    style={[styles.groupRow, { borderTopColor: PP.border }]}
                    accessibilityRole="button"
                  >
                    <Ionicons
                      name={group.left === 0 ? 'checkmark-circle' : 'ellipse-outline'}
                      size={18}
                      color={group.left === 0 ? accentColor : PP.sub}
                    />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.groupName, { color: PP.text }]}>{group.name}</Text>
                      <Text style={[styles.groupNext, { color: PP.sub }]} numberOfLines={1}>
                        {firstMissingLine(group)}
                      </Text>
                    </View>
                    {/* Only rows the server gates going live on earn this
                        tag; suggestions never claim to block anything. */}
                    {group.requiredLeft > 0 ? (
                      <View style={[styles.requiredTag, { borderColor: withAlpha(TONE_COLOR.blocked, 0.4) }]}>
                        <Text style={[styles.requiredTagText, { color: TONE_COLOR.blocked }]}>
                          {tr('providerProfile.setup.requiredTag', { count: group.requiredLeft })}
                        </Text>
                      </View>
                    ) : null}
                    {group.left > 0 ? (
                      <Text style={[styles.groupLeft, { color: PP.sub }]}>
                        {tr('providerProfile.setup.left', { count: group.left })}
                      </Text>
                    ) : null}
                    <Ionicons name="chevron-forward" size={14} color={PP.sub} />
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </BlurView>
        </View>
      ) : null}
    </>
  );

  return (
    <View style={[styles.container, { backgroundColor: PP.bg }]}>
      {providerData.backgroundImage ? (
        <>
          <Image
            source={{ uri: providerData.backgroundImage }}
            style={[styles.heroImage, { opacity: 0.88 }]}
            resizeMode="cover"
            fadeDuration={0}
            blurRadius={backgroundPhotoBlur(providerData.profileTheme)}
          />
          <LinearGradient
            colors={['rgba(0,0,0,0.38)', 'rgba(0,0,0,0.18)', 'transparent']}
            locations={[0, 0.35, 0.62]}
            style={styles.heroImage}
          />
        </>
      ) : (
        <ProfileHeroBackdrop
          colors={providerData.hasCustomGradient ? providerData.gradient : [PP.hero, PP.bg]}
          finish={parseThemeKey(providerData.profileTheme).finish}
          motion={parseThemeKey(providerData.profileTheme).motion}
          frontMotionDrawnSeparately
          ground={sheetTop}
          contentArea={PP.bg}
          style={styles.heroImage}
        />
      )}

      <SafeAreaView style={styles.container} edges={['top']}>
        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          onLayout={e => { const y = e.nativeEvent.layout.y; setScrollTop(prev => (prev === y ? prev : y)); }}
          onScroll={handleScroll}
          scrollEventThrottle={16}
        >
          {/* Identity header. Scrolls with the content rather than being
              pinned: it carries stats and actions now, so holding it on screen
              would cost the working area most of the top of the phone. */}
          <View style={styles.profileHeader}>
            <View style={styles.identityRow}>
              <View style={styles.identityText}>
                <View style={styles.nameRow}>
                  <Text
                    style={[styles.displayName, { color: heroText }, heroIsDark && styles.heroTextShadow]}
                    numberOfLines={2}
                  >
                    {providerData.providerName || 'Your Business Name'}
                  </Text>
                  {providerData.isVerified && (
                    <Ionicons
                      name="checkmark-circle"
                      size={19}
                      color={heroIsDark ? '#FFFFFF' : '#007AFF'}
                      style={styles.verifiedTick}
                    />
                  )}
                </View>
                <Text
                  style={[styles.handle, { color: heroSub }, heroIsDark && styles.heroTextShadow]}
                  numberOfLines={1}
                >
                  {[
                    (serviceType || 'SERVICE').toLowerCase(),
                    providerData.location ? providerData.location.toLowerCase() : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </Text>
              </View>

              <TouchableOpacity
                ref={tourLogoRef}
                onPress={handleOpenClientView}
                disabled={!providerSlug}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={tr('providerProfile.ui.seeYourProfileAsClientsSee')}
              >
                {providerData.logo ? (
                  <LogoCircle uri={providerData.logo} framing={providerData.logoFraming} style={styles.avatar} />
                ) : (
                  <View style={[styles.avatar, styles.avatarFallback, { backgroundColor: accentColor }]}>
                    <Text style={[styles.avatarInitials, { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>
                      {providerData.providerName
                        .split(' ')
                        .map(w => w[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            </View>

            {/* Counts live here rather than in a sentence under the Services
                heading. Same numbers, read at a glance instead of parsed. */}
            <View style={styles.statRow}>
              {[
                {
                  value: servicesLoaded ? String(catalogue.liveCount) : '—',
                  label: catalogue.liveCount === 1 ? 'Service' : 'Services',
                },
                { value: String(workPhotos.length), label: workPhotos.length === 1 ? 'Photo' : 'Photos' },
                {
                  value: totalReviews > 0 ? String(averageRating) : '—',
                  label: totalReviews === 1 ? 'Review' : 'Reviews',
                },
              ].map(stat => (
                <View key={stat.label} style={styles.stat}>
                  <Text
                    style={[styles.statValue, { color: heroText }, heroIsDark && styles.heroTextShadow]}
                  >
                    {stat.value}
                  </Text>
                  <Text
                    style={[styles.statLabel, { color: heroSub }, heroIsDark && styles.heroTextShadow]}
                  >
                    {stat.label}
                  </Text>
                </View>
              ))}
            </View>

            {/* Primary action plus two shortcuts, same shape as the reference.
                All three go somewhere real — the circles are Schedule and
                Branding, which own themselves rather than being sections of
                the profile form. */}
            <View style={styles.actionRow}>
              {/* Ink pill, like every CTA in the reference — and it has to
                  invert over a dark hero photo to stay the loud one. */}
              <TouchableOpacity
                ref={tourEditRef}
                style={[styles.primaryAction, { backgroundColor: heroIsDark ? '#FFFFFF' : '#101010' }]}
                onPress={handleEditProfile}
                activeOpacity={0.85}
              >
                <Text
                  style={[styles.primaryActionText, { color: heroIsDark ? '#101010' : '#FFFFFF' }]}
                >
                  {tr('providerProfile.myProfile.editProfileCta')}
                </Text>
                {servicesNeedAttention && (
                  <View
                    style={styles.attentionBadge}
                    accessible
                    accessibilityLabel={tr('providerSetup.recovered.tabA11y')}
                  >
                    <Text style={styles.attentionBadgeText}>!</Text>
                  </View>
                )}
              </TouchableOpacity>
              {/* Grouped only so the tour can ring all three at once; same
                  gap as the row, so nothing moves. */}
              <View ref={tourShortcutsRef} collapsable={false} style={styles.circleGroup}>
              <TouchableOpacity
                style={[styles.circleAction, { backgroundColor: withAlpha(PP.card, 0.9), borderColor: PP.border }]}
                onPress={handleEditSchedule}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={tr('providerProfile.myProfile.editScheduleA11y')}
              >
                <Ionicons name="calendar-outline" size={19} color={PP.text} />
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.circleAction, { backgroundColor: withAlpha(PP.card, 0.9), borderColor: PP.border }]}
                onPress={handleEditBranding}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={tr('providerProfile.myProfile.editBrandingA11y')}
              >
                <Ionicons name="color-palette-outline" size={19} color={PP.text} />
              </TouchableOpacity>
              {providerId ? (
                <TouchableOpacity
                  style={[styles.circleAction, { backgroundColor: withAlpha(PP.card, 0.9), borderColor: PP.border }]}
                  onPress={() => { Haptics.selectionAsync().catch(() => {}); setProfileQrVisible(true); }}
                  activeOpacity={0.75}
                  accessibilityRole="button"
                  accessibilityLabel={tr('providerProfile.ui.showYourProfileQrCode')}
                >
                  <Ionicons name="qr-code-outline" size={19} color={PP.text} />
                </TouchableOpacity>
              ) : null}
              </View>
            </View>
          </View>

          {/* The butterfly flies over the top, as clients see it. */}
          {providerData.backgroundImage ? null : (
            <ProfileHeroFrontMotion
              contentArea={PP.bg}
              colors={providerData.hasCustomGradient ? providerData.gradient : [PP.hero, PP.bg]}
              motion={parseThemeKey(providerData.profileTheme).motion}
              ground={sheetY}
            />
          )}
          <View style={[styles.contentSheet, { backgroundColor: PP.bg }]} onLayout={e => onSheetY(e.nativeEvent.layout.y)}>
            <View style={[styles.contentSheetClip, { minHeight: screenHeight, backgroundColor: PP.bg }]}>
              {/* Dashboard vs Services. Two different jobs — how the
                  profile is doing, and the catalogue itself — so each gets a
                  tab rather than one scroll that buries the services under
                  status cards. */}
              <View
                ref={tourTabsRef}
                collapsable={false}
                style={[
                  styles.tabBar,
                  { backgroundColor: withAlpha(PP.card, PP.isDark ? 0.6 : 0.75), borderColor: PP.border },
                ]}
              >
                {PROFILE_TABS.map(item => {
                  const selected = tab === item.key;
                  return (
                    <TouchableOpacity
                      key={item.key}
                      style={[styles.tab, selected && { backgroundColor: accentColor }]}
                      onPress={() => handleSelectTab(item.key)}
                      activeOpacity={0.75}
                      accessibilityRole="tab"
                      accessibilityState={{ selected }}
                      accessibilityLabel={item.label}
                    >
                      <Ionicons
                        name={item.icon}
                        size={15}
                        color={selected ? onAccentInk(accentColor).text : PP.sub}
                      />
                      <Text style={[styles.tabLabel, { color: selected ? onAccentInk(accentColor).text : PP.sub }]}>
                        {item.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {tab === 'dashboard' ? (
                <>
                  {/* ── Today ──────────────────────────────────────────────────
                      Two cards around the rest of the dashboard: the summary
                      leads until 2pm and again once the last client is done,
                      the booking cards lead in between, and on a free day
                      with bookings coming up. Whichever isn't on top sits
                      under Your work. The leading one sits above the go-live
                      card even while that card leads (owner, 2026-12-02:
                      today's schedule / coming up "should be above checklist"). */}
                  {cardsOnTop ? todayBookingCards : todaySummaryCard}

                  {statusLeads ? statusSection : null}

                  {/* ── What clients say ───────────────────────────────────── */}
                  <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>{tr('providerProfile.myProfile.reviews.section')}</Text>

                  {/* No onPress: there's no review-management screen to send them
                      to, and a card that looks tappable but isn't is worse than
                      one that plainly isn't. */}
                  <DashCard
                    palette={dashPalette}
                    eyebrow="REVIEWS"
                    title={totalReviews === 1 ? tr('providerProfile.ui.n1Review') : tr('providerProfile.ui.nReviews', { count: totalReviews })}
                    value={totalReviews > 0 ? `★ ${averageRating}` : undefined}
                  >
                    {totalReviews === 0 ? (
                      <DashEmpty
                        palette={dashPalette}
                        text={tr('providerProfile.myProfile.reviews.empty')}
                      />
                    ) : (
                      <View style={styles.dashBody}>
                        {reviews.slice(0, MAX_REVIEW_PREVIEWS).map(review => (
                          <View
                            key={review.id}
                            style={[styles.reviewItem, { borderBottomColor: PP.sep }]}
                          >
                            <View style={styles.reviewHeader}>
                              <Text style={[styles.reviewerName, { color: PP.text }]} numberOfLines={1}>
                                {review.name}
                              </Text>
                              <View style={styles.reviewRating}>
                                {[1, 2, 3, 4, 5].map(star => (
                                  <Ionicons
                                    key={star}
                                    name="star"
                                    size={11}
                                    color={star <= review.rating ? '#FFD700' : PP.border}
                                  />
                                ))}
                              </View>
                              <Text style={[styles.reviewDate, { color: PP.sub }]}>{review.date}</Text>
                            </View>
                            {review.comment ? (
                              <Text style={[styles.reviewComment, { color: PP.sub }]} numberOfLines={3}>
                                {review.comment}
                              </Text>
                            ) : null}
                            <TouchableOpacity
                              onPress={() => reportReview(String(review.id))}
                              activeOpacity={0.6}
                              style={styles.reviewReportBtn}
                              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                              accessibilityLabel={tr('providerProfile.ui.reportReviewA11y', { name: review.name || tr('providerProfile.ui.aClient') })}
                            >
                              <Text style={[styles.reviewReportText, { color: PP.sub }]}>{tr('providerProfile.ui.report')}</Text>
                            </TouchableOpacity>
                          </View>
                        ))}
                        {totalReviews > MAX_REVIEW_PREVIEWS ? (
                          <Text style={[styles.dashMore, { color: PP.sub }]}>
                            +{totalReviews - MAX_REVIEW_PREVIEWS} more
                          </Text>
                        ) : null}
                      </View>
                    )}
                  </DashCard>

                  {/* ── Deposits & rules ──────────────────────────────────── */}
                  <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>{tr('providerProfile.ui.depositsRules')}</Text>

                  {/* Paired tinted tiles, the mode-select pair from the
                      reference. Portrait rather than letterboxed: the policies
                      tile has to show the actual rules, not a truncated
                      sentence claiming there are some. */}
                  <View style={styles.halfRow}>
                    <TouchableOpacity
                      style={[styles.tintCard, { width: halfWidth(screenWidth), backgroundColor: tintStrong, borderColor: PP.border }]}
                      onPress={handleEditPolicies}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={tr('providerProfile.myProfile.policies.editA11y')}
                    >
                      <View style={styles.tintHead}>
                        <Ionicons name="shield-checkmark-outline" size={14} color={accentColor} />
                        <Text style={[styles.tintEyebrow, { color: PP.sub }]}>{tr('providerProfile.myProfile.policies.eyebrow')}</Text>
                      </View>

                      <Text style={[styles.tintTitle, { color: PP.text }]} numberOfLines={1}>
                        {policyRows.length > 0 ? tr('providerProfile.myProfile.policies.section') : tr('providerProfile.myProfile.policies.none')}
                      </Text>

                      {policyRows.length === 0 ? (
                        <Text style={[styles.halfSub, { color: PP.sub }]} numberOfLines={4}>
                          {tr('providerProfile.myProfile.policies.noneSub')}
                        </Text>
                      ) : (
                        <View style={styles.policyList}>
                          {policyRows.slice(0, MAX_POLICY_PREVIEWS).map(row => (
                            <View key={row.label} style={styles.policyItem}>
                              <Ionicons name={row.icon} size={13} color={accentColor} />
                              <View style={styles.policyItemText}>
                                <Text style={[styles.policyLabel, { color: PP.sub }]} numberOfLines={1}>
                                  {row.label}
                                </Text>
                                <Text style={[styles.policyValue, { color: PP.text }]} numberOfLines={2}>
                                  {row.value}
                                </Text>
                              </View>
                            </View>
                          ))}
                          {policyRows.length > MAX_POLICY_PREVIEWS ? (
                            <Text style={[styles.policyMore, { color: PP.sub }]}>
                              +{policyRows.length - MAX_POLICY_PREVIEWS} more
                            </Text>
                          ) : null}
                        </View>
                      )}
                    </TouchableOpacity>

                    {/* Branding moved out: it's already the palette button on
                        the header, and a second door to it was worth less than
                        two numbers nothing else on this screen reports. Both
                        open the analytics screen that owns the detail. */}
                    <View style={[styles.tintColumn, { width: halfWidth(screenWidth) }]}>
                      <TouchableOpacity
                        style={[styles.tintCardShort, { backgroundColor: tintSoft, borderColor: PP.border }]}
                        onPress={handleOpenAnalytics}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={tr('providerProfile.myProfile.openAnalyticsA11y')}
                      >
                        <View style={styles.tintHead}>
                          <Ionicons name="bookmark-outline" size={13} color={accentColor} />
                          <Text style={[styles.tintEyebrow, { color: PP.sub }]}>{tr('providerProfile.myProfile.savedBy')}</Text>
                        </View>
                        <View style={styles.shortBody}>
                          <Text style={[styles.shortValue, { color: PP.text }]}>
                            {bookmarkCount === null ? '—' : bookmarkCount}
                          </Text>
                          <Text style={[styles.shortSub, { color: PP.sub }]} numberOfLines={2}>
                            {bookmarkCount === 1 ? tr('providerProfile.myProfile.clientSingle') : tr('providerProfile.myProfile.clientSeveral')}
                          </Text>
                        </View>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.tintCardShort, { backgroundColor: tintStrong, borderColor: PP.border }]}
                        onPress={handleOpenAnalytics}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityLabel={tr('providerProfile.myProfile.openAnalyticsA11y')}
                      >
                        <View style={styles.tintHead}>
                          <Ionicons name="flame-outline" size={13} color={accentColor} />
                          <Text style={[styles.tintEyebrow, { color: PP.sub }]}>{tr('providerProfile.myProfile.mostBooked')}</Text>
                        </View>
                        {/* 90 days, and only confirmed or completed — an empty
                            state here means nobody booked, not that the tile
                            failed to load. */}
                        <Text style={[styles.shortTitle, { color: PP.text }]} numberOfLines={2}>
                          {serviceBookings === null ? '—' : (topService?.name ?? 'No bookings yet')}
                        </Text>
                        {topService ? (
                          <Text style={[styles.shortSub, { color: PP.sub }]} numberOfLines={1}>
                            {tr('providerProfile.ui.in90Days', { count: topService.count })}
                          </Text>
                        ) : null}
                      </TouchableOpacity>
                    </View>
                  </View>

                  <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>WHAT CLIENTS BOOK</Text>
                  <ServiceBookingCharts summary={serviceBookings} palette={dashPalette} />

                  {/* ── Loyalty card: the artist's own stamp card, set up and
                      previewed on its own screen. Sits above her work so
                      it's found where she looks after her page. ──────────── */}
                  <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>{tr('providerProfile.myProfile.loyalty.section')}</Text>
                  <TouchableOpacity
                    style={styles.dashCardShadow}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      navigation.navigate('LoyaltyCard');
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityLabel={tr('providerProfile.myProfile.loyalty.title')}
                  >
                    <BlurView
                      intensity={cardBlurIntensity}
                      tint={cardBlurTint}
                      style={[styles.dashCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                    >
                      <LinearGradient
                        colors={cardHighlightColors}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                        style={styles.cardHighlight}
                      />
                      <View style={styles.dashHeader}>
                        <Ionicons name="star-outline" size={18} color={accentColor} />
                        <View style={styles.dashHeaderText}>
                          <Text style={[styles.dashTitle, { color: PP.text }]}>{tr('providerProfile.myProfile.loyalty.title')}</Text>
                          <Text style={[styles.dashBigSub, { color: PP.sub }]}>{tr('providerProfile.myProfile.loyalty.sub')}</Text>
                        </View>
                        <Ionicons name="chevron-forward" size={16} color={PP.sub} />
                      </View>
                    </BlurView>
                  </TouchableOpacity>

                  {/* ── Portfolio ──────────────────────────────────────────── */}
                  <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>{tr('providerProfile.myProfile.work.section')}</Text>

                  <View style={styles.dashCardShadow}>
                    <BlurView
                      intensity={cardBlurIntensity}
                      tint={cardBlurTint}
                      style={[styles.dashCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                    >
                      <LinearGradient
                        colors={cardHighlightColors}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                        style={styles.cardHighlight}
                      />
                      <View style={styles.dashHeader}>
                        <View style={styles.dashHeaderText}>
                          <Text style={[styles.dashEyebrow, { color: PP.sub }]}>{tr('providerProfile.myProfile.work.eyebrow')}</Text>
                          <Text style={[styles.dashBigValue, { color: PP.text }]}>
                            {workPhotos.length === 1 ? tr('providerProfile.ui.n1Photo') : tr('providerProfile.ui.nPhotos', { count: workPhotos.length })}
                          </Text>
                          <Text style={[styles.dashBigSub, { color: PP.sub }]}>
                            {workPhotos.length === 0
                              ? tr('providerProfile.myProfile.work.empty')
                              : tr('providerProfile.myProfile.work.sub')}
                          </Text>
                        </View>
                        <TouchableOpacity
                          style={[styles.addChip, { borderColor: PP.border }]}
                          onPress={() => {
                            Haptics.selectionAsync().catch(() => {});
                            void handleAddPhotos();
                          }}
                          disabled={photoUploading}
                          activeOpacity={0.7}
                          accessibilityRole="button"
                          accessibilityLabel={tr('providerProfile.goLive.step.portfolio')}
                        >
                          {photoUploading ? (
                            <ActivityIndicator size="small" color={accentColor} />
                          ) : (
                            <>
                              <Ionicons name="add" size={15} color={accentColor} />
                              <Text style={[styles.addChipText, { color: accentColor }]}>{tr('common.add')}</Text>
                            </>
                          )}
                        </TouchableOpacity>
                      </View>

                      {/* A rail, not a 3-across grid: portrait tiles at the
                          size clients actually see them, bleeding off the card
                          edge so it reads as a strip you scroll rather than a
                          form field. The add tile leads it, so the first thing
                          an empty portfolio offers is the way to fill it. */}
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.photoRail}
                        contentContainerStyle={styles.photoRailContent}
                      >
                        {workPhotos.slice(0, MAX_PORTFOLIO_TILES).map((item, index) => (
                          <View key={item.id} style={styles.photoWrap}>
                            {index < PORTFOLIO_FIRST_TILES || lowerSectionsReady ? (
                              <Image
                                source={{ uri: item.image_url }}
                                style={[styles.photo, { borderColor: PP.border }]}
                                resizeMode="cover"
                                fadeDuration={0}
                              />
                            ) : (
                              <View
                                style={[
                                  styles.photo,
                                  { borderColor: PP.border, backgroundColor: withAlpha(PP.text, 0.06) },
                                ]}
                              />
                            )}
                            <TouchableOpacity
                              style={styles.photoRemove}
                              onPress={() => {
                                Haptics.selectionAsync().catch(() => {});
                                handleRemovePhoto(item);
                              }}
                              hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                              accessibilityRole="button"
                              accessibilityLabel={tr('providerProfile.myProfile.work.removeA11y')}
                            >
                              <Ionicons name="close" size={13} color="#FFFFFF" />
                            </TouchableOpacity>
                          </View>
                        ))}

                        {workPhotos.length > MAX_PORTFOLIO_TILES ? (
                          <View style={[styles.photoMore, { borderColor: PP.border }]}>
                            <Text style={[styles.photoMoreText, { color: PP.sub }]}>
                              +{workPhotos.length - MAX_PORTFOLIO_TILES}
                            </Text>
                          </View>
                        ) : null}
                      </ScrollView>
                    </BlurView>
                  </View>

                  {/* ── Today, the other card ──────────────────────────────── */}
                  {cardsOnTop ? todaySummaryCard : todayBookingCards}

                  {/* ── Recent activity ────────────────────────────────────── */}
                  {recentBookings.length > 0 ? (
                    <>
                      <View style={styles.rowHeader}>
                        <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>RECENT ACTIVITY</Text>
                        <TouchableOpacity
                          onPress={handleOpenRecentActivity}
                          activeOpacity={0.7}
                          accessibilityRole="button"
                          accessibilityLabel={tr('providerProfile.ui.seeAllRecentBookings')}
                        >
                          <Text style={[styles.rowHeaderLink, { color: pageAccent }]}>{tr('common.seeAll')}</Text>
                        </TouchableOpacity>
                      </View>
                      <View style={styles.dashCardShadow}>
                        <BlurView
                          intensity={cardBlurIntensity}
                          tint={cardBlurTint}
                          style={[styles.dashCard, styles.recentCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                        >
                          <LinearGradient
                            colors={cardHighlightColors}
                            start={{ x: 0, y: 0 }}
                            end={{ x: 0, y: 1 }}
                            style={styles.cardHighlight}
                          />
                          {recentBookings.map((booking, i) => (
                            <RecentBookingRow
                              key={booking.id}
                              booking={booking}
                              onPress={handleOpenBooking}
                              textColor={PP.text}
                              subTextColor={PP.sub}
                              borderColor={PP.border}
                              isLast={i === recentBookings.length - 1}
                            />
                          ))}
                        </BlurView>
                      </View>
                    </>
                  ) : null}

                  {/* ── Manage ─────────────────────────────────────────────── */}
                  <View style={styles.rowHeader}>
                    <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>{tr('providerProfile.myProfile.manage')}</Text>
                    <TouchableOpacity onPress={handleEditProfile} activeOpacity={0.7}>
                      <Text style={[styles.rowHeaderLink, { color: pageAccent }]}>{tr('providerProfile.myProfile.editProfile')}</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.dashCardShadow}>
                    <BlurView
                      intensity={cardBlurIntensity}
                      tint={cardBlurTint}
                      style={[styles.dashCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                    >
                      <LinearGradient
                        colors={cardHighlightColors}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                        style={styles.cardHighlight}
                      />
                      <View style={styles.quickRow}>
                        {quickActions.map(action => (
                          <TouchableOpacity
                            key={action.key}
                            style={[styles.quickItem, { width: (screenWidth - 76) / 5 }]}
                            onPress={() => {
                              Haptics.selectionAsync().catch(() => {});
                              action.onPress();
                            }}
                            activeOpacity={0.7}
                            accessibilityRole="button"
                            accessibilityLabel={action.label}
                          >
                            <View
                              style={[
                                styles.quickCircle,
                                { backgroundColor: tintStrong, borderColor: PP.border },
                              ]}
                            >
                              <Ionicons name={action.icon} size={18} color={accentColor} />
                            </View>
                            <Text style={[styles.quickLabel, { color: PP.sub }]} numberOfLines={1}>
                              {action.label}
                            </Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    </BlurView>
                  </View>

                  <View style={styles.dashCardShadow}>
                    <BlurView
                      intensity={cardBlurIntensity}
                      tint={cardBlurTint}
                      style={[styles.dashCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                    >
                      <LinearGradient
                        colors={cardHighlightColors}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                        style={styles.cardHighlight}
                      />
                      <ManageScheduleRows
                        release={releaseQuickView}
                        onOpenRelease={handleOpenRelease}
                        calendarView={calendarView}
                        onChangeCalendarView={setCalendarView}
                        textColor={PP.text}
                        subTextColor={PP.sub}
                        accentColor={accentColor}
                        onAccentColor={isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740'}
                        chipBg={tintSoft}
                        borderColor={PP.border}
                      />
                    </BlurView>
                  </View>

                  {/* ── How you take bookings ──────────────────────────────── */}
                  <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>{tr('providerProfile.myProfile.howYouTakeBookings')}</Text>

                  <View style={styles.availabilityWrap}>
                    <AvailabilityCard
                      summary={availability}
                      loading={availabilityLoading}
                      cardBg={cardBg}
                      blurIntensity={cardBlurIntensity}
                      blurTint={cardBlurTint}
                      borderColor={PP.border}
                      textColor={PP.text}
                      subTextColor={PP.sub}
                      accentColor={accentColor}
                      onEditSchedule={handleEditSchedule}
                    />
                  </View>

                  {/* Mounted with the lower cards: it runs its own payout read
                      on focus, which the top of the page shouldn't wait on. */}
                  {STRIPE_CONNECT_PAYOUTS_ENABLED && lowerSectionsReady && (
                    <>
                      <Text style={[styles.sectionLabel, { color: pageInk.sub }]}>{tr('providerProfile.myProfile.payouts')}</Text>
                      <View style={styles.availabilityWrap}>
                        <ProviderPayoutSummaryCard
                          cardBg={cardBg}
                          blurIntensity={cardBlurIntensity}
                          blurTint={cardBlurTint}
                          borderColor={PP.border}
                          textColor={PP.text}
                          subTextColor={PP.sub}
                          accentColor={accentColor}
                          onOpenPayments={handleOpenPayments}
                        />
                      </View>
                    </>
                  )}

                  {statusLeads ? null : statusSection}
                </>
              ) : (
                <>
                  {/* ── Services ───────────────────────────────────────────── */}
                  {catalogue.groups.length === 0 ? (
                    <View style={styles.dashCardShadow}>
                      <BlurView
                        intensity={cardBlurIntensity}
                        tint={cardBlurTint}
                        style={[styles.dashCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                      >
                        <LinearGradient
                          colors={cardHighlightColors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 0, y: 1 }}
                          style={styles.cardHighlight}
                        />
                        <Text style={[styles.dashTitle, { color: PP.text }]}>{tr('providerProfile.myProfile.noServices')}</Text>
                        {/* Categories are created with the rest of the profile, so
                            the very first one still starts there — there's nothing
                            for an "add a service" button here to add it to yet. */}
                        <DashEmpty
                          palette={dashPalette}
                          text={tr('providerProfile.myProfile.noServicesSub')}
                        />
                        <TouchableOpacity
                          style={[styles.primaryButton, { backgroundColor: accentColor }]}
                          onPress={handleEditProfile}
                          activeOpacity={0.85}
                        >
                          <Text style={[styles.primaryButtonText, { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>{tr('providerProfile.myProfile.setUpServices')}</Text>
                        </TouchableOpacity>
                      </BlurView>
                    </View>
                  ) : (
                    <>
                    <FindabilityCard services={services} palette={dashPalette} onEdit={openEditService} />
                    {/* A price list per category rather than a grid of tiles.
                       It reads down like a salon's price board, fits far more
                       of the catalogue on screen, and folds hidden services
                       away instead of fading them in among the live ones.
                       Each card only gets togglingId when the row being
                       toggled is its own, so the other cards' memo holds. */}
                    {catalogue.groups.map(group => (
                      <ServiceCategoryCard
                        key={group.name}
                        name={group.name}
                        items={group.items}
                        palette={dashPalette}
                        togglingId={group.items.some(service => service.id === togglingId) ? togglingId : null}
                        onAdd={openNewService}
                        onEdit={openEditService}
                        onToggleActive={handleToggleActive}
                        swipe={rowSwipe}
                      />
                    ))}
                    </>
                  )}
                </>
              )}
            </View>
          </View>
        </ScrollView>
        {providerSlug ? (
          <ProviderProfileQrSheet
            visible={profileQrVisible}
            providerSlug={providerSlug}
            providerName={providerData.providerName || 'your business'}
            isLive={goLive?.isLive !== false}
            accentColor={accentColor}
            backgroundColor={PP.card}
            textColor={PP.text}
            subtextColor={PP.sub}
            borderColor={PP.border}
            onClose={() => setProfileQrVisible(false)}
          />
        ) : null}
        {/* Waits behind the Fully Booked certificate rather than stacking a
            second full-screen Modal on top of it. */}
        <CoachMarkTour
          visible={showTour && isFocused && !certificate}
          steps={visibleTourSteps}
          onFinish={finishTour}
        />
        {certificate ? (
          <FullyBookedCertificate
            visible
            providerName={providerData.providerName || 'Your business'}
            throughDate={certificate.throughDate}
            filledAt={certificate.filledAt}
            isDarkMode={isDarkMode}
            onDone={() => closeCertificate()}
            onManageSchedule={() => closeCertificate(() => navigation.navigate('ProviderSchedule'))}
          />
        ) : null}
      </SafeAreaView>

      <ServiceEditorSheet
        visible={editorOpen}
        initial={editorInitial}
        categoryName={editingCategory}
        fallbackKind={providerData?.providerService ?? null}
        isNew={editingId == null}
        saving={saving}
        palette={editorPalette}
        onSave={handleSaveService}
        // Info Packs and Forms go with CERVICED bookings, which link-only
        // providers don't take.
        {...(myBookingMode === 'external' ? {} : { onSaveAndOpen: handleSaveService })}
        onClose={closeEditor}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  heroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },

  // Empty state
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  profileLoadingShell: {
    flex: 1,
    overflow: 'hidden',
  },
  // Each bone sits inside the same line box as the text it stands in for, so
  // the header is the same height before and after the data arrives.
  profileLoadingName: {
    width: '72%',
    height: 24,
    marginVertical: 4,
    borderRadius: 8,
  },
  profileLoadingHandle: {
    width: '48%',
    height: 11,
    marginTop: 9,
    borderRadius: 6,
  },
  profileLoadingAvatar: {
    borderWidth: 0,
  },
  profileLoadingStatValue: {
    width: 34,
    height: 20,
    marginTop: 2,
    marginBottom: 3,
    borderRadius: 6,
  },
  profileLoadingStatLabel: {
    width: 54,
    height: 10,
    marginTop: 4,
    marginBottom: 2,
    borderRadius: 5,
  },
  profileLoadingCircle: {
    borderWidth: 0,
  },
  profileLoadingTabBar: {
    borderWidth: 0,
  },
  profileLoadingTabSelected: {
    flex: 1,
    height: 35,
    borderRadius: 18,
    backgroundColor: NEUTRAL_CARD,
  },
  profileLoadingTab: {
    flex: 1,
    height: 35,
  },
  profileLoadingLabel: {
    width: 112,
    height: 10,
    marginTop: 8,
    marginBottom: 12,
    borderRadius: 5,
  },
  profileLoadingCard: {
    marginBottom: 14,
    borderWidth: 0,
    backgroundColor: NEUTRAL_CARD,
  },
  profileLoadingCardTitle: {
    width: '46%',
    height: 18,
    borderRadius: 7,
  },
  profileLoadingLine: {
    height: 12,
    marginTop: 16,
    borderRadius: 6,
  },
  profileLoadingLineShort: {
    width: '66%',
    height: 12,
    marginTop: 9,
    borderRadius: 6,
  },
  profileLoadingTile: {
    borderWidth: 0,
  },
  emptyTitle: {
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 10,
    textAlign: 'center',
  },
  emptySubtitle: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 30,
  },
  setupButton: {
    paddingHorizontal: 32,
    paddingVertical: 14,
    borderRadius: 12,
  },
  setupButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },

  // Identity header, laid out like the reference: the name is the loudest
  // thing on screen, the avatar is pushed to the right rather than centred,
  // and the counts sit under both as columns instead of a sentence.
  profileHeader: {
    paddingHorizontal: 20,
    paddingTop: 26,
    paddingBottom: 22,
  },
  identityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  identityText: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  // The reference's headline treatment: heavy, uppercase, tight, and the
  // loudest thing above the fold — not a serif nameplate.
  displayName: {
    flexShrink: 1,
    fontFamily: 'BakbakOne-Regular',
    fontSize: 28,
    lineHeight: 32,
    letterSpacing: -0.2,
    textTransform: 'uppercase',
  },
  // Sits on the first line's cap height rather than centring between two
  // wrapped lines of a 34pt title.
  verifiedTick: {
    marginTop: 6,
  },
  handle: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 13,
    letterSpacing: 0.4,
    marginTop: 4,
  },
  // Keep the business logo prominent without crowding the name on small screens.
  avatar: {
    width: 76,
    height: 76,
    borderRadius: 38,
    borderWidth: 2,
    borderColor: 'rgba(255, 253, 251, 0.9)',
  },
  avatarFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitials: {
    color: '#FFFFFF',
    fontFamily: 'BakbakOne-Regular',
    fontSize: 26,
  },
  statRow: {
    flexDirection: 'row',
    marginTop: 20,
  },
  // Fixed-width columns, not flex: the reference's stats are left-aligned in a
  // row that stops well before the right edge, and spreading them edge to edge
  // reads as a table instead.
  stat: {
    width: 92,
  },
  statValue: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 21,
    lineHeight: 25,
  },
  statLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    marginTop: 1,
  },
  actionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 20,
  },
  primaryAction: {
    flex: 1,
    minHeight: 48,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryActionText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    letterSpacing: 0.4,
  },
  // Red on every hero, like a notification badge (see InfoReg's Services tab).
  attentionBadge: {
    position: 'absolute',
    top: -6,
    right: -4,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#D93025',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  attentionBadgeText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '800',
    lineHeight: 14,
  },
  circleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  circleAction: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  heroTextShadow: {
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  contentSheet: {
    borderTopLeftRadius: SHEET_LIP_RADIUS,
    borderTopRightRadius: SHEET_LIP_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  // Radius + overflow live on this INNER view, separate from contentSheet's
  // shadow — iOS silently drops a view's shadow when overflow:'hidden' is set
  // on that same view, so clip and shadow must be on different layers.
  contentSheetClip: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 130,
    borderTopLeftRadius: SHEET_LIP_RADIUS,
    borderTopRightRadius: SHEET_LIP_RADIUS,
    overflow: 'hidden',
  },
  // Dashboard / Services switch, sitting above everything in the sheet.
  tabBar: {
    flexDirection: 'row',
    gap: 4,
    padding: 4,
    marginBottom: 18,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
  },
  tab: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
    paddingVertical: 10,
    borderRadius: 18,
  },
  tabLabel: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    letterSpacing: 0.9,
  },

  // Section headings
  rowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  rowHeaderLink: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    marginBottom: 10,
    marginTop: 6,
  },
  sectionLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 1.4,
    marginBottom: 10,
    marginTop: 6,
  },

  // Shared card chrome. Shadow lives on the outer wrapper, separate from the
  // card's own overflow:'hidden' — iOS silently drops a view's shadow when
  // overflow:'hidden' is set on that same view.
  dashCardShadow: {
    marginBottom: 14,
    borderRadius: 26,
    shadowColor: '#B87E92',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 14,
    elevation: 3,
  },
  dashCard: {
    padding: 18,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  // The rows carry their own vertical padding.
  recentCard: {
    paddingVertical: 6,
  },
  halfRow: {
    flexDirection: 'row',
    gap: HALF_GAP,
    marginBottom: 14,
  },
  halfSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    lineHeight: 15,
    marginTop: 8,
  },
  cardHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 60,
  },
  dashHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  dashHeaderText: {
    flex: 1,
  },
  dashEyebrow: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 1.1,
    marginBottom: 4,
  },
  dashTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
    lineHeight: 22,
  },
  // The reference's headline number: the count is the loudest thing in the
  // card, with the sentence demoted underneath it.
  dashBigValue: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 30,
    lineHeight: 35,
  },
  dashBigSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    lineHeight: 16,
    marginTop: 4,
  },
  dashValue: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
  },
  dashBody: {
    marginTop: 12,
  },
  dashMore: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 0.3,
    marginTop: 10,
  },
  dashEmpty: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 12,
    opacity: 0.85,
  },

  // Buttons
  addChip: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    minWidth: 62,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  addChipText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
  },
  primaryButton: {
    borderRadius: 14,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 16,
  },
  primaryButtonText: {
    fontFamily: 'BakbakOne-Regular',
    color: '#FFFFFF',
    fontSize: 14,
  },

  // Service price list
  menuCard: {
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  menuCardHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 12,
  },
  menuCardTitle: {
    flexShrink: 1,
    fontFamily: 'BakbakOne-Regular',
    fontSize: 19,
    letterSpacing: 0.4,
  },
  menuCardCount: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
  },
  // Help clients find your services: its line is a sentence, so it sits
  // under the title across the card's full width.
  menuCardHeaderStacked: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    gap: 4,
  },
  menuCardNote: {
    fontSize: 12,
    lineHeight: 16,
  },
  menuCardFold: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  menuCardFoldText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
  },
  menuCardAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 18,
    paddingTop: 13,
    paddingBottom: 15,
  },
  menuCardAddText: {
    flexShrink: 1,
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    letterSpacing: 0.4,
  },
  serviceRow: {
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  // Inset from the left like an iOS list, so the rules read as dividing rows
  // rather than boxing each one.
  serviceRowRule: {
    position: 'absolute',
    top: 0,
    left: 18,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  serviceRowLine: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  serviceRowName: {
    flexShrink: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 15,
    lineHeight: 19,
  },
  // A dotted leader, the way a salon's price board joins a treatment to its
  // price. iOS only draws a dotted border when all four sides have one, so the
  // dots are a whole bordered box clipped down to its top edge.
  serviceRowLeader: {
    flex: 1,
    minWidth: 12,
    height: 2,
    marginHorizontal: 6,
    marginBottom: 5,
    overflow: 'hidden',
  },
  serviceRowLeaderDots: {
    height: 6,
    borderWidth: 2,
    borderStyle: 'dotted',
    borderRadius: 1,
  },
  serviceRowPrice: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 16,
    lineHeight: 20,
    fontVariant: ['tabular-nums'],
  },
  serviceRowMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  serviceRowMetaText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
  },
  serviceRowTag: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  serviceRowTagText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 9,
    letterSpacing: 0.9,
  },
  // The same red mark and note as the service's card in Edit Profile.
  serviceRowBadge: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#D93025',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 7,
    marginBottom: 2,
  },
  serviceRowBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 13,
  },
  serviceRowNote: {
    color: '#D93025',
  },
  serviceRowShow: {
    marginLeft: 'auto',
  },
  serviceRowShowText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
  },
  serviceRowHide: {
    width: 88,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  serviceRowHideText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    letterSpacing: 0.6,
  },

  // Portfolio grid
  // Negative margins cancel the card's own padding so the rail runs to both
  // edges, then the content padding puts the first tile back on the grid.
  photoRail: {
    marginTop: 16,
    marginHorizontal: -18,
  },
  photoRailContent: {
    paddingHorizontal: 18,
    gap: PHOTO_GAP,
  },
  photoWrap: {
    width: PHOTO_W,
    height: PHOTO_H,
  },
  photo: {
    width: '100%',
    height: '100%',
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
  },
  photoRemove: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoMore: {
    width: PHOTO_W,
    height: PHOTO_H,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoMoreText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
  },


  // Live status card
  statusCard: {
    padding: 20,
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  statusHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginBottom: 4,
  },
  statusTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 22,
    lineHeight: 27,
  },
  statusDetail: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    lineHeight: 18,
    marginTop: 6,
  },
  groupRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  groupName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    letterSpacing: 0.3,
  },
  groupNext: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 11.5,
    marginTop: 2,
  },
  groupLeft: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
  },
  requiredTag: {
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  requiredTagText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 9,
    letterSpacing: 0.6,
  },
  statusBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 14,
  },
  ringWrap: {
    width: RING_SIZE,
    height: RING_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Absolute so the readout centres on the ring rather than pushing it.
  ringLabel: {
    position: 'absolute', top: 0, right: 0, bottom: 0, left: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringValue: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 31,
    lineHeight: 35,
  },
  ringUnit: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 9,
    letterSpacing: 0.6,
  },
  ringWord: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 9,
    letterSpacing: 1,
    marginTop: 3,
    textTransform: 'uppercase',
  },
  statusText: {
    flex: 1,
  },
  inkPill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 18,
    marginTop: 12,
  },
  inkPillText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    letterSpacing: 0.8,
  },
  stepList: {
    marginTop: 18,
  },

  // Quick actions — the reference's routine row.
  quickRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  quickItem: {
    alignItems: 'center',
    gap: 8,
  },
  quickCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  quickLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 0.2,
  },

  // Paired tinted tiles. Fixed height so the two agree on a baseline even when
  // one carries swatches and the other doesn't.
  // Grows with the rules so none get cut off; the tiles beside it stretch to match.
  tintCard: {
    minHeight: 214,
    padding: 16,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  tintHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  tintEyebrow: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 0.4,
  },
  tintTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
    lineHeight: 22,
    marginTop: 10,
  },
  // The actual rules, stacked — the whole reason this tile got taller.
  policyList: {
    marginTop: 12,
    gap: 10,
  },
  policyItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
  },
  policyMore: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 0.3,
  },
  policyItemText: {
    flex: 1,
  },
  policyLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  policyValue: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    lineHeight: 16,
  },
  // Two landscape tiles stacked beside the tall policies tile, summing to its
  // height so the row stays square-cornered rather than ragged.
  tintColumn: {
    gap: HALF_GAP,
  },
  tintCardShort: {
    flex: 1,
    minHeight: (214 - HALF_GAP) / 2,
    padding: 14,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  shortBody: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    marginTop: 4,
  },
  shortValue: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 34,
    lineHeight: 39,
  },
  shortTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    lineHeight: 19,
    marginTop: 6,
  },
  shortSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    lineHeight: 15,
  },

  availabilityWrap: {
    marginBottom: 14,
  },

  // Reviews
  reviewItem: {
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  reviewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  reviewerName: {
    flex: 1,
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
  },
  reviewRating: {
    flexDirection: 'row',
    gap: 1,
  },
  reviewDate: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
  },
  reviewReportBtn: { alignSelf: 'flex-start', marginTop: 6 },
  reviewReportText: { fontSize: 11, textDecorationLine: 'underline' },
  reviewComment: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    lineHeight: 18,
  },
});
