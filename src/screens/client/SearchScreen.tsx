import { SKIN_TONES } from '../../constants/skinTones';
// SearchScreen.tsx
import React, { useState, useCallback, useMemo, memo, useRef, useLayoutEffect, useEffect, useDeferredValue } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Pressable,
  FlatList,
  Modal,
  RefreshControl,
  Animated,
  Easing as RNEasing,
  ListRenderItem,
  TextInput,
  Keyboard,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
  ViewStyle,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { CircleStack } from '../../components/CircleStack';
import { Image } from 'expo-image';
import { ProviderLogoCircle } from '../../features/providers/ProviderLogoCircle';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useFocusEffect } from '@react-navigation/native';
import ReAnimated, { useSharedValue, useAnimatedStyle, withTiming, withDelay, Easing } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { ExploreStackParamList } from '../../navigation/types';
import { useTheme } from '../../contexts/ThemeContext';
import type { AppTheme } from '../../constants/theme';
import TabIcon from '../../components/TabIcon';
import { SearchIcon } from '../../components/IconLibrary';
import { rememberSearchBarRect } from '../../features/search/searchBarRect';
import { recallDefaultSearch, rememberDefaultSearch } from '../../features/search/searchResultsMemory';
import { SearchResultsSkeleton } from '../../features/search/SearchResultsSkeleton';
import { CARD_RISE_FROM, CARD_RISE_MS, cardRiseDelay } from '../../features/search/cardRise';
import { searchBarCovered } from '../../features/search/searchBarCover';
import { searchPageMounted, searchPageShown } from '../../features/search/SearchGrowOverlay';
import { BUSINESS_TYPE_LABEL, BUSINESS_TYPE_ICON } from '../../features/providers/profilePresentation';
import SlidingTabs from '../../components/SlidingTabs';
import { resolveClientLocation } from '../../services/clientLocationService';
import { discoveryAlternatives, cleanSearch, discoveryIntent, placeSuggestions, searchableHistory } from '../../features/providers/discovery';
import { constrainDiscovery } from '../../features/providers/discoveryConstraints';
import { useSearchHistory } from '../../features/providers/useSearchHistory';
import { SearchChoices, type Suggestion } from '../../features/providers/SearchTools';
import { discoverBusinesses, searchMenuMatches, type DiscoveryHit, type DirectoryListingRow, type FacetService, type ProviderAvailabilityStatus, type ServiceSearchResult, forgetCachedReads, getProviders, searchProvidersAndServices, getServiceCoverImages, getDirectoryListings, getListingIdsMatchingMenu, logSearchEvent, getProvidersAvailability, getProviderServiceFacets, prefetchProviderBySlug, recordProviderStat } from '../../services/databaseService';
import { formatDurationMinutes } from '../../utils/dateUtils';
import type { PublicProviderSummary, BusinessType } from '../../types/database';
import { BUSINESS_TYPE_OPTS, SPECIALTIES_MAP, ALL_SPECIALTIES } from '../../features/business-details/options';
import { matchesAnySpeciality, normalizeTerm } from '../../utils/fuzzyMatch';
import userLearningService from '../../services/userLearningService';
import { useAuth } from '../../contexts/AuthContext';
import { getDistanceKm } from '../../utils/distance';
import { CityMultiSelect } from '../../components/CityMultiSelect';
import { SpecialityMultiSelect } from '../../components/SpecialityMultiSelect';
import { HAIR_TYPES } from '../../constants/hairTypes';
import { filtersAllowLinkOnly } from '../../features/providers/linkOnlySearch';
import { businessMatch, directoryIntent, directoryLocationMatches, matchDirectory, nearBusinessNames, searchSuggestions } from '../../features/providers/directorySearch';
import { parseSearchQuery } from '../../utils/searchQuery';
import { filtersAllowDirectoryListings, listingLocationRank, mergeSearchListings, listingMatchScore, listingMenuPhrases, listingQueryTerms, listingSpecialities, listingSpecialityMatchText } from '../../features/providers/directoryListings';
import { ListingInitialBadge } from '../../components/ListingInitialBadge';
import { ListingLogo } from '../../components/ListingLogo';
import { highlightSearchTerms, scatterServicesBetweenProviders, type SearchResultRow } from '../../features/providers/searchResultsLayout';
import { logger } from '../../utils/logger';
import { listingAudiencePhrases, listingHairTypePhrases } from '../../features/providers/listingMenuFacets';
import type { ServiceAudienceKey } from '../../features/providers/serviceTags';
import { useListingMenuMatch } from '../../features/providers/useListingMenuMatch';
import { useSystemBottomInset } from '../../utils/bottomSafeGap';
import { cityFilterKeys, matchesCityFilter } from '../../utils/providerCity';
import { homeAreaByKey, isInArea } from '../../features/home/homeAreas';
import SearchGuideSheet, { AVAILABILITY_INFO } from '../../features/providers/SearchGuideSheet';
import { useHideTabBar } from '../../navigation/useHideTabBar';
import {
  resolveProviderPriceRange,
  priceRangeMatchesBucket,
  priceSortKey,
  type PriceRange,
} from '../../utils/providerPriceMatch';
import {
  candidateServices,
  hasServiceCriteria,
  priceRangeAcrossServices,
  serviceMatchesCriteria,
  serviceRange,
  type ServiceFilterCriteria,
} from '../../utils/serviceFilterMatch';

import { trp, tr, useTranslation } from '../../i18n';
// ── Types ─────────────────────────────────────────────────────────────────────
interface ProviderCardData {
  id: string;
  // The real providers.id (uuid) — id above is the slug (used for
  // navigation/keys). Needed separately to batch-fetch this provider's
  // actual service price range and audience tags via
  // getProviderServiceFacets(), which is keyed by provider id, not slug.
  providerId: string;
  name: string;
  service: string;
  /** null = a directory listing with no logo; the card shows its initial. */
  logo: { uri: string } | number | null;
  distanceMiles: number | null;
  latitude: number | null;
  longitude: number | null;
  rating: number;
  reviewCount: number;
  /** Books on their own page (booking_mode 'external') — no rating, prices or
   *  availability here, and only some filters can match them. */
  isLinkOnly: boolean;
  /** A business that hasn't joined CERVICED (see directoryListings.ts) —
   *  keyed and opened by its uuid. */
  isListing: boolean;
  /** A listing's own category, so a tab it reached through its service
   *  type ("… & lashes" on the Lashes tab) lists it after the tab's own. */
  listingCategory: string | null;
  listingInstagram?: string | null;
  listingRelevance?: number;
  matchingServiceCount?: number;
  matchedSpeciality?: string | undefined;
  discoveryHit?: DiscoveryHit | undefined;
  /** What the Speciality filter matches a listing against: every
   *  speciality read from its service type (the card shows the first few)
   *  plus the app's name for any worded differently. Empty for providers,
   *  whose specialities come from the facets read. */
  listingSpecialities: string[];
  estimatedWait: string;
  // Real £min–£max from this provider's active services, resolved via a
  // batched fetch (see providersWithPriceRange below) — null until resolved
  // or when the provider has no priced services yet. Never a vague
  // "Price on request" placeholder; the card simply omits the price line
  // until real data is available.
  priceRange: { min: number; max: number } | null;
  priceTier: 'budget' | 'mid' | 'premium' | 'luxury' | null;
  priceBands: string[];
  businessType: BusinessType | null;
  specialties: string[];
  // null = not yet resolved (or unknown) — see providersWithAvailability.
  // Never treat null as "no slots"; the badge simply doesn't render yet.
  availability: ProviderAvailabilityStatus | null;
  // General location text (e.g. "London") — shown on the card instead of
  // computed distance, which stays available for the Distance filter/sort
  // via latitude/longitude above but is no longer displayed per-card.
  location: string;
  // What the City filter matches against, built once per provider by
  // cityFilterKeys (src/utils/providerCity.ts): the InfoReg location
  // (location_text, never the 'London' display fallback above), the town it
  // sits in, and the places in service_locations ("Areas you cover").
  cityKeys: ReadonlySet<string>;
  walkInsWelcome: boolean;
  groupBookingsAvailable: boolean;
  veganCrueltyFree: boolean;
}

// Mirrors HomeScreen's FilterOptions (src/screens/client/HomeScreen.tsx) so
// the dropdown here offers the same set of filters. serviceType values are
// the real business_type column values (see DbProvider) — this used to
// collapse 'salon' and 'studio' into a single vague "Store" option that
// didn't match what a provider actually picked at registration
// (InfoRegScreen's own picker: Salon / Studio / Home Studio / Mobile).
interface FilterOptions {
  sortBy: 'recommended' | 'rating' | 'price-low' | 'price-high' | 'distance';
  priceRange?: { min: number; max: number };
  rating?: number;
  distance?: number;
  serviceType?: 'all' | BusinessType;
  // 'available' means "available or limited" (has near-term headroom at
  // all) — providers whose availability hasn't resolved yet are never
  // filtered out, same not-excluded-when-unknown rule Distance follows.
  availableOnly?: boolean;
  // Matches where a provider is based (InfoReg's "Where you're based",
  // location_text), read up to its town, plus the places in
  // service_locations (a mobile provider's "Areas you cover") — see
  // matchesCityFilter in src/utils/providerCity.ts. A provider matching ANY selected place is a
  // match (OR, not AND), independent of the GPS-based Distance filter above.
  // CityMultiSelect is the picker, so this stays a multi-select, not the
  // single-city pill it used to be.
  city?: string[];
  // A Home area row's key ('east-london'): the businesses whose map point is
  // inside that area's circle, the same test the row itself uses
  // (isInArea in features/home/homeAreas.ts). Set by the row's See more, so
  // Search shows everyone the row stands for. No point is no match.
  area?: string;
  // Matches against the provider-level providers.hair_types_catered, folded
  // into the same batched getProvidersAvailability() RPC call as the
  // availability badges (see that effect below). Deliberately the broad
  // "does this provider cater to X at all" level — services.hair_types_
  // suitable is the per-service refinement shown once a service is picked.
  hairType?: string;
  skinTone?: string;
  // Matches against the per-service services.audiences column, derived from the
  // tags getProviderServiceFacets already fetched for the result set (no round
  // trip of its own) — a provider qualifies if ANY of
  // their active services is tagged for this audience, same "provider
  // qualifies via any matching service" rule HomeScreen's Male/Kids sections
  // use.
  audience?: ServiceAudienceKey;
  // The specific specialities a client wants (e.g. "Dominican blowout"),
  // multi-select with OR semantics — a provider matches if they offer ANY
  // chosen one. Matched fuzzily (src/utils/fuzzyMatch.ts) against the union of
  // their business specialities, per-service tags and service names that
  // getProviderServiceFacets returns as specialityText, so the exact label
  // here need not have been typed the same way by the provider. Option pool is
  // the curated per-category SPECIALTIES_MAP, widened at render time with any
  // real values the result set actually has (see specialityOptions).
  specialty?: string[];
  // Straightforward provider-level boolean matches — no batched lookup
  // needed since these already ride along on the same DbProvider row
  // mapDbToCardData reads everything else from.
  walkInsWelcome?: boolean;
  groupBookingsAvailable?: boolean;
  veganCrueltyFree?: boolean;
}

const DEFAULT_FILTER_OPTIONS: FilterOptions = {
  sortBy: 'recommended',
  serviceType: 'all',
};

interface ProviderCardProps {
  provider: ProviderCardData;
  onPress: () => void;
  /** How long this card waits before it fades up (cardRiseDelay). */
  riseDelay: number;
  P: AppTheme;
  dark: boolean;
  widthStyle?: ViewStyle | undefined;
  /** The search as typed (or corrected), for tinting its words in the match line. */
  highlightQuery: string;
}

/** Text with the searched words tinted, the same way a service card tints its
 *  description, so a listing's matching menu item reads as a match too. */
function Highlighted({ text, query, P }: { text: string; query: string; P: AppTheme }) {
  return (
    <>
      {highlightSearchTerms(text, query).map((part, i) => (part.match
        ? <Text key={i} style={[styles.serviceCardMatch, { color: P.text, backgroundColor: `${P.accent}1F` }]}>{part.text}</Text>
        : part.text))}
    </>
  );
}

// A real provider tag/speciality is often stored lowercase-hyphenated
// ("silk-press", "nail-art"); presented as a filter chip it wants to read like
// the curated labels beside it. Normalize to words then title-case each.
// Matching is fuzzy and case-insensitive, so this only affects display.
function titleCaseSpeciality(raw: string): string {
  const norm = normalizeTerm(raw);
  if (!norm) return raw.trim();
  return norm
    .split(' ')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

// Formats a real £min–£max service-price range for the card — "£25" when
// every service is the same price, "£25–£60" otherwise. Whole pounds only
// (services are priced in whole £ in this app), no decimals.
function formatPriceRange(range: { min: number; max: number }): string {
  const min = Math.round(range.min);
  const max = Math.round(range.max);
  return min === max ? `£${min}` : `£${min}–£${max}`;
}

// Maps the display label shown on a category pill to the raw DB service
// code, in both directions — Home's category pills navigate here with the
// raw code (e.g. 'HAIR'), this screen's own pills use the display label.
const CATEGORY_CODE_MAP: Record<string, string> = {
  Hair: 'HAIR', Nails: 'NAILS', Makeup: 'MUA',
  Aesthetics: 'AESTHETICS', Brows: 'BROWS', Lashes: 'LASHES',
};

// No "Other" tab, matching Explore, which never had one. OTHER is retired as a
// pickable provider type (see SERVICE_TYPE_OPTS) and it made a poor tab
// regardless: a client browsing it learned nothing about what they'd find, and
// the free-text custom_service_type that gave it meaning was never searchable.
// Providers still stamped OTHER are reachable by name and by their services —
// they just aren't offered as a category to browse.
const SEARCH_CATEGORY_TABS = ['All', 'Hair', 'Nails', 'Makeup', 'Lashes', 'Brows', 'Aesthetics']
  .map(c => ({ key: c, label: c }));

// Price matching lives in src/utils/providerPriceMatch.ts, alongside the
// tier fallback it needs — the card's displayed range and the Price filter's
// comparison have to agree, and they only do if they read the same resolver.
// They previously did not: the card printed real service prices while the
// filter tested providers.price_tier, which is NULL for every provider in
// production, so every price bucket matched nobody.
const KM_TO_MILES = 0.621371;
/** How many of a provider's specialities a result card underlines. */
const SEARCH_CARD_MAX_SPECIALITIES = 4;
// Rows are revealed in batches as the client nears the end, with a spinner
// underneath while more are still to come.
const SEARCH_INITIAL_ROWS = 10;
// Longest the results grid waits for Search's opening to finish.
const RESULTS_WAIT_MS = 350;
const NO_ROWS: never[] = [];
const SEARCH_ROW_BATCH = 10;

// ── Quick-filter pill bar — each filter is its own small dropdown pill;
// tapping one opens just that filter's popover (Airbnb/Skyscanner style)
// instead of one big panel covering every filter at once. ──────────────────
type FilterKey = 'sort' | 'price' | 'rating' | 'distance' | 'type' | 'availability' | 'city' | 'hairType' | 'audience' | 'practice' | 'specialty';

const SORT_OPTIONS = [
  { value: 'recommended', get label() { return tr('discover.home.sort.recommended'); } },
  { value: 'rating', get label() { return tr('discover.home.sort.topRated'); } },
  { value: 'price-low', get label() { return tr('discover.search.sort.priceLow'); } },
  { value: 'price-high', get label() { return tr('discover.search.sort.priceHigh'); } },
  { value: 'distance', get label() { return tr('discover.home.sort.nearest'); } },
] as const;

const PRICE_OPTIONS = [
  { label: '<£30', value: { min: 0, max: 30 } },
  { label: '£30–£60', value: { min: 30, max: 60 } },
  { label: '£60–£100', value: { min: 60, max: 100 } },
  { label: '£100+', value: { min: 100, max: 9999 } },
];

const RATING_OPTIONS = [
  { label: '4.5+ ★', value: 4.5 },
  { label: '4.0+ ★', value: 4.0 },
  { label: '3.5+ ★', value: 3.5 },
  { get label() { return tr('discover.search.anyRating'); }, value: 0 },
];

const DISTANCE_OPTIONS = [
  { get label() { return trp('discover.search.underMiles', 1); }, value: 1 },
  { get label() { return trp('discover.search.underMiles', 3); }, value: 3 },
  { get label() { return trp('discover.search.underMiles', 5); }, value: 5 },
  { get label() { return tr('discover.search.anyDistance'); }, value: 999 },
];

// Derived from BUSINESS_TYPE_OPTS rather than restated: the types a client can
// filter by must be exactly the types a provider can register as, with the same
// labels the provider saw when picking one.
const SERVICE_TYPE_OPTIONS: { label: string; value: 'all' | BusinessType }[] = [
  { get label() { return tr('common.all'); }, value: 'all' },
  ...BUSINESS_TYPE_OPTS.map(o => ({ label: o.label, value: o.value })),
];

const FILTER_PILL_LABEL: Record<FilterKey, string> = {
  sort: 'Sort',
  price: 'Price',
  rating: 'Rating',
  distance: 'Distance',
  type: 'Type',
  availability: 'Availability',
  city: 'City',
  hairType: 'Hair Type',
  audience: "Who It's For",
  practice: 'How They Work',
  specialty: 'Speciality',
};

const AUDIENCE_OPTIONS: { label: string; value: ServiceAudienceKey }[] = [
  { get label() { return tr('discover.search.audience.women'); }, value: 'women' },
  { get label() { return tr('discover.search.audience.men'); }, value: 'men' },
  { get label() { return tr('discover.search.audience.theyThem'); }, value: 'they_them' },
  { get label() { return tr('discover.search.audience.kids'); }, value: 'kids' },
];

type Props = NativeStackScreenProps<ExploreStackParamList, 'Search'>;

// Availability badge labels/colours live in SearchGuideSheet, which explains them.



// ── Directory listings — businesses not on CERVICED yet. They have no
// rating or availability, so those fields stay empty and the filters that
// need them drop listings (filtersAllowDirectoryListings); Speciality and
// Price also read their menus (getListingIdsMatchingMenu). Specialities
// come from the imported service type; a map point only where the area was
// precise (see supabase/listing_area_points.sql).
function mapListingToCardData(l: DirectoryListingRow): ProviderCardData {
  const specialities = listingSpecialities(l.custom_service_type);
  return {
    id: l.id,
    providerId: l.id,
    name: l.display_name,
    service: l.service_category,
    logo: l.logo_url ? { uri: l.logo_url } : null,
    location: l.location_text ?? '',
    cityKeys: cityFilterKeys(l.location_text, []),
    latitude: l.latitude == null ? null : Number(l.latitude),
    longitude: l.longitude == null ? null : Number(l.longitude),
    distanceMiles: null,
    rating: 0,
    reviewCount: 0,
    isLinkOnly: false,
    isListing: true,
    listingCategory: l.service_category,
    listingInstagram: l.instagram,
    listingSpecialities: listingSpecialityMatchText(specialities),
    estimatedWait: '',
    priceRange: null,
    priceTier: null,
    priceBands: [],
    businessType: null,
    specialties: specialities.slice(0, SEARCH_CARD_MAX_SPECIALITIES),
    availability: null,
    walkInsWelcome: false,
    groupBookingsAvailable: false,
    veganCrueltyFree: false,
  };
}

// Search the same public directory as browsing. Share a short-lived read
// across keystrokes on this screen only. Pull-to-refresh always reads again.
// `nearNames` reads the same rows for the businesses a misspelt name may mean.
function useListingSearch() {
  const cache = useRef<{ category: string | undefined; until: number; rows: Promise<DirectoryListingRow[]> } | null>(null);
  const loadListingCards = useCallback(async (query: string, index: ReturnType<typeof discoverBusinesses>, menu: ReturnType<typeof searchMenuMatches>, category?: string, refresh = false): Promise<ProviderCardData[]> => {
    const intent = directoryIntent(query);
    if (refresh || !cache.current || cache.current.category !== category || cache.current.until < Date.now()) {
      cache.current = { category, until: Date.now() + 60000, rows: getDirectoryListings('', category) };
    }
    const current = cache.current;
    try {
      const [rows, { ids }, { hits }] = await Promise.all([current.rows, menu, index]);
      if (!query) return rows.map(mapListingToCardData);
      const matches = new Map(matchDirectory(rows, intent, ids, category).map(m=>[m.row.id,m]));
      return rows.flatMap(row => {
        const hit = hits.get(row.id);
        const match = matches.get(row.id);
        if (!match && (!hit || !directoryLocationMatches(normalizeTerm(row.location_text ?? ''), intent.locations, true))) return [];
        return [{ ...mapListingToCardData(row), discoveryHit:hit,
          matchedSpeciality: match?.matchedSpeciality,
          listingRelevance: Math.max(match?.relevance ?? 0, hit?.match_kind === 'alias' ? 55 : hit ? 40 : 0) }];
      });
    } catch (error) {
      if (cache.current === current) cache.current = null;
      logger.error('[Search] directory listings failed to load:', error);
      return [];
    }
  }, []);
  const nearNames = useCallback(async (query: string, category?: string): Promise<string[]> => {
    const [bookable, listings] = await Promise.all([getProviders(category), cache.current?.rows ?? []]);
    return nearBusinessNames(query, [...bookable, ...listings]);
  }, []);
  return { loadListingCards, nearNames };
}

// ── Provider Card — vertical, sits two-up (three-up on iPad) in the results grid ──────────────────
// Each card fades up into place, its row a beat after the one above (cardRise).
const ProviderCard = memo<ProviderCardProps>(({ provider, onPress, riseDelay, P, dark, widthStyle, highlightQuery }) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const [rise] = useState(() => new Animated.Value(0));
  const availInfo = provider.availability ? AVAILABILITY_INFO[provider.availability] : null;

  React.useEffect(() => {
    Animated.timing(rise, {
      toValue: 1,
      duration: CARD_RISE_MS,
      delay: riseDelay,
      easing: RNEasing.out(RNEasing.cubic),
      useNativeDriver: true,
    }).start();
    // Only on the card's first showing, not when its row moves.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rise]);

  const riseStyle = {
    opacity: rise,
    transform: [{ translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [CARD_RISE_FROM, 0] }) }],
  };

  return (
    <Animated.View style={[styles.card, widthStyle, { backgroundColor: P.card, borderColor: P.border }, riseStyle]}>
      <TouchableOpacity style={styles.cardBody} onPress={onPress} activeOpacity={0.88}>

        {/* Provider image */}
        <View style={styles.imageWrap}>
          {provider.isListing && provider.logo && typeof provider.logo === 'object' ? (
            <ListingLogo uri={provider.logo.uri} name={provider.name} style={styles.cardImage} />
          ) : provider.logo ? (
            <Image source={provider.logo} style={styles.cardImage} contentFit="cover" transition={0} />
          ) : (
            <ListingInitialBadge name={provider.name} dark={dark} fontSize={44} style={styles.cardImage} />
          )}
          <CircleStack providerId={provider.providerId} providerName={provider.name} style={styles.cardCircle} />
        </View>

        {/* Info column */}
        <View style={styles.cardInfo}>
          <Text style={[styles.cardName, { color: P.text }]} numberOfLines={1}>
            {provider.name}
          </Text>

          <View style={[styles.servicePill, { backgroundColor: `${P.accent}18`, borderColor: `${P.accent}50` }]}>
            <Text style={[styles.servicePillText, { color: P.accentText }]}>
              {provider.service}
            </Text>
          </View>

          <View style={styles.specialtiesSlot}>
            {provider.matchingServiceCount ? (
              <Text style={[styles.specialtiesText, { color: P.sub }]} numberOfLines={2}>
                {provider.matchingServiceCount} matching {provider.matchingServiceCount === 1 ? 'service' : 'services'}
                {provider.discoveryHit?.amount != null ? ' · from £' + provider.discoveryHit.amount : ''}
                {provider.discoveryHit?.match_label || provider.matchedSpeciality ? '\n' : ''}
                {provider.discoveryHit?.match_label
                  ? <Highlighted text={provider.discoveryHit.match_label} query={highlightQuery} P={P} />
                  : provider.matchedSpeciality ? <Highlighted text={provider.matchedSpeciality} query={highlightQuery} P={P} /> : null}
              </Text>
            ) : provider.discoveryHit?.match_label ? (
              <Text style={[styles.specialtiesText,{color:P.sub}]} numberOfLines={2}>
                {provider.discoveryHit.match_kind==='alias' ? 'Also known as ' : ''}<Highlighted text={provider.discoveryHit.match_label} query={highlightQuery} P={P} />
                {provider.discoveryHit.amount != null ? ' · from £'+provider.discoveryHit.amount : ''}
              </Text>
            ) : provider.matchedSpeciality ? (
              <Text style={[styles.specialtiesText, { color: P.sub }]} numberOfLines={2}>
                <Highlighted text={provider.matchedSpeciality} query={highlightQuery} P={P} />
              </Text>
            ) : provider.isListing && provider.listingInstagram ? (
              <Text style={[styles.specialtiesText, { color: P.sub }]} numberOfLines={1}>
                @{provider.listingInstagram.replace(/^@/, '')}
              </Text>
            ) : provider.specialties.length > 0 && (
              <Text style={[styles.specialtiesText, { color: P.sub }]} numberOfLines={2}>
                {provider.specialties.map((specialty, i) => (
                  <React.Fragment key={specialty}>
                    {i > 0 ? ' · ' : null}
                    <Text style={styles.specialtyUnderlined}>{specialty}</Text>
                  </React.Fragment>
                ))}
              </Text>
            )}
          </View>

          {provider.isListing ? (
            <View style={styles.metaRow}>
              <Text style={[styles.reviewCount, { color: P.sub }]}>{tr('discover.notOnCerviced')}</Text>
            </View>
          ) : provider.isLinkOnly ? (
            <View style={styles.metaRow}>
              <Text style={[styles.reviewCount, { color: P.sub }]}>{tr('discover.search.booksOwnPage')}</Text>
            </View>
          ) : (
          <View style={styles.metaRow}>
            <Text style={styles.star}>★</Text>
            <Text style={[styles.ratingNum, { color: P.text }]}>{provider.rating.toFixed(1)}</Text>
            <Text style={[styles.reviewCount, { color: P.sub }]}> ({provider.reviewCount})</Text>
          </View>
          )}
          <View style={styles.metaRow}>
            <Text style={[styles.priceText, { color: P.sub }]} numberOfLines={1} ellipsizeMode="tail">
              {[
                provider.priceRange ? formatPriceRange(provider.priceRange) : null,
                provider.location || null,
              ].filter(Boolean).join(' · ')}
            </Text>
            {provider.businessType ? (
              <View
                style={styles.businessTypeIcon}
                accessible
                accessibilityRole="image"
                accessibilityLabel={BUSINESS_TYPE_LABEL[provider.businessType]}
              >
                <Ionicons
                  name={BUSINESS_TYPE_ICON[provider.businessType] as keyof typeof Ionicons.glyphMap}
                  size={14}
                  color={P.sub}
                />
              </View>
            ) : null}
          </View>

          {/* Fixed-height slot, always present — availability resolves after
              the card has already rendered (see providersWithAvailability),
              so a conditionally-MOUNTED badge here made every card grow the
              moment it landed, reflowing the whole grid mid stagger-in
              animation. Reserving the space up front means the badge fading
              into an existing slot instead. */}
          <View style={styles.availBadgeSlot}>
            {availInfo && (
              <View style={[styles.availBadge, { backgroundColor: `${availInfo.color}22` }]}>
                <Text style={[styles.availBadgeText, { color: availInfo.color }]} numberOfLines={1}>{availInfo.label}</Text>
              </View>
            )}
          </View>
        </View>
      </TouchableOpacity>

      {/* Book Now — a listing can't be booked here, so it just opens */}
      <TouchableOpacity style={[styles.bookBtn, { backgroundColor: P.accent }]} onPress={onPress} activeOpacity={0.8}>
        <Text style={[styles.bookBtnText, { color: P.onAccent }]}>{provider.isListing ? tr('discover.view') : tr('discover.image.bookNow')}</Text>
      </TouchableOpacity>
    </Animated.View>
  );
});
ProviderCard.displayName = 'ProviderCard';

// ── Service Card — one matching service, full width, scattered between the
// provider rows (see searchResultsLayout). The description is shown because
// it's often where the match came from ("Short white French tips" under
// "Classic French"), with the searched words in bold. ──
interface ServiceResultCardProps {
  service: ServiceSearchResult;
  imageUrl: string | null;
  rating: number | null;
  availability: ProviderAvailabilityStatus | null;
  highlightQuery: string;
  onPress: (service: ServiceSearchResult) => void;
  onProviderPress: (service: ServiceSearchResult) => void;
  P: AppTheme;
}

const ServiceResultCard = memo<ServiceResultCardProps>(({ service, imageUrl, rating, availability, highlightQuery, onPress, onProviderPress, P }) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const availInfo = availability ? AVAILABILITY_INFO[availability] : null;
  const price = service.isLinkOnly || service.price == null
    ? null
    : formatPriceRange({ min: service.price, max: service.priceMax ?? service.price });
  const meta = service.isLinkOnly
    ? 'Books on their own page'
    : [
        service.durationMinutes ? formatDurationMinutes(service.durationMinutes) : null,
        service.category ? service.category.charAt(0) + service.category.slice(1).toLowerCase() : null,
      ].filter(Boolean).join(' · ');
  const thumb = imageUrl ?? service.providerLogoUrl;
  const description = useMemo(
    () => (service.description ? highlightSearchTerms(service.description, highlightQuery) : []),
    [service.description, highlightQuery],
  );
  return (
    <View style={[styles.serviceCard, { backgroundColor: P.card, borderColor: P.border }]}>
      <TouchableOpacity
        onPress={() => onPress(service)}
        activeOpacity={0.88}
        accessibilityRole="button"
        accessibilityLabel={tr('discover.search.serviceWithA11y', { service: service.name, provider: service.providerName })}
      >
        <View style={styles.serviceEyebrowRow}>
          <Text style={[styles.serviceEyebrow, { color: P.sub }]}>SERVICE</Text>
          <CircleStack providerId={service.providerId} providerName={service.providerName} />
        </View>
        <View style={styles.serviceCardTop}>
          <Image
            source={thumb ? { uri: thumb } : require('../../../assets/icon.png')}
            style={styles.serviceCardThumb}
            contentFit="cover"
            transition={0}
          />
          <View style={styles.serviceCardHeading}>
            <View style={styles.serviceCardTitleRow}>
              <Text style={[styles.serviceCardName, { color: P.text }]} numberOfLines={2}>{service.name}</Text>
              {price ? <Text style={[styles.serviceCardPrice, { color: P.text }]}>{price}</Text> : null}
            </View>
            {description.length > 0 ? (
              <Text style={[styles.serviceCardDesc, { color: P.sub }]} numberOfLines={3}>
                {description.map((part, i) => (part.match
                  ? <Text key={i} style={[styles.serviceCardMatch, { color: P.text, backgroundColor: `${P.accent}1F` }]}>{part.text}</Text>
                  : part.text))}
              </Text>
            ) : null}
            {/* minHeight holds the row's height, so the tag landing after the
                card has rendered doesn't shift the list (same reason as
                availBadgeSlot on the provider card). */}
            <View style={styles.serviceCardMetaRow}>
              {meta ? <Text style={[styles.serviceCardMeta, { color: P.text }]} numberOfLines={1}>{meta}</Text> : null}
              {availInfo ? (
                <View style={[styles.availBadge, { backgroundColor: `${availInfo.color}22` }]}>
                  <Text style={[styles.availBadgeText, { color: availInfo.color }]} numberOfLines={1}>{availInfo.label}</Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </TouchableOpacity>
      <View style={[styles.serviceCardFoot, { borderTopColor: P.sep }]}>
        <TouchableOpacity
          style={styles.serviceCardProvider}
          onPress={() => onProviderPress(service)}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={tr('discover.search.viewA11y', { name: service.providerName })}
        >
          {service.providerLogoUrl ? (
            <ProviderLogoCircle providerId={service.providerId} uri={service.providerLogoUrl} style={styles.serviceCardLogo} />
          ) : (
            <Image source={require('../../../assets/icon.png')} style={styles.serviceCardLogo} contentFit="cover" transition={0} />
          )}
          <Text style={[styles.serviceCardProviderName, { color: P.text }]} numberOfLines={1}>
            {service.providerName}
            {!service.isLinkOnly && rating ? (
              <Text style={{ color: P.sub, fontWeight: '600' }}>{'  '}<Text style={styles.star}>★</Text> {rating.toFixed(1)}</Text>
            ) : null}
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.serviceCardBook, { backgroundColor: P.accent }]}
          onPress={() => onPress(service)}
          activeOpacity={0.8}
          accessibilityRole="button"
          accessibilityLabel={`${service.isLinkOnly ? 'View' : 'Book'} ${service.name}`}
        >
          <Text style={[styles.bookBtnText, { color: P.onAccent }]}>{service.isLinkOnly ? tr('discover.view') : tr('beautyProfile.hello.book')}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});
ServiceResultCard.displayName = 'ServiceResultCard';

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function SearchScreen({ navigation, route }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  useHideTabBar();
  const bottomInset = useSystemBottomInset();
  // Concrete pixel cap for the filter sheet's scroll area. A percentage
  // maxHeight on the sheet + flexShrink on the ScrollView left the list
  // un-scrollable until a second layout pass (the "have to scroll down before
  // up" bug); a definite height makes it scrollable on first render.
  const { width: windowWidth, height: windowHeight } = useWindowDimensions();
  // Two-up on phones, three-up on iPad (and phone landscape) — same 600pt
  // breakpoint Explore's masonry uses for its third column.
  const gridColumns = windowWidth >= 600 ? 3 : 2;
  const cardWidthStyle = gridColumns === 3 ? styles.cardThreeUp : undefined;
  const filterScrollMaxHeight = Math.round(windowHeight * 0.55);
  const { isDarkMode, palette: P } = useTheme();
  const { user } = useAuth();


  // Resolved synchronously from the route param at mount, same reasoning as
  // selectedFilter below — resolving it later via an effect meant the first
  // fetch always ran once as "every provider" before a second, correctly
  // scoped fetch landed a beat later, which is what caused badges (and the
  // whole grid) to visibly wipe and re-pop when Search was opened with a
  // query already in hand (e.g. from Home's search bar).
  // What's in the box, drawn the moment it's typed. Everything that filters
  // or searches reads searchQuery, which follows a beat behind
  // (useDeferredValue): a letter never waits for the results to redraw, and
  // a redraw still going when the next letter lands is dropped (owner,
  // 2026-12-30: typing should feel smoother).
  const [searchText, setSearchQuery]      = useState(() => cleanSearch(route?.params?.initialQuery ?? ''));
  const searchQuery = useDeferredValue(searchText);
  const { history, remember, clear } = useSearchHistory(user?.id);
  const [searchNote,setSearchNote] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const { loadListingCards, nearNames } = useListingSearch();
  // Kept with the search they were worked out for, so they never sit under
  // the next one while it is still being typed.
  const [nearNameMatches, setNearNameMatches] = useState<{ query: string; names: string[] } | null>(null);
  const [refreshing, setRefreshing]       = useState(false);
  // Device location, for the Distance filter + "Nearest" sort — mirrors
  // HomeScreen's Near You section. Stays null (and those two controls just
  // become no-ops rather than hiding anything) if permission is denied or
  // unavailable, the same silent-fallback behaviour Home uses.
  const [userCoords, setUserCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [locationState, setLocationState] = useState<'loading' | 'available' | 'unavailable'>('loading');
  // Resolved synchronously from the route param at mount — not in an effect —
  // so the very first fetch below is already scoped to the right category.
  // It used to be set later via a separate effect, which meant the initial
  // fetch always ran once as "every provider" before a second, correctly
  // filtered fetch landed; whichever of the two network responses happened
  // to resolve last silently won, so a slow "all providers" request could
  // overwrite the correct filtered result and leave the category tab
  // showing everything.
  const [selectedFilter, setSelectedFilter] = useState<string>(() => {
    const code = route?.params?.category;
    if (!code) return 'All';
    return Object.keys(CATEGORY_CODE_MAP).find(k => CATEGORY_CODE_MAP[k] === code) ?? 'All';
  });
  // Opening with nothing typed and no tab or area picked starts from what
  // that view showed last time (searchResultsMemory), then refreshes quietly.
  const [remembered] = useState(() =>
    !route?.params?.initialQuery && !route?.params?.category && !route?.params?.area
      ? recallDefaultSearch<ProviderCardData, ServiceSearchResult>()
      : null);
  const [providerData, setProviderData]   = useState<ProviderCardData[]>(() => remembered?.providers ?? []);
  // Directory listings matching the same query/category, kept apart from
  // providerData so the availability/price/facet lookups below never run
  // for businesses that aren't on CERVICED.
  const [listingData, setListingData]     = useState<ProviderCardData[]>(() => remembered?.listings ?? []);
  const [providersLoading, setProvidersLoading] = useState(!remembered);
  // True while the refresh behind remembered results runs: the header keeps
  // its counts instead of saying "Searching".
  const [quietRefresh, setQuietRefresh] = useState(!!remembered);
  const quietRefreshStartedRef = useRef(false);
  useEffect(() => {
    if (!quietRefresh) return;
    if (providersLoading) quietRefreshStartedRef.current = true;
    else if (quietRefreshStartedRef.current) setQuietRefresh(false);
  }, [quietRefresh, providersLoading]);
  const [providersError, setProvidersError] = useState<string | null>(null);
  // Individual services matching a typed query, best first, plus the query
  // as the server read it after fixing typos ("frsnch" → "french"). Both
  // arrive with providerData from the same search, so they never disagree.
  const [serviceResults, setServiceResults] = useState<ServiceSearchResult[]>(() => remembered?.services ?? []);
  const [correctedQuery, setCorrectedQuery] = useState<string | null>(null);
  // The header filters button opens this single sheet — no more per-pill
  // popovers anchored under an always-visible row.
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [guideVisible, setGuideVisible] = useState(false);
  const [activeFilters, setActiveFilters] = useState<FilterOptions>(() => {
    const area = homeAreaByKey(route?.params?.area);
    return { sortBy: 'recommended', serviceType: 'all', ...(area ? { area: area.key } : {}) };
  });

  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Every request carries a monotonically increasing id. This prevents a slow
  // response for an old category/query from replacing the newer results.
  const providerRequestIdRef = useRef(0);

  // ── "Float up and merge" entrance — plays when arriving from an element
  // that visually looks like this screen's search bar/pills: a Home screen
  // service pill tap (route carries a `category`) or Explore's search-bar
  // mockup (route carries `morph`). HomeScreen's header search icon renders
  // the bar at rest: Home has already grown the icon into this exact spot
  // (features/search/SearchGrowOverlay) before this screen fades in.
  // The screen content below the (native) header rises into place as a
  // cascade — search bar first, then the category row, then the results
  // grid — rather than just popping in all at once. ─────────────────────────
  // Explore's search bar and category chips are visually near-identical to
  // this screen's own bar/chips (same look, different screen) — so this
  // entrance is meant to read as that one element merging into place, not as
  // a panel sliding up from below. Small travel distances + short, barely
  // staggered timing keep it feeling like an instant merge rather than a rise.
  const isMorphEntry = useRef(!!route?.params?.category || !!route?.params?.morph).current;
  const barOpacity = useSharedValue(isMorphEntry ? 0 : 1);
  const barTranslateY = useSharedValue(isMorphEntry ? 10 : 0);
  const barScale = useSharedValue(isMorphEntry ? 0.97 : 1);
  // Category pills always animate in on mount, not just on a morph entry —
  // previously these matched the bar/results (skipped entirely on a plain
  // tab open), which meant the pill row just popped in at rest most of the
  // time instead of ever showing the fade+slide.
  const chipsOpacity = useSharedValue(0);
  const chipsTranslateY = useSharedValue(8);
  const resultsOpacity = useSharedValue(isMorphEntry ? 0 : 1);
  const resultsTranslateY = useSharedValue(isMorphEntry ? 8 : 0);

  // A decelerate curve (fast start, gentle settle) reads as a smooth merge
  // rather than either a slow rise (the original 340ms+26px version) or an
  // abrupt snap (a too-aggressive first pass at shortening it).
  const mergeEasing = Easing.out(Easing.cubic);

  React.useEffect(() => {
    chipsOpacity.value = withDelay(40, withTiming(1, { duration: 190, easing: mergeEasing }));
    chipsTranslateY.value = withDelay(40, withTiming(0, { duration: 210, easing: mergeEasing }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    if (!isMorphEntry) return;
    barOpacity.value = withTiming(1, { duration: 200, easing: mergeEasing });
    barTranslateY.value = withTiming(0, { duration: 220, easing: mergeEasing });
    barScale.value = withTiming(1, { duration: 220, easing: mergeEasing });
    resultsOpacity.value = withDelay(80, withTiming(1, { duration: 190, easing: mergeEasing }));
    resultsTranslateY.value = withDelay(80, withTiming(0, { duration: 210, easing: mergeEasing }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Tell Home where this bar sits, so its search icon grows into exactly
  // this spot next time (SearchGrowOverlay). Only measured at rest: the
  // merge entrance starts the bar nudged and scaled.
  const searchBarRef = useRef<React.ElementRef<typeof ReAnimated.View>>(null);
  const rememberBarSpot = useCallback(() => {
    if (isMorphEntry) return;
    searchBarRef.current?.measureInWindow((x, y, width, height) => {
      rememberSearchBarRect({ x, y, width, height });
    });
  }, [isMorphEntry]);

  // The page is built: Home's search icon starts growing into this bar now,
  // so building the page never holds the grow still partway (SearchGrowOverlay).
  useEffect(() => {
    searchPageMounted();
  }, []);

  // Measured again once the opening fade has finished, so a first layout
  // taken while the header was still settling can't leave Home aiming at
  // the wrong spot.
  // It also tells Home's growing bar the fade is done, so the two bars can
  // swap (SearchGrowOverlay).
  // It also lets the results grid in (resultsReady below).
  const [resultsReady, setResultsReady] = useState(false);
  React.useEffect(
    () => navigation.addListener('transitionEnd', () => {
      rememberBarSpot();
      searchPageShown();
      setResultsReady(true);
    }),
    [navigation, rememberBarSpot],
  );
  // The results grid (photos, cards, many views) waits until Search has
  // finished opening, then fades in. Building it during the opening is what
  // made the grow from Home's search icon stutter (owner, 2026-12-30: "now
  // things don't feel that smooth"): the header, bar and tabs still arrive
  // with the bar. Never waits longer than this if the opening never reports.
  React.useEffect(() => {
    const fallback = setTimeout(() => setResultsReady(true), RESULTS_WAIT_MS);
    return () => clearTimeout(fallback);
  }, []);
  const gridOpacity = useSharedValue(0);
  React.useEffect(() => {
    if (resultsReady) gridOpacity.value = withTiming(1, { duration: 150, easing: Easing.out(Easing.cubic) });
  }, [resultsReady, gridOpacity]);

  // Hidden while Home's search icon is still growing into this spot.
  const barAnimatedStyle = useAnimatedStyle(() => ({
    opacity: barOpacity.value * (1 - searchBarCovered.value),
    transform: [{ translateY: barTranslateY.value }, { scale: barScale.value }],
  }));

  const chipsAnimatedStyle = useAnimatedStyle(() => ({
    opacity: chipsOpacity.value,
    transform: [{ translateY: chipsTranslateY.value }],
  }));

  // ── Map DB provider to card data ────────────────────────────────────────────
  // distance/distanceMiles are left unset here — they depend on the user's
  // location, which resolves independently (and possibly later) than this
  // fetch; see providersWithDistance below, which derives them from
  // latitude/longitude once userCoords is known.
  const mapDbToCardData = useCallback((p: PublicProviderSummary & { instagram?: string | null }): ProviderCardData => {
    return {
      id: p.slug,
      providerId: p.id,
      name: p.display_name,
      listingInstagram: p.instagram ?? null,
      service: p.service_category,
      logo: p.logo_url ? { uri: p.logo_url } : require('../../../assets/icon.png'),
      location: p.location_text ?? 'London',
      cityKeys: cityFilterKeys(p.location_text, p.service_locations),
      latitude: p.latitude ?? null,
      longitude: p.longitude ?? null,
      distanceMiles: null,
      rating: p.rating, reviewCount: p.review_count,
      isLinkOnly: p.booking_mode === 'external',
      isListing: false,
      listingCategory: null,
      listingSpecialities: [],
      estimatedWait: '10–15 min',
      // Resolved separately once the batched price-range fetch returns —
      // see providersWithPriceRange below. price_tier is kept purely for
      // the Price filter's tier-bucket sort/comparison, not for display.
      priceRange: null,
      priceTier: p.price_tier,
      priceBands: p.price_bands ?? [],
      businessType: p.business_type,
      // Real provider/service specialities arrive in the batched facets read
      // below. Keep this empty until then rather than showing category-based
      // placeholder claims on the card.
      specialties: [],
      // Resolved separately once the batched RPC returns — see
      // providersWithAvailability below.
      availability: null,
      walkInsWelcome: p.walk_ins_welcome ?? false,
      groupBookingsAvailable: p.group_bookings_available ?? false,
      veganCrueltyFree: p.vegan_cruelty_free ?? false,
    };
  }, []);

  // Route param search query
  React.useEffect(() => {
    if (route?.params?.initialQuery) setSearchQuery(cleanSearch(route.params.initialQuery));
  }, [route?.params?.initialQuery]);

  // A mounted Search route can receive new params (for example, tapping a
  // different Home category while returning to this stack). Keep the visible
  // tab and the server query in sync with those params, not just initial mount.
  React.useEffect(() => {
    const code = route?.params?.category;
    if (!code) return;
    const tab = Object.keys(CATEGORY_CODE_MAP).find(key => CATEGORY_CODE_MAP[key] === code);
    if (tab) setSelectedFilter(tab);
  }, [route?.params?.category]);

  // A Home area row's See more, arriving while Search is already open on
  // this stack, sets that area too.
  React.useEffect(() => {
    const area = homeAreaByKey(route?.params?.area);
    if (area) setActiveFilters(prev => (prev.area === area.key ? prev : { ...prev, area: area.key }));
  }, [route?.params?.area]);

  // Resolve location through the same resolver Home uses.
  // Search previously had GPS or nothing, so refusing the permission disabled
  // distance filtering here while Home was happily sorting by the client's
  // saved city — the same app state, two different answers, on adjacent tabs.
  // Re-run on focus, so a place just picked on Home's Near You applies here
  // too, and when the account's Your area changes, which the resolver falls
  // back to when nothing was picked on this phone.
  const accountArea = user?.clientArea ?? null;
  useFocusEffect(useCallback(() => {
    let cancelled = false;
    (async () => {
      const location = await resolveClientLocation({ accountArea });
      if (cancelled) return;
      if (!location.coords) {
        // Distance controls are disabled with an explanation rather than
        // pretending to apply a filter that cannot be calculated.
        setUserCoords(null);
        setLocationState('unavailable');
        return;
      }
      setUserCoords(location.coords);
      setLocationState('available');
    })();
    return () => { cancelled = true; };
  }, [accountArea]));

  const loadResults = useCallback(async (q:string, catCode:string|undefined, requestId:number, refresh=false) => {
    const intent = discoveryIntent(q);
    const index = discoverBusinesses(intent,catCode);
    const menu = searchMenuMatches(directoryIntent(intent.query).phrases, intent.ceiling);
    const [result, listings, extra, { counts }] = await Promise.all([
      intent.link ? {providers:[],services:[],correctedQuery:null} : searchProvidersAndServices(intent.query,catCode),
      loadListingCards(intent.query,index,menu,catCode,refresh), index, menu,
    ]);
    const unique = new Map([...result.providers,...extra.providers].map(p=>[p.id,p]));
    const affordable=new Set(result.services.filter(s=>s.price!=null && s.price <= (intent.ceiling ?? Infinity)).map(s=>s.providerId));
    if(intent.ceiling) for(const id of unique.keys()) if(!affordable.has(id) && !extra.hits.has(id)) unique.delete(id);
    const live = [...unique.values()].map(p=>({...mapDbToCardData(p),discoveryHit:extra.hits.get(p.id)}));
    const all = [...live,...listings].filter(card=>!intent.link || extra.hits.has(card.providerId))
      .map(card => ({ ...card, matchingServiceCount: counts.get(card.providerId) ?? 0 }));
    const {matched,services,note} = await constrainDiscovery(intent,all,result.services,
      ()=>requestId===providerRequestIdRef.current);
    if (requestId!==providerRequestIdRef.current) return;
    setSearchNote(note);
    setProviderData(matched.filter(c=>!c.isListing));
    setListingData(matched.filter(c=>c.isListing));
    setServiceResults(services);
    setCorrectedQuery(intent.link ? null : result.correctedQuery);
    if (!q && !catCode) {
      rememberDefaultSearch({
        providers: matched.filter(c=>!c.isListing),
        listings: matched.filter(c=>c.isListing),
        services,
      });
    }
    setNearNameMatches(null);
    const {serviceText} = parseSearchQuery(intent.query);
    const named = matched.some(c=>[c.name,c.listingInstagram].some(name=>name && businessMatch(name,serviceText)));
    if (serviceText && !named && !result.correctedQuery && !intent.link) {
      nearNames(intent.query,catCode)
        .then(names=>{if(requestId===providerRequestIdRef.current) setNearNameMatches({query:q,names});})
        .catch(error=>logger.error('[Search] near names failed:',error));
    }
  },[loadListingCards,mapDbToCardData,nearNames]);

  // Debounced server search — fires when query or category changes. Also
  // covers the initial mount fetch (no query yet) — selectedFilter is
  // already resolved from the route param above, so this single effect is
  // the only fetch that runs on arrival, scoped to the right category from
  // the start.
  React.useEffect(() => {
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);

    const catCode = selectedFilter !== 'All' ? CATEGORY_CODE_MAP[selectedFilter] : undefined;

    const requestId = ++providerRequestIdRef.current;
    setProvidersLoading(true);
    setProvidersError(null);
    setSearchNote('');
    setRefreshing(false);
    const run = async () => {
      setProvidersLoading(true);
      setProvidersError(null);
      try {
        const q = searchQuery.trim();
        await loadResults(q,catCode,requestId);
      } catch (err) {
        if (requestId !== providerRequestIdRef.current) return;
        logger.error('[Search] search failed:', err);
        setProviderData([]);
        setServiceResults([]);
        setCorrectedQuery(null);
        setListingData([]);
        setProvidersError(tr('discover.search.refreshFailed'));
      } finally {
        if (requestId === providerRequestIdRef.current) setProvidersLoading(false);
      }
    };

    if (searchQuery.trim()) {
      searchDebounceRef.current = setTimeout(() => { run().catch((err) => logger.error('[Search] debounced provider search failed:', err)); }, 400);
    } else {
      run().catch((err) => logger.error('[Search] provider load failed:', err));
    }

    // The ref object itself, so cleanup bumps the live counter.
    const requestIds = providerRequestIdRef;
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
      ++requestIds.current;
    };
  }, [searchQuery, selectedFilter, loadResults]);

  // Distance is derived separately from the raw fetch, since it depends on
  // userCoords resolving (async, and possibly after providerData already
  // loaded) rather than on the DB response itself.
  const providersWithDistance = useMemo(() => {
    if (!userCoords) return providerData;
    return providerData.map(p => {
      if (p.latitude == null || p.longitude == null) return p;
      const miles = getDistanceKm(userCoords.latitude, userCoords.longitude, p.latitude, p.longitude) * KM_TO_MILES;
      return {
        ...p,
        distanceMiles: miles,
        distance: miles < 0.1 ? '<0.1mi' : `${miles.toFixed(1)}mi`,
      };
    });
  }, [providerData, userCoords]);

  // ── Listings ("Not on CERVICED yet"), filtered on their own: thousands of
  // them, judged only on area, speciality and distance, so none of the price
  // or availability lookups landing for providers should re-run this.
  // Miles to each listing that has a map point, without copying the cards.
  const listingMilesById = useMemo(() => {
    const miles = new Map<string, number>();
    if (!userCoords) return miles;
    for (const l of listingData) {
      if (l.latitude == null || l.longitude == null) continue;
      miles.set(l.id, getDistanceKm(userCoords.latitude, userCoords.longitude, l.latitude, l.longitude) * KM_TO_MILES);
    }
    return miles;
  }, [listingData, userCoords]);

  // Speciality matches, worked out once per chip selection (the fuzzy match
  // is the costly part), like specialityMatchIds for providers.
  const listingSpecialityMatchIds = useMemo(() => {
    const selected = activeFilters.specialty;
    if (!selected?.length) return null;
    const ids = new Set<string>();
    for (const l of listingData) {
      if (l.listingSpecialities.length && matchesAnySpeciality(l.listingSpecialities, selected)) ids.add(l.id);
    }
    return ids;
  }, [listingData, activeFilters.specialty]);

  // Listings whose service menu (read from their own booking page) has one
  // service fitting the Speciality chips and the Price band together. The
  // database answers it, keyed so a late answer for an older choice is ignored.
  const listingMenuPhraseList = useMemo(() => listingMenuPhrases(activeFilters.specialty ?? []), [activeFilters.specialty]);
  const listingPriceBand = activeFilters.priceRange ?? null;
  const listingMenuKey = listingMenuPhraseList.length || listingPriceBand
    ? JSON.stringify([listingMenuPhraseList, listingPriceBand])
    : null;
  const [listingMenuMatch, setListingMenuMatch] = useState<{ key: string; ids: Set<string> | null } | null>(null);
  useEffect(() => {
    if (!listingMenuKey) return;
    // Read back from the key, so the effect runs once per actual choice.
    const [phrases, band] = JSON.parse(listingMenuKey) as [string[][], { min: number; max: number } | null];
    let cancelled = false;
    getListingIdsMatchingMenu(phrases, band)
      .then(ids => { if (!cancelled) setListingMenuMatch({ key: listingMenuKey, ids }); })
      .catch((error: unknown) => {
        // Without it a price band shows no listings and a speciality falls
        // back to each listing's one-line summary.
        logger.error('[Search] listing menu filter failed:', error);
        if (!cancelled) setListingMenuMatch({ key: listingMenuKey, ids: null });
      });
    return () => { cancelled = true; };
  }, [listingMenuKey]);
  // While a new choice loads, the last answer stands in, so listings don't
  // blink out and back; a failed answer counts as none.
  const listingMenuMatchIds = listingMenuKey && listingMenuMatch ? listingMenuMatch.ids : null;

  // Who It's For and Hair Type, answered from listings' menus too (owner,
  // 2026-12-21), each its own read so the two filters narrow together.
  const listingAudiencePhraseList = useMemo(() => listingAudiencePhrases(activeFilters.audience), [activeFilters.audience]);
  const listingHairPhraseList = useMemo(() => listingHairTypePhrases(activeFilters.hairType), [activeFilters.hairType]);
  const listingAudienceIds = useListingMenuMatch(listingAudiencePhraseList, 'audience');
  const listingHairTypeIds = useListingMenuMatch(listingHairPhraseList, 'hair type');

  const listingTerms = useMemo(() => listingQueryTerms(searchQuery), [searchQuery]);

  const visibleListings = useMemo(() => {
    const cities = activeFilters.city ?? [];
    const area = homeAreaByKey(activeFilters.area);
    const maxMiles = activeFilters.distance && activeFilters.distance < 999 ? activeFilters.distance : null;
    const tabCategory = selectedFilter !== 'All' ? CATEGORY_CODE_MAP[selectedFilter] : undefined;
    const own: ProviderCardData[] = [];
    const named: ProviderCardData[] = [];
    for (const l of listingData) {
      if (cities.length && !matchesCityFilter(cities, l.cityKeys)) continue;
      if (area && !isInArea(area, l)) continue;
      if (listingAudienceIds && !listingAudienceIds.has(l.id)) continue;
      if (listingHairTypeIds && !listingHairTypeIds.has(l.id)) continue;
      if (listingPriceBand) {
        // A price can only come from the menu, and the menu answer already
        // holds any chosen speciality on the same service.
        if (!listingMenuMatchIds?.has(l.id)) continue;
      } else if (listingSpecialityMatchIds && !listingSpecialityMatchIds.has(l.id) && !listingMenuMatchIds?.has(l.id)) {
        continue;
      }
      // No point (an area like "London" on its own) is no match, as for a provider.
      if (maxMiles != null && !((listingMilesById.get(l.id) ?? Infinity) <= maxMiles)) continue;
      // On a tab, the tab's own listings first; ones whose service type also names it after.
      (tabCategory && l.listingCategory !== tabCategory ? named : own).push(l);
    }
    const out = named.length ? own.concat(named) : own;
    if (activeFilters.sortBy === 'distance') {
      out.sort((a, b) => (listingMilesById.get(a.id) ?? Infinity) - (listingMilesById.get(b.id) ?? Infinity));
    } else if (listingTerms) {
      // Best match first ("24looks" → 24lookss; "russian volume lashes" →
      // the ones that do Russian volume), A to Z among equals. Stable, so
      // the tab's own listings still lead within a score.
      const score = new Map(out.map(l => [l.id, listingMatchScore(l.name, l.listingSpecialities, listingTerms, l.listingInstagram)]));
      const place = new Map(out.map(l => [l.id, listingLocationRank(l.location, listingTerms)]));
      out.sort((a, b) => (b.listingRelevance ?? 0) - (a.listingRelevance ?? 0)
        || score.get(b.id)! - score.get(a.id)! || place.get(a.id)! - place.get(b.id)!);
    }
    return out;
  }, [listingData, listingMilesById, listingSpecialityMatchIds, listingMenuMatchIds, listingPriceBand, listingTerms, activeFilters.city, activeFilters.area, activeFilters.distance, activeFilters.sortBy, selectedFilter, listingAudienceIds, listingHairTypeIds]);

  // Real availability status per provider slug, AND (when the hair-type
  // filter is active) whether each provider matches it, resolved via ONE
  // batched RPC call for the whole current result set rather than per-card —
  // see getProvidersAvailability's doc comment. Keyed separately from
  // providerData (not folded into mapDbToCardData) because it resolves
  // asynchronously, after the list itself has already rendered.
  //
  // Folding hair-type matching into this call (instead of the separate
  // provider-table lookup it used to be) means a new search never pays two
  // round trips for the same providers rows — the trade-off is that toggling
  // the hair-type filter alone now re-runs this heavier availability
  // computation rather than a cheap table read, since the effect must depend
  // on activeFilters.hairType too.
  const [availabilityBySlug, setAvailabilityBySlug] = useState<Map<string, ProviderAvailabilityStatus>>(new Map());
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [hairTypeMatchIds, setHairTypeMatchIds] = useState<Set<string> | null>(null);

  React.useEffect(() => {
    const hairType = activeFilters.hairType;
    const slugs = providerData.map(p => p.id);
    if (slugs.length === 0) {
      setAvailabilityBySlug(new Map());
      setAvailabilityLoading(false);
      setHairTypeMatchIds(hairType ? new Set() : null);
      return;
    }
    let cancelled = false;
    setAvailabilityLoading(true);
    const slugToProviderId = new Map(providerData.map(p => [p.id, p.providerId]));
    // Deliberately NOT cleared to an empty map here — a category change or
    // pull-to-refresh used to wipe every badge the instant this effect
    // re-ran, so already-settled cards visibly lost their badge and then
    // regained it (or a different one) once the new fetch resolved. Existing
    // entries for providers no longer in the result set are simply never
    // looked up again (providersWithAvailability only reads by the current
    // provider's own slug), so leaving them is harmless.
    getProvidersAvailability(slugs, hairType)
      .then(map => {
        if (cancelled) return;
        const statusBySlug = new Map<string, ProviderAvailabilityStatus>();
        const matchIds = hairType ? new Set<string>() : null;
        for (const [slug, info] of map) {
          statusBySlug.set(slug, info.status);
          if (matchIds && info.hairMatch) {
            const providerId = slugToProviderId.get(slug);
            if (providerId) matchIds.add(providerId);
          }
        }
        setAvailabilityBySlug(statusBySlug);
        setHairTypeMatchIds(matchIds);
      })
      .catch(() => {
        if (cancelled) return;
        setAvailabilityBySlug(new Map());
        setHairTypeMatchIds(hairType ? new Set() : null);
      })
      .finally(() => { if (!cancelled) setAvailabilityLoading(false); });
    return () => { cancelled = true; };
  }, [providerData, activeFilters.hairType]);

  const providersWithAvailability = useMemo(() => {
    if (availabilityBySlug.size === 0) return providersWithDistance;
    return providersWithDistance.map(p => ({
      ...p,
      availability: availabilityBySlug.get(p.id) ?? null,
    }));
  }, [providersWithDistance, availabilityBySlug]);

  // Real £min–£max per provider (from their active services) AND the audience
  // tags they offer, resolved via ONE batched query for the whole current
  // result set — see getProviderServiceFacets' doc comment. Both come off the
  // same services scan; fetching them separately meant a search with the
  // audience filter on paid two round trips for one table read. Keyed by
  // providerId (the real providers.id, not slug) since that's what the
  // underlying services table is queried by. Replaces the old hardcoded
  // "Price on request" fallback with real data (or nothing, while
  // unresolved/absent) on the card.
  const [priceRangeByProviderId, setPriceRangeByProviderId] = useState<Map<string, { min: number; max: number }>>(new Map());
  // One row per active service — price, audience and skin tone are judged
  // against a single service, never against a provider's whole menu at once.
  const [servicesByProviderId, setServicesByProviderId] = useState<Map<string, FacetService[]>>(new Map());
  // Speciality haystack per provider (business specialities + service tags +
  // service names) — the Speciality filter matches its chosen labels against
  // this, fuzzily. Comes off the same getProviderServiceFacets call as the maps
  // above, so it costs no extra round trip.
  const [specialityTextByProviderId, setSpecialityTextByProviderId] = useState<Map<string, Set<string>>>(new Map());
  // specialityText minus service names — what the filter may offer as options.
  const [specialityLabelsByProviderId, setSpecialityLabelsByProviderId] = useState<Map<string, Set<string>>>(new Map());
  // Business specialities only — what each card underlines.
  const [specialitiesByProviderId, setSpecialitiesByProviderId] = useState<Map<string, string[]>>(new Map());
  // Whether the facets query has answered for the CURRENT result set. Keeps
  // the audience filter's "don't claim a match until the lookup has answered"
  // rule meaningful now that the match set is derived rather than fetched —
  // without it an in-flight query is indistinguishable from "nobody matches".
  const [facetsLoaded, setFacetsLoaded] = useState(false);
  // Same fetch as facetsLoaded (getProviderServiceFacets returns both price
  // and audience together) but tracked separately for the Price filter,
  // which needs its own "no provider here has priced services" vs "the
  // fetch hasn't come back" distinction rather than inferring it from an
  // empty map.
  const [priceRangeLoading, setPriceRangeLoading] = useState(false);

  React.useEffect(() => {
    const ids = providerData.map(p => p.providerId);
    if (ids.length === 0) {
      setPriceRangeByProviderId(new Map());
      setServicesByProviderId(new Map());
      setSpecialityTextByProviderId(new Map());
      setSpecialityLabelsByProviderId(new Map());
      setSpecialitiesByProviderId(new Map());
      setFacetsLoaded(true);
      setPriceRangeLoading(false);
      return;
    }
    let cancelled = false;
    setFacetsLoaded(false);
    setPriceRangeLoading(true);
    getProviderServiceFacets(ids)
      .then(facets => {
        if (cancelled) return;
        setPriceRangeByProviderId(facets.priceRanges);
        setServicesByProviderId(facets.services ?? new Map());
        setSpecialityTextByProviderId(facets.specialityText ?? new Map());
        setSpecialityLabelsByProviderId(facets.specialityLabels ?? new Map());
        setSpecialitiesByProviderId(facets.specialities ?? new Map());
      })
      .catch(() => {
        if (cancelled) return;
        setPriceRangeByProviderId(new Map());
        setServicesByProviderId(new Map());
        setSpecialityTextByProviderId(new Map());
        setSpecialityLabelsByProviderId(new Map());
        setSpecialitiesByProviderId(new Map());
      })
      .finally(() => {
        if (cancelled) return;
        setFacetsLoaded(true);
        setPriceRangeLoading(false);
      });
    return () => { cancelled = true; };
  }, [providerData]);

  const providersWithPriceRange = useMemo(() => {
    if (priceRangeByProviderId.size === 0) return providersWithAvailability;
    return providersWithAvailability.map(p => ({
      ...p,
      priceRange: priceRangeByProviderId.get(p.providerId) ?? null,
    }));
  }, [providersWithAvailability, priceRangeByProviderId]);

  // The provider's chosen specialities are already in the facets request used
  // by the filter. Reuse that response rather than making every card fetch its
  // own profile data. Only their business specialities are underlined, never
  // service tags (product owner, 2026-11-03), and at most four of them.
  const providersWithSpecialties = useMemo(() => (
    providersWithPriceRange.map(provider => ({
      ...provider,
      specialties: (specialitiesByProviderId.get(provider.providerId) ?? []).slice(0, SEARCH_CARD_MAX_SPECIALITIES),
    }))
  ), [providersWithPriceRange, specialitiesByProviderId]);

  // Price, audience and skin tone, judged together on ONE service at a time
  // (src/utils/serviceFilterMatch.ts). Each used to be answered per provider
  // on its own, so a £20 men's trim and a £120 women's braid together passed
  // "<£30 + Women". With a typed query only the services that matched it count,
  // so "braids" + "<£30" means cheap braids, not a cheap anything.
  const serviceCriteria = useMemo<ServiceFilterCriteria>(() => ({
    priceBucket: activeFilters.priceRange,
    audience: activeFilters.audience,
    skinTone: activeFilters.skinTone,
  }), [activeFilters.priceRange, activeFilters.audience, activeFilters.skinTone]);

  // The search's own matched service ids per provider, from the ranked results.
  const queryMatchedServiceIds = useMemo(() => {
    const byProvider = new Map<string, Set<string>>();
    for (const s of serviceResults) {
      const set = byProvider.get(s.providerId) ?? new Set<string>();
      set.add(s.serviceId);
      byProvider.set(s.providerId, set);
    }
    return byProvider;
  }, [serviceResults]);

  // Per provider: whether any candidate service passes every service-level
  // filter, and the £ range of those that do (what the price sort reads, so
  // "low to high" orders by what the client was actually shown a match for).
  // null = no service-level filter on, or the facets haven't answered yet —
  // filteredProviders tells those apart, same "don't claim a match before the
  // lookup lands" rule as hair type.
  const serviceMatchByProviderId = useMemo(() => {
    if (!hasServiceCriteria(serviceCriteria) || !facetsLoaded) return null;
    const out = new Map<string, PriceRange | null>();
    for (const p of providerData) {
      const services = servicesByProviderId.get(p.providerId) ?? [];
      if (services.length === 0) {
        // No service rows at all: only a price-only filter can still be
        // answered, from the provider's self-described tier.
        const tierRange = resolveProviderPriceRange(null, p.priceTier, p.priceBands);
        if (!serviceCriteria.audience && !serviceCriteria.skinTone && serviceCriteria.priceBucket
          && priceRangeMatchesBucket(tierRange, serviceCriteria.priceBucket)) {
          out.set(p.providerId, tierRange);
        }
        continue;
      }
      const passing = candidateServices(services, queryMatchedServiceIds.get(p.providerId))
        .filter(service => serviceMatchesCriteria(service, serviceCriteria));
      if (passing.length > 0) out.set(p.providerId, priceRangeAcrossServices(passing));
    }
    return out;
  }, [serviceCriteria, facetsLoaded, providerData, servicesByProviderId, queryMatchedServiceIds]);

  const serviceFacetById = useMemo(() => {
    const byId = new Map<string, FacetService>();
    for (const services of servicesByProviderId.values()) {
      for (const service of services) byId.set(service.id, service);
    }
    return byId;
  }, [servicesByProviderId]);

  // Speciality matches, derived from the same facet data. null = filter off
  // (don't narrow); a Set (possibly empty) once the facets have answered. Same
  // "don't claim matches before the lookup lands" rule as audience/hairType.
  // The fuzzy match runs per provider over their whole speciality haystack, so
  // it's kept here (memoised on the selection + data) rather than in the hot
  // filteredProviders pass.
  const specialityMatchIds = useMemo(() => {
    const selected = activeFilters.specialty;
    if (!selected || selected.length === 0) return null;
    if (!facetsLoaded) return null;
    const matches = new Set<string>();
    for (const [providerId, haystack] of specialityTextByProviderId) {
      if (matchesAnySpeciality([...haystack], selected)) matches.add(providerId);
    }
    return matches;
  }, [specialityTextByProviderId, facetsLoaded, activeFilters.specialty]);

  // The chips shown in the Speciality section. Starts from the curated list
  // for the active category tab (the whole cross-category set on "All"), then
  // widens with any SHORT real specialities/tags the current result set
  // actually has — so a provider's own tag/speciality that isn't in the
  // curated list still becomes filterable. Service names never become
  // options; they're only matched against. A value already
  // selected is always kept present so it stays toggle-off-able even after the
  // category tab changes. Dedupe is by normalized form (see fuzzyMatch), so
  // "nail-art" and "Nail art" collapse to one chip.
  const specialityOptions = useMemo(() => {
    const code = selectedFilter !== 'All' ? CATEGORY_CODE_MAP[selectedFilter] : undefined;
    const curated = code ? (SPECIALTIES_MAP[code] ?? ALL_SPECIALTIES) : ALL_SPECIALTIES;

    const seen = new Set<string>();
    const out: string[] = [];
    const add = (label: string) => {
      const norm = normalizeTerm(label);
      if (!norm || seen.has(norm)) return;
      seen.add(norm);
      out.push(label);
    };

    curated.forEach(add);

    // Widen with real short values from the result set — providers' own
    // specialities and service tags only. Service names are left out
    // entirely: they still count when matching, but aren't specialities.
    // Capped so the sheet stays scannable.
    let extras = 0;
    const EXTRA_CAP = 24;
    for (const haystack of specialityLabelsByProviderId.values()) {
      if (extras >= EXTRA_CAP) break;
      for (const raw of haystack) {
        if (extras >= EXTRA_CAP) break;
        const tokenCount = normalizeTerm(raw).split(' ').filter(Boolean).length;
        if (tokenCount === 0 || tokenCount > 3) continue; // skip empty + long free text
        const label = titleCaseSpeciality(raw);
        if (seen.has(normalizeTerm(label))) continue;
        add(label);
        extras += 1;
      }
    }

    // Keep any current selection visible even if it fell outside the list.
    (activeFilters.specialty ?? []).forEach(add);

    return out;
  }, [selectedFilter, specialityLabelsByProviderId, activeFilters.specialty]);

  // ── Client-side filter/sort on top of the server-searched set — category
  // and text query are already applied server-side (see the debounced effect
  // above); rating/price/distance/service-type/availability/sort narrow that
  // result set further, the same way HomeScreen's filter dropdown does. ─────
  const filteredProviders = useMemo(() => {
    let list = [...providersWithSpecialties];
    if (!filtersAllowLinkOnly(activeFilters)) {
      list = list.filter(p => !p.isLinkOnly);
    }

    if (activeFilters.rating && activeFilters.rating > 0) {
      list = list.filter(p => p.rating >= activeFilters.rating!);
    }
    if (hasServiceCriteria(serviceCriteria)) {
      // Same "don't answer until the batched lookup has" rule Available Now
      // follows below. Real prices arrive after the cards do, and judging a
      // provider before theirs land rejects every one of them — the client
      // would watch a full grid blink to "No providers found" and back.
      if (!serviceMatchByProviderId) return [];
      list = list.filter(p => serviceMatchByProviderId.has(p.providerId));
    }
    if (activeFilters.availableOnly) {
      // Don't claim a provider is bookable until the batched availability
      // lookup has answered. This makes "Available now" precise rather than
      // quietly including unknown or fully booked providers.
      if (availabilityLoading) return [];
      list = list.filter(p => p.availability === 'available' || p.availability === 'limited');
    }
    // serviceType values are business_type's own values now — direct
    // comparison, no collapsing map needed (see FilterOptions' comment).
    if (activeFilters.serviceType && activeFilters.serviceType !== 'all') {
      list = list.filter(p => p.businessType === activeFilters.serviceType);
    }
    if (activeFilters.distance && activeFilters.distance < 999) {
      list = list.filter(p => p.distanceMiles != null && p.distanceMiles <= activeFilters.distance!);
    }
    if (activeFilters.city?.length) {
      list = list.filter(p => matchesCityFilter(activeFilters.city!, p.cityKeys));
    }
    const area = homeAreaByKey(activeFilters.area);
    if (area) {
      list = list.filter(p => isInArea(area, p));
    }
    if (activeFilters.hairType) {
      // Same "don't claim a match until the batched lookup has answered" rule
      // as Available Now above — hairTypeMatchIds is null while unresolved.
      if (!hairTypeMatchIds) return [];
      list = list.filter(p => hairTypeMatchIds.has(p.providerId));
    }
    if (activeFilters.specialty?.length) {
      // Same "don't claim a match until the batched facets have answered" rule
      // — specialityMatchIds is null while unresolved.
      if (!specialityMatchIds) return [];
      list = list.filter(p => specialityMatchIds.has(p.providerId));
    }
    if (activeFilters.walkInsWelcome) {
      list = list.filter(p => p.walkInsWelcome);
    }
    if (activeFilters.groupBookingsAvailable) {
      list = list.filter(p => p.groupBookingsAvailable);
    }
    if (activeFilters.veganCrueltyFree) {
      list = list.filter(p => p.veganCrueltyFree);
    }

    if (activeFilters.sortBy === 'rating') {
      list.sort((a, b) => b.rating - a.rating);
    } else if (activeFilters.sortBy === 'price-low' || activeFilters.sortBy === 'price-high') {
      const direction = activeFilters.sortBy;
      // Providers with no resolvable price are partitioned out rather than
      // given a sentinel key: any number would rank them as either the
      // cheapest or the dearest thing on screen, and both are a claim the
      // app can't make. They keep their relative order at the end.
      const keyed: { p: ProviderCardData; key: number }[] = [];
      const unpriced: ProviderCardData[] = [];
      for (const p of list) {
        // With a price/audience/skin-tone filter on, sort by the services that
        // matched it rather than the whole menu.
        const matched = serviceMatchByProviderId?.get(p.providerId);
        const key = priceSortKey(matched ?? resolveProviderPriceRange(p.priceRange, p.priceTier, p.priceBands), direction);
        if (key == null) unpriced.push(p);
        else keyed.push({ p, key });
      }
      keyed.sort((a, b) => (direction === 'price-low' ? a.key - b.key : b.key - a.key));
      list = [...keyed.map(k => k.p), ...unpriced];
    } else if (activeFilters.sortBy === 'distance') {
      list.sort((a, b) => (a.distanceMiles ?? Infinity) - (b.distanceMiles ?? Infinity));
    }

    return mergeSearchListings(list, filtersAllowDirectoryListings(activeFilters) ? visibleListings : [],
      activeFilters.sortBy === 'recommended' ? listingTerms : null, new Set(serviceResults.map(service => service.providerId)));
  }, [providersWithSpecialties, visibleListings, listingTerms, serviceResults, activeFilters, availabilityLoading, serviceCriteria, serviceMatchByProviderId, hairTypeMatchIds, specialityMatchIds]);

  // "In search" on a link-only provider's Analytics. Counted once per provider
  // per search (query + category), and only once the result set has settled —
  // re-sorts and progressive loading reshuffle the same providers, which must
  // not count again. The server also counts each viewer once a day.
  const countedAppearancesRef = useRef<{ searchKey: string; ids: Set<string> }>({ searchKey: '', ids: new Set() });
  const resultsSettled = !availabilityLoading && !priceRangeLoading && !providersLoading;
  const loggedSearch=useRef('');
  useEffect(()=>{
    const query=searchableHistory(searchQuery);
    const category=CATEGORY_CODE_MAP[selectedFilter];
    const key=JSON.stringify([user?.id,query,selectedFilter,activeFilters]);
    if(!query) loggedSearch.current='';
    if(!resultsSettled || !query || providersError || key===loggedSearch.current) return;
    const timer=setTimeout(()=>{
      loggedSearch.current=key;
      remember(searchQuery);
      void logSearchEvent({query, resultsCount:filteredProviders.length,...(category && {categoryFilter:category}),...(user?.id && {userId:user.id})});
      void userLearningService.trackSearch(query,category).catch(error=>logger.error('[Search] tracking failed',error));
    },650);
    return ()=>clearTimeout(timer);
  },[resultsSettled,searchQuery,selectedFilter,activeFilters,providersError,filteredProviders.length,remember,user?.id]);
  useEffect(() => {
    if (!resultsSettled) return;
    const searchKey = `${searchQuery.trim().toLowerCase()}|${selectedFilter}`;
    const counted = countedAppearancesRef.current;
    if (counted.searchKey !== searchKey) {
      countedAppearancesRef.current = { searchKey, ids: new Set() };
    }
    const seen = countedAppearancesRef.current.ids;
    const fresh = filteredProviders
      .filter(p => p.isLinkOnly && !seen.has(p.providerId))
      .map(p => p.providerId);
    if (fresh.length === 0) return;
    fresh.forEach(id => seen.add(id));
    recordProviderStat(fresh, 'search_appearance').catch((error: unknown) => {
      logger.warn('[Search] could not record search appearances', error);
    });
  }, [filteredProviders, resultsSettled, searchQuery, selectedFilter]);

  // DEFAULT_FILTER_OPTIONS holds what each key resets to when the user taps an
  // already-active option — sortBy/serviceType always have a concrete
  // "cleared" state to fall back to (they're never left undefined), the rest
  // clear back to undefined (no filter applied).
  const updateFilter = useCallback(<K extends keyof FilterOptions>(key: K, value: FilterOptions[K]) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveFilters(prev => {
      // Tapping the already-active option deselects it (back to the
      // no-filter default) instead of being a no-op — price/rating/distance/
      // type previously couldn't be individually cleared except via Reset.
      const isReselect = JSON.stringify(prev[key]) === JSON.stringify(value);
      return { ...prev, [key]: isReselect ? DEFAULT_FILTER_OPTIONS[key] : value };
    });
  }, []);

  // CityMultiSelect manages its own multi-select state and hands back the
  // full next array directly — the single-value reselect-to-clear logic in
  // updateFilter above doesn't apply here.
  const updateCityFilter = useCallback((next: string[]) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveFilters(prev => {
      const { city: _city, ...rest } = prev;
      return next.length ? { ...rest, city: next } : rest;
    });
  }, []);

  // Speciality is multi-select (OR). SpecialityMultiSelect owns the toggle UI
  // and hands back the full next array, so this just stores it and drops the
  // key entirely when empty (back to no filter) — same shape as
  // updateCityFilter, not the single-value reselect-to-clear in updateFilter.
  const updateSpecialtyFilter = useCallback((next: string[]) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveFilters(prev => {
      const { specialty: _specialty, ...rest } = prev;
      return next.length ? { ...rest, specialty: next } : rest;
    });
  }, []);

  const resetFilters = useCallback(() => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setActiveFilters(DEFAULT_FILTER_OPTIONS);
  }, []);

  // Clears a single filter back to its default — powers the active-filter
  // chips row, so each chip can be dismissed independently of Reset.
  const clearFilter = useCallback((key: keyof FilterOptions) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveFilters(prev => ({ ...prev, [key]: DEFAULT_FILTER_OPTIONS[key] }));
  }, []);

  // ── Search input handler ─────────────────────────────────────────────────────
  const handleSearchChange = useCallback((text: string) => {
    setSearchQuery(cleanSearch(text));
  }, []);

  // ── Tracked filter chip selection ───────────────────────────────────────────
  const handleFilterPress = useCallback((f: string) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const next = selectedFilter === f && f !== 'All' ? 'All' : f;
    setSelectedFilter(next);
    if (next !== 'All') {
      const cat = CATEGORY_CODE_MAP[next];
      if (cat) userLearningService.trackFilter(cat).catch((err) => logger.error('[Search] trackFilter failed:', err));
    }
  }, [selectedFilter]);

  // ── Handlers ────────────────────────────────────────────────────────────────
  const handleRefresh = useCallback(() => {
    // Pull-to-refresh asks for the latest, not the short read cache.
    forgetCachedReads();
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    setProvidersLoading(true);
    setProvidersError(null);
    setRefreshing(true);
    const requestId = ++providerRequestIdRef.current;
    const catCode = selectedFilter !== 'All' ? CATEGORY_CODE_MAP[selectedFilter] : undefined;
    const q = searchQuery.trim();
    setProvidersError(null);
    loadResults(q,catCode,requestId,true)
      .catch((err) => {
        if (requestId !== providerRequestIdRef.current) return;
        logger.error('[Search] refresh failed:', err);
        setProviderData([]);
        setServiceResults([]);
        setCorrectedQuery(null);
        setListingData([]);
        setProvidersError(tr('discover.search.refreshFailed'));
      })
      .finally(() => {
        if (requestId === providerRequestIdRef.current) {
          setRefreshing(false);
          setProvidersLoading(false);
        }
      });
  }, [searchQuery, selectedFilter, loadResults]);

  const handleProviderPress = useCallback((provider: ProviderCardData) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // The 'view' interaction is tracked once, by ProviderProfileScreen itself
    // on load — tracking it again here double-counted every visit.
    // A listing has no live profile to prefetch: ProviderProfile finds no
    // provider for its uuid and shows the listing page instead.
    remember(searchQuery,provider);
    if (!provider.isListing) prefetchProviderBySlug(provider.id);
    navigation.navigate('ProviderProfile', { providerId: provider.id, source: 'search' });
  }, [navigation,remember,searchQuery]);

  // Opens the provider on that exact service's booking sheet — the same
  // openServiceId deep link Explore's "Book Now" uses.
  const handleServicePress = useCallback((service: ServiceSearchResult) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    remember(searchQuery,{name:service.providerName,providerId:service.providerId});
    prefetchProviderBySlug(service.providerSlug);
    navigation.navigate('ProviderProfile', {
      providerId: service.providerSlug,
      source: 'search',
      openServiceId: service.serviceId,
    });
  }, [navigation,remember,searchQuery]);

  // Service cards obey the filters too: only from providers still in the grid
  // (rating, distance, city…), each card itself passing price/audience/skin
  // tone, and ordered by the chosen sort rather than search rank. Before, a
  // "braids" search with "<£30" still showed the £90 braids, in rank order.
  const visibleServices = useMemo(() => {
    if (serviceResults.length === 0) return serviceResults;
    const providerOrder = new Map(filteredProviders.map((p, i) => [p.providerId, i]));
    const filtering = hasServiceCriteria(serviceCriteria);
    const list = serviceResults.filter(s => {
      if (!providerOrder.has(s.providerId)) return false;
      if (!filtering) return true;
      const facet = serviceFacetById.get(s.serviceId);
      return !!facet && serviceMatchesCriteria(facet, serviceCriteria);
    });
    const sortBy = activeFilters.sortBy;
    if (sortBy === 'price-low' || sortBy === 'price-high') {
      // Unpriced services keep their order at the end, same as providers.
      const keyOf = (s: ServiceSearchResult) => priceSortKey(serviceRange(s), sortBy);
      const priced = list.filter(s => keyOf(s) != null);
      const unpriced = list.filter(s => keyOf(s) == null);
      priced.sort((a, b) => (sortBy === 'price-low' ? keyOf(a)! - keyOf(b)! : keyOf(b)! - keyOf(a)!));
      return [...priced, ...unpriced];
    }
    if (sortBy === 'rating' || sortBy === 'distance') {
      // Follow the provider grid's order, which already applied that sort.
      return [...list].sort((a, b) => providerOrder.get(a.providerId)! - providerOrder.get(b.providerId)!);
    }
    return list;
  }, [serviceResults, filteredProviders, serviceCriteria, serviceFacetById, activeFilters.sortBy]);

  // The provider strip on a service card opens the profile itself, not the
  // booking sheet the rest of the card opens.
  const handleServiceProviderPress = useCallback((service: ServiceSearchResult) => {
    if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    remember(searchQuery,{name:service.providerName,providerId:service.providerId});
    prefetchProviderBySlug(service.providerSlug);
    navigation.navigate('ProviderProfile', { providerId: service.providerSlug, source: 'search' });
  }, [navigation,remember,searchQuery]);

  // Each service card's photo — the search RPC returns none, so they're
  // fetched in one batch once the services are known. A card shows the
  // provider's logo until (or unless) a photo arrives.
  const [serviceCovers, setServiceCovers] = useState<Record<string, string>>({});
  const serviceIdsKey = useMemo(() => serviceResults.map(s => s.serviceId).join(','), [serviceResults]);
  useEffect(() => {
    if (!serviceIdsKey) return;
    let cancelled = false;
    getServiceCoverImages(serviceIdsKey.split(','))
      .then(covers => { if (!cancelled) setServiceCovers(prev => ({ ...prev, ...covers })); })
      .catch(err => logger.error('[SearchScreen] service photos failed to load', err));
    return () => { cancelled = true; };
  }, [serviceIdsKey]);

  const providerRatings = useMemo(() => {
    const ratings = new Map<string, number>();
    for (const p of providerData) if (p.rating > 0) ratings.set(p.providerId, p.rating);
    return ratings;
  }, [providerData]);

  // Still offered once the keyboard is away if the search found nothing, when
  // a suggested name is the only way on.
  const suggestions = useMemo(() => !providersLoading && (searchFocused || filteredProviders.length + visibleServices.length === 0)
    ? searchSuggestions(searchQuery, filteredProviders, visibleServices,
      nearNameMatches?.query === searchQuery.trim() ? nearNameMatches.names : []) : [],
  [searchFocused, providersLoading, searchQuery, filteredProviders, visibleServices, nearNameMatches]);

  const groups = useMemo<[string,Suggestion[]][]>(()=>{
    if (!searchQuery.trim()) {
      const items=(values:string[])=>values.map(label=>({label,query:label}));
      return searchFocused ? [['Recent searches',items(history.terms)],['Recently viewed',items(history.viewed)]] : [];
    }
    const treatments = new Set(visibleServices.map(s=>s.name));
    const services = suggestions.filter(s=>treatments.has(s.label));
    if(searchFocused && !providersLoading){
      const {locationPhrase,maxPrice}=parseSearchQuery(searchQuery);
      for(const card of filteredProviders){
        const hit=card.discoveryHit;
        if(services.length>=4) break;
        if(!hit?.match_label || !['service','menu'].includes(hit.match_kind)) continue;
        const label=hit.match_label;
        if(!services.some(s=>s.label===label)) services.push({label,query:label+
          (locationPhrase?' in '+locationPhrase:'')+(maxPrice?' under £'+maxPrice:'')});
      }
    }
    const businesses = suggestions.filter(s=>!treatments.has(s.label));
    const places = searchFocused ? placeSuggestions(searchQuery) : [];
    const correction=nearNameMatches?.query===searchQuery.trim() && nearNameMatches.names.length;
    const first = filteredProviders[0];
    const related:Suggestion[]=[];
    if(!providersLoading && first && (first.isListing || first.availability==='none') &&
       (businessMatch(first.name,searchQuery)>=4 || businessMatch(first.listingInstagram ?? '',searchQuery)>=4)){
      const category=first.service==='MUA'?'makeup':first.service.toLowerCase();
      const place=first.location.split(',')[0]?.trim();
      if(place && place!=='London') related.push({label:category+' in '+place,query:category+' in '+place});
      if(category!==searchQuery.toLowerCase()) related.push({label:category,query:category});
    }
    return [[correction?'Did you mean?':'Businesses',businesses],['Treatments',services],['Places',places],['Similar businesses',related]];
  },[searchQuery,searchFocused,history,visibleServices,suggestions,nearNameMatches,filteredProviders,providersLoading]);

  const alternatives = useMemo(()=>{
    if(!searchQuery || providersLoading || providersError || filteredProviders.length) return [];
    return discoveryAlternatives(searchQuery);
  },[searchQuery,providersLoading,providersError,filteredProviders.length]);
  const highlightQuery = correctedQuery ?? searchQuery;

  // Provider rows with matching services scattered between them, two after
  // each row (see searchResultsLayout).
  // While a new search loads, the last results stay on screen as they are,
  // and the new ones simply replace them, rather than the grid emptying to a
  // spinner on every pause in typing; only the very first load shows
  // "Checking". Not dimmed while they wait (owner, 2026-12-30: didn't like
  // the faint results).
  const freshRows = useMemo(
    () => (providersLoading ? null : scatterServicesBetweenProviders(filteredProviders, visibleServices, {
      columns: gridColumns,
      servicesPerGap: 2,
      providerKey: p => p.id,
      serviceKey: s => s.serviceId,
    })),
    [providersLoading, filteredProviders, visibleServices, gridColumns],
  );
  const [lastRows, setLastRows] = useState<NonNullable<typeof freshRows>>([]);
  useEffect(() => {
    if (freshRows) setLastRows(freshRows);
  }, [freshRows]);
  const resultRows = freshRows ?? lastRows;
  // One style for the results layer, so its two fades multiply rather than
  // the last one in a style list silently winning: the entrance after a
  // category tap, and the grid's arrival once Search has finished opening.
  const resultsLayerStyle = useAnimatedStyle(() => ({
    opacity: resultsOpacity.value * gridOpacity.value,
    transform: [{ translateY: resultsTranslateY.value }],
  }));

  // A new search or refresh starts back at the first batch.
  const [visibleRowCount, setVisibleRowCount] = useState(SEARCH_INITIAL_ROWS);
  useEffect(() => {
    if (providersLoading) setVisibleRowCount(SEARCH_INITIAL_ROWS);
  }, [providersLoading]);
  const visibleRows = useMemo(
    () => resultRows.slice(0, visibleRowCount),
    [resultRows, visibleRowCount],
  );
  const hasMoreRows = visibleRowCount < resultRows.length;
  const handleEndReached = useCallback(() => {
    if (!hasMoreRows) return;
    setVisibleRowCount(count => count + SEARCH_ROW_BATCH);
  }, [hasMoreRows]);

  const renderRow: ListRenderItem<SearchResultRow<ProviderCardData, ServiceSearchResult>> = useCallback(({ item, index }) => {
    if (item.kind === 'service') {
      return (
        <ServiceResultCard
          service={item.service}
          imageUrl={serviceCovers[item.service.serviceId] ?? null}
          rating={providerRatings.get(item.service.providerId) ?? null}
          availability={availabilityBySlug.get(item.service.providerSlug) ?? null}
          highlightQuery={highlightQuery}
          onPress={handleServicePress}
          onProviderPress={handleServiceProviderPress}
          P={P}
        />
      );
    }
    return (
      <View style={styles.providerRow}>
        {item.providers.map((provider, i) => (
          <ProviderCard
            key={provider.id}
            provider={provider}
            onPress={() => handleProviderPress(provider)}
            riseDelay={cardRiseDelay(index)}
            P={P}
            dark={isDarkMode}
            widthStyle={cardWidthStyle}
            highlightQuery={highlightQuery}
          />
        ))}
      </View>
    );
  }, [serviceCovers, providerRatings, availabilityBySlug, highlightQuery, handleServicePress, handleServiceProviderPress, handleProviderPress, P, isDarkMode, cardWidthStyle]);

  // Each active (non-default) filter as a dismissible chip — key, label, and
  // the callback to clear just that one. distance's "Any" value is 999, not
  // undefined — a truthy value that isn't actually a filter, hence the < 999
  // guard (matches the filtering logic in filteredProviders above).
  const activeFilterChips = useMemo(() => {
    const chips: { key: keyof FilterOptions; label: string }[] = [];
    if (activeFilters.sortBy !== 'recommended') {
      chips.push({ key: 'sortBy', label: SORT_OPTIONS.find(o => o.value === activeFilters.sortBy)?.label ?? 'Sort' });
    }
    if (activeFilters.priceRange) {
      const opt = PRICE_OPTIONS.find(o => o.value.min === activeFilters.priceRange!.min && o.value.max === activeFilters.priceRange!.max);
      chips.push({ key: 'priceRange', label: opt?.label ?? 'Price' });
    }
    if (activeFilters.rating) {
      const opt = RATING_OPTIONS.find(o => o.value === activeFilters.rating);
      chips.push({ key: 'rating', label: opt?.label ?? 'Rating' });
    }
    if (activeFilters.distance && activeFilters.distance < 999) {
      const opt = DISTANCE_OPTIONS.find(o => o.value === activeFilters.distance);
      chips.push({ key: 'distance', label: opt?.label ?? 'Distance' });
    }
    if (activeFilters.serviceType && activeFilters.serviceType !== 'all') {
      const opt = SERVICE_TYPE_OPTIONS.find(o => o.value === activeFilters.serviceType);
      chips.push({ key: 'serviceType', label: opt?.label ?? 'Type' });
    }
    if (activeFilters.availableOnly) {
      chips.push({ key: 'availableOnly', label: tr('discover.search.availableNow') });
    }
    if (activeFilters.city?.length) {
      chips.push({ key: 'city', label: activeFilters.city.join(', ') });
    }
    const area = homeAreaByKey(activeFilters.area);
    if (area) {
      chips.push({ key: 'area', label: area.name });
    }
    if (activeFilters.specialty?.length) {
      chips.push({ key: 'specialty', label: activeFilters.specialty.join(', ') });
    }
    if (activeFilters.skinTone) {
      chips.push({ key: 'skinTone', label: tr('discover.search.skinToneChip', { tone: activeFilters.skinTone }) });
    }
    if (activeFilters.hairType) {
      chips.push({ key: 'hairType', label: activeFilters.hairType });
    }
    if (activeFilters.audience) {
      const opt = AUDIENCE_OPTIONS.find(o => o.value === activeFilters.audience);
      chips.push({ key: 'audience', label: opt?.label ?? 'For' });
    }
    if (activeFilters.walkInsWelcome) {
      chips.push({ key: 'walkInsWelcome', label: tr('discover.search.walkIns') });
    }
    if (activeFilters.groupBookingsAvailable) {
      chips.push({ key: 'groupBookingsAvailable', label: tr('discover.search.groupBookings') });
    }
    if (activeFilters.veganCrueltyFree) {
      chips.push({ key: 'veganCrueltyFree', label: tr('discover.search.vegan') });
    }
    return chips;
  }, [activeFilters]);

  const hasActiveFilters = activeFilterChips.length > 0;

  // ── Real native header — the actual React Navigation header, not a custom
  // View standing in for one, so the back button is the system-provided
  // control (correct swipe-back gesture affordance, platform-correct
  // chevron) rather than an imitation. headerBackButtonDisplayMode:
  // 'minimal' drops the adjacent back title text, leaving just the arrow.
  // headerRight is a single filters icon (matches OffersScreen) that opens
  // the filter sheet below, rather than an always-visible pill row.
  // Search is registered in two different navigator stacks (HomeNavigator
  // and ExploreNavigator) with different static titles and entrance
  // animations. Every option below is set
  // explicitly (not left to inherit) so this screen looks and behaves the
  // same regardless of which stack it was opened from.
  // Both stacks now push this screen as a plain 'card', so the native back
  // chevron is always present and is the only back control this screen
  // needs. It used to be a fullScreenModal on the Explore side (which draws
  // no back chevron), which is why a custom headerLeft '\u2039' was added for
  // that entry path only — once Explore switched to a card push that custom
  // button started rendering *alongside* the native one, giving Explore
  // \u2192 Search two back buttons side by side. Don't reintroduce it: if a
  // custom headerLeft is ever needed here again it must come with
  // headerBackVisible: false, the way ProviderProfileScreen does it.

  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      headerTransparent: false,
      headerBackVisible: true,
      headerTitle: tr('discover.search.title'),
      headerTitleAlign: 'center',
      headerTitleStyle: { fontFamily: 'BakbakOne-Regular', fontSize: 19, color: P.text },
      headerStyle: { backgroundColor: P.bg },
      headerShadowVisible: false,
      headerTintColor: P.accentText,
      headerBackButtonDisplayMode: 'minimal',
      headerRight: () => (
        <View style={styles.headerRightRow}>
        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => {
            if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setGuideVisible(true);
          }}
          activeOpacity={0.6}
          accessibilityRole="button"
          accessibilityLabel={tr('discover.search.legendA11y')}
        >
          <Ionicons name="information-circle-outline" size={20} color={P.sub} />
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.filterBtn}
          onPress={() => {
            if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setFilterModalVisible(true);
          }}
          activeOpacity={0.6}
        >
          <TabIcon name="sliders" size={17} color={hasActiveFilters ? P.accentText : P.sub} />
          {activeFilterChips.length > 0 && (
            <View style={[styles.filterCountBadge, { backgroundColor: P.accent, borderColor: P.bg }]}>
              <Text style={[styles.filterCountBadgeText, { color: P.onAccent }]}>{activeFilterChips.length}</Text>
            </View>
          )}
        </TouchableOpacity>
        </View>
      ),
    });
  }, [navigation, P, hasActiveFilters, activeFilterChips.length]);

  // ── List header: typo note, then how many services and providers matched ──
  const renderHeader = useCallback(() => (
    <>
      {!providersLoading && correctedQuery ? (
        <Text style={[styles.correctedText, { color: P.sub }]} accessibilityLiveRegion="polite">
          {tr('discover.search.showingResultsFor')} <Text style={[styles.correctedQuery, { color: P.text }]}>{correctedQuery}</Text>
        </Text>
      ) : null}
      <View style={[styles.listHeaderBar, { borderBottomColor: P.sep }]}>
        <Text style={[styles.countText, { color: P.sub }]}>
          {providersLoading && !quietRefresh
            ? tr('discover.search.searching')
            : [
                visibleServices.length > 0
                  ? `${visibleServices.length} ${visibleServices.length === 1 ? 'service' : 'services'}`
                  : null,
                `${filteredProviders.length} ${filteredProviders.length === 1 ? 'provider' : 'providers'}`,
              ].filter(Boolean).join(' · ')}
        </Text>
      </View>
    </>
  ), [filteredProviders.length, providersLoading, quietRefresh, P, correctedQuery, visibleServices.length]);

  return (
    <View style={[styles.root, { backgroundColor: P.bg }]}>
      <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />

      {/* ── Search bar — filled card style, matching ExploreScreen's search bar. ── */}
      <View style={[styles.searchWrap, { backgroundColor: P.bg }]}>
        <ReAnimated.View ref={searchBarRef} onLayout={rememberBarSpot} style={[styles.searchBar, { backgroundColor: P.card, transformOrigin: 'center' }, barAnimatedStyle]}>
          {/* The same glass as Home's search icon and the bar that grows from
              it (SearchGrowOverlay), so the icon never changes on the way in. */}
          <SearchIcon size={16} color={P.sub} />
          <TextInput
            style={[styles.searchInput, { color: P.text, fontFamily: 'Jura-VariableFont_wght' }]}
            placeholder={tr('discover.search.placeholder')}
            accessibilityLabel={tr('discover.search.inputA11y')}
            placeholderTextColor={P.sub}
            value={searchText}
            onChangeText={handleSearchChange}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => setSearchFocused(false)}
            autoCorrect={false}
            autoCapitalize="none"
            returnKeyType="done"
          />
          {searchText.length > 0 && (
            <TouchableOpacity
              onPress={() => {
                if (Platform.OS === 'ios') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setSearchQuery('');
              }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={[styles.clearBtnWrap, { backgroundColor: P.surface }]}
            >
              <Text style={[styles.clearBtn, { color: P.sub }]}>×</Text>
            </TouchableOpacity>
          )}
        </ReAnimated.View>
        <SearchChoices groups={groups} clear={!searchText && searchFocused ? clear : undefined} choose={value=>{
          setSearchQuery(value); setSearchFocused(false); Keyboard.dismiss();
        }}/>
        {!!searchNote && !providersLoading && <Text style={{color:P.sub}}>{searchNote}</Text>}
      </View>

      {/* ── Category pills — always visible below the search bar, never
          collapse away, so picking one never disturbs the row itself. Same
          sliding-capsule tab bar as booking history, coloured with the app
          accent (brown in light mode, unchanged in dark). ── */}
      <ReAnimated.View style={[styles.categoryPillsSection, { backgroundColor: P.bg, borderBottomColor: P.sep }, chipsAnimatedStyle]}>
        <SlidingTabs
          tabs={SEARCH_CATEGORY_TABS}
          activeKey={selectedFilter}
          onPress={handleFilterPress}
          accentColor={P.accent}
          activeTextColor={P.onAccent}
          inactiveTextColor={P.sub}
          containerStyle={styles.chipsContent}
        />
      </ReAnimated.View>

      {/* ── Active-filter chips — one dismissible chip per non-default
          filter, only rendered when at least one is set. Lets a filter be
          cleared individually without reopening the sheet just for Reset. ── */}
      {activeFilterChips.length > 0 && (
        <View style={[styles.activeChipsWrap, { borderBottomColor: P.sep }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.activeChipsContent}>
            {activeFilterChips.map(chip => (
              <TouchableOpacity
                key={chip.key}
                style={[styles.activeChip, { backgroundColor: `${P.accent}18`, borderColor: `${P.accent}50` }]}
                onPress={() => clearFilter(chip.key)}
                activeOpacity={0.7}
              >
                <Text style={[styles.activeChipText, { color: P.accentText }]}>{chip.label}</Text>
                <Text style={[styles.activeChipClose, { color: P.accentText }]}>×</Text>
              </TouchableOpacity>
            ))}
            <TouchableOpacity style={styles.activeChipClearAll} onPress={resetFilters} activeOpacity={0.7}>
              <Text style={[styles.activeChipClearAllText, { color: P.sub }]}>{tr('discover.search.clearAll')}</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      )}

      <SearchGuideSheet
        visible={guideVisible}
        onClose={() => setGuideVisible(false)}
        P={P}
        bottomInset={bottomInset}
      />

      {/* ── Filter sheet — opened from the header filters icon. All six
          groups in one scrollable sheet rather than a panel per pill. ── */}
      <Modal
        visible={filterModalVisible}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="slide"
        onRequestClose={() => setFilterModalVisible(false)}
      >
        {/* Tap-to-dismiss is a SIBLING overlay, never a parent of the sheet. A
            Pressable owns a press-vs-move gesture responder, so wrapping the
            ScrollView in one made every drag wrestle it back mid-touch — the
            stiff sheet that doesn't grab on the first drag. Nothing above the
            list owns the gesture now, so it scrolls immediately. Same
            arrangement the schedule time picker and ImageDetailModal use. */}
        <View style={styles.filterModalBackdrop}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setFilterModalVisible(false)}
            accessibilityLabel={tr('discover.search.closeFiltersA11y')}
          />
          <View style={[styles.filterModalSheet, { backgroundColor: P.card, borderColor: P.border, paddingBottom: Math.max(20, bottomInset + 16) }]}>
            <View style={styles.filterModalHeader}>
              <Text style={[styles.filterModalTitle, { color: P.text }]}>{tr('discover.home.filters')}</Text>
              {hasActiveFilters && (
                <TouchableOpacity onPress={resetFilters}>
                  <Text style={[styles.filterModalReset, { color: P.accentText }]}>{tr('discover.search.reset')}</Text>
                </TouchableOpacity>
              )}
            </View>
            <ScrollView
              style={{ maxHeight: filterScrollMaxHeight }}
              contentContainerStyle={{ paddingBottom: 16 }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              nestedScrollEnabled
              bounces
            >
              {/* Availability — surfaced first, above Sort: it's the
                  single most decision-relevant signal in this marketplace
                  (can I actually book this provider soon), and a lone
                  toggle pill reads better leading than buried mid-list. */}
              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.availability}</Text>
              </View>
              <View style={styles.pillGrid}>
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    { borderColor: P.border, backgroundColor: P.surface },
                    activeFilters.availableOnly && { backgroundColor: P.accent, borderColor: P.accent },
                  ]}
                  onPress={() => updateFilter('availableOnly', !activeFilters.availableOnly)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.filterPillText, { color: activeFilters.availableOnly ? P.onAccent : P.text }]}>
                    {tr('discover.search.availableNow')}
                  </Text>
                </TouchableOpacity>
              </View>

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.sort}</Text>
              </View>
              <View style={styles.pillGrid}>
                {SORT_OPTIONS.map(opt => {
                  const isActive = activeFilters.sortBy === opt.value;
                  const isDisabled = opt.value === 'distance' && locationState !== 'available';
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }, isDisabled && styles.filterPillDisabled]}
                      onPress={() => updateFilter('sortBy', opt.value)}
                      disabled={isDisabled}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.price}</Text>
              </View>
              <View style={styles.pillGrid}>
                {PRICE_OPTIONS.map(opt => {
                  const isActive = activeFilters.priceRange?.min === opt.value.min && activeFilters.priceRange?.max === opt.value.max;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={() => updateFilter('priceRange', opt.value)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.rating}</Text>
              </View>
              <View style={styles.pillGrid}>
                {RATING_OPTIONS.map(opt => {
                  const isActive = (activeFilters.rating ?? 0) === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={() => updateFilter('rating', opt.value)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.distance}</Text>
              </View>
              <View style={styles.pillGrid}>
                {DISTANCE_OPTIONS.map(opt => {
                  const isActive = (activeFilters.distance ?? 999) === opt.value;
                  const isDisabled = locationState !== 'available';
                  return (
                    <TouchableOpacity
                      key={opt.label}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }, isDisabled && styles.filterPillDisabled]}
                      onPress={() => updateFilter('distance', opt.value)}
                      disabled={isDisabled}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {locationState !== 'available' && (
                <Text style={[styles.filterAvailabilityHint, { color: P.sub }]}>
                  {locationState === 'loading'
                    ? tr('discover.search.findingLocation')
                    : tr('discover.search.enableLocation')}
                </Text>
              )}

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.type}</Text>
              </View>
              <View style={styles.pillGrid}>
                {SERVICE_TYPE_OPTIONS.map(opt => {
                  const isActive = activeFilters.serviceType === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={() => updateFilter('serviceType', opt.value)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{opt.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.city}</Text>
              </View>
              <View style={styles.pillGrid}>
                <CityMultiSelect
                  selected={activeFilters.city ?? []}
                  onChange={updateCityFilter}
                  palette={P}
                  placeholder={tr('discover.search.anyCity')}
                />
              </View>

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.hairType}</Text>
              </View>
              <View style={styles.pillGrid}>
                {HAIR_TYPES.map(type => {
                  const isActive = activeFilters.hairType === type;
                  return (
                    <TouchableOpacity
                      key={type}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={() => updateFilter('hairType', type)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{type}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Speciality — multi-select, OR semantics, in a searchable
                  sheet (SpecialityMultiSelect) rather than a flat pill dump:
                  the per-category option pool is long, so the client searches
                  ("domin" → Dominican blowout) instead of scanning a grid.
                  Options are scoped to the active category tab and widened with
                  real values the result set has (see specialityOptions);
                  matched fuzzily against each provider's specialities, service
                  tags AND service names. */}
              {specialityOptions.length > 0 && (
                <>
                  <View style={styles.filterSectionHead}>
                    <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.specialty}</Text>
                  </View>
                  <View style={styles.pillGrid}>
                    <SpecialityMultiSelect
                      selected={activeFilters.specialty ?? []}
                      onChange={updateSpecialtyFilter}
                      options={specialityOptions}
                      palette={P}
                      placeholder={tr('discover.search.anySpeciality')}
                    />
                  </View>
                </>
              )}

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{tr('discover.search.skinTone')}</Text>
              </View>
              <View style={styles.pillGrid}>
                {SKIN_TONES.map(tone => {
                  const isActive = activeFilters.skinTone === tone;
                  return (
                    <TouchableOpacity key={tone}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={() => updateFilter('skinTone', tone)} activeOpacity={0.75}
                      accessibilityRole="button" accessibilityState={{ selected: isActive }}>
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{tone}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.audience}</Text>
              </View>
              <View style={styles.pillGrid}>
                {AUDIENCE_OPTIONS.map(({ label, value }) => {
                  const isActive = activeFilters.audience === value;
                  return (
                    <TouchableOpacity
                      key={value}
                      style={[styles.filterPill, { borderColor: P.border, backgroundColor: P.surface }, isActive && { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={() => updateFilter('audience', value)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.filterPillText, { color: isActive ? P.onAccent : P.text }]}>{label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* How They Work — practice-level self-toggling pills, same
                  lone-pill-per-boolean pattern as Available Now above. */}
              <View style={styles.filterSectionHead}>
                <Text style={[styles.filterSectionTitle, { color: P.sub }]}>{FILTER_PILL_LABEL.practice}</Text>
              </View>
              <View style={[styles.pillGrid, styles.pillGridLast]}>
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    { borderColor: P.border, backgroundColor: P.surface },
                    activeFilters.walkInsWelcome && { backgroundColor: P.accent, borderColor: P.accent },
                  ]}
                  onPress={() => updateFilter('walkInsWelcome', !activeFilters.walkInsWelcome)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.filterPillText, { color: activeFilters.walkInsWelcome ? P.onAccent : P.text }]}>
                    {tr('discover.search.walkIns')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    { borderColor: P.border, backgroundColor: P.surface },
                    activeFilters.groupBookingsAvailable && { backgroundColor: P.accent, borderColor: P.accent },
                  ]}
                  onPress={() => updateFilter('groupBookingsAvailable', !activeFilters.groupBookingsAvailable)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.filterPillText, { color: activeFilters.groupBookingsAvailable ? P.onAccent : P.text }]}>
                    {tr('discover.search.groupBookings')}
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.filterPill,
                    { borderColor: P.border, backgroundColor: P.surface },
                    activeFilters.veganCrueltyFree && { backgroundColor: P.accent, borderColor: P.accent },
                  ]}
                  onPress={() => updateFilter('veganCrueltyFree', !activeFilters.veganCrueltyFree)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.filterPillText, { color: activeFilters.veganCrueltyFree ? P.onAccent : P.text }]}>
                    {tr('discover.search.vegan')}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
            <TouchableOpacity
              style={[styles.filterModalDone, { backgroundColor: P.accent }]}
              onPress={() => setFilterModalVisible(false)}
              activeOpacity={0.75}
            >
              <Text style={[styles.filterModalDoneText, { color: P.onAccent }]}>
                {tr('discover.search.showResults', { results: trp('discover.explore.results', filteredProviders.length) })}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Results area — wraps the FlatList. ── */}
      <ReAnimated.View style={[{ flex: 1 }, resultsLayerStyle]}>

      {/* ── Results — rows of provider cards, two across (three on iPad) like
          the bookmarked-providers grid, with full-width service cards
          scattered between the rows ── */}
      <FlatList
        data={resultsReady ? visibleRows : NO_ROWS}
        renderItem={renderRow}
        keyExtractor={item => item.key}
        ListHeaderComponent={renderHeader}
        onEndReached={handleEndReached}
        onEndReachedThreshold={0.6}
        ListFooterComponent={
          hasMoreRows ? (
            <View style={styles.loadMoreFooter}>
              <ActivityIndicator color={P.accent} />
            </View>
          ) : undefined
        }
        contentContainerStyle={[styles.listContent, { paddingBottom: bottomInset + 20 }]}
        showsVerticalScrollIndicator={false}
        bounces={true}
        initialNumToRender={6}
        maxToRenderPerBatch={6}
        windowSize={7}
        updateCellsBatchingPeriod={50}
        removeClippedSubviews={Platform.OS === 'android'}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={P.accent} colors={[P.accent]} />
        }
        ListEmptyComponent={
          !resultsReady ? undefined : providersLoading
            || (activeFilters.availableOnly && availabilityLoading)
            || (hasServiceCriteria(serviceCriteria) && !serviceMatchByProviderId) ? (
            <SearchResultsSkeleton columns={gridColumns} colour={P.surface} label={tr('discover.search.checking')} />
          ) : (
          <View style={styles.emptyWrap}>
              <>
                <SearchIcon size={44} color={P.border} />
                <Text style={[styles.emptyTitle, { color: P.text }]}>{providersError ? tr('discover.search.loadFailed') : tr('discover.search.noneFound')}</Text>
                {/* Name what actually emptied the grid. "Try adjusting your
                    filters" was the same sentence whether one filter was on or
                    six, and whether the search itself had matched nothing —
                    so it never told the client which of those to change. */}
                <Text style={[styles.emptySub, { color: P.sub }]}>
                  {providersError
                    ?? (activeFilterChips.length > 0
                      ? `No one matches ${activeFilterChips.map(c => c.label).join(' · ')}`
                      : 'Try a different search term or category')}
                </Text>
                {alternatives.map(q=><TouchableOpacity key={q} accessibilityRole="button" onPress={()=>setSearchQuery(q)} style={styles.emptyClearBtn}>
                  <Text style={{color:P.accent}}>Try “{q}”</Text>
                </TouchableOpacity>)}
                {providersError && (
                  <TouchableOpacity accessibilityRole="button" onPress={handleRefresh} style={styles.emptyClearBtn}>
                    <Text style={[styles.emptyClearText, { color: P.accent }]}>{tr('common.tryAgain')}</Text>
                  </TouchableOpacity>
                )}
                {!providersError && activeFilterChips.length > 0 && (
                  <TouchableOpacity onPress={resetFilters} activeOpacity={0.7} style={styles.emptyClearBtn}>
                    <Text style={[styles.emptyClearText, { color: P.accent }]}>
                      {tr(activeFilterChips.length === 1 ? 'discover.search.clearThisFilter' : 'discover.search.clearAllFilters')}
                    </Text>
                  </TouchableOpacity>
                )}
              </>
          </View>
          )
        }
      />
      </ReAnimated.View>
    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1 },
  loadMoreFooter: { paddingVertical: 16, alignItems: 'center' },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  loadingText: { fontSize: 14, fontFamily: 'Jura-VariableFont_wght' },

  // Header is the real native header now (see the useLayoutEffect that
  // Category pills — always visible below the search bar
  categoryPillsSection: {
    paddingBottom: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  // Active-filter chips row — one dismissible chip per active filter, plus
  // a trailing "Clear all". Only mounted when at least one filter is set.
  activeChipsWrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
  },
  activeChipsContent: {
    paddingHorizontal: 16,
    gap: 8,
    alignItems: 'center',
  },
  activeChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: 1,
    paddingLeft: 10,
    paddingRight: 8,
    paddingVertical: 6,
    gap: 5,
  },
  activeChipText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '700',
  },
  activeChipClose: {
    fontSize: 15,
    fontWeight: '600',
    lineHeight: 16,
  },
  activeChipClearAll: {
    paddingHorizontal: 6,
    paddingVertical: 6,
  },
  activeChipClearAllText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },

  // Header filters button — bare icon, matches OffersScreen's headerRight.
  headerRightRow: { flexDirection: 'row', alignItems: 'center' },
  filterBtn: {
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  // Small count badge pinned to the filter icon's corner — only rendered
  // when at least one filter is active (see headerRight above).
  filterCountBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 15,
    height: 15,
    borderRadius: 8,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  filterCountBadgeText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 9,
    fontWeight: '800',
  },
  // Filter sheet — a single bottom sheet holding every filter group,
  // opened from the header icon.
  filterModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'flex-end',
    // Keeps the sheet clear of the system navigation bar.

  },
  filterModalSheet: {
    // No percentage maxHeight here — the scroll area itself carries a concrete
    // pixel cap (filterScrollMaxHeight), so the sheet sizes to its content and
    // the list is scrollable on first render. A percentage cap here plus
    // flexShrink on the list was the "scroll down before it scrolls up" bug.
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 20,
  },
  filterModalHeader: {
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  filterModalTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    letterSpacing: 0.5,
  },
  filterModalReset: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '700',
  },
  filterSectionHead: {
    marginTop: 18,
    marginBottom: 8,
  },
  filterSectionTitle: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
  },
  // Wrapping pill grid — each section's options flow left-to-right and wrap
  // to a new line, replacing the old tall stack of full-width checkmark
  // rows (Sort alone was 5 rows, Type 4 more — ~22 rows total to scroll
  // through). Short labels ("4.5+ ★", "Nearest") waste most of a full-width
  // row's horizontal space; a grid fits several per line and reads as one
  // scannable cluster per section instead of a long list.
  pillGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pillGridLast: {
    marginBottom: 4,
  },
  filterPill: {
    borderWidth: 1,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  filterPillDisabled: {
    opacity: 0.42,
  },
  filterAvailabilityHint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    lineHeight: 17,
    marginTop: 8,
  },
  filterPillText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '600',
  },
  filterModalDone: {
    flexShrink: 0,
    marginTop: 14,
    minHeight: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  filterModalDoneText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    letterSpacing: 0.5,
    color: '#FFFFFF',
  },

  // List header
  listHeaderBar: {
    // listContent now carries its own paddingHorizontal for the 2-col grid —
    // cancel it out here so this bar still spans full-bleed edge-to-edge.
    marginHorizontal: -16,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },

  // Search
  searchWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 8,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  clearBtnWrap: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 4,
  },
  clearBtn: {
    fontSize: 20,
    fontWeight: '300',
    lineHeight: 22,
  },

  // Filter chips row
  chipsContent: {
    paddingHorizontal: 16,
    paddingVertical: 4,
  },

  // Sort row
  sortRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  countText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '600',
  },
  correctedText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    paddingTop: 10,
  },
  correctedQuery: {
    fontWeight: '700',
  },
  // Matching service — full width, between provider rows. Same radius,
  // hairline and shadow as the provider card beside it.
  serviceCard: {
    marginBottom: 10,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 0,
  },
  serviceEyebrow: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 9,
    letterSpacing: 1.2,
  },
  serviceCardTop: {
    flexDirection: 'row',
    gap: 12,
    paddingTop: 6,
    paddingBottom: 10,
  },
  serviceCardThumb: {
    width: 76,
    height: 76,
    borderRadius: 10,
  },
  serviceCardHeading: {
    flex: 1,
    gap: 4,
  },
  serviceCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceCardName: {
    flex: 1,
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
  },
  serviceCardPrice: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
  },
  serviceCardDesc: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
  serviceCardMatch: {
    fontWeight: '700',
  },
  serviceCardMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    minHeight: 18,
  },
  serviceCardMeta: {
    flexShrink: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    fontWeight: '700',
  },
  serviceCardFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  serviceCardProvider: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 32,
  },
  serviceCardLogo: {
    width: 24,
    height: 24,
    borderRadius: 12,
  },
  serviceCardProviderName: {
    flexShrink: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '700',
  },
  serviceCardBook: {
    minHeight: 32,
    paddingHorizontal: 18,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // List — two columns, matches BookmarkedProvidersScreen's provider grid
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  providerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },

  // Provider card — vertical: image on top, info stacked below
  card: {
    width: '48%',
    marginBottom: 10,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  cardThreeUp: {
    width: '32%',
  },
  cardBody: {
    flexDirection: 'column',
  },
  imageWrap: {
    position: 'relative',
    width: '100%',
  },
  cardCircle: { position: 'absolute', top: 7, right: 7 },
  serviceEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 20,
  },
  cardImage: {
    width: '100%',
    aspectRatio: 1.25,

  },
  cardInfo: {
    gap: 4,
    padding: 8,
  },
  cardName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    letterSpacing: 0.1,
  },
  specialtyUnderlined: {
    textDecorationLine: 'underline',
  },
  servicePill: {
    alignSelf: 'flex-start',
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  servicePillText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  specialtiesText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 10,
    fontWeight: '600',
    lineHeight: 14,
  },
  specialtiesSlot: {
    height: 28,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  star: {
    fontSize: 10,
    color: '#F5A623',
  },
  ratingNum: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    fontWeight: '700',
    marginLeft: 3,
  },
  reviewCount: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 10,
    fontWeight: '600',
  },
  priceText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 10,
    fontWeight: '600',
    // Shrinks so a long price/location string ellipsizes within the card.
    flexShrink: 1,
  },
  businessTypeIcon: {
    marginLeft: 4,
  },
  // Fixed height reserved up front so the badge landing (or not landing)
  // never changes card height — see the comment at its usage above.
  availBadgeSlot: {
    height: 18,
    justifyContent: 'center',
  },
  availBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    maxWidth: '100%',
    borderRadius: 20,
    paddingHorizontal: 6,
    paddingVertical: 2,
    gap: 4,
  },
  availBadgeText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 8,
    letterSpacing: 0.2,
    flexShrink: 1,
  },

  // Book Now button
  bookBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  bookBtnText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10,
    letterSpacing: 0.3,
  },

  // Empty state
  emptyClearBtn: { marginTop: 14, paddingVertical: 8, paddingHorizontal: 18 },
  emptyClearText: { fontFamily: 'Jura-VariableFont_wght', fontSize: 14, fontWeight: '600' },
  emptyWrap: {
    alignItems: 'center',
    paddingVertical: 64,
    gap: 10,
  },
  emptyTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 17,
    marginTop: 8,
  },
  emptySub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '600',
  },
});
