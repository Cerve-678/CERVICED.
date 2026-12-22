import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { BUSINESS_TYPE_OPTS } from '../../features/business-details/options';
import type { BusinessType, LogoCardSlot, LogoFraming } from '../../types/database';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  FlatList,
  TouchableOpacity,
  useWindowDimensions,
  LayoutAnimation,
  Platform,
} from 'react-native';
import type { ViewInstance } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFocusEffect, useIsFocused, useNavigation } from '@react-navigation/native';
import * as Haptics from 'expo-haptics';

// NAVIGATION IMPORTS - CORRECTED PATH
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { HomeStackParamList } from '../../navigation/types';

// Import your icons from IconLibrary
import { BellIcon, SearchIcon } from '../../components/IconLibrary';
import { useTheme } from '../../contexts/ThemeContext';
import { useBooking } from '../../contexts/BookingContext';
import { useAuth } from '../../contexts/AuthContext';
import userLearningService from '../../services/userLearningService';
import { HairTypeSelector } from '../../features/home/HairTypeSelector';
import { ProviderCard } from '../../features/home/ProviderCard';
import { ListingTile } from '../../features/home/ListingTile';
import { WideProviderCard } from '../../features/home/WideProviderCard';
import { listingPlaceLine } from '../../features/providers/listing-page/listingPage';
import { LogoCircle } from '../../components/FramedLogo';
import { ServiceButton } from '../../features/home/ServiceButton';
import { SkeletonSection } from '../../features/home/SkeletonSection';
import { useRevealTogether } from '../../features/home/useRevealTogether';
import { useUnreadNotificationCount } from '../../features/notifications/useUnreadNotificationCount';
import LocationModal from '../../features/home/LocationModal';
import { useBookmarkStore } from '../../stores/useBookmarkStore';
import { storage, STORAGE_KEYS } from '../../utils/storage';
import { resolveClientLocation, savePhoneLocationChoice } from '../../services/clientLocationService';
import { geocodeUkPlace } from '../../services/ukGeocode';
import { TOUR_KEYS } from '../../utils/coachMarkTours';
import { resolveTourForUser, recordTourSeen } from '../../services/tourService';
import { getOwnProviderIds, getProviders, getActivePromotions, getNewProviders, getTopRatedProviders, getTrendingProviders, getFeaturedListings, getTreatmentListings, getListingsNear, getBookmarkedListings, getDiscoverServices, getProviderIdsByServiceAudience, getProvidersAvailability, prefetchProviderBySlug, type ProviderAvailabilityInfo, type DirectoryListingRow, type HomeTreatment } from '../../services/databaseService';
import type { PublicProviderSummary, PublicPromotionWithProvider, DiscoverServiceWithProvider } from '../../types/database';
import { HOME_SECTIONS } from '../../config/homeSections';
import { logger } from '../../utils/logger';
import { getDistanceKm, formatMiles, KM_PER_MILE } from '../../utils/distance';
import { HOME_AREAS, areaFor, betweenMaleKidsSlot, homeAreaByKey, isInArea, type HomeArea } from '../../features/home/homeAreas';
import { shuffle, shuffleWithDifferentFirst } from '../../utils/shuffle';
import { useReshuffleWhenHidden } from '../../features/home/useReshuffleWhenHidden';
import { keepShownOrder, updateShownInPlace } from '../../utils/keepShownOrder';
import { readHomeSnapshot, writeHomeSnapshot, HOME_SNAPSHOT_VERSION } from '../../features/home/homeSnapshot';
import { withTimeout } from '../../utils/withTimeout';
import { CoachMarkTour, CoachMarkStep } from '../../components/CoachMarkTour';
import { useCircleMoment } from '../../features/social/useCircleMoment';
import { RecommendHomeCard } from '../../features/social/RecommendHomeCard';
import { ComingUpRail } from '../../features/home/ComingUpRail';
import { MaintenancePillRail } from '../../features/home/MaintenancePillRail';
import { maintenancePillCards } from '../../features/home/maintenancePills';
import { useMaintenanceSummary } from '../../features/maintenance/useMaintenanceSummary';
import { navigateNested } from '../../navigation/rootNavigate';
import { bookingsCountBadge, comingUpCards } from '../../features/home/comingUp';
import { WhereIGoIntroSheet } from '../../features/social/WhereIGoIntroSheet';
import { semanticColors } from '../../features/maintenance/ui';
import { tabBarSpotlightRect } from '../../components/IslandPillTabBar';
import { OFFERS_ENABLED, AUDIENCE_SERVICE_PHOTOS_ENABLED } from '../../constants/featureFlags';
import { PortfolioCard } from '../../features/explore/PortfolioCard';
import type { PortfolioItem, ServiceCategory } from '../../types/providers';
import { toPickList } from '../../features/beauty-profile/pickList';
import { tr, trp, useTranslation } from '../../i18n';

// NAVIGATION TYPES
type HomeScreenNavigationProp = NativeStackNavigationProp<HomeStackParamList, 'HomeMain'>;

// FILTER TYPES
// serviceType values are the real business_type column values (see
// DbProvider) — this used to collapse 'salon' and 'studio' into a single
// vague "Store" option that didn't match what a provider actually picked at
// registration (InfoRegScreen's own picker: Salon / Studio / Home Studio /
// Mobile). Mirrors SearchScreen.tsx's FilterOptions.
// Filter chips for business type: 'all' plus every real business_type value,
// labelled exactly as the provider's own picker labels them.
const SERVICE_TYPE_FILTERS: { label: string; value: 'all' | BusinessType }[] = [
  { get label() { return tr('common.all'); }, value: 'all' },
  ...BUSINESS_TYPE_OPTS.map(o => ({ label: o.label, value: o.value })),
];

interface FilterOptions {
  sortBy: 'recommended' | 'nearest' | 'highest-rated' | 'available-now';
  availability: 'any' | 'today' | 'tomorrow' | 'this-week';
  priceRange?: { min: number; max: number };
  rating?: number;
  distance?: number;
  serviceType?: 'all' | BusinessType;
}

// Offer type definition
interface Offer {
  id: string;
  title: string;
  description: string;
  discount: string;
  validUntil: string;
  providerName: string;
  logo: any;
  logoFraming: LogoFraming | null;
  service?: string;
}

// Provider type definition
interface Provider {
  id: string;   // UUID — used for bookmark matching
  slug: string; // slug — used for navigation to ProviderProfile
  name: string;
  service: string;
  logo: any;
  logoFraming: LogoFraming | null;
  rating: number;
  /** How many reviews the rating rests on (Top rated's card shows it). */
  reviewCount?: number;
  priceTier: 'budget' | 'mid' | 'premium' | 'luxury' | null;
  businessType: BusinessType | null;
  latitude: number | null;
  longitude: number | null;
  distanceKm?: number; // populated by nearbyProviders when the user's location is known
  /** A "Not on CERVICED yet" listing, not a live provider: its card says so
   *  and opens its listing page (by id; a listing has no live profile). */
  isListing?: boolean;
  /** The area in the business's own words ("Peckham"), for a card's fact
   *  line: a listing's tile, and Top rated's wide card. */
  place?: string | null;
}

/** A directory listing as a Home card: Artists to know, and listings a client
 *  has bookmarked into Your Providers. */
function mapListingToCard(row: DirectoryListingRow): Provider {
  return {
    id: row.id,
    slug: row.id,
    name: row.display_name,
    service: row.service_category,
    logo: row.logo_url ? { uri: row.logo_url } : null,
    logoFraming: null,
    rating: 0,
    priceTier: null,
    businessType: null,
    latitude: row.latitude,
    longitude: row.longitude,
    isListing: true,
    place: listingPlaceLine(row.location_text, null),
  };
}

// Home should become useful as soon as its first rail is ready. The rest of
// the browse catalogue is appended after that initial paint instead of making
// the first request fetch every provider in one large response.
const HOME_INITIAL_PROVIDER_LIMIT = 40;
// What Home waits for before showing its sections, all together. Each read
// used to paint as it landed, so sections appeared one above another and the
// page jumped five or six times on the way in, which looked like Home
// reloading. The listing rows (Artists to know, the treatment rows, the area
// rows) and the maintenance pills joined Home later and used to land after
// it was shown, pushing everything under them down, so they're waited for
// too. Near You and the Men's/Kids service photos sit further down and keep
// their own timing.
const HOME_REVEAL_PARTS = ['providers', 'bookmarks', 'serviceOrder', 'recommended', 'rails', 'availability', 'listings', 'areas', 'maintenance'] as const;
type HomeRevealPart = typeof HOME_REVEAL_PARTS[number];
// Longest Home holds its skeleton for that. On a slow connection it shows
// what it has by then and the rest arrives as before.
const HOME_REVEAL_MAX_WAIT_MS = 1500;
const HOME_REMAINING_PROVIDER_LIMIT = 160;

const ProviderRail = React.memo(function ProviderRail({
  providers,
  keyPrefix,
  onProviderPress,
  cardStyle,
  blurStyle,
  logoSlot,
}: {
  providers: Provider[];
  keyPrefix: string;
  onProviderPress: (provider: Provider) => void;
  cardStyle: any;
  blurStyle: any;
  /** Which of the provider's framed card shapes these cards are. */
  logoSlot: LogoCardSlot;
}) {
  return (
    <FlatList
      horizontal
      data={providers}
      keyExtractor={provider => `${keyPrefix}-${provider.id}`}
      renderItem={({ item }) => (
        <ProviderCard
          provider={item}
          onPress={() => onProviderPress(item)}
          style={cardStyle}
          blurStyle={blurStyle}
          logoSlot={logoSlot}
          subLine={item.isListing ? tr('discover.notOnCerviced') : undefined}
          wholeLogo={item.isListing}
        />
      )}
      showsHorizontalScrollIndicator={false}
      style={styles.categoryScroll}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
    />
  );
});

const DEFAULT_NEARBY_RADIUS_MILES = 10;
/** Near you's providers: three screens of its two-row rail (six at a time). */
const NEAR_YOU_SIZE = 18;
/** Home's page padding either side (styles.scrollContent), which Near you's columns fit inside. */
const NEAR_YOU_PAGE_PADDING = 32;

// Longest Recommended waits for its personalised order before showing the
// plain one. Ranking is a local read, normally done well inside this.
const RECOMMENDED_RANK_WAIT_MS = 400;

/** Home's treatment rows, in the order they show (owner's picks, 2026-12-21).
 *  Natural hair, Acrylics and Microblading use the small rectangle cards, the rest the round ones. */
const HOME_TREATMENT_ROWS: readonly { treatment: HomeTreatment; titleKey: Parameters<typeof tr>[0]; card: 'round' | 'rectangle' }[] = [
  { treatment: 'frontalsAndWigs', titleKey: 'discover.home.frontalsAndWigs', card: 'round' },
  { treatment: 'braids', titleKey: 'discover.home.braids', card: 'round' },
  { treatment: 'naturalHair', titleKey: 'discover.home.naturalHair', card: 'rectangle' },
  { treatment: 'lipFillers', titleKey: 'discover.home.lipFillers', card: 'round' },
  { treatment: 'acrylics', titleKey: 'discover.home.acrylics', card: 'rectangle' },
  { treatment: 'lashExtensions', titleKey: 'discover.home.lashExtensions', card: 'round' },
  { treatment: 'microblading', titleKey: 'discover.home.microblading', card: 'rectangle' },
];
/** Where each London area row sits, spread down the whole page rather than
 *  in one run (owner, 2026-12-22: South under Braids, the rest apart). A
 *  treatment key puts it after that treatment row. */
type AreaSpot = HomeTreatment | 'after-new' | 'between-male-kids';
const AREA_ROW_SPOT: Readonly<Record<string, AreaSpot>> = {
  'east-london': 'after-new',
  'south-london': 'braids',
  'north-london': 'microblading',
  // Between Male services and Kids services (owner, 2026-12-22).
  'west-london': 'between-male-kids',
};
/** Every treatment Home reads: the rows above, plus the listings that fill
 *  Male services (loc maintenance) and Kids services. */
const HOME_TREATMENTS: readonly HomeTreatment[] = [...HOME_TREATMENT_ROWS.map(row => row.treatment), 'locMaintenance', 'kids'];
const EMPTY_TREATMENT_ROWS = Object.fromEntries(HOME_TREATMENTS.map(t => [t, [] as Provider[]])) as Record<HomeTreatment, Provider[]>;
/** Cards one treatment row shows, picked at random from what it read. */
const TREATMENT_ROW_SIZE = 15;

/** A card's fact line: the business's area and how far it is from the
 *  client, whichever are known. Area tiles and Top rated's wide cards. */
function listingTileFact(provider: Provider, from: { latitude: number; longitude: number } | null): string | null {
  const distance = from && provider.latitude != null && provider.longitude != null
    ? formatMiles(getDistanceKm(from.latitude, from.longitude, provider.latitude, provider.longitude))
    : null;
  const parts = [provider.place?.trim() || null, distance].filter((part): part is string => !!part);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** An area row's listings as option D tiles, swiped sideways. */
const AreaTileRail = React.memo(function AreaTileRail({
  providers,
  keyPrefix,
  onProviderPress,
  from,
}: {
  providers: Provider[];
  keyPrefix: string;
  onProviderPress: (provider: Provider) => void;
  from: { latitude: number; longitude: number } | null;
}) {
  return (
    <FlatList
      horizontal
      data={providers}
      keyExtractor={provider => `${keyPrefix}-${provider.id}`}
      showsHorizontalScrollIndicator={false}
      style={styles.categoryScroll}
      contentContainerStyle={styles.tileRail}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      renderItem={({ item }) => (
        <ListingTile
          name={item.name}
          logoUri={item.logo?.uri ?? null}
          fact={listingTileFact(item, from)}
          onPress={() => onProviderPress(item)}
        />
      )}
    />
  );
});

/** Top rated as wide cards with the name, rating and area under the logo,
 *  swiped sideways (owner, 2026-12-22). */
const WideProviderRail = React.memo(function WideProviderRail({
  providers,
  keyPrefix,
  onProviderPress,
  from,
}: {
  providers: Provider[];
  keyPrefix: string;
  onProviderPress: (provider: Provider) => void;
  from: { latitude: number; longitude: number } | null;
}) {
  return (
    <FlatList
      horizontal
      data={providers}
      keyExtractor={provider => `${keyPrefix}-${provider.id}`}
      showsHorizontalScrollIndicator={false}
      style={styles.categoryScroll}
      contentContainerStyle={styles.wideRail}
      initialNumToRender={3}
      maxToRenderPerBatch={3}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      renderItem={({ item }) => (
        <WideProviderCard provider={item} fact={listingTileFact(item, from)} onPress={() => onProviderPress(item)} />
      )}
    />
  );
});

const RoundProviderRail = React.memo(function RoundProviderRail({
  providers,
  keyPrefix,
  onProviderPress,
  surface,
  border,
  text,
  sub,
}: {
  providers: Provider[];
  keyPrefix: string;
  onProviderPress: (provider: Provider) => void;
  surface: string;
  border: string;
  text: string;
  /** Pass to show each provider's distance under their name. */
  sub?: string;
}) {
  return (
    <FlatList
      horizontal
      data={providers}
      keyExtractor={provider => `${keyPrefix}-${provider.id}`}
      showsHorizontalScrollIndicator={false}
      style={styles.categoryScroll}
      initialNumToRender={5}
      maxToRenderPerBatch={5}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      renderItem={({ item }) => (
        <RoundCard provider={item} onPress={onProviderPress} surface={surface} border={border} text={text} sub={sub} />
      )}
    />
  );
});

interface RoundCardColours {
  surface: string;
  border: string;
  text: string;
  /** Pass to show each provider's distance under their name. */
  sub?: string | undefined;
}

/** One round logo with its name under it, as the round rails draw it. */
function RoundCard({
  provider,
  onPress,
  surface,
  border,
  text,
  sub,
  size,
}: RoundCardColours & {
  provider: Provider;
  onPress: (provider: Provider) => void;
  /** Circle size; the rails' own 100 when left out. */
  size?: number;
}) {
  const sized = size != null ? { width: size, height: size, borderRadius: size / 2 } : null;
  return (
    <TouchableOpacity style={[styles.roundCard, size != null && { width: size }]} onPress={() => onPress(provider)} activeOpacity={0.7}>
      <View style={[styles.roundCardBlur, sized, { backgroundColor: surface, borderColor: border, borderWidth: StyleSheet.hairlineWidth }]}>
        {provider.logo?.uri ? <LogoCircle uri={provider.logo.uri} framing={provider.logoFraming} style={[styles.roundCardImage, sized && { borderRadius: sized.borderRadius }]} /> : null}
      </View>
      <Text style={[styles.roundCardName, { color: text }]} numberOfLines={1}>{provider.name}</Text>
      {provider.isListing && sub ? (
        <Text style={[styles.roundCardDistance, { color: sub }]} numberOfLines={1}>{tr('discover.notOnCerviced')}</Text>
      ) : null}
      {sub && !provider.isListing && provider.distanceKm != null ? (
        <Text style={[styles.roundCardDistance, { color: sub }]} numberOfLines={1}>{formatMiles(provider.distanceKm)}</Text>
      ) : null}
    </TouchableOpacity>
  );
}

/** Gap between round-card columns, as the one-row rails space them. */
const ROUND_COLUMN_GAP = 15;
/** Share of a Near you column its circle takes. */
const NEAR_YOU_CIRCLE_SHARE = 0.85;
/** How much of the fourth column shows at the edge, so the row reads as one to swipe. */
const ROUND_COLUMN_PEEK = 28;

/**
 * Near you as two rows of round logos, swiped sideways a column at a time:
 * three columns, so six providers, fit the page at once, with the next
 * column showing at the edge (owner, 2026-12-22). The circles size to the
 * screen so the three columns always fit, at 85% of the column (owner:
 * "a bit smaller"), the rest left as space between them.
 */
const TwoRowRoundRail = React.memo(function TwoRowRoundRail({
  providers,
  keyPrefix,
  onProviderPress,
  width,
  surface,
  border,
  text,
  sub,
}: RoundCardColours & {
  providers: Provider[];
  keyPrefix: string;
  onProviderPress: (provider: Provider) => void;
  /** The page's content width, which three columns and the peek share. */
  width: number;
}) {
  const columnWidth = (width - ROUND_COLUMN_PEEK) / 3;
  const size = Math.floor((columnWidth - ROUND_COLUMN_GAP) * NEAR_YOU_CIRCLE_SHARE);
  const columns = useMemo(() => {
    const out: Provider[][] = [];
    for (let i = 0; i < providers.length; i += 2) out.push(providers.slice(i, i + 2));
    return out;
  }, [providers]);
  return (
    <FlatList
      horizontal
      data={columns}
      // A column is keyed by its top provider, never by its place in the row.
      keyExtractor={column => `${keyPrefix}-${column[0]!.id}`}
      showsHorizontalScrollIndicator={false}
      style={styles.categoryScroll}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
      renderItem={({ item: column }) => (
        <View style={[styles.roundColumn, { marginRight: columnWidth - size }]}>
          {column.map(provider => (
            <RoundCard key={provider.id} provider={provider} onPress={onProviderPress} size={size} surface={surface} border={border} text={text} sub={sub} />
          ))}
        </View>
      )}
    />
  );
});

export default function HomeScreen() {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const { palette: P, isDarkMode } = useTheme();
  // Measured per render, not read once inside the memo: the coach-mark tour
  // spotlights the floating tab bar by absolute coordinates, so a stale screen
  // size puts the highlight in the wrong place.
  const { width: screenW, height: screenH } = useWindowDimensions();
  const { bookings, upcomingBookings } = useBooking();
  const { user } = useAuth();
  const { bookmarkedIds, loadBookmarks } = useBookmarkStore();
  const insets = useSafeAreaInsets();

  // Ref for main ScrollView to control scrolling
  const scrollViewRef = useRef<ScrollViewInstance>(null);

  // First-run coach-mark tour for brand-new clients.
  const [showTour, setShowTour] = useState(false);
  // Home stays mounted as a tab; CoachMarkTour is a full-screen Modal. Gate it
  // on focus so an armed tour never spotlights over a screen pushed on top
  // while its start timer was pending — it just waits for the return to Home.
  const isFocused = useIsFocused();
  const tourCheckedRef = useRef(false);
  const searchIconRef = useRef<ViewInstance>(null);
  const bellIconRef = useRef<ViewInstance>(null);
  const bookingsChipRef = useRef<ViewInstance>(null);

  const tourSteps = useMemo<CoachMarkStep[]>(() => {
    // Asked of the tab bar itself rather than re-declared here — the bar lives
    // outside this screen's tree so there's no ref to measure, and its shape
    // differs by platform.
    const tabRect = tabBarSpotlightRect(screenW, screenH, insets.bottom);

    return [
      {
        key: 'tabs',
        title: tr('discover.home.tour.tabsTitle'),
        body: tr('discover.home.tour.tabsBody'),
        target: { rect: tabRect },
        radius: Platform.OS === 'android' ? 0 : tabRect.height / 2,
        icon: 'apps',
      },
      {
        key: 'search',
        title: tr('maintenance.action.find'),
        body: tr('discover.home.tour.searchBody'),
        target: { ref: searchIconRef },
        radius: 18,
        icon: 'search',
      },
      {
        key: 'bell',
        title: tr('discover.home.tour.bellTitle'),
        body: tr('discover.home.tour.bellBody'),
        target: { ref: bellIconRef },
        radius: 18,
        icon: 'notifications',
      },
      {
        key: 'bookings',
        title: tr('discover.home.tour.bookingsTitle'),
        body: tr('discover.home.tour.bookingsBody'),
        target: { ref: bookingsChipRef },
        radius: 18,
        icon: 'calendar',
      },
    ];
  }, [screenW, screenH, insets.bottom]);

  // Which step keys this account still has coming; null until resolved.
  const [tourStepKeys, setTourStepKeys] = useState<string[] | null>(null);

  useEffect(() => {
    if (tourCheckedRef.current || !user?.id) return;
    tourCheckedRef.current = true;
    const userId = user.id;
    void (async () => {
      const decision = await resolveTourForUser(TOUR_KEYS.CLIENT_HOME, tourSteps, userId);
      if (!decision.show) return;
      setTourStepKeys(decision.steps.map(step => step.key));
      // Recorded on SHOW, not on finish. The old flag was written only when
      // the tour reached its last step or was skipped, so a tab switch or a
      // kill part-way through recorded nothing and it came back every launch.
      void recordTourSeen(TOUR_KEYS.CLIENT_HOME, userId, decision.stampVersion);
      // Give the header/category section time to finish their entrance
      // layout before the tour measures where they actually landed.
      setTimeout(() => setShowTour(true), 500);
    })();
  }, [user?.id, tourSteps]);

  const finishTour = useCallback(() => {
    setShowTour(false);
  }, []);

  // Only the steps this account is actually owed. Filtered from tourSteps
  // rather than stored, so the live element refs inside each step stay the
  // ones this render is measuring.
  const visibleTourSteps = useMemo(
    () => (tourStepKeys ? tourSteps.filter(step => tourStepKeys.includes(step.key)) : []),
    [tourSteps, tourStepKeys],
  );



  // Live providers from Supabase; starts empty until data loads
  const [liveProviders, setLiveProviders] = useState<Provider[]>([]);
  const [ownProviderIds, setOwnProviderIds] = useState<string[]>([]);
  const recommendationCandidates = useMemo(
    () => liveProviders.filter(p => !ownProviderIds.includes(p.id)),
    [liveProviders, ownProviderIds],
  );
  const [providersLoading, setProvidersLoading] = useState(true);
  const { ready: homeReady, markDone: markHomePart } = useRevealTogether<HomeRevealPart>(HOME_REVEAL_PARTS, HOME_REVEAL_MAX_WAIT_MS);

  // Where "Near You" measures from: a place picked on this phone, the
  // account's Your area, the device's position, or a town, in the order
  // planClientLocation sets. Null until one of those is known. A chosen place
  // is geocoded and set here just like a GPS fix, so every downstream
  // distance/sort/radius step is the same.
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  // Whether the first location run has answered (userCoords can stay null).
  const [locationResolved, setLocationResolved] = useState(false);
  // Set when Near You measures from a chosen place (picked here, or Your
  // area) rather than GPS — drives the "· HAGGERSTON" label suffix and lets
  // LocationModal show the current pick.
  const [manualLocationLabel, setManualLocationLabel] = useState<string | null>(null);
  // The device gave a position, but too vague a one to call it "where you are"
  // — on iOS this is Precise Location switched off, which still reports as
  // granted. Labelled rather than hidden: the distances are still the best
  // available, they just shouldn't be presented as exact.
  const [locationIsCoarse, setLocationIsCoarse] = useState(false);
  const [showLocationModal, setShowLocationModal] = useState(false);
  // The Recommend card / Show where I go intro, once Home is clear.
  const circleMomentsActive = isFocused && !showTour && !showLocationModal;
  const circleMoment = useCircleMoment(user?.id ?? null, bookings, circleMomentsActive);
  const recommendProviderId = circleMoment.moment?.kind === 'recommend' ? circleMoment.moment.providerId : null;
  const openRecommendProvider = useCallback(() => {
    if (!recommendProviderId) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    navigation.navigate('ProviderProfile', { providerId: recommendProviderId, source: 'home' });
  }, [navigation, recommendProviderId]);
  // Miles. Saved, so the client's choice survives a restart.
  const [locationRadius, setLocationRadius] = useState(DEFAULT_NEARBY_RADIUS_MILES);
  useEffect(() => {
    storage.getItem<number>(STORAGE_KEYS.NEAR_YOU_RADIUS)
      .then(saved => { if (typeof saved === 'number' && saved > 0) setLocationRadius(saved); })
      .catch(() => {});
  }, []);
  const handleRadiusChange = useCallback((miles: number) => {
    setLocationRadius(miles);
    storage.setItem(STORAGE_KEYS.NEAR_YOU_RADIUS, miles).catch(() => {});
  }, []);

  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [selectedHairType, setSelectedHairType] = useState<any>(null);
  const [viewAllRecommended, setViewAllRecommended] = useState(false);
  const [viewAllProviders, setViewAllProviders] = useState(false);
  const [viewAllServices, setViewAllServices] = useState(false);
  const [viewAllMaleServices, setViewAllMaleServices] = useState(false);
  const [viewAllKidsServices, setViewAllKidsServices] = useState(false);
  const unreadCount = useUnreadNotificationCount('client');
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterOptions>({
    sortBy: 'recommended',
    availability: 'any',
    serviceType: 'all',
  });

  // Offers from Supabase — live promotions data
  const [rawPromotions, setRawPromotions] = useState<PublicPromotionWithProvider[]>([]);

  const allOffers: Offer[] = useMemo(() =>
    rawPromotions.map(p => ({
      id: p.id,
      title: p.title,
      description: p.description ?? '',
      discount: p.discount_text ?? (p.discount_percent ? `${p.discount_percent}% OFF` : p.discount_amount ? `£${p.discount_amount} OFF` : 'OFFER'),
      validUntil: p.valid_until,
      providerName: p.providers?.display_name ?? 'Provider',
      logo: p.providers?.logo_url ? { uri: p.providers.logo_url } : null,
      logoFraming: p.providers?.logo_framing ?? null,
      ...(p.service_category ? { service: p.service_category.toUpperCase() } : {}),
    })),
  [rawPromotions]);

  const currentOffers = useMemo(() => allOffers.slice(0, 15), [allOffers]);

  // Get previously booked providers from bookings
  const previouslyBookedProviders = useMemo(() => {
    const uniqueProviders = new Map<string, Provider>();

    bookings.forEach(booking => {
      const provider = liveProviders.find(p => p.id === (booking as any).providerId);
      if (provider && !uniqueProviders.has(provider.id)) {
        uniqueProviders.set(provider.id, provider);
      }
    });

    return Array.from(uniqueProviders.values());
  }, [bookings, liveProviders]);


  const [services, setServices] = useState(['HAIR', 'NAILS', 'LASHES', 'MUA', 'BROWS', 'AESTHETICS']);

  // Personalized providers data using user learning - each section gets different providers
  const [providersData, setProvidersData] = useState({
    yourProviders: [] as Provider[],
    recommended: [] as Provider[],
    hairProviders: [] as Provider[],
    nailProviders: [] as Provider[],
    lashProviders: [] as Provider[],
    muaProviders: [] as Provider[],
    browProviders: [] as Provider[],
    aestheticsProviders: [] as Provider[],
    maleProviders: [] as Provider[],
    kidsProviders: [] as Provider[],
  });

  // False until Recommended has its ranked order for the loaded providers;
  // the section shows its skeleton until then (see the provider-data effect).
  const [recommendedReady, setRecommendedReady] = useState(false);
  const recommendedPending = providersLoading || (liveProviders.length > 0 && !recommendedReady);

  // Phase 5.4 — new home sections
  const [newProviders,    setNewProviders]    = useState<Provider[]>([]);
  const [topRated,        setTopRated]        = useState<Provider[]>([]);
  const [recentlyViewed,  setRecentlyViewed]  = useState<Provider[]>([]);
  const [trending,        setTrending]        = useState<Provider[]>([]);
  // Listings picked for Home (is_featured on live), and the listings this
  // client has bookmarked, which join Your Providers.
  const [artistsToKnow,      setArtistsToKnow]      = useState<Provider[]>([]);
  const [treatmentRows,      setTreatmentRows]      = useState<Record<HomeTreatment, Provider[]>>(EMPTY_TREATMENT_ROWS);
  const [areaListings,       setAreaListings]       = useState<Record<string, Provider[]>>({});
  const [bookmarkedListings, setBookmarkedListings] = useState<Provider[]>([]);
  // A new order for these three browse rails each time the client comes
  // back, applied only once Home is fully hidden so a card never jumps in
  // view. See useReshuffleWhenHidden.
  const reshuffleBrowseRails = useCallback(() => {
    setTrending(current => (current.length > 1 ? shuffleWithDifferentFirst(current) : current));
    setNewProviders(current => (current.length > 1 ? shuffleWithDifferentFirst(current) : current));
    setTopRated(current => (current.length > 1 ? shuffleWithDifferentFirst(current) : current));
  }, []);
  useReshuffleWhenHidden(navigation, reshuffleBrowseRails);
  const [availabilityBySlug, setAvailabilityBySlug] = useState<Map<string, ProviderAvailabilityInfo>>(new Map());

  // ── Opening on last visit's Home (features/home/homeSnapshot.ts) ──
  // Home shows what it had last time straight away, then the fresh reads
  // below land over it with keepShownOrder / updateShownInPlace, so cards
  // already on screen keep their places. Whichever comes first wins: a fresh
  // first page that beats the stored copy means the stored copy is skipped.
  const shownFromSnapshotRef = useRef(false);
  const freshProvidersLandedRef = useRef(false);
  // Availability from the stored copy is only used when it's a few hours old;
  // then the fresh read waits for real provider changes instead of re-asking
  // for the same list a moment after launch.
  const snapshotAvailabilityUsedRef = useRef(false);
  const freshAvailabilityLandedRef = useRef(false);
  // Flips once this launch's own reads are in, which is when Home is worth
  // saving again. Saving before that would re-stamp last visit's copy as new.
  const [freshHomeLoaded, setFreshHomeLoaded] = useState(false);
  // The area row last visit put near the top, used until this launch's
  // location is known so that row doesn't pop in above the rest.
  const [snapshotHomeAreaKey, setSnapshotHomeAreaKey] = useState<string | null>(null);
  // Until this launch's location is known, the area last visit used, so its
  // row is already in place rather than popping in near the top.
  const homeArea = useMemo(
    () => (locationResolved ? areaFor(userCoords) : (snapshotHomeAreaKey ? homeAreaByKey(snapshotHomeAreaKey) ?? null : null)),
    [locationResolved, userCoords, snapshotHomeAreaKey],
  );

  useEffect(() => {
    const userId = user?.id;
    if (!userId) return undefined;
    let cancelled = false;
    readHomeSnapshot<Provider, ProviderAvailabilityInfo>(userId).then(snapshot => {
      if (cancelled || !snapshot || freshProvidersLandedRef.current) return;
      shownFromSnapshotRef.current = true;
      setLiveProviders(snapshot.providers);
      setNewProviders(snapshot.newProviders);
      setTopRated(snapshot.topRated);
      setTrending(snapshot.trending);
      setProvidersData(previous => ({ ...previous, recommended: snapshot.recommended }));
      setRecommendedReady(true);
      setProvidersLoading(false);
      setArtistsToKnow(snapshot.artistsToKnow);
      setTreatmentRows({ ...EMPTY_TREATMENT_ROWS, ...snapshot.treatmentRows });
      // An area read that already came back fresh stays.
      setAreaListings(previous => ({ ...snapshot.areaListings, ...previous }));
      setSnapshotHomeAreaKey(snapshot.homeAreaKey);
      markHomePart('providers');
      markHomePart('recommended');
      markHomePart('rails');
      markHomePart('listings');
      markHomePart('areas');
      if (snapshot.availability.length > 0) {
        snapshotAvailabilityUsedRef.current = true;
        setAvailabilityBySlug(new Map(snapshot.availability));
        markHomePart('availability');
      }
      // Bookmarks and the service order are local and quick; Home still
      // waits for them so Your Providers doesn't pop in under the client.
    });
    return () => { cancelled = true; };
  }, [user?.id, markHomePart]);

  // Save this launch's Home for the next one, once its own reads are in and
  // things have settled for a moment (rails reshuffle, more providers append).
  useEffect(() => {
    const userId = user?.id;
    if (!userId || !freshHomeLoaded || !freshProvidersLandedRef.current) return undefined;
    const timer = setTimeout(() => {
      void writeHomeSnapshot<Provider, ProviderAvailabilityInfo>({
        version: HOME_SNAPSHOT_VERSION,
        savedAt: Date.now(),
        userId,
        providers: liveProviders,
        newProviders,
        topRated,
        trending,
        recommended: providersData.recommended,
        services,
        // Only this launch's own answer: re-saving last visit's would make it
        // look newer than it is.
        availability: freshAvailabilityLandedRef.current ? [...availabilityBySlug.entries()] : [],
        artistsToKnow,
        treatmentRows,
        areaListings,
        homeAreaKey: homeArea?.key ?? null,
      });
    }, 1500);
    return () => clearTimeout(timer);
  }, [user?.id, freshHomeLoaded, liveProviders, newProviders, topRated, trending, providersData.recommended, services, availabilityBySlug, artistsToKnow, treatmentRows, areaListings, homeArea]);

  // Per-service audience refinement (services.audiences) for the Male/Kids
  // sections — a provider whose whole business isn't registered as MALE/KIDS
  // can still have one service tagged for that audience (e.g. a hair salon
  // with a "Men's Cut"). providerIds widens which providers qualify for the
  // section below; the card list shows the actual matching service photos,
  // not just the provider tile. Empty until a provider tags a service this
  // way — see MEMORY service-audience-field.md.
  const [maleServiceProviderIds, setMaleServiceProviderIds] = useState<Set<string>>(new Set());
  const [kidsServiceProviderIds, setKidsServiceProviderIds] = useState<Set<string>>(new Set());
  const [maleServiceCards, setMaleServiceCards] = useState<PortfolioItem[]>([]);
  const [kidsServiceCards, setKidsServiceCards] = useState<PortfolioItem[]>([]);

  // Load bookmarks from storage on mount only; also try to fetch live providers from Supabase
  useEffect(() => {
    loadBookmarks().catch(() => {}).finally(() => markHomePart('bookmarks'));

    // Inject beauty profile so provider scoring uses static preferences from day one
    if (user) {
      const u = user as any;
      userLearningService.setUserProfile({
        serviceInterests:    u.serviceInterests    || [],
        hairType:            toPickList(u.hairType),
        styleVibe:           toPickList(u.styleVibe),
        treatmentHistory:    u.treatmentHistory    || [],
        maintenanceFrequency: u.maintenanceFrequency || '',
      });
    }

    userLearningService.initialize()
      .then(() =>
        userLearningService.getOrderedServiceCategories(
          ['HAIR', 'NAILS', 'LASHES', 'MUA', 'BROWS', 'AESTHETICS']
        )
      )
      .then(ordered => setServices(ordered))
      .catch(() => {
        // Silent failure — keeps default service order
      })
      .finally(() => markHomePart('serviceOrder'));

    const mapDbProvider = (p: PublicProviderSummary): Provider => ({
      id: p.id,
      slug: p.slug,
      name: p.display_name,
      service: p.service_category,
      logo: p.logo_url ? { uri: p.logo_url } : null,
      logoFraming: p.logo_framing ?? null,
      rating: (p as any).rating ?? 0,
      reviewCount: p.review_count ?? 0,
      place: p.location_text ?? null,
      priceTier: (p as any).price_tier ?? null,
      businessType: (p as any).business_type ?? null,
      latitude: p.latitude ?? null,
      longitude: p.longitude ?? null,
    });

    // One card per service (cover photo only, not one per carousel photo —
    // unlike Explore's mapDbServiceToCards, this is a compact rail, not a
    // save-everything grid). Null when a matching service somehow has no
    // photo (shouldn't happen — getDiscoverServices !inner-joins service_images).
    const mapAudienceServiceToCard = (s: DiscoverServiceWithProvider): PortfolioItem | null => {
      const cover = [...s.service_images].sort((a, b) => a.sort_order - b.sort_order)[0];
      if (!cover) return null;
      const p = s.provider;
      return {
        id: `service-${s.id}`,
        image: { uri: cover.url },
        caption: s.description ?? '',
        serviceName: s.name,
        // This service's own category, not the provider's headline — see
        // ExploreScreen's mapDbServiceToCards for why that distinction
        // matters for a multi-category provider.
        category: s.service_category.toUpperCase() as ServiceCategory,
        aspectRatio: cover.aspect_ratio ?? 0.8,
        providerId: p.slug,
        price: `£${s.price}`,
        providerName: p.display_name,
        providerSlug: p.slug,
        providerRating: p.rating,
        providerReviewCount: p.review_count,
        kind: 'service' as const,
        serviceId: s.id,
        ...(p.logo_url ? { providerLogoUri: p.logo_url, providerLogoFraming: p.logo_framing ?? null } : {}),
      };
    };

    // These lower-priority rails used to begin in the same tick as the main
    // provider list. On a constrained/slow Supabase API that made Home issue
    // 7+ independent queries at once. They still start only after the main
    // list has arrived, but straight away now: they used to wait a further
    // 750 ms so the main list could paint first, and then landed as a second
    // wave that pushed the page down. Home now shows everything together
    // (HOME_REVEAL_PARTS), so that wait only lengthened the skeleton.
    // Set by this effect's cleanup, so late rail results from a previous run
    // don't land after a newer one.
    let railsCancelled = false;
    // A fresh browse rail landing. Over last visit's copy (shownFromSnapshotRef)
    // the cards on screen stay put and any new ones join the end; otherwise
    // the fresh list is used as-is, as it always was.
    const settleRail = (fresh: Provider[]) => (current: Provider[]) =>
      (shownFromSnapshotRef.current ? keepShownOrder(current, fresh) : fresh);
    const loadSecondaryRails = (hasMoreProviders: boolean, firstPage: Provider[]) => {
      if (railsCancelled) return;
      void (async () => {
        // The primary rail is already visible. Extend it in the background
        // rather than holding the first Home render behind the full 200-row
        // provider response.
        // Whether every provider page came back, so Home only saves a list it
        // actually confirmed this launch (see the save effect).
        let remainingRead: Promise<boolean> = Promise.resolve(freshProvidersLandedRef.current);
        if (hasMoreProviders) {
          remainingRead = getProviders(undefined, HOME_REMAINING_PROVIDER_LIMIT, HOME_INITIAL_PROVIDER_LIMIT)
            .then(data => {
              if (railsCancelled) return false;
              const remaining = data.map(mapDbProvider);
              setLiveProviders(current => {
                // Every page is in: providers no longer listed leave now.
                if (shownFromSnapshotRef.current) return keepShownOrder(current, [...firstPage, ...remaining]);
                const seen = new Set(current.map(provider => provider.id));
                return [...current, ...remaining.filter(provider => !seen.has(provider.id))];
              });
              return true;
            })
            .catch(() => false);
        } else if (shownFromSnapshotRef.current && freshProvidersLandedRef.current) {
          // The first page was the whole list.
          setLiveProviders(current => keepShownOrder(current, firstPage));
        }

        if (OFFERS_ENABLED) {
          getActivePromotions().then(data => setRawPromotions(data)).catch(() => {});
        }

        // Provider-based secondary rails first. They do not compete with
        // the primary list, and keeping this group separate from service
        // discovery avoids another burst of joined services queries.
        // Artists to know is read beside the rails so it arrives with them,
        // but kept out of railReads: a listing read that fails shouldn't stop
        // the snapshot being saved.
        const artistsRead = getFeaturedListings()
          .then(data => { if (!railsCancelled) setArtistsToKnow(settleRail(shuffle(data.map(mapListingToCard)))); })
          .catch(error => logger.warn('[Home] artists to know could not be read', error));
        // The treatment rows (frontals, wig installs, ...) are listings too,
        // so like Artists to know they sit outside railReads. A row that
        // fails to read just doesn't show. Male and Kids
        // services get their listings the same way (owner, 2026-12-21: no
        // artist on CERVICED offers them yet). Home waits for them all
        // ('listings') so a row doesn't land after the page is shown and push
        // the rows under it down.
        const treatmentReads = HOME_TREATMENTS.map(treatment => getTreatmentListings(treatment)
          .then(data => {
            if (railsCancelled) return;
            const cards = shuffle(data.map(mapListingToCard)).slice(0, TREATMENT_ROW_SIZE);
            setTreatmentRows(previous => ({ ...previous, [treatment]: settleRail(cards)(previous[treatment]) }));
          })
          .catch(error => logger.warn(`[Home] ${treatment} listings could not be read`, error)));
        void Promise.allSettled([artistsRead, ...treatmentReads]).then(() => {
          if (!railsCancelled) markHomePart('listings');
        });
        const railReads = await Promise.allSettled([
          getNewProviders(15).then(data => setNewProviders(settleRail(shuffle(data.map(mapDbProvider))))),
          getTopRatedProviders(15).then(data => setTopRated(settleRail(shuffle(data.map(mapDbProvider))))),
          // Trending is ranked by 7-day bookings, which barely moves between
          // visits — so the same provider always led the rail. Shuffle the
          // trending set on each Home load so a client sees a different one
          // first; every card shown is still genuinely trending. (Opening on
          // last visit's copy keeps its order instead; the rails still
          // reshuffle whenever Home is covered — useReshuffleWhenHidden.)
          getTrendingProviders(15).then(data => setTrending(settleRail(shuffle(data.map(mapDbProvider))))),
        ]);
        await artistsRead;
        if (railsCancelled) return;
        markHomePart('rails');
        // Save only after a launch where every list was read fresh. A failed
        // read leaves last visit's cards on screen; saving them again would
        // stamp them as new, and a provider who has left could stay for ever.
        void remainingRead.then(allPagesRead => {
          if (!railsCancelled && allPagesRead && railReads.every(read => read.status === 'fulfilled')) {
            setFreshHomeLoaded(true);
          }
        });

        // Service-audience rails are optional enrichment. They come last
        // because neither is required for the Home screen to be useful.
        await Promise.allSettled([
          getProviderIdsByServiceAudience('men').then(ids => setMaleServiceProviderIds(new Set(ids))),
          getProviderIdsByServiceAudience('kids').then(ids => setKidsServiceProviderIds(new Set(ids))),
          ...(AUDIENCE_SERVICE_PHOTOS_ENABLED ? [
            getDiscoverServices(undefined, 15, 'men').then(data =>
              setMaleServiceCards(data.map(mapAudienceServiceToCard).filter((c): c is PortfolioItem => c !== null))
            ),
            getDiscoverServices(undefined, 15, 'kids').then(data =>
              setKidsServiceCards(data.map(mapAudienceServiceToCard).filter((c): c is PortfolioItem => c !== null))
            ),
          ] : []),
        ]);
      })();
    };

    // Fetch live providers — shows empty state if DB has no data.
    // The visible provider rail does not depend on the owner-id guard. Let it
    // paint as soon as its own query lands; the guard can reconcile quietly
    // afterwards instead of holding the whole Home screen behind it.
    let hasMoreProviders = false;
    let firstPage: Provider[] = [];
    getProviders(undefined, HOME_INITIAL_PROVIDER_LIMIT)
      .then(data => {
        firstPage = data.map(mapDbProvider);
        freshProvidersLandedRef.current = true;
        // Over last visit's copy this is only part of the list, so nothing
        // leaves yet; loadSecondaryRails settles it once every page is in.
        setLiveProviders(current => (shownFromSnapshotRef.current ? updateShownInPlace(current, firstPage) : firstPage));
        hasMoreProviders = data.length === HOME_INITIAL_PROVIDER_LIMIT;
        if (data.length === 0) {
          // Nothing to rank or check availability for.
          markHomePart('recommended');
          markHomePart('availability');
        }
      })
      .catch(() => {
        markHomePart('recommended');
        markHomePart('availability');
      })
      .finally(() => {
        setProvidersLoading(false);
        markHomePart('providers');
        loadSecondaryRails(hasMoreProviders, firstPage);
      });
    getOwnProviderIds().then(setOwnProviderIds).catch(() => setOwnProviderIds([]));

    return () => {
      railsCancelled = true;
    };
    // Keyed on the id, not the object — the rest of this screen's effects
    // already do (see the `user?.id` deps above). Depending on `user` itself
    // re-ran this whole block, GPS prompt and every provider list included,
    // every time anything handed back a new user object.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- keyed on user?.id on purpose, see above
  }, [loadBookmarks, user?.id, markHomePart]);

  // Where Near You measures from (resolveClientLocation): a place picked on
  // this phone, then the account's "Your area", then the device, then a town
  // — see planClientLocation for the exact order. Re-run when Your area
  // changes in Account, so a client with nothing picked on this phone follows
  // the new value without restarting the app.
  // Guarded because two overlapping runs each resolve independently, and
  // whichever finishes LAST wins — so a slow GPS fix from run one could land
  // after run two's answer and replace it. Either way Near You visibly
  // re-sorts under the client for no reason they can see. Same
  // sequence-guard shape as the calendar's week paging.
  const accountArea = user?.clientArea ?? null;
  useEffect(() => {
    let locationRunCancelled = false;
    (async () => {
      const location = await resolveClientLocation({ accountArea });
      if (locationRunCancelled) return;
      // Set even when null: a re-run after Your area was cleared must not
      // leave Near You measuring from the old one.
      setUserCoords(location.coords);
      setLocationResolved(true);
      // Only a chosen place gets labelled — that label is the whole reason
      // the client can tell "distances from Haggerston" from "distances from
      // where you are".
      setManualLocationLabel(location.source === 'gps' ? null : location.placeLabel);
      setLocationIsCoarse(location.isCoarse);
    })();
    return () => { locationRunCancelled = true; };
  }, [user?.id, accountArea]);

  // The listings this client has bookmarked. Read again when the bookmarks
  // change, since one saved on a listing page isn't among the cards Home has.
  useEffect(() => {
    if (!user?.id) {
      setBookmarkedListings([]);
      return;
    }
    let cancelled = false;
    getBookmarkedListings()
      .then(rows => { if (!cancelled) setBookmarkedListings(rows.map(mapListingToCard)); })
      .catch(error => logger.warn('[Home] bookmarked listings could not be read', error));
    return () => { cancelled = true; };
  }, [user?.id, bookmarkedIds]);

  // Update provider data whenever bookmarkedIds or liveProviders changes
  useEffect(() => {
    let cancelled = false;
    const updateProviderData = async () => {
      try {
        // Get bookmarked providers from store — cross-reference against live providers
        const bookmarkedProviders = liveProviders.filter(p => bookmarkedIds.includes(p.id));
        // Bookmarked listings follow the live providers; filtered by the
        // store's ids so taking a bookmark off shows at once.
        const savedListings = bookmarkedListings.filter(p => bookmarkedIds.includes(p.id));

        const yourProviderIds = new Set(bookmarkedProviders.map(p => p.id));
        const defaultRecommended = recommendationCandidates.filter(p => !yourProviderIds.has(p.id));

        // Category rails fill straight away. Recommended is set once, after
        // ranking: it used to show a plain order and swap in the personalised
        // one a moment later, again every time more providers loaded, so it
        // visibly reshuffled two or three times after first paint. Until it's
        // ranked it keeps its skeleton (recommendedReady). Ranking reads one
        // local store, warmed when Home mounts; if that's ever stuck, the
        // plain order is used after RECOMMENDED_RANK_WAIT_MS.
        setProvidersData(previous => ({
          ...previous,
          yourProviders: [...bookmarkedProviders, ...savedListings],
          // Bookmarking or un-bookmarking moves a provider out of or back into
          // Recommended now, not after ranking.
          recommended: previous.recommended.length > 0
            ? keepShownOrder(previous.recommended, defaultRecommended)
            : previous.recommended,
          hairProviders: liveProviders.filter(p => p.service === 'HAIR'),
          nailProviders: liveProviders.filter(p => p.service === 'NAILS'),
          lashProviders: liveProviders.filter(p => p.service === 'LASHES'),
          muaProviders: liveProviders.filter(p => p.service === 'MUA'),
          browProviders: liveProviders.filter(p => p.service === 'BROWS'),
          aestheticsProviders: liveProviders.filter(p => p.service === 'AESTHETICS'),
          // Male providers — whole-business MALE category, widened by any
          // provider that has at least one service tagged audience='men'
          // (see maleServiceProviderIds above).
          maleProviders: liveProviders.filter(p => p.service === 'MALE' || maleServiceProviderIds.has(p.id)),
          // Kids providers — same widening via audience='kids'.
          kidsProviders: liveProviders.filter(p => p.service === 'KIDS' || kidsServiceProviderIds.has(p.id)),
        }));

        let ranked = defaultRecommended;
        try {
          const personalized = await withTimeout(
            userLearningService.getPersonalizedProviders(recommendationCandidates),
            RECOMMENDED_RANK_WAIT_MS,
            'Recommended ranking',
          );
          const personalizedFiltered = personalized.filter(p => !yourProviderIds.has(p.id));
          if (personalizedFiltered.length > 0) ranked = personalizedFiltered;
        } catch (error) {
          logger.error('Failed to personalise recommended providers:', error);
        }
        if (cancelled) return;
        setProvidersData(previous => ({
          ...previous,
          // Cards already on screen stay where they are; providers that load
          // later are added after them.
          recommended: keepShownOrder(previous.recommended, ranked),
        }));
        if (liveProviders.length > 0) {
          setRecommendedReady(true);
          markHomePart('recommended');
        }

        // Phase 5.4 — recently viewed from userLearningService interaction log.
        // Raw window is wider than the 15 we display, since repeat views of
        // the same provider (very common) eat into it before deduping by id.
        const recentViewInteractions = userLearningService.getRecentInteractions('view', 50);
        const recentIds = [...new Set(recentViewInteractions
          .map((i: any) => i.providerId ?? i.provider_id)
          .filter(Boolean))];
        const recentViewedProviders = recentIds
          .map((id: string) => liveProviders.find(p => p.id === id))
          .filter((p): p is Provider => Boolean(p))
          .slice(0, 15);
        setRecentlyViewed(recentViewedProviders);
      } catch (error) {
        logger.error('Failed to update provider data:', error);
        // Silent failure — providers fall back to defaults already set
      }
    };

    updateProviderData();
    return () => { cancelled = true; };
  }, [bookmarkedIds, bookmarkedListings, liveProviders, recommendationCandidates, maleServiceProviderIds, kidsServiceProviderIds, markHomePart]); // React to bookmark changes, live data updates, and audience-tagged services resolving

  // One batched, server-side slot calculation for Home. It uses the exact
  // schedule, notice, duration, buffer and live-booking rules used by Search.
  useEffect(() => {
    const slugs = liveProviders.map(provider => provider.slug);
    if (!slugs.length) return;
    // Opened on last visit's list with its (recent) availability: ask again
    // once this launch's own providers land, not for the stored list too.
    if (snapshotAvailabilityUsedRef.current && !freshProvidersLandedRef.current) return;
    let cancelled = false;
    getProvidersAvailability(slugs)
      .then(result => {
        if (cancelled) return;
        freshAvailabilityLandedRef.current = true;
        setAvailabilityBySlug(result);
      })
      .catch(() => { if (!cancelled) setAvailabilityBySlug(new Map()); })
      .finally(() => markHomePart('availability'));
    return () => { cancelled = true; };
  }, [liveProviders, markHomePart]);

  const availableThisWeekProviders = useMemo(
    () => liveProviders.filter(provider => availabilityBySlug.get(provider.slug)?.availableThisWeek),
    [liveProviders, availabilityBySlug],
  );

  // "Near You" — nearest-first, and only providers inside the radius the
  // client chose. It used to fall back to the nearest 15 at any distance
  // whenever fewer than 5 were within 50km, which put providers across
  // London (or in another country, when a geocode went wrong) under
  // "Near you". An empty row now says so and offers a wider radius instead.
  // With no location fix at all, the section prompts for one.
  const nearbyProviders = useMemo(() => {
    if (!userCoords) return [];
    const radiusKm = locationRadius * KM_PER_MILE;
    return recommendationCandidates
      .filter(p => p.latitude != null && p.longitude != null)
      .map(p => ({
        ...p,
        distanceKm: getDistanceKm(userCoords.latitude, userCoords.longitude, p.latitude!, p.longitude!),
      }))
      .filter(p => p.distanceKm <= radiusKm)
      .sort((a, b) => a.distanceKm - b.distanceKm);
  }, [recommendationCandidates, userCoords, locationRadius]);

  // The client picked a place in LocationModal, or chose "Use my location"
  // (null). Either is saved on this phone only — never written to the
  // account's Your area — and resolveClientLocation reads it back on every
  // tab, so Search and Becca measure from the same spot.
  const handleSelectPlace = useCallback(async (place: string | null) => {
    try {
      if (place === null) {
        await savePhoneLocationChoice(null);
        const location = await resolveClientLocation({ accountArea });
        setUserCoords(location.coords);
        setManualLocationLabel(location.source === 'gps' ? null : location.placeLabel);
        setLocationIsCoarse(location.isCoarse);
        return;
      }
      const coords = await geocodeUkPlace(place);
      if (!coords) {
        logger.error('HomeScreen: picked place could not be found', place);
        return;
      }
      setUserCoords(coords);
      setManualLocationLabel(place);
      // A hand-picked place supersedes whatever the device said, coarse or not.
      setLocationIsCoarse(false);
      await savePhoneLocationChoice(place);
    } catch (error) {
      // Keeps whatever location state existed before.
      logger.error('HomeScreen: could not change location', error);
    }
  }, [accountArea]);

  const allCategorizedProviders = useMemo(() => {
    if (!viewAllProviders) return {};

    return {
      'HAIR STYLISTS': providersData.hairProviders,
      'NAIL TECHS': providersData.nailProviders,
      'LASH TECHS': providersData.lashProviders,
      'MAKEUP ARTISTS': providersData.muaProviders,
      'BROW SPECIALISTS': providersData.browProviders,
      'AESTHETIC PRACTITIONERS': providersData.aestheticsProviders,
    };
  }, [viewAllProviders, providersData]);

  // Memoize recommended providers list to prevent unnecessary rerenders
  const recommendedProvidersList = useMemo(() => {
    // Bookmarked providers already have their own "Your Providers" section —
    // exclude them here too, in both collapsed and expanded views. Without this,
    // View All (which draws from the raw per-category buckets) re-included
    // bookmarked providers that the collapsed row deliberately hid, which showed
    // up as a provider "duplicated" from Your Providers, and — in the extreme
    // case where every live provider is bookmarked — left the collapsed row
    // empty while View All still had (bookmarked) providers to show.
    const bookmarkedIds = new Set(providersData.yourProviders.map(p => p.id));

    if (viewAllRecommended) {
      // When expanded, show 10 providers from all categories (deduped — recommended
      // overlaps with the category buckets it was drawn from)
      const combined = providersData.recommended
        .concat(providersData.hairProviders)
        .concat(providersData.nailProviders)
        .concat(providersData.lashProviders)
        .concat(providersData.muaProviders)
        .concat(providersData.browProviders)
        .concat(providersData.aestheticsProviders);
      const seen = new Set<string>();
      const deduped = combined.filter(p => {
        if (bookmarkedIds.has(p.id)) return false;
        if (seen.has(p.id)) return false;
        seen.add(p.id);
        return true;
      });
      return deduped.slice(0, 15);
    } else {
      // When collapsed, show up to 15 providers (providersData.recommended
      // already excludes bookmarked providers upstream)
      return providersData.recommended.slice(0, 15);
    }
  }, [viewAllRecommended, providersData]);

  // Memoize male providers display list to prevent unnecessary rerenders —
  // every row across the home screen caps at 15, so collapsed vs "View All"
  // is purely a layout difference (horizontal row vs grid) now, not a count one.
  // Artists on CERVICED first, then listings offering loc maintenance, each
  // marked Not on CERVICED yet.
  const maleProvidersDisplay = useMemo(() => {
    return [...providersData.maleProviders, ...treatmentRows.locMaintenance].slice(0, 15);
  }, [providersData.maleProviders, treatmentRows.locMaintenance]);

  // Memoize kids providers display list to prevent unnecessary rerenders
  // The client's own area (East London, Manchester...) shows near the top,
  // and East, South, North and West London show to everyone further down,
  // each after a treatment row (owner, 2026-12-22: "add south london, north
  // london, west london", "south can be under braids"). Listings on the map
  // inside each area, marked Not on CERVICED yet. The own area isn't shown
  // twice.
  const areasToRead = useMemo<HomeArea[]>(() => {
    const fixed = HOME_AREAS.filter(area => AREA_ROW_SPOT[area.key]);
    return homeArea && !AREA_ROW_SPOT[homeArea.key] ? [homeArea, ...fixed] : fixed;
  }, [homeArea]);
  // Each area is read once per visit to Home. The London rows used to be
  // read again (and reshuffled) the moment the client's own area was known.
  const areaReadsRef = useRef(new Map<string, Promise<void>>());
  const homeMountedRef = useRef(true);
  useEffect(() => () => { homeMountedRef.current = false; }, []);
  useEffect(() => {
    for (const area of areasToRead) {
      if (areaReadsRef.current.has(area.key)) continue;
      areaReadsRef.current.set(area.key, getListingsNear(area.latitude, area.longitude, area.radiusMiles)
        .then(rows => {
          if (!homeMountedRef.current) return;
          const cards = shuffle(rows.filter(row => isInArea(area, row)).map(mapListingToCard)).slice(0, TREATMENT_ROW_SIZE);
          setAreaListings(previous => ({
            ...previous,
            // Over last visit's copy the cards on screen keep their places.
            [area.key]: shownFromSnapshotRef.current ? keepShownOrder(previous[area.key] ?? [], cards) : cards,
          }));
        })
        .catch(error => logger.warn(`[Home] ${area.key} listings could not be read`, error)));
    }
    // Ready once the client's own area is known and every row for it is in.
    if (!locationResolved) return;
    void Promise.allSettled([...areaReadsRef.current.values()]).then(() => {
      if (homeMountedRef.current) markHomePart('areas');
    });
  }, [areasToRead, locationResolved, markHomePart]);
  // The London rows placed at one spot; the client's own area isn't repeated.
  const renderAreaRowsAt = (spot: AreaSpot) =>
    HOME_AREAS.filter(area => AREA_ROW_SPOT[area.key] === spot && area.key !== homeArea?.key).map(renderAreaRow);
  // Each area row shows its listings as option D tiles, titled "EAST LONDON
  // PROVIDERS" (owner, 2026-12-22), and See more opens Search filtered to the
  // same area, so the client sees everyone there, not just these listings.
  const renderAreaRow = (area: HomeArea) => {
    const cards = areaListings[area.key] ?? [];
    if (cards.length === 0) return null;
    return (
      <View key={`area-${area.key}`} style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.areaProviders', { area: area.title })}</Text>
          <TouchableOpacity
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              navigation.navigate('Search', { area: area.key });
            }}
            style={styles.viewAllButton}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={[styles.viewAll, { color: P.sub }]}>{tr('discover.home.seeMore')}</Text>
          </TouchableOpacity>
        </View>
        <AreaTileRail
          providers={cards}
          keyPrefix={area.key}
          onProviderPress={navigateToProvider}
          from={userCoords}
        />
      </View>
    );
  };

  // Artists on CERVICED first, then listings offering kids' services.
  const kidsProvidersDisplay = useMemo(() => {
    return [...providersData.kidsProviders, ...treatmentRows.kids].slice(0, 15);
  }, [providersData.kidsProviders, treatmentRows.kids]);

  // Phase 5.2 — profile-aware POSITIONING for MALE and KIDS sections (not
  // visibility — a service tagged for an audience should stay discoverable
  // by everyone, just deprioritized for viewers it isn't aimed at). See the
  // updated comment on homeSections.ts's showWhen for the full rationale.
  const hasMaleSectionData = maleProvidersDisplay.length > 0;
  // § config-driven — see src/config/homeSections.ts (id: 'male-services')
  const maleSectionRelevant = useMemo(() => {
    const config = HOME_SECTIONS.find(s => s.id === 'male-services');
    return config?.showWhen?.(user, { ...providersData, maleProviders: maleProvidersDisplay }) ?? true;
  }, [user, providersData, maleProvidersDisplay]);

  const hasKidsSectionData = kidsProvidersDisplay.length > 0;
  // § config-driven — see src/config/homeSections.ts (id: 'kids-services')
  const kidsSectionRelevant = useMemo(() => {
    const config = HOME_SECTIONS.find(s => s.id === 'kids-services');
    return config?.showWhen?.(user, { ...providersData, kidsProviders: kidsProvidersDisplay }) ?? true;
  }, [user, providersData, kidsProvidersDisplay]);
  // The West London row goes between Male and Kids, wherever each of them is.
  const westLondonSlot = betweenMaleKidsSlot(
    { shown: hasMaleSectionData, early: maleSectionRelevant },
    { shown: hasKidsSectionData, early: kidsSectionRelevant },
  );
  const westLondonBeforeEarlyKids = westLondonSlot === 'afterEarlyMale' || westLondonSlot === 'beforeEarlyKids' || westLondonSlot === 'early';

  const serviceProviders = useMemo(() => {
    if (!selectedService) return { left: [], right: [] };

    let providers: Provider[] = [];
    switch (selectedService) {
      case 'HAIR':
        providers = providersData.hairProviders;
        break;
      case 'NAILS':
        providers = providersData.nailProviders;
        break;
      case 'LASHES':
        providers = providersData.lashProviders;
        break;
      case 'MUA':
        providers = providersData.muaProviders;
        break;
      case 'BROWS':
        providers = providersData.browProviders;
        break;
      case 'AESTHETICS':
        providers = providersData.aestheticsProviders;
        break;
      case 'MALE':
        providers = providersData.maleProviders;
        break;
      case 'KIDS':
        providers = providersData.kidsProviders;
        break;
      default:
        providers = liveProviders;
    }

    // Apply active filters
    const sortBy = activeFilters.sortBy;
    if (sortBy === 'highest-rated') {
      providers = [...providers].sort((a, b) => b.rating - a.rating);
    }
    if (activeFilters.rating && activeFilters.rating > 0) {
      providers = providers.filter(p => p.rating >= activeFilters.rating!);
    }
    if (activeFilters.priceRange) {
      const { min, max } = activeFilters.priceRange;
      const tierMap: Record<string, number> = { budget: 15, mid: 45, premium: 80, luxury: 150 };
      providers = providers.filter(p => {
        if (!p.priceTier) return true;
        const approx = tierMap[p.priceTier] ?? 0;
        return approx >= min && approx <= max;
      });
    }
    // serviceType values are business_type's own values now — direct
    // comparison, no collapsing map needed (see FilterOptions' comment).
    if (activeFilters.serviceType && activeFilters.serviceType !== 'all') {
      providers = providers.filter(p => p.businessType === activeFilters.serviceType);
    }
    if (activeFilters.availability !== 'any') {
      providers = providers.filter(provider => {
        const availability = availabilityBySlug.get(provider.slug);
        return activeFilters.availability === 'today'
          ? availability?.availableToday
          : activeFilters.availability === 'tomorrow'
            ? availability?.availableTomorrow
            : availability?.availableThisWeek;
      });
    }

    return {
      left: providers.slice(0, 8),
      right: providers.slice(8, 15),
    };
  }, [selectedService, providersData, activeFilters, liveProviders, availabilityBySlug]);

  const handleServicePress = useCallback(async (service: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

    // Track service selection
    await userLearningService.trackInteraction({
      type: 'search',
      serviceCategory: service,
      timestamp: new Date().toISOString(),
    });

    // Deliberately does NOT call setSelectedService here — this now navigates
    // straight to Search instead of switching Home into its in-place
    // filtered view. Setting it first used to flash that filtered view (with
    // its FILTERS row) for a frame before the nav transition took over, and —
    // since selectedService then stayed set — coming back from Search landed
    // on that filtered view too, instead of the normal Home screen.
    navigation.navigate('Search', { category: service });
  }, [navigation]);

  const handleBackPress = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSelectedService(null);
    setSelectedHairType(null);
  }, []);

  const navigateToProvider = useCallback(
    (provider: Provider) => {
      // Haptic feedback
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);

      // A listing opens its listing page by id, and has no live profile to
      // prefetch (the same as Search's listing cards).
      if (provider.isListing) {
        navigation.navigate('ProviderProfile', { providerId: provider.id, source: 'home' });
        return;
      }
      // The 'view' interaction is tracked once, by ProviderProfileScreen itself
      // on load — tracking it again here double-counted every visit.
      prefetchProviderBySlug(provider.slug);
      navigation.navigate('ProviderProfile', {
        providerId: provider.slug,
        source: 'home',
      });
    },
    [navigation]
  );

  // Tapping an audience-tagged service card (Male/Kids sections) — jumps
  // straight to that exact service's booking modal via openServiceId, same
  // as Explore's "Book Now" on a service card, rather than a bare profile
  // visit that leaves the client to find the service themselves.
  const navigateToAudienceService = useCallback(
    (item: PortfolioItem) => {
      if (!item.providerSlug) return;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      prefetchProviderBySlug(item.providerSlug);
      navigation.navigate('ProviderProfile', {
        providerId: item.providerSlug,
        source: 'home',
        bookIntent: true,
        ...(item.serviceId ? { openServiceId: item.serviceId } : {}),
      });
    },
    [navigation]
  );

  const navigateToSearch = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Instant transition comes from HomeNavigator's Search screen having
    // `animation: 'none'` set statically, not from a per-navigate override.
    navigation.navigate('Search', {});
  }, [navigation]);

  const navigateToNotifications = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Notifications');
  }, [navigation]);

  const navigateToBookings = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Bookings');
  }, [navigation]);

  // "Coming up" row + the count on the Bookings button: both from the same
  // upcomingBookings the Bookings tab lists, so they always agree.
  const comingUp = useMemo(() => comingUpCards(upcomingBookings, new Date()), [upcomingBookings]);
  const upcomingCount = upcomingBookings.length;
  const bookingsCount = bookingsCountBadge(upcomingCount);
  const openComingUpBooking = useCallback((bookingId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Bookings', { openBookingId: bookingId });
  }, [navigation]);

  // Maintenance pills under Your Providers: what needs the client first, then
  // what's next. Read the same way as the Profile tab's "N due" badge.
  const maintenanceSummary = useMaintenanceSummary(Boolean(user?.id));
  const maintenancePills = useMemo(() => maintenancePillCards(maintenanceSummary.upNext), [maintenanceSummary.upNext]);
  useEffect(() => {
    if (maintenanceSummary.loaded) markHomePart('maintenance');
  }, [maintenanceSummary.loaded, markHomePart]);
  const openMaintenance = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Back from Maintenance comes home, where the client opened it from.
    navigateNested('Profile', 'BeautyProfile', { openMaintenance: true, returnToTab: 'Home' });
  }, []);
  const openMaintenanceItem = useCallback((itemId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigateNested('Profile', 'BeautyProfile', { openMaintenance: true, focusItemId: itemId, returnToTab: 'Home' });
  }, []);

  // In HomeScreen.tsx
  const navigateToBookmarks = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('BookmarkedProviders'); // This will work now
  }, [navigation]);

  const toggleViewAllRecommended = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllRecommended(prev => !prev);
  }, []);

  const toggleViewAllProviders = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllProviders(prev => !prev);
  }, []);

  const toggleViewAllServices = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllServices(prev => !prev);
  }, []);

  const toggleViewAllMaleServices = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllMaleServices(prev => !prev);
  }, []);

  const toggleViewAllKidsServices = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllKidsServices(prev => !prev);
  }, []);

  const handleViewAllOffers = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Offers');
  }, [navigation]);

  const toggleFilters = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setFiltersExpanded(prev => !prev);
  }, []);

  const updateFilter = useCallback((key: keyof FilterOptions, value: any) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveFilters(prev => ({ ...prev, [key]: value }));
  }, []);

  const resetFilters = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActiveFilters({
      sortBy: 'recommended',
      availability: 'any',
    });
  }, []);

  // Rendered at one of two JSX positions depending on maleSectionRelevant /
  // kidsSectionRelevant (see above) — the normal early slot, or pushed down
  // to just above Book Again. Plain closures (not components) so calling
  // one twice in the same render never double-mounts it — only one of the
  // two call sites is ever reached, since the surrounding && conditions are
  // mutually exclusive.
  const renderMaleSection = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.maleServices')}</Text>
        <TouchableOpacity
          onPress={toggleViewAllMaleServices}
          style={styles.viewAllButton}
          activeOpacity={0.7}
        >
          <Text style={[styles.viewAll, { color: P.sub }]}>
            {viewAllMaleServices ? tr('discover.home.viewLess') : tr('discover.home.viewAll')}
          </Text>
        </TouchableOpacity>
      </View>

      {viewAllMaleServices ? (
        <View style={styles.expandedGrid}>
          {maleProvidersDisplay.map((provider) => (
            <View key={`male-expanded-${provider.id}`} style={styles.gridItem}>
              <ProviderCard
                provider={provider}
                onPress={() => navigateToProvider(provider)}
                style={styles.gridCard}
                blurStyle={styles.gridCardBlur}
                subLine={provider.isListing ? tr('discover.notOnCerviced') : undefined}
                wholeLogo={provider.isListing}
              />
            </View>
          ))}
        </View>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.categoryScroll}
          nestedScrollEnabled={true}
        >
          {maleProvidersDisplay.map(provider => (
            <ProviderCard
              key={`male-${provider.id}`}
              provider={provider}
              onPress={() => navigateToProvider(provider)}
              subLine={provider.isListing ? tr('discover.notOnCerviced') : undefined}
              wholeLogo={provider.isListing}
              style={styles.brandCard}
              blurStyle={styles.brandCardBlur} logoSlot="small"
            />
          ))}
        </ScrollView>
      )}

      {/* Actual matching service listings (services.audiences holding
          'men'), not just provider tiles — a HAIR provider with one
          "Men's Cut" service shows that specific service here even
          though their whole business isn't registered as MALE. Pulled
          while AUDIENCE_SERVICE_PHOTOS_ENABLED is off, see FUTURE_LOGIC.md. */}
      {AUDIENCE_SERVICE_PHOTOS_ENABLED && maleServiceCards.length > 0 && (
        <>
          <Text style={[styles.viewAll, { color: P.sub, marginTop: 12, marginBottom: 8 }]}>
            {tr('discover.home.popularMens')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categoryScroll}
            nestedScrollEnabled={true}
          >
            {maleServiceCards.map((item, index) => (
              <View key={item.id} style={{ width: 130, marginRight: 12 }}>
                <PortfolioCard
                  item={item}
                  columnWidth={130}
                  imageHeight={170}
                  onPress={navigateToAudienceService}
                  index={index}
                />
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );

  const renderKidsSection = () => (
    <View style={styles.section}>
      <View style={styles.sectionHeader}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.kidsServices')}</Text>
        <TouchableOpacity
          onPress={toggleViewAllKidsServices}
          style={styles.viewAllButton}
          activeOpacity={0.7}
        >
          <Text style={[styles.viewAll, { color: P.sub }]}>
            {viewAllKidsServices ? tr('discover.home.viewLess') : tr('discover.home.viewAll')}
          </Text>
        </TouchableOpacity>
      </View>

      {viewAllKidsServices ? (
        <View style={styles.expandedGrid}>
          {kidsProvidersDisplay.map((provider) => (
            <View key={`kids-expanded-${provider.id}`} style={styles.gridItem}>
              <ProviderCard
                provider={provider}
                onPress={() => navigateToProvider(provider)}
                style={styles.gridCard}
                blurStyle={styles.gridCardBlur}
                subLine={provider.isListing ? tr('discover.notOnCerviced') : undefined}
                wholeLogo={provider.isListing}
              />
            </View>
          ))}
        </View>
      ) : (
        <ProviderRail providers={kidsProvidersDisplay} keyPrefix="kids" onProviderPress={navigateToProvider} cardStyle={styles.brandCard} blurStyle={styles.brandCardBlur} logoSlot="small" />
      )}

      {/* Actual matching service listings (services.audiences holding
          'kids'), same reasoning as the Male section above. Pulled while
          AUDIENCE_SERVICE_PHOTOS_ENABLED is off, see FUTURE_LOGIC.md. */}
      {AUDIENCE_SERVICE_PHOTOS_ENABLED && kidsServiceCards.length > 0 && (
        <>
          <Text style={[styles.viewAll, { color: P.sub, marginTop: 12, marginBottom: 8 }]}>
            {tr('discover.home.popularKids')}
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.categoryScroll}
            nestedScrollEnabled={true}
          >
            {kidsServiceCards.map((item, index) => (
              <View key={item.id} style={{ width: 130, marginRight: 12 }}>
                <PortfolioCard
                  item={item}
                  columnWidth={130}
                  imageHeight={170}
                  onPress={navigateToAudienceService}
                  index={index}
                />
              </View>
            ))}
          </ScrollView>
        </>
      )}
    </View>
  );

  return (
    <View style={[styles.background, { backgroundColor: P.bg }]}>
      <ScrollView
        ref={scrollViewRef}
        style={styles.container}
        showsVerticalScrollIndicator={false}
        scrollEnabled={true}
        contentContainerStyle={[
          styles.scrollContent,
          selectedService && styles.scrollContentExpanded,
        ]}
        keyboardShouldPersistTaps="handled"
        nestedScrollEnabled={true}
      >
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: P.border, paddingTop: insets.top + 8 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.brandText, { color: P.text }]}>CERVICED</Text>
            <Text style={[styles.welcomeText, { color: P.sub }]}>{tr('discover.home.welcome')}</Text>
          </View>
          <View style={styles.headerIcons}>
            <TouchableOpacity
              ref={searchIconRef}
              style={[styles.iconBtn, { backgroundColor: P.iconBg }]}
              onPress={navigateToSearch}
              activeOpacity={0.7}
              accessibilityLabel={tr('discover.home.searchA11y')}
              accessibilityRole="button"
            >
              <SearchIcon size={18} color={P.sub} />
            </TouchableOpacity>
            <TouchableOpacity
              ref={bellIconRef}
              style={[styles.iconBtn, { backgroundColor: P.iconBg }]}
              onPress={navigateToNotifications}
              activeOpacity={0.7}
              accessibilityLabel={tr('discover.home.notificationsA11y')}
              accessibilityRole="button"
            >
              <BellIcon size={18} color={P.sub} />
              {unreadCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </TouchableOpacity>
            <TouchableOpacity
              ref={bookingsChipRef}
              style={[styles.bookingsChip, { backgroundColor: P.accent }]}
              onPress={navigateToBookings}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={bookingsCount ? trp('discover.home.bookingsA11y', upcomingCount) : tr('discover.home.bookings')}
            >
              <Text style={[styles.bookingsChipText, { color: P.onAccent }]}>{tr('discover.home.bookings')}</Text>
              {bookingsCount && (
                // Blue-grey on the plum chip in light mode; in dark mode the
                // chip itself is blue-grey, so the bubble flips to navy.
                <View style={[styles.bookingsCountBadge, { backgroundColor: isDarkMode ? P.onAccent : P.secondary, borderColor: P.bg }]}>
                  <Text style={[styles.bookingsCountText, { color: P.accent }]}>{bookingsCount}</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>
        </View>

        {/* After a recent visit that wasn't rated: ask to Recommend (circleMoments.ts). */}
        {!selectedService && circleMoment.moment?.kind === 'recommend' && (
          <RecommendHomeCard
            providerName={circleMoment.moment.providerName}
            providerLogoUri={circleMoment.moment.providerLogoUri}
            bookingDate={circleMoment.moment.bookingDate}
            busy={circleMoment.busy}
            error={circleMoment.error}
            onRecommend={circleMoment.recommend}
            onBookAgain={openRecommendProvider}
            onClose={circleMoment.closeRecommend}
            P={P}
            errorColour={semanticColors(isDarkMode).bad}
          />
        )}

        {/* Coming up: the client's next bookings, soonest first (features/home/comingUp.ts). */}
        {!selectedService && homeReady && comingUp.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.comingUp')}</Text>
              <TouchableOpacity onPress={navigateToBookings} activeOpacity={0.7}>
                <Text style={[styles.viewAll, { color: P.sub }]}>{tr('discover.home.viewAll')}</Text>
              </TouchableOpacity>
            </View>
            <ComingUpRail cards={comingUp} onCardPress={openComingUpBooking} P={P} />
          </View>
        )}

        {/* § config-driven — see src/config/homeSections.ts (id: 'your-providers') */}
        {/* Your Providers Section - Only show if there are bookmarked providers */}
        {!selectedService && homeReady && providersData.yourProviders.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.saved.title')}</Text>
              <TouchableOpacity onPress={navigateToBookmarks}>
                <Text style={[styles.viewAll, { color: P.sub }]}>VIEW ALL {'>'}</Text>
              </TouchableOpacity>
            </View>

            <ProviderRail providers={providersData.yourProviders.slice(0, 15)} keyPrefix="your" onProviderPress={navigateToProvider} cardStyle={styles.brandCard} blurStyle={styles.brandCardBlur} logoSlot="small" />
          </View>
        )}

        {/* Maintenance: one pill per reminder, side by side (features/home/maintenancePills.ts). */}
        {!selectedService && homeReady && maintenancePills.length > 0 && (
          // Sits a little closer to the row above (owner, 2026-12-22: "move up just slightly").
          <View style={[styles.section, styles.maintenanceSection]}>
            <View style={styles.sectionHeader}>
              <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('maintenance.title').toUpperCase()}</Text>
              <TouchableOpacity onPress={openMaintenance} activeOpacity={0.7}>
                <Text style={[styles.viewAll, { color: P.sub }]}>{tr('discover.home.viewAll')}</Text>
              </TouchableOpacity>
            </View>
            <MaintenancePillRail cards={maintenancePills} onPillPress={openMaintenanceItem} P={P} />
          </View>
        )}

        {/* Choose Service Section */}
        <View style={[styles.section, { marginBottom: 8, paddingBottom: 8 }]}>
          <View style={styles.sectionHeader}>
            <View style={styles.titleRow}>
              {selectedService ? (
                <TouchableOpacity
                  style={styles.backButtonSmall}
                  onPress={handleBackPress}
                  activeOpacity={0.7}
                >
                  <View style={[styles.backButtonSmallBlur, { backgroundColor: P.surface, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
                    <Text style={[styles.backButtonSmallText, { color: P.text }]}>←</Text>
                  </View>
                </TouchableOpacity>
              ) : null}
              <Text style={[styles.sectionTitle, { color: P.text }]}>
                {tr('discover.home.chooseService')}
              </Text>
            </View>
            {!selectedService && (
              <TouchableOpacity onPress={toggleViewAllServices}>
                <Text style={[styles.viewAll, { color: P.sub }]}>
                  {viewAllServices ? tr('discover.home.viewLess') : tr('discover.home.viewAll')}
                </Text>
              </TouchableOpacity>
            )}
          </View>

          <View style={styles.serviceContainer}>
            {selectedService ? (
              <>
                <View style={styles.selectedServiceRow}>
                  <ServiceButton
                    service={selectedService}
                    isSelected={true}
                    onPress={() => {
                      setSelectedService(null);
                      setSelectedHairType(null);
                    }}
                  />
                  {selectedHairType && (
                    <View style={[styles.hairTypeBadge, { backgroundColor: P.iconBg }]}>
                      <Text style={[styles.hairTypeBadgeText, { color: P.text }]}>
                        {selectedHairType.name}
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.filterButtonActive}
                    onPress={toggleFilters}
                    activeOpacity={0.7}
                    accessibilityLabel={tr('discover.home.filtersA11y')}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: filtersExpanded }}
                  >
                    <View style={styles.filterButtonBlur}>
                      <Text style={[styles.filterButtonText, { color: P.sub }]}>
                        {tr('discover.home.filters')} {filtersExpanded ? '▲' : '▼'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Collapsible Filter Section */}
                {filtersExpanded && (
                  <View style={styles.filterDropdown}>
                    <View style={[styles.filterDropdownBlur, { backgroundColor: P.card, borderColor: P.border }]}>
                      <ScrollView
                        showsVerticalScrollIndicator={false}
                        nestedScrollEnabled={true}
                      >
                        {/* Header with Reset */}
                        <View style={styles.filterDropdownHeader}>
                          <Text style={[styles.filterDropdownTitle, { color: P.text }]}>{tr('discover.home.filterOptions')}</Text>
                          <TouchableOpacity onPress={resetFilters}>
                            <Text style={[styles.resetText, { color: P.accentText }]}>{tr('discover.home.reset')}</Text>
                          </TouchableOpacity>
                        </View>

                        {/* Hair Type Selector for HAIR service */}
                        {selectedService === 'HAIR' && (
                          <View style={styles.filterSection}>
                            <Text style={[styles.filterSectionTitle, { color: P.text }]}>{tr('discover.home.hairType')}</Text>
                            <HairTypeSelector
                              onSelect={(hairType) => {
                                setSelectedHairType(hairType);
                              }}
                              onBack={() => {
                                setSelectedService(null);
                              }}
                            />
                          </View>
                        )}

                        {/* Sort By */}
                        <View style={styles.filterSection}>
                          <Text style={[styles.filterSectionTitle, { color: P.text }]}>{tr('discover.home.sortBy')}</Text>
                          <View style={styles.filterChipsRow}>
                            {['recommended', 'rating', 'price-low', 'price-high', 'distance'].map((sort) => {
                              const labels = {
                                recommended: 'Recommended',
                                rating: 'Top Rated',
                                'price-low': 'Price ↑',
                                'price-high': 'Price ↓',
                                distance: 'Nearest',
                              };
                              const isActive = activeFilters.sortBy === sort;
                              return (
                                <TouchableOpacity
                                  key={sort}
                                  style={[
                                    styles.filterChip,
                                    {
                                      backgroundColor: isActive ? P.iconBg : P.surface,
                                      borderColor: isActive ? P.accent : P.border,
                                      borderWidth: StyleSheet.hairlineWidth,
                                    }
                                  ]}
                                  onPress={() => updateFilter('sortBy', sort)}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: isActive }}
                                >
                                  <Text
                                    style={[
                                      styles.filterChipText,
                                      {
                                        color: isActive ? P.accentText : P.text,
                                        fontWeight: isActive ? '700' : '500'
                                      }
                                    ]}
                                  >
                                    {labels[sort as keyof typeof labels]}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* Price Range */}
                        <View style={styles.filterSection}>
                          <Text style={[styles.filterSectionTitle, { color: P.text }]}>{tr('discover.home.priceRange')}</Text>
                          <View style={styles.filterChipsRow}>
                            {[
                              { label: '<£30', value: { min: 0, max: 30 } },
                              { label: '£30-60', value: { min: 30, max: 60 } },
                              { label: '£60-100', value: { min: 60, max: 100 } },
                              { label: '£100+', value: { min: 100, max: 9999 } },
                            ].map((range) => {
                              const isActive =
                                activeFilters.priceRange?.min === range.value.min &&
                                activeFilters.priceRange?.max === range.value.max;
                              return (
                                <TouchableOpacity
                                  key={range.label}
                                  style={[
                                    styles.filterChip,
                                    {
                                      backgroundColor: isActive ? P.iconBg : P.surface,
                                      borderColor: isActive ? P.accent : P.border,
                                      borderWidth: StyleSheet.hairlineWidth,
                                    }
                                  ]}
                                  onPress={() => updateFilter('priceRange', range.value)}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: isActive }}
                                >
                                  <Text
                                    style={[
                                      styles.filterChipText,
                                      {
                                        color: isActive ? P.accentText : P.text,
                                        fontWeight: isActive ? '700' : '500'
                                      }
                                    ]}
                                  >
                                    {range.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* Rating */}
                        <View style={styles.filterSection}>
                          <Text style={[styles.filterSectionTitle, { color: P.text }]}>{tr('discover.home.minRating')}</Text>
                          <View style={styles.filterChipsRow}>
                            {[
                              { label: '4.5+★', value: 4.5 },
                              { label: '4.0+★', value: 4.0 },
                              { label: '3.5+★', value: 3.5 },
                              { label: tr('discover.home.any'), value: 0 },
                            ].map((rating) => {
                              const isActive = activeFilters.rating === rating.value;
                              return (
                                <TouchableOpacity
                                  key={rating.label}
                                  style={[
                                    styles.filterChip,
                                    {
                                      backgroundColor: isActive ? P.iconBg : P.surface,
                                      borderColor: isActive ? P.accent : P.border,
                                      borderWidth: StyleSheet.hairlineWidth,
                                    }
                                  ]}
                                  onPress={() => updateFilter('rating', rating.value)}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: isActive }}
                                >
                                  <Text
                                    style={[
                                      styles.filterChipText,
                                      {
                                        color: isActive ? P.accentText : P.text,
                                        fontWeight: isActive ? '700' : '500'
                                      }
                                    ]}
                                  >
                                    {rating.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* Distance */}
                        <View style={styles.filterSection}>
                          <Text style={[styles.filterSectionTitle, { color: P.text }]}>{tr('discover.home.distance')}</Text>
                          <View style={styles.filterChipsRow}>
                            {[
                              { label: tr('discover.home.withinMiles', { miles: 1 }), value: 1 },
                              { label: tr('discover.home.withinMiles', { miles: 3 }), value: 3 },
                              { label: tr('discover.home.withinMiles', { miles: 5 }), value: 5 },
                              { label: tr('discover.home.any'), value: 999 },
                            ].map((distance) => {
                              const isActive = activeFilters.distance === distance.value;
                              return (
                                <TouchableOpacity
                                  key={distance.label}
                                  style={[
                                    styles.filterChip,
                                    {
                                      backgroundColor: isActive ? P.iconBg : P.surface,
                                      borderColor: isActive ? P.accent : P.border,
                                      borderWidth: StyleSheet.hairlineWidth,
                                    }
                                  ]}
                                  onPress={() => updateFilter('distance', distance.value)}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: isActive }}
                                >
                                  <Text
                                    style={[
                                      styles.filterChipText,
                                      {
                                        color: isActive ? P.accentText : P.text,
                                        fontWeight: isActive ? '700' : '500'
                                      }
                                    ]}
                                  >
                                    {distance.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* Availability */}
                        <View style={styles.filterSection}>
                          <Text style={[styles.filterSectionTitle, { color: P.text }]}>{tr('discover.home.availability')}</Text>
                          <View style={styles.filterChipsRow}>
                            {[
                              { label: tr('common.date.today'), value: 'today' as const },
                              { label: tr('discover.home.thisWeek'), value: 'this-week' as const },
                              { label: tr('discover.home.anyTime'), value: 'any' as const },
                            ].map((avail) => {
                              const isActive = activeFilters.availability === avail.value;
                              return (
                                <TouchableOpacity
                                  key={avail.value}
                                  style={[
                                    styles.filterChip,
                                    {
                                      backgroundColor: isActive ? P.iconBg : P.surface,
                                      borderColor: isActive ? P.accent : P.border,
                                      borderWidth: StyleSheet.hairlineWidth,
                                    }
                                  ]}
                                  onPress={() => updateFilter('availability', avail.value)}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: isActive }}
                                >
                                  <Text
                                    style={[
                                      styles.filterChipText,
                                      {
                                        color: isActive ? P.accentText : P.text,
                                        fontWeight: isActive ? '700' : '500'
                                      }
                                    ]}
                                  >
                                    {avail.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>

                        {/* Service Type */}
                        <View style={styles.filterSection}>
                          <Text style={[styles.filterSectionTitle, { color: P.text }]}>{tr('discover.home.serviceType')}</Text>
                          <View style={styles.filterChipsRow}>
                            {/* Built from BUSINESS_TYPE_OPTS, not a hand-written
                                copy of it — the filter chips a client picks
                                from must be exactly the types a provider can
                                register as. */}
                            {SERVICE_TYPE_FILTERS.map((type) => {
                              const isActive = activeFilters.serviceType === type.value;
                              return (
                                <TouchableOpacity
                                  key={type.value}
                                  style={[
                                    styles.filterChip,
                                    {
                                      backgroundColor: isActive ? P.iconBg : P.surface,
                                      borderColor: isActive ? P.accent : P.border,
                                      borderWidth: StyleSheet.hairlineWidth,
                                    }
                                  ]}
                                  onPress={() => updateFilter('serviceType', type.value)}
                                  accessibilityRole="button"
                                  accessibilityState={{ selected: isActive }}
                                >
                                  <Text
                                    style={[
                                      styles.filterChipText,
                                      {
                                        color: isActive ? P.accentText : P.text,
                                        fontWeight: isActive ? '700' : '500'
                                      }
                                    ]}
                                  >
                                    {type.label}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </View>
                      </ScrollView>
                    </View>
                  </View>
                )}
              </>
            ) : viewAllServices ? (
              // Quadrant grid view for all services
              <View style={styles.quadrantGrid}>
                {services.map(service => (
                  <TouchableOpacity
                    key={service}
                    style={styles.quadrantCard}
                    onPress={() => handleServicePress(service)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.quadrantCardBlur, { backgroundColor: P.surface, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
                      <Text style={[styles.quadrantServiceName, { color: P.text }]}>
                        {service}
                      </Text>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : !homeReady ? (
              // Held with the rest, so the pills don't reorder once the
              // client's own order loads.
              <SkeletonSection cardWidth={86} cardHeight={Platform.OS === 'android' ? 30 : 34} borderRadius={14} count={5} />
            ) : (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.categoryScroll}
                nestedScrollEnabled={true}
              >
                {services.map(service => (
                  <ServiceButton
                    key={service}
                    service={service}
                    isSelected={selectedService === service}
                    onPress={() => handleServicePress(service)}
                    onBack={handleBackPress}
                    showBackArrow={selectedService !== null}
                  />
                ))}
              </ScrollView>
            )}
          </View>
        </View>

        {/* Service Providers Grid */}
        {selectedService ? (
          <View style={styles.filteredProvidersSection}>
            <View style={styles.twoColumnContainer}>
              <View style={styles.leftColumn}>
                {serviceProviders.left.map((provider) => (
                  <ProviderCard
                    key={`left-${provider.id}`}
                    provider={provider}
                    onPress={() => provider.logo && navigateToProvider(provider)}
                    style={styles.columnProviderCard}
                    blurStyle={styles.columnProviderBlur}
                  />
                ))}
              </View>
              <View style={styles.rightColumn}>
                {serviceProviders.right.map((provider) => (
                  <ProviderCard
                    key={`right-${provider.id}`}
                    provider={provider}
                    onPress={() => provider.logo && navigateToProvider(provider)}
                    style={styles.columnProviderCard}
                    blurStyle={styles.columnProviderBlur}
                  />
                ))}
              </View>
            </View>
          </View>
        ) : (
          <>
            {/* § config-driven — see src/config/homeSections.ts (id: 'recommended') */}
            {/* Recommended Section — hidden once loaded if there's genuinely
                nothing left to recommend (e.g. every live provider is already
                bookmarked), matching the empty-state guard every sibling
                section below already has. Without this it rendered a header
                + empty scroller that looked broken. */}
            {(!homeReady || recommendedPending || providersData.recommended.length > 0) && (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.recommended')}</Text>
                <TouchableOpacity
                  onPress={toggleViewAllRecommended}
                  style={styles.viewAllButton}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.viewAll, { color: P.sub }]}>
                    {viewAllRecommended ? tr('discover.home.viewLess') : tr('discover.home.viewAll')}
                  </Text>
                </TouchableOpacity>
              </View>

              {!homeReady || recommendedPending ? (
                <SkeletonSection cardWidth={176} cardHeight={64} borderRadius={16} />
              ) : viewAllRecommended ? (
                <View style={styles.expandedGrid}>
                  {recommendedProvidersList.map((provider) => (
                    <View key={`recommended-expanded-${provider.id}`} style={styles.gridItem}>
                      <ProviderCard
                        provider={provider}
                        onPress={() => navigateToProvider(provider)}
                        style={styles.gridCard}
                        blurStyle={styles.gridCardBlur}
                      />
                    </View>
                  ))}
                </View>
              ) : (
                <ProviderRail providers={recommendedProvidersList} keyPrefix="recommended" onProviderPress={navigateToProvider} cardStyle={styles.brandCard} blurStyle={styles.brandCardBlur} logoSlot="small" />
              )}
            </View>
            )}

            {/* § config-driven — see src/config/homeSections.ts (id: 'artists-to-know') */}
            {/* ARTISTS TO KNOW: picked listings, each marked Not on CERVICED yet */}
            {homeReady && artistsToKnow.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.artistsToKnow')}</Text>
                </View>
                <RoundProviderRail providers={artistsToKnow} keyPrefix="artists" onProviderPress={navigateToProvider} surface={P.surface} border={P.border} text={P.text} sub={P.sub} />
              </View>
            )}

            {/* § config-driven — see src/config/homeSections.ts (id: 'trending') */}
            {/* TRENDING THIS WEEK */}
            {homeReady && trending.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.trending')}</Text>
                </View>
                <ProviderRail providers={trending} keyPrefix="trending" onProviderPress={navigateToProvider} cardStyle={styles.providerCard} blurStyle={styles.providerBlur} logoSlot="large" />
              </View>
            )}

            {/* § config-driven — see src/config/homeSections.ts (id: 'home-area') */}
            {/* The client's own area, e.g. EAST LONDON: listings on the map inside it */}
            {homeReady && homeArea && renderAreaRow(homeArea)}

            {/* § config-driven — see src/config/homeSections.ts (id: 'new-providers') */}
            {/* NEW ON CERVICED */}
            {homeReady && newProviders.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.newOn')}</Text>
                </View>
                <RoundProviderRail providers={newProviders} keyPrefix="new" onProviderPress={navigateToProvider} surface={P.surface} border={P.border} text={P.text} />
              </View>
            )}

            {homeReady && renderAreaRowsAt('after-new')}

            {/* § config-driven — see src/config/homeSections.ts (id: 'top-rated') */}
            {/* TOP RATED */}
            {homeReady && topRated.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.topRated')}</Text>
                </View>
                <WideProviderRail providers={topRated} keyPrefix="toprated" onProviderPress={navigateToProvider} from={userCoords} />
              </View>
            )}

            {/* § config-driven — see src/config/homeSections.ts (id: 'treatment-rows') */}
            {/* FRONTALS / LIP FILLERS / ACRYLICS: listings whose menu offers it, each marked Not on CERVICED yet */}
            {homeReady && HOME_TREATMENT_ROWS.map(row => (
              <React.Fragment key={row.treatment}>
              {treatmentRows[row.treatment].length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>{tr(row.titleKey)}</Text>
                </View>
                {row.card === 'rectangle' ? (
                  <ProviderRail providers={treatmentRows[row.treatment]} keyPrefix={row.treatment} onProviderPress={navigateToProvider} cardStyle={styles.brandCard} blurStyle={styles.brandCardBlur} logoSlot="small" />
                ) : (
                  <RoundProviderRail providers={treatmentRows[row.treatment]} keyPrefix={row.treatment} onProviderPress={navigateToProvider} surface={P.surface} border={P.border} text={P.text} sub={P.sub} />
                )}
              </View>
              )}
              {renderAreaRowsAt(row.treatment)}
              </React.Fragment>
            ))}

            {/* § config-driven — see src/config/homeSections.ts (id: 'recently-viewed') */}
            {/* RECENTLY VIEWED */}
            {homeReady && recentlyViewed.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.recentlyViewed')}</Text>
                </View>
                <RoundProviderRail providers={recentlyViewed} keyPrefix="recent" onProviderPress={navigateToProvider} surface={P.surface} border={P.border} text={P.text} />
              </View>
            )}


            {/* AVAILABLE THIS WEEK — directly under Recently viewed */}
            {homeReady && availableThisWeekProviders.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>AVAILABLE THIS WEEK</Text>
                </View>
                <ProviderRail providers={availableThisWeekProviders.slice(0, 15)} keyPrefix="available" onProviderPress={navigateToProvider} cardStyle={styles.brandCard} blurStyle={styles.brandCardBlur} logoSlot="small" />
              </View>
            )}

            {/* BROWSE BY PROVIDER */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.browseByProvider')}</Text>
                <TouchableOpacity
                  onPress={toggleViewAllProviders}
                  style={styles.viewAllButton}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.viewAll, { color: P.sub }]}>
                    {viewAllProviders ? tr('discover.home.viewLess') : tr('discover.home.viewAll')}
                  </Text>
                </TouchableOpacity>
              </View>

              {!homeReady || providersLoading ? (
                <SkeletonSection cardWidth={282} cardHeight={147} borderRadius={20} count={3} />
              ) : viewAllProviders ? (
                <View>
                  {Object.entries(allCategorizedProviders).map(([category, providers]) => {
                    if (!providers || providers.length === 0) return null;

                    return (
                      <View key={category} style={styles.categorySection}>
                        <Text style={[styles.categoryLabel, { color: P.text }]}>{category}</Text>
                        <ScrollView
                          horizontal
                          showsHorizontalScrollIndicator={false}
                          style={styles.categoryScroll}
                          nestedScrollEnabled={true}
                        >
                          {providers.slice(0, 15).map((provider: Provider) => (
                            <ProviderCard
                              key={`${category}-${provider.id}`}
                              provider={provider}
                              onPress={() => navigateToProvider(provider)}
                              style={styles.providerCard}
                              blurStyle={styles.providerBlur} logoSlot="large"
                            />
                          ))}
                        </ScrollView>
                      </View>
                    );
                  })}
                </View>
              ) : (
                <View>
                  {providersData.hairProviders.length > 0 && (
                    <View>
                      <Text style={[styles.categoryLabel, { color: P.text }]}>{tr('discover.home.providers.hair')}</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.categoryScroll}
                        nestedScrollEnabled={true}
                      >
                        {providersData.hairProviders.slice(0, 15).map(provider => (
                          <ProviderCard
                            key={`hair-${provider.id}`}
                            provider={provider}
                            onPress={() => navigateToProvider(provider)}
                            style={styles.providerCard}
                            blurStyle={styles.providerBlur} logoSlot="large"
                          />
                        ))}
                      </ScrollView>
                    </View>
                  )}

                  {providersData.nailProviders.length > 0 && (
                    <View>
                      <Text style={[styles.categoryLabel, { color: P.text }]}>{tr('discover.home.providers.nails')}</Text>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        style={styles.categoryScroll}
                        nestedScrollEnabled={true}
                      >
                        {providersData.nailProviders.slice(0, 15).map(provider => (
                          <ProviderCard
                            key={`nail-${provider.id}`}
                            provider={provider}
                            onPress={() => navigateToProvider(provider)}
                            style={styles.providerCard}
                            blurStyle={styles.providerBlur} logoSlot="large"
                          />
                        ))}
                      </ScrollView>
                    </View>
                  )}
                </View>
              )}
            </View>

            {/* Near You Section — providers inside the chosen radius,
                nearest first, measured from a picked area or the device.
                With no location at all yet, it prompts the client to pick
                an area (LocationModal) instead. */}
            <View style={styles.section}>
              <TouchableOpacity
                style={styles.sectionHeader}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setShowLocationModal(true);
                }}
                activeOpacity={0.7}
              >
                <Text style={[styles.sectionTitle, { color: P.text }]}>
                  {tr('discover.home.nearYou')}{manualLocationLabel
                    ? ` · ${manualLocationLabel.split(',')[0]!.toUpperCase()}`
                    : locationIsCoarse ? ' · APPROXIMATE' : ''}
                </Text>
                <Text style={[styles.viewAll, { color: P.sub }]}>
                  {userCoords ? tr('discover.home.change') : tr('discover.home.setArea')}
                </Text>
              </TouchableOpacity>

              {providersLoading ? (
                <SkeletonSection cardWidth={100} cardHeight={100} borderRadius={50} count={5} />
              ) : !userCoords ? (
                <TouchableOpacity
                  style={[styles.nearYouPrompt, { backgroundColor: P.surface, borderColor: P.border }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowLocationModal(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.nearYouPromptText, { color: P.sub }]}>
                    {tr('discover.home.nearYouPrompt')}
                  </Text>
                </TouchableOpacity>
              ) : nearbyProviders.length === 0 ? (
                <TouchableOpacity
                  style={[styles.nearYouPrompt, { backgroundColor: P.surface, borderColor: P.border }]}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    setShowLocationModal(true);
                  }}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.nearYouPromptText, { color: P.sub }]}>
                    {manualLocationLabel
                      ? tr('discover.home.noneWithinOf', { distance: trp('discover.location.miles', locationRadius), place: manualLocationLabel.split(',')[0] ?? '' })
                      : tr('discover.home.noneWithin', { distance: trp('discover.location.miles', locationRadius) })}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TwoRowRoundRail providers={nearbyProviders.slice(0, NEAR_YOU_SIZE)} keyPrefix="near" onProviderPress={navigateToProvider} width={screenW - NEAR_YOU_PAGE_PADDING} surface={P.surface} border={P.border} text={P.text} sub={P.sub} />
              )}
            </View>

            <LocationModal
              visible={showLocationModal}
              onClose={() => setShowLocationModal(false)}
              selectedPlace={manualLocationLabel}
              selectedRadius={locationRadius}
              onPlaceChange={handleSelectPlace}
              onRadiusChange={handleRadiusChange}
            />

            {/* § config-driven — see src/config/homeSections.ts (id: 'male-services').
                Normal early slot only when relevant to this viewer — when
                it isn't, the same section still renders, just pushed down
                to just above Book Again (see below), never hidden outright. */}
            {homeReady && hasMaleSectionData && maleSectionRelevant && renderMaleSection()}

            {/* West London sits between Male and Kids (betweenMaleKidsSlot):
                here when Male is early, or there's no Male section... */}
            {homeReady && westLondonBeforeEarlyKids && renderAreaRowsAt('between-male-kids')}

            {/* § config-driven — see src/config/homeSections.ts (id: 'kids-services') — same rule as above. */}
            {homeReady && hasKidsSectionData && kidsSectionRelevant && renderKidsSection()}

            {/* ...here, after Kids, when Kids is early and Male is at the foot of the page. */}
            {homeReady && westLondonSlot === 'afterEarlyKids' && renderAreaRowsAt('between-male-kids')}

            {/* Current Offers Section — only rendered when there are live promotions.
                Temporarily pulled entirely via OFFERS_ENABLED, see FUTURE_LOGIC.md. */}
            {OFFERS_ENABLED && currentOffers.length > 0 && <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.currentOffers')}</Text>
                <TouchableOpacity onPress={handleViewAllOffers}>
                  <Text style={[styles.viewAll, { color: P.sub }]}>VIEW ALL {'>'}</Text>
                </TouchableOpacity>
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.categoryScroll}
                nestedScrollEnabled={true}
              >
                {currentOffers.map(offer => (
                  <TouchableOpacity
                    key={offer.id}
                    style={styles.offerCard}
                    activeOpacity={0.7}
                    onPress={() => navigation.navigate('Offers' as any)}
                  >
                    <View style={[styles.offerCardBlur, { backgroundColor: P.card, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
                      {offer.logo?.uri ? <LogoCircle uri={offer.logo.uri} framing={offer.logoFraming} style={styles.offerLogo} /> : <View style={styles.offerLogo} />}
                      <View style={styles.offerContent}>
                        {/* In normal flow (not floating over the title) so a
                            long custom label — a provider can type anything
                            into discount_text, not just "20% OFF" — pushes
                            the title down instead of covering it. */}
                        <View style={[styles.offerDiscountBadge, { backgroundColor: P.accent, borderColor: P.accent }]}>
                          <Text style={[styles.offerDiscountText, { color: P.onAccent }]} numberOfLines={1}>{offer.discount}</Text>
                        </View>
                        <Text style={[styles.offerTitle, { color: P.text }]} numberOfLines={2}>
                          {offer.title}
                        </Text>
                        <Text style={[styles.offerDescription, { color: P.sub }]} numberOfLines={2}>
                          {offer.description}
                        </Text>
                        <Text style={[styles.offerValidText, { color: P.sub }]} numberOfLines={1}>
                          {tr('discover.offers.expires', { date: new Date(offer.validUntil).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) })}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>}

            {/* Deprioritized position for Male/Kids Services — same
                sections as above, rendered here instead when they aren't
                relevant to this viewer's gender/interests. Still visible
                (so a tagged service stays discoverable to everyone), just
                pushed to the bottom of the feed rather than sitting in the
                early slot. */}
            {homeReady && hasMaleSectionData && !maleSectionRelevant && renderMaleSection()}
            {homeReady && (westLondonSlot === 'afterLateMale' || westLondonSlot === 'beforeLateKids') && renderAreaRowsAt('between-male-kids')}
            {homeReady && hasKidsSectionData && !kidsSectionRelevant && renderKidsSection()}

            {/* Book Again Section - Only show if user has previous bookings */}
            {homeReady && previouslyBookedProviders.length > 0 && (
              <View style={styles.section}>
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('discover.home.bookAgain')}</Text>
                </View>

                <RoundProviderRail providers={previouslyBookedProviders.slice(0, 15)} keyPrefix="booked" onProviderPress={navigateToProvider} surface={P.surface} border={P.border} text={P.text} />
              </View>
            )}
          </>
        )}

        <View style={styles.bottomPadding} />
      </ScrollView>

      <CoachMarkTour visible={showTour && isFocused} steps={visibleTourSteps} onFinish={finishTour} />
      {/* The one-time Show where I go intro; the Recommend card sits in the feed. */}
      <WhereIGoIntroSheet
        visible={circleMoment.moment?.kind === 'notice' && circleMomentsActive}
        busy={circleMoment.busy}
        error={circleMoment.error}
        onGotIt={() => circleMoment.finishIntro(false)}
        onTurnOff={() => circleMoment.finishIntro(true)}
        onClose={circleMoment.closeIntro}
        P={P}
        errorColour={semanticColors(isDarkMode).bad}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16, // 8px × 2
    paddingBottom: 120, // 8px × 15
  },
  scrollContentExpanded: {
    flexGrow: 1,
    paddingBottom: 152, // 8px × 19
  },
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    // The same space every section leaves under its line (section.marginBottom),
    // so the first title isn't pressed against the header.
    marginBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  welcomeText: {
    fontSize: 13,
    fontWeight: '400',
    marginTop: 2,
  },
  brandText: {
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookingsChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
  },
  bookingsChipText: {
    fontSize: 13,
    fontWeight: '600',
  },
  bookingsCountBadge: {
    position: 'absolute',
    top: -8,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 4,
    borderRadius: 10,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bookingsCountText: {
    fontSize: 10,
    fontWeight: '700',
  },
  notificationBadge: {
    position: 'absolute',
    top: -11,
    right: -10,
    backgroundColor: '#FF1744',
    borderRadius: 11,
    minWidth: 22,
    height: 22,
    paddingHorizontal: 2,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#fff',
  },
  notificationBadgeText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: 'bold',
    textAlign: 'center',
  },
  maintenanceSection: { marginTop: -8 },
  section: {
    marginBottom: 16,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(126,102,103,0.10)',
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16, // 8px × 2
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  backButtonSmall: {
    width: 36,
    height: 36,
    borderRadius: 18,
    overflow: 'hidden',
    marginRight: 12,
  },
  backButtonSmallBlur: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 18,
  },
  backButtonSmallText: {
    fontSize: 20,
    fontWeight: '600',
  },
  hairTypeBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 8,
  },
  hairTypeBadgeText: {
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'BakbakOne-Regular',
  },
  sectionTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 16,
    letterSpacing: 1,
  },
  viewAll: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    letterSpacing: 0.5,
    fontWeight: '700',
  },
  viewAllButton: {
    paddingVertical: 4,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  expandedGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginVertical: 10,
  },
  gridItem: {
    width: '48%',
    marginBottom: 15,
  },
  gridCard: {
    width: '100%',
  },
  tileRail: { gap: 12 },
  // Room under the wide cards for their shadow, which the rail would clip.
  wideRail: { gap: 15, paddingTop: 2, paddingBottom: 10 },
  gridCardBlur: {
    borderRadius: 14,
    height: 120,
    overflow: 'hidden',
  },
  serviceContainer: {
    minHeight: 50,
  },
  selectedServiceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  filterButtonActive: {
    marginLeft: 10,
  },
  filterButtonBlur: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(126,102,103,0.14)',
    backgroundColor: 'rgba(126,102,103,0.08)',
    paddingHorizontal: 18,
    paddingVertical: 7,
    overflow: 'hidden',
  },
  filterButtonText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  filteredProvidersSection: {
    flex: 1,
    marginTop: 10,
    minHeight: 500,
  },
  brandCard: {
    marginRight: 12,
    width: 160,
  },
  brandCardBlur: {
    borderRadius: 12,
    width: 160,
    height: 70,
    overflow: 'hidden',
  },
  categoryLabel: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 16,
    marginBottom: 10,
    marginTop: 10,
    textTransform: 'uppercase',
  },
  categorySection: {
    marginBottom: 15,
  },
  categoryScroll: {
    marginBottom: 10,
  },
  providerCard: {
    width: 282,
    marginRight: 15,
  },
  providerBlur: {
    borderRadius: 16,
    width: 282,
    height: 147,
    overflow: 'hidden',
  },
  bottomPadding: {
    height: 50,
  },
  twoColumnContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 5,
  },
  leftColumn: {
    flex: 1,
    paddingRight: 5,
  },
  rightColumn: {
    flex: 1,
    paddingLeft: 5,
  },
  columnProviderCard: {
    marginBottom: 15,
    width: '100%',
  },
  columnProviderBlur: {
    borderRadius: 14,
    width: '100%',
    height: 147,
    overflow: 'hidden',
  },
  filterDropdown: {
    marginTop: 15,
    borderRadius: 20,
    overflow: 'hidden',
    maxHeight: 400,
  },
  filterDropdownBlur: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    overflow: 'hidden',
  },
  filterDropdownHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(0, 0, 0, 0.05)',
  },
  filterDropdownTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 16,
    letterSpacing: 1,
  },
  resetText: {
    fontSize: 13,
    fontWeight: '600',
  },
  filterSection: {
    marginBottom: 20,
  },
  filterSectionTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  filterChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  filterChip: {
    borderRadius: 100,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  filterChipActive: {},
  filterChipText: {
    fontSize: 13,
    fontWeight: '500',
  },
  viewAllButtonText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  // Round card styles for "Book Again" section
  roundCard: {
    alignItems: 'center',
    marginRight: 15,
    width: 100,
  },
  // Near you's column of two round cards.
  roundColumn: { gap: 14 },
  roundCardBlur: {
    width: 100,
    height: 100,
    borderRadius: 50,
    overflow: 'hidden',
  },
  roundCardImage: {
    width: '100%',
    height: '100%',
    borderRadius: 50,
  },
  roundCardName: {
    fontSize: 12,
    marginTop: 8,
    textAlign: 'center',
    fontWeight: '600',
  },
  roundCardDistance: {
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  nearYouPrompt: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 20,
    paddingHorizontal: 20,
    alignItems: 'center',
  },
  nearYouPromptText: {
    fontSize: 13,
    textAlign: 'center',
  },
  // Offer card styles - Horizontal layout with large logo
  offerCard: {
    marginRight: 12,
    width: 280,
  },
  offerCardBlur: {
    borderRadius: 14,
    overflow: 'hidden',
    flexDirection: 'row',
    padding: 14,
  },
  // In normal flow, above the title — not absolutely positioned over it, so
  // there's no max length past which a long custom label starts overlapping
  // text underneath it.
  offerDiscountBadge: {
    alignSelf: 'flex-start',
    maxWidth: '100%',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 6,
  },
  offerDiscountText: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  offerContent: {
    flex: 1,
    justifyContent: 'center',
    paddingLeft: 12,
  },
  offerTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    marginBottom: 4,
    lineHeight: 16,
  },
  offerDescription: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '300',
    fontSize: 10,
    opacity: 0.6,
    marginBottom: 6,
    lineHeight: 13,
  },
  offerFooter: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  offerLogo: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  offerValidText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 8,
    opacity: 0.5,
    fontWeight: '300',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
  // Quadrant grid styles - smaller pills
  quadrantGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 8,
  },
  quadrantCard: {
    width: '48%',
    marginBottom: 8,
  },
  quadrantCardBlur: {
    borderRadius: 14,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    paddingHorizontal: 16,
  },
  quadrantServiceName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    textAlign: 'center',
  },
  // Service type filter chips
  serviceTypeContainer: {
    marginTop: 10,
    marginBottom: 15,
  },
  serviceTypeChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  serviceTypeChip: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.4)',
    borderLeftColor: 'rgba(255, 255, 255, 0.3)',
    borderRightColor: 'rgba(255, 255, 255, 0.1)',
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  serviceTypeChipActive: {
    backgroundColor: 'rgba(218, 112, 214, 0.15)',
    borderTopColor: 'rgba(218, 112, 214, 0.7)',
    borderLeftColor: 'rgba(218, 112, 214, 0.6)',
    borderRightColor: 'rgba(218, 112, 214, 0.2)',
    borderBottomColor: 'rgba(218, 112, 214, 0.2)',
  },
  serviceTypeChipText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '500',
  },
  // Offer tabs styles
  offerTabsScroll: {
    marginBottom: 15,
  },
  offerTab: {
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    borderRadius: 12,
    paddingVertical: 8,
    paddingHorizontal: 14,
    marginRight: 8,
    borderWidth: 1.5,
    borderTopColor: 'rgba(255, 255, 255, 0.4)',
    borderLeftColor: 'rgba(255, 255, 255, 0.3)',
    borderRightColor: 'rgba(255, 255, 255, 0.1)',
    borderBottomColor: 'rgba(255, 255, 255, 0.1)',
  },
  offerTabActive: {
    backgroundColor: 'rgba(218, 112, 214, 0.15)',
    borderTopColor: 'rgba(218, 112, 214, 0.7)',
    borderLeftColor: 'rgba(218, 112, 214, 0.6)',
    borderRightColor: 'rgba(218, 112, 214, 0.2)',
    borderBottomColor: 'rgba(218, 112, 214, 0.2)',
  },
  offerTabText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    fontWeight: '500',
  },
  // Vertical offer grid styles - matching horizontal layout
  offerVerticalGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingVertical: 8,
    gap: 12,
  },
  offerVerticalCard: {
    width: '48%',
    marginBottom: 12,
  },
  offerVerticalCardBlur: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    overflow: 'hidden',
    padding: 12,
  },
  // Provider Modal Styles
  modalProvidersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    paddingVertical: 16,
    gap: 12,
  },
  modalProviderCard: {
    width: '48%',
    marginBottom: 16,
  },
  modalProviderCardBlur: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    padding: 14,
    alignItems: 'center',
  },
  modalProviderLogo: {
    width: 80,
    height: 80,
    borderRadius: 40,
    marginBottom: 12,
  },
  modalProviderName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
    textAlign: 'center',
  },
  modalProviderService: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    fontWeight: '500',
    opacity: 0.7,
    textAlign: 'center',
  },
});
