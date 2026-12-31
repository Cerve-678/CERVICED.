/**
 * Developer-only: the shared provider page (src/features/providers/page/)
 * drawn in the browser with a sample provider, in any page style. Open
 * /_dev/page-styles?style=<key> in a development build. It exists to check
 * that the app's own page components render on the web unchanged, before the
 * real /@handle page is built on them. It is not reachable on the live site
 * (parseSitePath only allows it when __DEV__).
 */
import React, { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View, useWindowDimensions } from 'react-native';
import type { ViewInstance } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import ProfileHeroBackdrop, { BarePageFinish, finishDrawsOverPage, ProfileHeroFrontMotion, ProfileHeroPageMotion } from '../../features/providers/ProfileHeroBackdrop';
import { PAGE_STYLES, isPageStyleKey } from '../../constants/pageStyles';
import { DEFAULT_CUSTOM_CHOICES, parseCustomChoices, type CustomChoices } from '../../constants/customPageStyle';
import type { NameCase } from '../../constants/nameCase';
import { HERO_FINISHES, HERO_MOTIONS, encodeThemeKey, parseThemeKey, type HeroFinish, type HeroMotion } from '../../constants/providerThemes';
import { additionalInfoGroups, goodToKnowText, howToGetThere } from '../../features/providers/additionalInfo';
import { VeilBackdrop } from '../../features/providers/heroes/SheerHero';
import { VelvetCurtain } from '../../features/providers/heroes/VelvetHero';
import { SpotlightSatin } from '../../features/providers/heroes/SpotlightHero';
import { BarePageWash } from '../../features/providers/page/BarePageWash';
import { HazeBackdrop } from '../../features/providers/heroes/HazeHero';
import { ProviderPageHero } from '../../features/providers/page/ProviderPageHero';
import { ProviderPageServices } from '../../features/providers/page/ProviderPageServices';
import { ProviderPageSheet } from '../../features/providers/page/ProviderPageSheet';
import { useSheetTop } from '../../features/providers/page/useSheetTop';
import { buildProviderPagePalette } from '../../features/providers/page/providerPagePalette';
import { normalizeSectionOrder } from '../../features/providers/page/sectionOrder';
import { normalizeSectionTitles } from '../../features/providers/page/sectionTitles';
import { SAMPLE_OPENING_HOURS, SAMPLE_PHOTO_PICKS, SAMPLE_PORTRAIT, SAMPLE_REVIEWS, SAMPLE_WORK_PHOTOS, samplePageProvider, withServicePhotos } from './samplePageProvider';

/** The page is drawn at phone width, as the app draws it. */
const PAGE_WIDTH = 430;
const noop = () => {};

export function PageStylePreview({ styleKey }: { styleKey: string | null }) {
  const pageStyleKey = styleKey && isPageStyleKey(styleKey) ? styleKey : 'classic';
  // ?order=photos,reviews draws the sections in that order, as a provider's
  // own order from Branding → Layout would.
  // ?font=bungee and ?name=… try a Business Name Font and a business name.
  const params = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const orderParam = params?.get('order') ?? null;
  const fontParam = params?.get('font') ?? null;
  const nameParam = params?.get('name') ?? null;
  const topParam = params?.get('top') ?? null;
  // ?case=lower: the name lettering (upper, asWritten, lower) on style=custom.
  const caseParam = params?.get('case') ?? null;
  // ?custom=plain~prata~jura~t~blur~open~questions~plans~plain: every Custom pick, as saved.
  const customParam = params?.get('custom') ?? null;
  // ?motion=cat: a moving background, drawn in the layers the client profile draws it in.
  const motionParam = params?.get('motion') ?? null;
  // ?finish=wave: a hero finish, drawn in the layers the client profile draws it in.
  const finishParam = params?.get('finish') ?? null;
  // ?titles=services:The Menu|reviews:Kind Words: the provider's own section names.
  const titlesParam = params?.get('titles') ?? null;
  // ?bare=1: the page alone, without the row of styles above it (the
  // thumbnails page shows each style's page this way, in a frame).
  const bare = params?.get('bare') === '1';
  // ?photos=1: a photo of them, numbered work photos and picks for the spots.
  const photos = params?.get('photos') === '1';
  // ?topphotos=0: the provider switched photos off at the top (Branding → Your Photos).
  const topPhotosOff = params?.get('topphotos') === '0';
  const motionKey: HeroMotion | null = HERO_MOTIONS.some(m => m.key === motionParam) ? motionParam as HeroMotion : null;
  const finishKey: HeroFinish | null = HERO_FINISHES.some(f => f.key === finishParam) ? finishParam as HeroFinish : null;
  const provider = useMemo(() => {
    const plain = samplePageProvider(pageStyleKey);
    const sample = photos ? withServicePhotos(plain) : plain;
    const drawn = {
      ...sample,
      sectionOrder: normalizeSectionOrder(orderParam?.split(',') ?? null),
      sectionTitles: normalizeSectionTitles(titlesParam
        ? Object.fromEntries(titlesParam.split('|').map(pair => [pair.slice(0, pair.indexOf(':')), pair.slice(pair.indexOf(':') + 1)]))
        : null),
      ...(fontParam ? { brandFont: fontParam } : {}),
      // ?top=object on style=custom: Custom with that top.
      ...(pageStyleKey === 'custom' && (customParam || topParam)
        ? { profileTheme: encodeThemeKey('app', undefined, undefined, undefined, 'custom', undefined, customParam ? parseCustomChoices(customParam) : { ...DEFAULT_CUSTOM_CHOICES, top: topParam as CustomChoices['top'] }, undefined, undefined, undefined, caseParam as NameCase | null) }
        : {}),
      ...(nameParam ? { displayName: nameParam } : {}),
      ...(photos ? { portraitUrl: SAMPLE_PORTRAIT, pagePhotoPicks: SAMPLE_PHOTO_PICKS } : {}),
    };
    if (!topPhotosOff) return drawn;
    const t = parseThemeKey(drawn.profileTheme);
    return {
      ...drawn,
      profileTheme: encodeThemeKey(t.base ?? 'app', t.sheet, t.finish, t.shape, t.pageStyle, t.policyLook, t.custom, t.monogram, t.styleExtra, t.motion, t.nameCase, t.selfies, t.intro, t.reveal, false),
    };
  }, [pageStyleKey, orderParam, fontParam, nameParam, topParam, customParam, titlesParam, caseParam, photos, topPhotosOff]);
  const motion = motionKey ?? parseThemeKey(provider.profileTheme).motion;
  const finish = finishKey ?? parseThemeKey(provider.profileTheme).finish;
  const palette = useMemo(() => buildProviderPagePalette(provider), [provider]);
  const heroColours = provider.hasCustomGradient ? provider.gradient : [palette.baseTheme.hero, palette.baseTheme.bg];
  const { height } = useWindowDimensions();

  const [selectedServiceType, setSelectedServiceType] = useState(provider.serviceTypes[0] ?? '');
  const categoriesForType = provider.categoriesByType[selectedServiceType] ?? provider.categories;
  const categoryNames = Object.keys(categoriesForType);
  const [selectedCategory, setSelectedCategory] = useState(categoryNames[0] ?? '');
  const shownCategory = categoriesForType[selectedCategory] ? selectedCategory : categoryNames[0] ?? '';
  const [listWidth, setListWidth] = useState(0);
  const [sheetTop, onSheetTop] = useSheetTop();
  const [expanded, setExpanded] = useState<Set<string | number>>(new Set());

  const serviceCountsByType = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const [type, byCategory] of Object.entries(provider.categoriesByType)) {
      counts[type] = Object.values(byCategory).reduce((total, list) => total + list.length, 0);
    }
    return counts;
  }, [provider.categoriesByType]);

  const aboutCardRef = useRef<ViewInstance>(null);
  const policiesSectionRef = useRef<ViewInstance>(null);
  const servicesSectionRef = useRef<ViewInstance>(null);
  const reviewsSectionRef = useRef<ViewInstance>(null);
  const policyPagesRef = useRef<ViewInstance>(null);

  const renderServices = () => (
    <ProviderPageServices
      provider={provider}
      palette={palette}
      services={categoriesForType[shownCategory] ?? []}
      showAll={null}
      selectedServiceType={selectedServiceType}
      serviceCountsByType={serviceCountsByType}
      onSelectServiceType={setSelectedServiceType}
      categoryNames={categoryNames}
      selectedCategory={shownCategory}
      onSelectCategory={setSelectedCategory}
      listWidth={listWidth}
      onListWidth={setListWidth}
      expandedServiceIds={expanded}
      onToggleExpanded={(id) => setExpanded((prev) => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
      })}
      onOpenImages={noop}
      canBook
      takingBookings
      serviceFullyBooked={{}}
      serviceNearTermAvailability={{}}
      onBook={noop}
      selectMode={false}
      onToggleSelectMode={noop}
      selectedServiceIds={new Set()}
      addOnsBySelectedService={{}}
      onToggleServiceSelected={noop}
      onEditAddOns={noop}
      waitlistPlaces={{}}
      onOpenHeldPlace={noop}
      onOpenWaitlistPlace={noop}
      onJoinWaitlist={noop}
    />
  );

  return (
    <SafeAreaProvider>
      <View style={styles.root}>
        {bare ? null : <ScrollView horizontal style={styles.picker} contentContainerStyle={styles.pickerRow}>
          {PAGE_STYLES.map((style) => (
            <TouchableOpacity
              key={style.key}
              onPress={() => { window.location.search = `?style=${style.key}`; }}
              style={[styles.chip, style.key === pageStyleKey && styles.chipOn]}
              activeOpacity={0.7}
            >
              <Text style={[styles.chipText, style.key === pageStyleKey && styles.chipTextOn]}>{style.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>}
        <View style={[styles.page, { height: bare ? height : height - 52 }]}>
          <ProfileHeroBackdrop
            colors={heroColours}
            finish={finish}
            motion={motion}
            frontMotionDrawnSeparately
            barePage={!!palette.pageStyle.barePage}
            topHidesMotion={!!palette.pageStyle.topHidesMotion}
            ground={sheetTop}
            contentArea={palette.baseTheme.bg}
            style={StyleSheet.absoluteFill}
          />
          {palette.veilTheme ? <VeilBackdrop style={StyleSheet.absoluteFill} /> : null}
          {palette.pageStyle.hazePage ? (
            <HazeBackdrop uri={provider.backgroundImage} colour={palette.OP.bg} accent={palette.adaptiveAccentColor} />
          ) : palette.pageStyle.barePage ? (
            !provider.backgroundImage && finishDrawsOverPage(finish, palette.pageStyle)
              ? <BarePageFinish colors={heroColours} finish={finish} pageColour={palette.OP.bg} ground={sheetTop} />
              : <BarePageWash colour={palette.OP.bg} overPhoto={!!provider.backgroundImage && palette.pageStyle.key !== 'serenade'} />
          ) : null}
          {palette.pageStyle.curtainPage ? <VelvetCurtain heroColour={palette.pageStyle.barePage ? palette.OP.bg : provider.hasCustomGradient ? provider.gradient[0] ?? palette.baseTheme.hero : palette.baseTheme.hero} /> : null}
          {palette.pageStyle.satinPage ? <SpotlightSatin colour={palette.OP.bg} /> : null}
          <ScrollView style={styles.flex}>
            <ProfileHeroPageMotion colors={heroColours} contentArea={palette.baseTheme.bg} motion={motion} ground={sheetTop} barePage={!!palette.pageStyle.barePage} pageColour={palette.OP.bg} />
            <ProviderPageHero
              provider={provider}
              palette={palette}
              heroPhotoUris={[]}
              heroPhotoFrames={{}}
              isLinkOnly={false}
              recommendHeart={null}
              bell={{ enabled: false, loading: false, canSave: false }}
              aboutCardRef={aboutCardRef}
              onOpenHeroPhoto={noop}
              onOpenLogo={noop}
              onBookNow={noop}
              onToggleBell={noop}
              onAboutCollapse={noop}
              onGetInTouch={noop}
              onOpenLinkOnlyBooking={noop}
              onRecordStat={noop}
            />
            <ProfileHeroFrontMotion topHidesMotion={!!palette.pageStyle.topHidesMotion} colors={heroColours} contentArea={palette.baseTheme.bg} motion={motion} ground={sheetTop} pageColour={palette.pageStyle.barePage ? palette.OP.bg : undefined} />
            <ProviderPageSheet
              onTopMeasured={onSheetTop}
              provider={provider}
              palette={palette}
              isLinkOnly={false}
              takingBookings
              closureReason={null}
              minHeight={height}
              renderServices={renderServices}
              additionalInfo={{
                groups: additionalInfoGroups(provider, palette.pageStyle),
                goodToKnow: goodToKnowText(provider),
                directions: howToGetThere(provider),
              }}
              contactDetails={{
                location: provider.location,
                locationMapUrl: null,
                phone: '',
                whatsapp: '',
                email: '',
                instagram: provider.instagram,
                website: '',
                tiktok: provider.tiktok,
              }}
              reviews={SAMPLE_REVIEWS}
              reviewsLoading={false}
              openingHours={SAMPLE_OPENING_HOURS}
              openingHoursLoading={false}
              workPortfolio={photos ? SAMPLE_WORK_PHOTOS : []}
              venuePortfolio={[]}
              portfolioLoading={false}
              policyPages={[]}
              policyEdges={{}}
              jumpTargets={[]}
              aboutCardRef={aboutCardRef}
              policiesSectionRef={policiesSectionRef}
              servicesSectionRef={servicesSectionRef}
              reviewsSectionRef={reviewsSectionRef}
              policyPagesRef={policyPagesRef}
              onScrollToSection={noop}
              onAboutCollapse={noop}
              onOpenPolicyStory={noop}
              onOpenPolicyImage={noop}
              onOpenReviews={noop}
              onContactLink={noop}
              onPublicContactLink={noop}
              onGetInTouch={noop}
              onOpenImage={noop}
            />
          </ScrollView>
        </View>
      </View>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: '#E9E4DE', alignItems: 'center' },
  picker: { flexGrow: 0, alignSelf: 'stretch', backgroundColor: '#FFFFFF' },
  pickerRow: { paddingHorizontal: 12, paddingVertical: 10, gap: 6 },
  chip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#F1ECE6' },
  chipOn: { backgroundColor: '#4A2C1E' },
  chipText: { fontSize: 13, color: '#4A2C1E' },
  chipTextOn: { color: '#FFFFFF' },
  page: { width: '100%', maxWidth: PAGE_WIDTH, overflow: 'hidden' },
  flex: { flex: 1 },
});
