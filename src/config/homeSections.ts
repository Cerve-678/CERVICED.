// src/config/homeSections.ts
// Phase 5.3 — Config-driven home section definitions.
// Currently used for showWhen guards; full data-driven rendering is a future pass.

export type CardStyle = 'brand' | 'provider' | 'round' | 'wide' | 'offer';

export interface HomeSectionConfig {
  id:            string;
  title:         string;
  dataKey:       string;           // key in the home data object (providersData.*)
  cardStyle:     CardStyle;
  showWhen?:     (user: any, data: any) => boolean;
  viewAllRoute?: string;
  maxCollapsed?: number;
}

export const HOME_SECTIONS: HomeSectionConfig[] = [
  {
    id: 'your-providers',
    title: 'YOUR PROVIDERS',
    dataKey: 'yourProviders',
    cardStyle: 'brand',
    viewAllRoute: 'BookmarkedProviders',
    showWhen: (_u, data) => (data.yourProviders?.length ?? 0) > 0,
  },
  {
    id: 'recommended',
    title: 'RECOMMENDED FOR YOU',
    dataKey: 'recommended',
    cardStyle: 'brand',
    maxCollapsed: 7,
  },
  {
    id: 'artists-to-know',
    title: 'ARTISTS TO KNOW',
    // Directory listings with is_featured on (picked on live, 2026-12-21),
    // each card marked "Not on CERVICED yet" and opening its listing page.
    dataKey: 'artistsToKnow',
    cardStyle: 'round',
    showWhen: (_u, data) => (data.artistsToKnow?.length ?? 0) > 0,
  },
  {
    id: 'trending',
    title: 'TRENDING THIS WEEK',
    dataKey: 'trending',
    cardStyle: 'provider',
    showWhen: (_u, data) => (data.trending?.length ?? 0) > 0,
  },
  {
    id: 'home-area',
    title: 'EAST LONDON PROVIDERS / NORTH LONDON PROVIDERS / ... (the client\'s own area, plus the four London ones)',
    // Listings on the map inside the area the client is in (owner,
    // 2026-12-21); East, South, North and West London also show to everyone
    // (2026-12-22). Each is its own section in the mix, never two side by
    // side (features/home/homeMix.ts). See src/features/home/homeAreas.ts.
    dataKey: 'areaListings',
    cardStyle: 'round',
  },
  {
    id: 'new-providers',
    title: 'NEW ON CERVICED',
    dataKey: 'newProviders',
    cardStyle: 'brand',
    showWhen: (_u, data) => (data.newProviders?.length ?? 0) > 0,
  },
  {
    id: 'top-rated',
    title: 'TOP RATED',
    dataKey: 'topRated',
    // One card at a time, with dots under it (the mix, owner 2026-12-29).
    // See TopRatedPager in src/features/home/MixLists.tsx.
    cardStyle: 'wide',
    showWhen: (_u, data) => (data.topRated?.length ?? 0) > 0,
  },
  {
    id: 'male-services',
    title: 'MALE SERVICES',
    // maleProviders is providers with service_category === 'MALE' widened by
    // any provider with at least one service tagged services.audiences containing
    // 'men' — see HomeScreen.tsx's maleServiceProviderIds. Not gated here on
    // that widening directly since data.maleProviders already reflects it.
    //
    // showWhen doesn't decide whether the section renders: every client
    // sees it. It decides POSITION: true (a man, or a client who picked Men's
    // services) moves it up to second on Home (owner, 2026-12-30: "men
    // higher if the user is a man"); false leaves it in the owner's order.
    // See homeMix.ts and HomeScreen.tsx's maleSectionRelevant.
    dataKey: 'maleProviders',
    cardStyle: 'brand',
    showWhen: (user, data) => {
      if (!(data.maleProviders?.length)) return false;
      if (user?.gender === 'male') return true;
      return user?.service_interests?.includes('MALE') ?? false;
    },
  },
  {
    id: 'kids-services',
    title: 'KIDS SERVICES',
    // Every client sees it, in the same place in the owner's order
    // (2026-12-30): see homeMix.ts.
    dataKey: 'kidsProviders',
    cardStyle: 'brand',
  },
  {
    id: 'treatment-rows',
    title: 'FRONTALS & WIG INSTALLS / BRAIDS / NATURAL HAIR / LIP FILLERS / ACRYLICS / LASH EXTENSIONS / MICROBLADING',
    // One row per treatment: directory listings whose menu offers it, each
    // marked "Not on CERVICED yet" (owner's picks, 2026-12-21). See
    // HomeScreen.tsx's HOME_TREATMENT_ROWS; a row with nothing in it hides.
    dataKey: 'treatmentRows',
    cardStyle: 'round',
  },
  {
    id: 'recently-viewed',
    title: 'RECENTLY VIEWED',
    dataKey: 'recentlyViewed',
    cardStyle: 'round',
    showWhen: (_u, data) => (data.recentlyViewed?.length ?? 0) > 0,
  },
];
