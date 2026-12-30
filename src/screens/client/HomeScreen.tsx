import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { BUSINESS_TYPE_OPTS } from '../../features/business-details/options';
import type { BusinessType, LogoFraming } from '../../types/database';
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
import { growSearchFromIcon } from '../../features/search/SearchGrowOverlay';
import { PopPressable } from '../../components/PopPressable';
import { SearchGrowBlur } from '../../features/search/SearchGrowBlur';
import { useTheme } from '../../contexts/ThemeContext';
import { useBooking } from '../../contexts/BookingContext';
import { useAuth } from '../../contexts/AuthContext';
import userLearningService from '../../services/userLearningService';
import { HairTypeSelector } from '../../features/home/HairTypeSelector';
import { ProviderCard } from '../../features/home/ProviderCard';
import { ListingTile } from '../../features/home/ListingTile';
import { listingPlaceLine } from '../../features/providers/listing-page/listingPage';
import { LogoCircle } from '../../components/FramedLogo';
import { ServiceButton, SERVICE_LABEL_KEYS } from '../../features/home/ServiceButton';
import { LogoRail, PictureCardRail, PillRow, SectionHead, TwoRowLogoRail } from '../../features/home/MixParts';
import { AvailableList, BookAgainList, TopRatedPager, ratingLine, type FreeWindow } from '../../features/home/MixLists';
import { freeSlots, type FreeSlot } from '../../features/home/freeTime';
import { ukTodayYmd } from '../../utils/ukDays';
import { MIX_PAGE_INSET, MIX_SECTION_GAP, mixCardShadow, mixText } from '../../features/home/mixStyles';
import { bookAgainRows } from '../../features/home/bookAgain';
import { HomeCollections } from '../../features/home/HomeCollections';
import { useCollectionsStore } from '../../stores/useCollectionsStore';
import type { ExploreCollection } from '../../types/collections';
import { HomeMixSkeleton, SkeletonSection } from '../../features/home/SkeletonSection';
import { useRevealTogether } from '../../features/home/useRevealTogether';
import { useUnreadNotificationCount } from '../../features/notifications/useUnreadNotificationCount';
import LocationModal from '../../features/home/LocationModal';
import { useBookmarkStore } from '../../stores/useBookmarkStore';
import { storage, STORAGE_KEYS } from '../../utils/storage';
import { resolveClientLocation, savePhoneLocationChoice } from '../../services/clientLocationService';
import { geocodeUkPlace } from '../../services/ukGeocode';
import { TOUR_KEYS } from '../../utils/coachMarkTours';
import { resolveTourForUser, recordTourSeen } from '../../services/tourService';
import { getOwnProviderIds, getProviders, getActivePromotions, getNewProviders, getTopRatedProviders, getTrendingProviders, getFeaturedListings, getTreatmentListings, getListingsNear, getBookmarkedListings, getDiscoverServices, getProviderIdsByServiceAudience, getProvidersAvailability, getUserBeautyProfile, prefetchProviderBySlug, type ProviderAvailabilityInfo, type DirectoryListingRow, type HomeTreatment } from '../../services/databaseService';
import type { PublicProviderSummary, PublicPromotionWithProvider, DiscoverServiceWithProvider } from '../../types/database';
import { HOME_SECTIONS } from '../../config/homeSections';
import { logger } from '../../utils/logger';
import { getDistanceKm, formatMiles, KM_PER_MILE } from '../../utils/distance';
import { aroundLondon, aroundOwnCity, areaFor, homeAreaByKey, isInArea, type AroundSection, type HomeArea } from '../../features/home/homeAreas';
import { shuffle, shuffleWithDifferentFirst } from '../../utils/shuffle';
import { useNewOrderEachVisit } from '../../features/home/useNewOrderEachVisit';
import { keepShownOrder, updateShownInPlace } from '../../utils/keepShownOrder';
import { readHomeSnapshot, writeHomeSnapshot, HOME_SNAPSHOT_VERSION } from '../../features/home/homeSnapshot';
import { withTimeout } from '../../utils/withTimeout';
import { CoachMarkTour, CoachMarkStep } from '../../components/CoachMarkTour';
import { useCircleMoment } from '../../features/social/useCircleMoment';
import { RecommendHomeCard } from '../../features/social/RecommendHomeCard';
import { NextAppointmentCard } from '../../features/home/NextAppointmentCard';
import { ProfileUpkeepPair } from '../../features/home/ProfileUpkeepPair';
import { ProviderRail, providerRailStyles as railCards } from '../../features/home/ProviderRail';
import { KidsServicesPanel, type AudienceItem } from '../../features/home/AudienceSections';
import { MIX_KIDS, MIX_MALE, MIX_OCCASION, MIX_PROFILE, MORE_OCCASIONS, keepMixOrder, newMixSeed, orderHomeMix } from '../../features/home/homeMix';
import { pickOnCerviced } from '../../features/home/onCerviced';
import { OccasionPanel } from '../../features/home/OccasionPanel';
import { OCCASION_SERVICE_LIMIT, pickOccasionCards, type OccasionLook } from '../../features/home/occasionLooks';
import { activeOccasions, type Occasion } from '../../config/occasions';
import { computeBeautyProfileStats, type BeautyProfileStats } from '../../utils/beautyProfileStats';
import { beautyDataFromRow } from '../../features/beauty-profile/profileRow';
import { lookTitle } from '../../features/beauty-profile/lookSummary';
import { maintenancePillCards } from '../../features/home/maintenancePills';
import { useMaintenanceSummary } from '../../features/maintenance/useMaintenanceSummary';
import { navigateNested, navigateTabRoot } from '../../navigation/rootNavigate';
import { bookingsCountBadge, comingUpCards, type ComingUpCard } from '../../features/home/comingUp';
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
// too, and so is the occasion panel under Choose a service. Near You and the
// Men's/Kids service photos sit further down and keep their own timing.
const HOME_REVEAL_PARTS = ['providers', 'bookmarks', 'serviceOrder', 'recommended', 'rails', 'availability', 'listings', 'areas', 'maintenance', 'profile', 'occasion'] as const;
type HomeRevealPart = typeof HOME_REVEAL_PARTS[number];
// Longest Home holds its skeleton for that. On a slow connection it shows
// what it has by then and the rest arrives as before.
const HOME_REVEAL_MAX_WAIT_MS = 1500;
/** Space above Your providers, a little less than other sections (owner, 2026-12-30). */
const YOUR_PROVIDERS_GAP = 16;
const HOME_REMAINING_PROVIDER_LIMIT = 160;
/** Browse by provider's rails before View all (Hair and Nails, as before the mix). */
const BROWSE_KINDS_FOLDED = 2;

const DEFAULT_NEARBY_RADIUS_MILES = 10;
/** Near you's providers: a few screens of its two-row rail. */
const NEAR_YOU_SIZE = 18;
/** Home's page padding, both sides together: Top rated's card fills what's left. */
const PAGE_PADDING_BOTH = MIX_PAGE_INSET * 2;
/** Near you's line under each circle: how far away they are. */
const nearDistance = (provider: { distanceKm?: number }): string | null =>
  provider.distanceKm != null ? formatMiles(provider.distanceKm) : null;
/** No line under the name (Recently viewed: live providers only). */
const noSub = (): null => null;

// Longest Recommended waits for its personalised order before showing the
// plain one. Ranking is a local read, normally done well inside this.
const RECOMMENDED_RANK_WAIT_MS = 400;

/** Popular treatments' buttons, in the order they show (owner's picks,
 *  2026-12-21; one section with a button each since 2026-12-29). */
const HOME_TREATMENT_ROWS: readonly { treatment: HomeTreatment; titleKey: Parameters<typeof tr>[0] }[] = [
  { treatment: 'frontalsAndWigs', titleKey: 'discover.home.frontalsAndWigs' },
  { treatment: 'braids', titleKey: 'discover.home.braids' },
  { treatment: 'naturalHair', titleKey: 'discover.home.naturalHair' },
  { treatment: 'lipFillers', titleKey: 'discover.home.lipFillers' },
  { treatment: 'acrylics', titleKey: 'discover.home.acrylics' },
  { treatment: 'lashExtensions', titleKey: 'discover.home.lashExtensions' },
  { treatment: 'microblading', titleKey: 'discover.home.microblading' },
];
/** Every treatment Home reads: the rows above, plus the listings that fill
 *  Male services (loc maintenance) and Kids services. */
const HOME_TREATMENTS: readonly HomeTreatment[] = [...HOME_TREATMENT_ROWS.map(row => row.treatment), 'locMaintenance', 'kids'];
const EMPTY_TREATMENT_ROWS = Object.fromEntries(HOME_TREATMENTS.map(t => [t, [] as Provider[]])) as Record<HomeTreatment, Provider[]>;
/** Cards one treatment row shows, picked at random from what it read. */
const TREATMENT_ROW_SIZE = 15;

/** An area tile's fact line: the business's area and how far it is from
 *  the client, whichever are known. */
function listingTileFact(provider: Provider, from: { latitude: number; longitude: number } | null): string | null {
  const distance = from && provider.latitude != null && provider.longitude != null
    ? formatMiles(getDistanceKm(from.latitude, from.longitude, provider.latitude, provider.longitude))
    : null;
  const parts = [provider.place?.trim() || null, distance].filter((part): part is string => !!part);
  return parts.length > 0 ? parts.join(' · ') : null;
}

/** Around <city>'s listings for the picked area as option D tiles, swiped sideways. */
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
      style={styles.bleed}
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

export default function HomeScreen() {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const navigation = useNavigation<HomeScreenNavigationProp>();
  const { palette: P, isDarkMode } = useTheme();
  // Measured per render, not read once inside the memo: the coach-mark tour
  // spotlights the floating tab bar by absolute coordinates, so a stale screen
  // size puts the highlight in the wrong place.
  const { width: screenW, height: screenH } = useWindowDimensions();
  const { bookings, upcomingBookings, pastBookings } = useBooking();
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
  // The mix's order for this visit (features/home/homeMix.ts): a new seed
  // on each new visit to the app, never between screens (useNewOrderEachVisit).
  const [mixSeed, setMixSeed] = useState(newMixSeed);
  // The occasions on today (src/config/occasions.ts), each its own panel,
  // looked at again on each new visit, so an open app moves on to the next.
  const [occasions, setOccasions] = useState<Occasion[]>(() => activeOccasions(new Date()));
  const mixOrderRef = useRef<{ seed: number; rules: string; order: string[] } | null>(null);
  const [profileStats, setProfileStats] = useState<BeautyProfileStats | null>(null);
  const [profileLook, setProfileLook] = useState<string | null>(null);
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
  // A new order for the mix and these three browse rails on each new visit
  // to the app. Within a visit Home stays as it is, so opening a provider and
  // coming back finds everything where it was. See useNewOrderEachVisit.
  const reshuffleForNewVisit = useCallback(() => {
    setTrending(current => (current.length > 1 ? shuffleWithDifferentFirst(current) : current));
    setNewProviders(current => (current.length > 1 ? shuffleWithDifferentFirst(current) : current));
    setTopRated(current => (current.length > 1 ? shuffleWithDifferentFirst(current) : current));
    setMixSeed(newMixSeed());
    setOccasions(current => {
      const next = activeOccasions(new Date());
      // The same occasions keep the same array, so a new visit on the same
      // day doesn't read their looks again.
      return next.length === current.length && next.every((occasion, i) => occasion === current[i]) ? current : next;
    });
  }, []);
  useNewOrderEachVisit(reshuffleForNewVisit);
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

  // The occasion panels' services: one read for every treatment they show,
  // waited for with the rest of Home. Their looks are drawn from them with the
  // visit's seed (features/home/occasionLooks.ts).
  const [occasionServices, setOccasionServices] = useState<DiscoverServiceWithProvider[]>([]);
  useEffect(() => {
    if (occasions.length === 0) {
      markHomePart('occasion');
      return undefined;
    }
    let cancelled = false;
    const categories = Array.from(new Set(occasions.flatMap(occasion => occasion.categories)));
    getDiscoverServices(undefined, OCCASION_SERVICE_LIMIT, undefined, { categories })
      .then(data => { if (!cancelled) setOccasionServices(data); })
      .catch(error => logger.warn('[Home] occasion looks could not be read', error))
      .finally(() => markHomePart('occasion'));
    return () => { cancelled = true; };
  }, [occasions, user?.id, markHomePart]);
  // Each panel draws with its own seed, so two panels sharing a treatment
  // don't show the same looks.
  const occasionPanels = useMemo(
    () => occasions
      .map((occasion, index) => ({ occasion, cards: pickOccasionCards(occasion.categories, occasionServices, mixSeed + index * 7919) }))
      .filter(panel => panel.cards.length > 0),
    [occasions, occasionServices, mixSeed],
  );

  const renderOccasionPanel = (panel: (typeof occasionPanels)[number]) => (
    <View key={panel.occasion.id} style={styles.section}>
      <OccasionPanel
        occasion={panel.occasion}
        cards={panel.cards}
        screenWidth={screenW}
        onOpenTreatment={handleServicePress}
        onOpenLook={openOccasionLook}
        P={P}
        isDark={isDarkMode}
      />
    </View>
  );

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
          // last visit's copy keeps its order instead; the rails reshuffle
          // again on the next visit — useNewOrderEachVisit.)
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

  // On CERVICED: artists bookable in the app, a new order each visit, the
  // ones on screen kept in place as later pages of providers land.
  const [onCervicedState, setOnCervicedState] = useState(() => ({
    pool: recommendationCandidates,
    seed: mixSeed,
    picks: pickOnCerviced(recommendationCandidates, mixSeed),
  }));
  if (onCervicedState.pool !== recommendationCandidates || onCervicedState.seed !== mixSeed) {
    const previous = onCervicedState.seed === mixSeed ? onCervicedState.picks.map(provider => provider.id) : [];
    setOnCervicedState({
      pool: recommendationCandidates,
      seed: mixSeed,
      picks: pickOnCerviced(recommendationCandidates, mixSeed, previous),
    });
  }
  const onCerviced = onCervicedState.picks;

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
  // Two Around sections (owner, 2026-12-30): the client's own city when it
  // isn't London (Around Manchester), and Around London for everyone, further
  // down. In London there's only the one.
  const aroundOwn = useMemo(() => aroundOwnCity(homeArea), [homeArea]);
  const aroundLdn = useMemo(() => aroundLondon(homeArea), [homeArea]);
  const areasToRead: HomeArea[] = useMemo(() => {
    const all = [...(aroundOwn?.areas ?? []), ...aroundLdn.areas];
    return all.filter((area, index) => all.findIndex(other => other.key === area.key) === index);
  }, [aroundOwn, aroundLdn]);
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

  // A look in the occasion panel opens its service's booking sheet on the
  // artist's page (time, then pay), the same way as the Male/Kids cards.
  const openOccasionLook = useCallback(
    (look: OccasionLook) => {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      prefetchProviderBySlug(look.artistSlug);
      navigation.navigate('ProviderProfile', {
        providerId: look.artistSlug,
        source: 'home',
        bookIntent: true,
        openServiceId: look.serviceId,
      });
    },
    [navigation]
  );

  // The search icon grows into Search's bar while Search fades in under it
  // (SearchGrowOverlay); coming back, Home is just there, with no animation.
  const openSearch = useCallback(() => {
    navigation.navigate('Search', {});
  }, [navigation]);

  // Both header buttons pop on the tap (PopPressable, which also gives the
  // haptic) and open as the finger lifts, while the pop plays.
  const navigateToSearch = useCallback(() => {
    growSearchFromIcon(searchIconRef, P, tr('discover.search.placeholder'), openSearch);
  }, [openSearch, P]);

  const navigateToNotifications = useCallback(() => {
    navigation.navigate('Notifications');
  }, [navigation]);

  const navigateToBookings = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Bookings');
  }, [navigation]);

  // "Coming up" row + the count on the Bookings button: both from the same
  // upcomingBookings the Bookings tab lists, so they always agree.
  // WHERE on the card: the area the provider shows publicly, never the address.
  const comingUp = useMemo(() => {
    const placeById = new Map(liveProviders.map(p => [p.id, p.place ?? null]));
    return comingUpCards(upcomingBookings, new Date(), id => (id ? placeById.get(id) ?? null : null));
  }, [upcomingBookings, liveProviders]);
  const upcomingCount = upcomingBookings.length;
  const bookingsCount = bookingsCountBadge(upcomingCount);
  const openComingUpBooking = useCallback((bookingId: string) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Bookings', { openBookingId: bookingId });
  }, [navigation]);
  // The Coming up card's actions go through the booking's own screens, so the
  // reschedule window and chat rules live in one place.
  const messageComingUp = useCallback((card: ComingUpCard) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (!card.providerId) {
      navigation.navigate('Bookings', { openBookingId: card.id });
      return;
    }
    navigation.navigate('ProviderChat', {
      providerId: card.providerId,
      providerDbId: card.providerId,
      providerName: card.providerName,
      promptMode: card.pending ? 'enquiry' : 'conversation',
    });
  }, [navigation]);
  const changeComingUp = useCallback((card: ComingUpCard) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigation.navigate('Bookings', { openBookingId: card.id, openReschedule: true });
  }, [navigation]);
  const openComingUpDetails = useCallback((card: ComingUpCard) => openComingUpBooking(card.id), [openComingUpBooking]);

  // Maintenance pills under Your Providers: what needs the client first, then
  // what's next. Read the same way as the Profile tab's "N due" badge.
  const maintenanceSummary = useMaintenanceSummary(Boolean(user?.id));
  const maintenancePills = useMemo(() => maintenancePillCards(maintenanceSummary.upNext), [maintenanceSummary.upNext]);
  // The Beauty Profile's rings in the mix, read each time Home comes into
  // view so an edit on the Profile tab shows on the way back.
  const userId = user?.id ?? null;
  useFocusEffect(useCallback(() => {
    if (!userId) {
      setProfileStats(null);
      setProfileLook(null);
      markHomePart('profile');
      return undefined;
    }
    let cancelled = false;
    getUserBeautyProfile(userId)
      .then(row => {
        if (cancelled) return;
        const data = beautyDataFromRow(row);
        setProfileStats(computeBeautyProfileStats(data));
        setProfileLook(lookTitle(data));
      })
      .catch(error => logger.warn('[Home] Beauty Profile could not be read', error))
      .finally(() => { if (!cancelled) markHomePart('profile'); });
    return () => { cancelled = true; };
  }, [userId, markHomePart]));
  const openBeautyProfile = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    navigateNested('Profile', 'BeautyProfile', { returnToTab: 'Home' });
  }, []);
  useEffect(() => {
    if (maintenanceSummary.loaded) markHomePart('maintenance');
  }, [maintenanceSummary.loaded, markHomePart]);
  const openMaintenance = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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

  // ── The mix, drawn to the mockup (owner, 2026-12-29) ──────────────────
  // "Hair · ★ 4.8" on a provider's card, "Not on CERVICED yet" on a listing's.
  const categoryOf = useCallback((provider: Provider): string | null => {
    const key = SERVICE_LABEL_KEYS[provider.service?.toUpperCase?.() ?? ''];
    return key ? tr(key) : null;
  }, []);
  const cardMeta = useCallback((provider: Provider): string | null => {
    if (provider.isListing) return tr('discover.notOnCerviced');
    return [categoryOf(provider), ratingLine(provider.rating, provider.reviewCount)].filter(Boolean).join(' · ') || null;
  }, [categoryOf]);
  // Under a round logo: what they do, and a listing always says it isn't on CERVICED.
  const categoryOrListing = useCallback((provider: Provider): string | null => (
    provider.isListing ? tr('discover.notOnCerviced') : categoryOf(provider)
  ), [categoryOf]);
  const categoryAndDistance = useCallback((provider: Provider): string | null => {
    const distance = userCoords && provider.latitude != null && provider.longitude != null
      ? formatMiles(getDistanceKm(userCoords.latitude, userCoords.longitude, provider.latitude, provider.longitude))
      : null;
    return [categoryOf(provider), distance].filter(Boolean).join(' · ') || null;
  }, [categoryOf, userCoords]);
  // When each one in Available this week is next free: up to three boxes
  // under the name (owner, 2026-12-30).
  const freeTimesOf = useCallback((provider: Provider, window: FreeWindow): FreeSlot[] => {
    const info = availabilityBySlug.get(provider.slug);
    const wallTimes = window === 'today' ? info?.timesToday : window === 'tomorrow' ? info?.timesTomorrow : info?.timesThisWeek;
    return freeSlots(window, wallTimes, ukTodayYmd());
  }, [availabilityBySlug]);
  const topRatedLine = useCallback((provider: Provider) => ({
    fact: [categoryOf(provider), provider.place?.trim() || null].filter(Boolean).join(' · ') || null,
    rating: ratingLine(provider.rating, provider.reviewCount),
  }), [categoryOf]);
  const bookWithProvider = useCallback((provider: Provider) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (provider.isListing) {
      navigation.navigate('ProviderProfile', { providerId: provider.id, source: 'home' });
      return;
    }
    prefetchProviderBySlug(provider.slug);
    navigation.navigate('ProviderProfile', { providerId: provider.slug, source: 'home', bookIntent: true });
  }, [navigation]);

  // Available this week, switched between today, tomorrow and the week.
  const availableByWindow = useMemo<Record<FreeWindow, Provider[]>>(() => {
    const flag = (provider: Provider) => availabilityBySlug.get(provider.slug);
    return {
      today: availableThisWeekProviders.filter(provider => flag(provider)?.availableToday),
      tomorrow: availableThisWeekProviders.filter(provider => flag(provider)?.availableTomorrow),
      week: availableThisWeekProviders,
    };
  }, [availableThisWeekProviders, availabilityBySlug]);
  const freeLabels = useMemo<Record<FreeWindow, string>>(() => ({
    today: tr('discover.home.free.today'),
    tomorrow: tr('discover.home.free.tomorrow'),
    week: tr('discover.home.free.week'),
  }), []);
  const freeNoneLabels = useMemo<Record<FreeWindow, string>>(() => ({
    today: tr('discover.home.free.noneToday'),
    tomorrow: tr('discover.home.free.noneTomorrow'),
    week: tr('discover.home.free.noneWeek'),
  }), []);

  // Popular treatments and each Around <city>: one section each, switched by buttons.
  const [popularTreatment, setPopularTreatment] = useState<HomeTreatment>(HOME_TREATMENT_ROWS[0]!.treatment);
  const treatmentOptions = useMemo(
    () => HOME_TREATMENT_ROWS
      .filter(row => treatmentRows[row.treatment].length > 0)
      .map(row => ({ key: row.treatment, label: tr(row.titleKey) })),
    [treatmentRows],
  );
  const [ownCityArea, setOwnCityArea] = useState<string | null>(null);
  const [londonArea, setLondonArea] = useState<string | null>(null);
  const optionsFor = useCallback(
    (section: AroundSection | null) => (section?.areas ?? [])
      .filter(area => (areaListings[area.key] ?? []).length > 0)
      .map(area => ({ key: area.key, label: area.name })),
    [areaListings],
  );
  const ownCityOptions = useMemo(() => optionsFor(aroundOwn), [optionsFor, aroundOwn]);
  const londonOptions = useMemo(() => optionsFor(aroundLdn), [optionsFor, aroundLdn]);

  // Book again: who the client has been to, most recent first.
  const bookAgain = useMemo(() => bookAgainRows(previouslyBookedProviders, pastBookings), [previouslyBookedProviders, pastBookings]);

  // Collections: the client's folders of saved looks, opened in Explore.
  const collections = useCollectionsStore(state => state.collections);
  const loadCollections = useCollectionsStore(state => state.load);
  useEffect(() => {
    void loadCollections(user?.id ?? null);
  }, [loadCollections, user?.id]);
  const openCollection = useCallback((collection: ExploreCollection) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    navigateTabRoot('Explore', 'ExploreMain', { openCollectionId: collection.id });
  }, []);

  // Recently viewed → Clear forgets them on this phone.
  const clearRecentlyViewed = useCallback(() => {
    Haptics.selectionAsync().catch(() => {});
    setRecentlyViewed([]);
    userLearningService.clearRecentViews().catch(error => logger.warn('[Home] Recently viewed could not be cleared', error));
  }, []);

  // Browse by provider: each kind of artist, as a rail on Home.
  const browseKinds = useMemo(() => [
    { key: 'HAIR', label: tr('discover.home.browse.hair') },
    { key: 'NAILS', label: tr('discover.home.browse.nails') },
    { key: 'LASHES', label: tr('discover.home.browse.lashes') },
    { key: 'BROWS', label: tr('discover.home.browse.brows') },
    { key: 'MUA', label: tr('discover.home.browse.mua') },
    { key: 'AESTHETICS', label: tr('discover.home.browse.aesthetics') },
  ], []);
  const browseProviders: Record<string, Provider[]> = useMemo(() => ({
    HAIR: providersData.hairProviders,
    NAILS: providersData.nailProviders,
    LASHES: providersData.lashProviders,
    BROWS: providersData.browProviders,
    MUA: providersData.muaProviders,
    AESTHETICS: providersData.aestheticsProviders,
  }), [providersData]);
  const [viewAllProviders, setViewAllProviders] = useState(false);
  const toggleViewAllProviders = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllProviders(prev => !prev);
  }, []);
  const [viewAllServices, setViewAllServices] = useState(false);
  const toggleViewAllServices = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllServices(prev => !prev);
  }, []);
  const [viewAllMaleServices, setViewAllMaleServices] = useState(false);
  const toggleViewAllMaleServices = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setViewAllMaleServices(prev => !prev);
  }, []);

  const openLocationModal = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setShowLocationModal(true);
  }, []);
  // "Leytonstone · Change", "Approximate · Change", or "Set area".
  const nearYouLink = !userCoords
    ? tr('discover.home.setArea')
    : manualLocationLabel
      ? `${manualLocationLabel.split(',')[0]} · ${tr('discover.home.change')}`
      : locationIsCoarse
        ? `${tr('discover.home.approximate')} · ${tr('discover.home.change')}`
        : tr('discover.home.change');

  // Men's and Kids' sections, placed in the mix by homeMix.ts (Men higher
  // for a man). Plain closures (not components), each called once a render.
  const toAudienceItem = (provider: Provider): AudienceItem => ({
    id: provider.id,
    name: provider.name,
    logoUri: provider.logo?.uri ?? null,
    logoFraming: provider.logoFraming,
    note: provider.isListing ? tr('discover.notOnCerviced') : null,
  });
  const kidsItems = useMemo(() => kidsProvidersDisplay.map(toAudienceItem), [kidsProvidersDisplay]);
  const openAudienceItem = useCallback((item: AudienceItem) => {
    const provider = [...maleProvidersDisplay, ...kidsProvidersDisplay].find(p => p.id === item.id);
    if (provider) navigateToProvider(provider);
  }, [maleProvidersDisplay, kidsProvidersDisplay, navigateToProvider]);

  // Male services: the small rectangle cards, two to a row under View all
  // (owner, 2026-12-29). Kids stays a round-bubble panel, so the two still
  // look different.
  const renderMaleSection = () => (
    <View style={styles.section}>
      <SectionHead
        title={tr('discover.home.maleServices')}
        link={viewAllMaleServices ? tr('discover.home.viewLess') : tr('discover.home.viewAll')}
        onLink={toggleViewAllMaleServices}
        P={P}
      />
      {viewAllMaleServices ? (
        <View style={styles.expandedGrid}>
          {maleProvidersDisplay.map(provider => (
            <View key={provider.id} style={styles.gridItem}>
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
        <ProviderRail providers={maleProvidersDisplay} keyPrefix="male" onProviderPress={navigateToProvider} cardStyle={railCards.smallCard} blurStyle={railCards.smallBlur} logoSlot="small" />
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

  // Kids services: a soft panel of round bubbles (features/home/AudienceSections.tsx).
  const renderKidsSection = () => (
    <View style={styles.section}>
      <KidsServicesPanel
        title={tr('discover.home.kidsServices')}
        seeAllLabel={tr('discover.home.viewAll')}
        showLessLabel={tr('discover.home.viewLess')}
        items={kidsItems}
        onItemPress={openAudienceItem}
        P={P}
        isDark={isDarkMode}
      />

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
        {/* Header: CERVICED, search, notifications and Bookings. */}
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.brandText, { color: P.text }]}>CERVICED</Text>
          </View>
          <View style={styles.headerIcons}>
            <PopPressable
              ref={searchIconRef}
              style={[styles.iconBtn, { backgroundColor: P.iconBg }]}
              onPress={navigateToSearch}
              accessibilityLabel={tr('discover.home.searchA11y')}
            >
              <SearchIcon size={16} color={P.sub} />
            </PopPressable>
            <PopPressable
              ref={bellIconRef}
              style={[styles.iconBtn, { backgroundColor: P.iconBg }]}
              onPress={navigateToNotifications}
              accessibilityLabel={tr('discover.home.notificationsA11y')}
            >
              <BellIcon size={16} color={P.sub} />
              {unreadCount > 0 && (
                <View style={styles.notificationBadge}>
                  <Text style={styles.notificationBadgeText}>{unreadCount > 99 ? '99+' : unreadCount}</Text>
                </View>
              )}
            </PopPressable>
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

        {/* Coming up: the soonest booking as the formal card (features/home/comingUp.ts). */}
        {!selectedService && homeReady && comingUp.length > 0 && (
          <View style={styles.comingUp}>
            <NextAppointmentCard card={comingUp[0]!} onMessage={messageComingUp} onChange={changeComingUp} onDetails={openComingUpDetails} P={P} isDark={isDarkMode} />
          </View>
        )}

        {/* Choose Service Section */}
        <View style={styles.chooseSection}>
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
              <Text style={[mixText.title, { color: P.text }]} accessibilityRole="header">
                {tr('discover.home.chooseService')}
              </Text>
            </View>
            {!selectedService && (
              <TouchableOpacity onPress={toggleViewAllServices} activeOpacity={0.7} accessibilityRole="button">
                <Text style={[mixText.link, { color: P.accent }]}>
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
              // Every service at once, two to a row.
              <View style={styles.quadrantGrid}>
                {services.map(service => {
                  const labelKey = SERVICE_LABEL_KEYS[service];
                  return (
                    <TouchableOpacity
                      key={service}
                      style={styles.quadrantCard}
                      onPress={() => handleServicePress(service)}
                      activeOpacity={0.7}
                    >
                      <View style={[styles.quadrantCardBlur, { backgroundColor: P.surface, borderColor: P.border, borderWidth: StyleSheet.hairlineWidth }]}>
                        <Text style={[styles.quadrantServiceName, { color: P.text }]}>
                          {labelKey ? tr(labelKey).toUpperCase() : service}
                        </Text>
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            ) : !homeReady ? (
              // Held with the rest, so the pills don't reorder once the
              // client's own order loads.
              <SkeletonSection cardWidth={86} cardHeight={Platform.OS === 'android' ? 30 : 34} borderRadius={14} count={5} />
            ) : (
              // The service pills, swiped sideways (owner, 2026-12-29: keep
              // the old pill shape).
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
                    isSelected={false}
                    onPress={() => handleServicePress(service)}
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
            {/* The mix (owner, 2026-12-29): every section below Choose a service.
                The owner's order first and Browse by provider last (2026-12-30),
                the rest in a new order each time Home opens (homeMix.ts), and
                drawn to the mockup's sections (features/home/MixParts.tsx,
                MixLists.tsx). Each entry is only there when it has something to show. */}
            {(() => {
              // Until Home is ready, the shapes of its first sections shimmer
              // where they'll land, instead of a blank page under the pills.
              if (!homeReady) return <HomeMixSkeleton topGap={YOUR_PROVIDERS_GAP} />;
              const sections: Record<string, React.ReactNode> = {};
              if (homeReady && availableByWindow.week.length > 0) sections['available'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.availableThisWeek')} P={P} />
                  <AvailableList byWindow={availableByWindow} labels={freeLabels} noneLabels={freeNoneLabels} metaOf={categoryAndDistance} timesOf={freeTimesOf} onPress={navigateToProvider} P={P} isDark={isDarkMode} />
                </View>
              );
              // Held with the rest like every section, or it shows alone at the
              // top while Home loads and the others land above it (owner,
              // 2026-12-30: "things need to load in their place").
              if (homeReady) sections['nearYou'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.nearYou')} link={nearYouLink} onLink={openLocationModal} P={P} />
                  {providersLoading ? (
                    <SkeletonSection cardWidth={78} cardHeight={78} borderRadius={39} count={4} />
                  ) : !userCoords || nearbyProviders.length === 0 ? (
                    <TouchableOpacity
                      style={[styles.nearYouPrompt, mixCardShadow(isDarkMode), { backgroundColor: P.card }]}
                      accessibilityRole="button"
                      onPress={openLocationModal}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.nearYouPromptText, { color: P.sub }]}>
                        {!userCoords
                          ? tr('discover.home.nearYouPrompt')
                          : manualLocationLabel
                            ? tr('discover.home.noneWithinOf', { distance: trp('discover.location.miles', locationRadius), place: manualLocationLabel.split(',')[0] ?? '' })
                            : tr('discover.home.noneWithin', { distance: trp('discover.location.miles', locationRadius) })}
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <TwoRowLogoRail items={nearbyProviders.slice(0, NEAR_YOU_SIZE)} keyPrefix="near" subOf={nearDistance} onPress={navigateToProvider} P={P} />
                  )}
                </View>
              );
              // Picked for you has its own place in the owner's order (2026-12-30).
              const recommendedItems = recommendedPending ? [] : providersData.recommended.slice(0, 15);
              if (homeReady && recommendedItems.length > 0) sections['recommended'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.recommended')} P={P} />
                  <PictureCardRail items={recommendedItems} keyPrefix="recommended" metaOf={cardMeta} onPress={navigateToProvider} P={P} isDark={isDarkMode} />
                </View>
              );
              // Trending this week and New on CERVICED, one after the other.
              const rails = [
                { key: 'trending', title: tr('discover.home.trending'), items: trending },
                { key: 'newOn', title: tr('discover.home.newOn'), items: newProviders },
              ].filter(rail => rail.items.length > 0);
              if (homeReady && rails.length > 0) sections['rails'] = (
                <View>
                  {rails.map(rail => (
                    <View key={rail.key} style={styles.section}>
                      <SectionHead title={rail.title} P={P} />
                      {rail.key === 'newOn' ? (
                        // New on CERVICED keeps its old 100pt circles (owner, 2026-12-29).
                        <LogoRail items={rail.items} keyPrefix={rail.key} size={100} shape="circle" gap={15} ring={false} subOf={noSub} onPress={navigateToProvider} P={P} />
                      ) : (
                        // Trending keeps the old large rectangles (owner, 2026-12-29).
                        <ProviderRail providers={rail.items} keyPrefix={rail.key} onProviderPress={navigateToProvider} cardStyle={railCards.largeCard} blurStyle={railCards.largeBlur} logoSlot="large" />
                      )}
                    </View>
                  ))}
                </View>
              );
              if (homeReady && treatmentOptions.length > 0) {
                const picked = treatmentOptions.some(option => option.key === popularTreatment) ? popularTreatment : treatmentOptions[0]!.key;
                const pickedLabel = treatmentOptions.find(option => option.key === picked)?.label ?? '';
                sections['popular'] = (
                  <View style={styles.section}>
                    <SectionHead
                      title={tr('discover.home.popularTreatments')}
                      link={tr('discover.home.viewAll')}
                      onLink={() => navigation.navigate('Search', { initialQuery: pickedLabel })}
                      P={P}
                    />
                    <PillRow options={treatmentOptions} selected={picked} onSelect={setPopularTreatment} P={P} isDark={isDarkMode} />
                    <View style={styles.underPills}>
                      <PictureCardRail items={treatmentRows[picked]} keyPrefix={`popular-${picked}`} metaOf={cardMeta} onPress={navigateToProvider} P={P} isDark={isDarkMode} />
                    </View>
                  </View>
                );
              }
              // On CERVICED: only artists who take bookings in the app (owner,
              // 2026-12-30), in the large cards Trending uses (owner asked for bigger).
              if (homeReady && onCerviced.length > 0) sections['onCerviced'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.onCerviced')} P={P} />
                  <ProviderRail providers={onCerviced} keyPrefix="onCerviced" onProviderPress={navigateToProvider} cardStyle={railCards.largeCard} blurStyle={railCards.largeBlur} logoSlot="large" />
                </View>
              );
              if (homeReady && artistsToKnow.length > 0) sections['artists'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.artistsToKnow')} P={P} />
                  {/* Artists to know keeps its old 100pt circles, like New on CERVICED (owner, 2026-12-30). */}
                  <LogoRail items={artistsToKnow} keyPrefix="artists" size={100} shape="circle" gap={15} ring={false} subOf={categoryOrListing} onPress={navigateToProvider} P={P} />
                </View>
              );
              if (homeReady && topRated.length > 0) sections['topRated'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.topRated')} P={P} />
                  <TopRatedPager
                    items={topRated}
                    width={screenW - PAGE_PADDING_BOTH}
                    lineOf={topRatedLine}
                    bookLabel={tr('discover.home.book')}
                    onOpen={navigateToProvider}
                    onBook={bookWithProvider}
                    P={P}
                    isDark={isDarkMode}
                  />
                </View>
              );
              // Both Around sections are drawn the same way.
              const aroundSection = (
                section: AroundSection,
                options: { key: string; label: string }[],
                selected: string | null,
                onSelect: (key: string) => void,
              ) => {
                const picked = options.some(option => option.key === selected) ? selected! : options[0]!.key;
                return (
                  <View style={styles.section}>
                    <SectionHead
                      title={tr('discover.home.aroundCity', { city: section.city })}
                      link={tr('discover.home.seeMore')}
                      onLink={() => {
                        Haptics.selectionAsync().catch(() => {});
                        navigation.navigate('Search', { area: picked });
                      }}
                      P={P}
                    />
                    {/* A city of one area (Manchester, Birmingham) needs no buttons. */}
                    {section.areas.length > 1 && (
                      <PillRow options={options} selected={picked} onSelect={onSelect} P={P} isDark={isDarkMode} />
                    )}
                    <View style={styles.underPills}>
                      <AreaTileRail providers={areaListings[picked] ?? []} keyPrefix={picked} onProviderPress={navigateToProvider} from={userCoords} />
                    </View>
                  </View>
                );
              };
              if (homeReady && aroundOwn && ownCityOptions.length > 0) {
                sections['around'] = aroundSection(aroundOwn, ownCityOptions, ownCityArea, setOwnCityArea);
              }
              if (homeReady && londonOptions.length > 0) {
                sections['aroundLondon'] = aroundSection(aroundLdn, londonOptions, londonArea, setLondonArea);
              }
              if (homeReady && OFFERS_ENABLED && currentOffers.length > 0) sections['offers'] = (
<View style={styles.section}>
              <SectionHead title={tr('discover.home.currentOffers')} link={tr('discover.home.viewAll')} onLink={handleViewAllOffers} P={P} />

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
            </View>
              );
              if (homeReady && bookAgain.length > 0) sections['bookAgain'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.bookAgain')} link={tr('discover.home.viewAll')} onLink={navigateToBookings} P={P} />
                  <BookAgainList rows={bookAgain} buttonLabel={tr('discover.home.bookAgain')} onOpen={navigateToProvider} onBook={bookWithProvider} P={P} isDark={isDarkMode} />
                </View>
              );
              // Your providers sits a little closer under Choose a service than
              // the other sections do (owner, 2026-12-30). It's always first in
              // the mix when it shows.
              if (homeReady && providersData.yourProviders.length > 0) sections['yourProviders'] = (
                <View style={styles.yourProvidersSection}>
                  <SectionHead title={tr('discover.home.yourProviders')} link={tr('discover.home.viewAll')} onLink={navigateToBookmarks} P={P} />
                  <ProviderRail providers={providersData.yourProviders.slice(0, 15)} keyPrefix="your" onProviderPress={navigateToProvider} cardStyle={railCards.smallCard} blurStyle={railCards.smallBlur} logoSlot="small" />
                </View>
              );
              const collectionsSection = homeReady && collections.length > 0 ? (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.collections')} P={P} />
                  <HomeCollections collections={collections} onOpen={openCollection} />
                </View>
              ) : null;
              const profileShown = homeReady && (profileStats || maintenancePills.length > 0);
              // Beauty Profile & Maintenance, then Collections straight under
              // it, as one section in the mix, so the two always come together
              // (owner, 2026-12-30: Collections had been above). On its own
              // when there's no profile pair.
              if (collectionsSection && !profileShown) sections['collections'] = collectionsSection;
              if (profileShown) sections[MIX_PROFILE] = (
                <View>
                  <View style={styles.section}>
                    <SectionHead title={tr('discover.home.profileAndMaintenance')} P={P} />
                    <ProfileUpkeepPair
                      stats={profileStats}
                      look={profileLook}
                      upkeep={maintenancePills}
                      onOpenProfile={openBeautyProfile}
                      onOpenItem={openMaintenanceItem}
                      onOpenMaintenance={openMaintenance}
                      P={P}
                      urgentColour={semanticColors(isDarkMode).bad}
                      ringColour={isDarkMode ? '#CDBCE7' : '#7A4A6C'}
                      isDark={isDarkMode}
                    />
                  </View>
                  {collectionsSection}
                </View>
              );
              if (homeReady && recentlyViewed.length > 0) sections['recentlyViewed'] = (
                <View style={styles.section}>
                  <SectionHead title={tr('discover.home.recentlyViewed')} link={tr('discover.home.clear')} onLink={clearRecentlyViewed} P={P} />
                  <LogoRail items={recentlyViewed} keyPrefix="recent" size={64} shape="square" gap={14} nameWeight="400" subOf={noSub} onPress={navigateToProvider} P={P} />
                </View>
              );
              // Browse by provider: a rail of each kind of artist on Home itself
              // (owner, 2026-12-29: Choose a service already opens Search).
              const browseShown = browseKinds
                .filter(kind => (browseProviders[kind.key] ?? []).length > 0)
                .slice(0, viewAllProviders ? undefined : BROWSE_KINDS_FOLDED);
              if (homeReady && browseShown.length > 0) sections['browse'] = (
                <View style={styles.section}>
                  <SectionHead
                    title={tr('discover.home.browseByProvider')}
                    link={viewAllProviders ? tr('discover.home.viewLess') : tr('discover.home.viewAll')}
                    onLink={toggleViewAllProviders}
                    P={P}
                  />
                  {browseShown.map(kind => (
                    <View key={kind.key} style={styles.categorySection}>
                      <Text style={[styles.categoryLabel, { color: P.text }]}>{kind.label}</Text>
                      <ProviderRail providers={(browseProviders[kind.key] ?? []).slice(0, 15)} keyPrefix={`browse-${kind.key}`} onProviderPress={navigateToProvider} cardStyle={railCards.largeCard} blurStyle={railCards.largeBlur} logoSlot="large" />
                    </View>
                  ))}
                </View>
              );
              if (homeReady && hasMaleSectionData) sections[MIX_MALE] = renderMaleSection();
              if (homeReady && hasKidsSectionData) sections[MIX_KIDS] = renderKidsSection();
              // The occasion panels (owner, 2026-12-30): the soonest under Your
              // providers; any other that's on at the same time further down,
              // never beside it (homeMix.ts: "not together, separated").
              if (homeReady && occasionPanels.length > 0) sections[MIX_OCCASION] = renderOccasionPanel(occasionPanels[0]!);
              if (homeReady && occasionPanels.length > 1) sections[MORE_OCCASIONS] = (
                <View>{occasionPanels.slice(1).map(renderOccasionPanel)}</View>
              );
              const keys = Object.keys(sections);
              const rules = `${maleSectionRelevant}`;
              const fresh = orderHomeMix({ keys, maleRelevant: maleSectionRelevant, seed: mixSeed });
              const previous = mixOrderRef.current;
              const order = previous && previous.seed === mixSeed && previous.rules === rules ? keepMixOrder(previous.order, fresh) : fresh;
              mixOrderRef.current = { seed: mixSeed, rules, order };
              return order.map(key => (
                <View key={key}>
                  {sections[key]}
                </View>
              ));
            })()}

            <LocationModal
              visible={showLocationModal}
              onClose={() => setShowLocationModal(false)}
              selectedPlace={manualLocationLabel}
              selectedRadius={locationRadius}
              onPlaceChange={handleSelectPlace}
              onRadiusChange={handleRadiusChange}
            />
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
      {/* Home softly blurs while its search icon grows into Search's bar. */}
      <SearchGrowBlur isDark={isDarkMode} />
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
  },
  comingUp: {
    marginTop: 16,
  },
  chooseSection: {
    marginTop: MIX_SECTION_GAP,
  },
  // The space between a section's switch buttons and its cards.
  underPills: {
    marginTop: 11,
  },
  // Heavier than the section titles (owner, 2026-12-29: "bolder, thicker"),
  // then a step back from 900 ("slightly less thick").
  brandText: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.4,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  // Search and notifications, a touch smaller (owner, 2026-12-30).
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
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
  // The mockup's spacing: 30pt above each section, no rule between them.
  section: {
    marginTop: MIX_SECTION_GAP,
  },
  yourProvidersSection: {
    marginTop: YOUR_PROVIDERS_GAP,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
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
  viewAll: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    letterSpacing: 0.5,
    fontWeight: '700',
  },
  tileRail: { gap: 12, paddingHorizontal: MIX_PAGE_INSET },
  // A rail that runs to the screen's edges and starts in line with the page.
  bleed: { marginHorizontal: -MIX_PAGE_INSET },
  // Choose a service's View all: every service, two to a row.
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
  // Male services' View all: the small cards two to a row.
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
  gridCardBlur: {
    borderRadius: 14,
    height: 120,
    overflow: 'hidden',
  },
  // Browse by provider: each kind's label over its rail.
  categorySection: {
    marginBottom: 5,
  },
  categoryLabel: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 16,
    marginBottom: 10,
    textTransform: 'uppercase',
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
  categoryScroll: {
    marginBottom: 10,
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
