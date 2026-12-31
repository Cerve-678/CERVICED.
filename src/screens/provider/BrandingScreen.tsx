import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Modal,
  TextInput,
  Dimensions,
} from 'react-native';
import type { ScrollViewInstance, ViewInstance } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { CoachMarkTour, type CoachMarkStep } from '../../components/CoachMarkTour';
import { BRANDING_TOUR_STEPS, type BrandingTourKey } from '../../features/providers/brandingTour';
import { resolveTourForUser, recordTourSeen } from '../../services/tourService';
import { TOUR_KEYS } from '../../utils/coachMarkTours';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { SafeAreaView } from '../../components/SafeArea';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ProfileStylePreview, type PreviewContent, type PreviewDetails } from '../../features/providers/ProfileStylePreview';
import { AvailabilityService, type WeeklyOpeningHoursDay } from '../../services/AvailabilityService';
import { heroLabelsFrom, previewContentFrom, previewDetailsFrom } from '../../features/providers/previewContent';
import { policyImageEdges, policyImageUrls, type PolicyImageEdge } from '../../features/providers/policyImages';
import type { LogoFraming } from '../../types/database';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  isDarkColor,
  PROVIDER_THEMES,
  DEFAULT_PROVIDER_THEME,
  SHEET_BG,
  encodeCustomTheme,
  decodeCustomTheme,
  encodeThemeKey,
  parseThemeKey,
  resolveProviderTheme,
  DEFAULT_HERO_FINISH,
  heroFinishAfterBackgroundChange,
  HERO_MOTIONS,
  DEFAULT_HERO_MOTION,
  LINK_ONLY_HERO_MOTIONS,
  type HeroMotion,
  HERO_FINISHES,
  LINK_ONLY_HERO_FINISHES,
  LINK_ONLY_THEMES,
  type HeroFinish,
  type CardShape,
  CARD_SHAPES,
  DEFAULT_CARD_SHAPE,
  BACKGROUND_PHOTO_BLUR_RADIUS,
} from '../../constants/providerThemes';
import { NAME_CASES, type NameCase } from '../../constants/nameCase';
import ProviderThemePicker, { type ThemeSelection } from '../../features/providers/ProviderThemePicker';
import ProfileHeroBackdrop, { finishShowsOnStyle } from '../../features/providers/ProfileHeroBackdrop';
import ProviderFontPicker from '../../features/providers/ProviderFontPicker';
import PageStylePicker from '../../features/providers/PageStylePicker';
import { BrandingPreviewFrame } from '../../features/providers/BrandingPreviewFrame';
import { Lookbook } from '../../features/providers/lookbook/Lookbook';
import { READY_BACKGROUNDS, type ReadyBackground } from '../../features/providers/readyBackgrounds';
import { LOOKBOOK_SAMPLE } from '../../features/providers/lookbook/lookbookSamples';
import { Asset } from 'expo-asset';
import { lookColourPick, madeOwnColours, type LookbookLook } from '../../features/providers/lookbook/lookbookVariations';
import {
  DEFAULT_PAGE_STYLE,
  DEFAULT_POLICY_PICTURE_LOOK,
  brandFontOnStyleSwitch,
  coloursOnStyleSwitch,
  type StyleColourPick,
  getPageStyle,
  cleanMonogramLetters,
  takesMonogramLetters,
  MONOGRAM_MAX_LETTERS,
  heroPhotoPickLimit,
  policyPicturePlacement,
  POLICY_PICTURE_LOOKS,
  type PageStyleKey,
  type PolicyPictureLook,
} from '../../constants/pageStyles';
import { DEFAULT_PROVIDER_FONT, LINK_ONLY_FONTS, resolveProviderFontFamily, resolveProviderFontScale } from '../../constants/providerFonts';
import { heroLettersInBrandFont } from '../../features/providers/ProfileHero';
import { getCachedProviderData, uploadToStorage, patchCachedProviderBranding } from '../../services/providerRegistrationService';
import { normalizeSectionOrder, resolveBlockOrder, type PageBlockKey } from '../../features/providers/page/sectionOrder';
import { normalizeSectionTitles, type SectionTitles } from '../../features/providers/page/sectionTitles';
import { normalizePagePhotoPicks, pagePhotoSpots, withSpotPicks, type PagePhotoPicks, type PagePhotoSpot } from '../../features/providers/page/pagePhotoPicks';
import { customPartPlace, movedBlock, pickedSpotPlace, policyLookPlace, renamedBlock, type PreviewJump, type PreviewPlace } from '../../features/providers/page/previewJump';
import { useJumpOnChange } from '../../features/providers/page/useJumpOnChange';
import { SectionOrderCard } from '../../features/providers/SectionOrderCard';
import { addPortfolioItem, deletePortfolioItem, getMyProviderBranding, getProviderPortfolio, mergeProviderAutomationSettings, setHeroPhotoFrames, setHeroPortfolioPhotos, removePortfolioStorageObject, setPortfolioItemsInPortfolio, updateProviderBranding } from '../../services/databaseService';
import type { DbPortfolioItem, HeroPhotoFrame } from '../../types/database';
import { HeroPhotoPicker } from '../../features/providers/HeroPhotoPicker';
import { HeroPhotoAdjustRow } from '../../features/providers/HeroPhotoAdjust';
import { heroPhotoFramesOf } from '../../features/providers/HeroPhoto';
import { CustomPageMaker, CustomTapPanel } from '../../features/providers/CustomPageMaker';
import { withPart, type CustomPartKey } from '../../constants/customPageStyle';
import { DEFAULT_CUSTOM_CHOICES, type CustomChoices } from '../../constants/customPageStyle';
import { HERO_PHOTO_LIMIT, heroPhotos, markHeroPicks, savedHeroPicks } from '../../features/providers/heroPhotos';
import { toUserMessage } from '../../utils/userFacingError';
import { FullCervicedLockedSheet } from '../../features/providers/FullCervicedLockedSheet';
import { ImageCropModal } from '../../components/ImageCropModal';
import { coloursFromPhoto } from '../../features/provider-registration/photoColours';
import { logger } from '../../utils/logger';
import {
  DEFAULT_PAGE_INTRO, DEFAULT_PAGE_REVEAL, PAGE_INTROS, PAGE_REVEALS, flipThroughPhotos, nameWindowScreen,
  type PageIntro, type PageReveal,
} from '../../constants/pageMotion';
import { PageIntroOverlay } from '../../features/providers/page/motion/PageIntroOverlay';
import { sheetInk } from '../../features/providers/ProfilePageStyle';
import type { TranslationKey } from '../../i18n/types';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';
import { withScriptRoom } from '../../features/providers/heroes/scriptRoom';
import { glazeCutout } from '../../features/providers/heroes/GlazeHero';

const LIGHT = {
  bg: '#F5F1EC', surface: '#EDE8E2', card: '#FFFFFF',
  accent: '#5C4033', text: '#000000', sub: '#7E6667',
  border: 'rgba(126,102,103,0.14)', sep: 'rgba(126,102,103,0.08)',
};
const DARK = {
  bg: '#1A1815', surface: '#201D1A', card: '#252220',
  accent: '#AF9197', text: '#F0ECE7', sub: '#7E6667',
  border: 'rgba(126,102,103,0.18)', sep: 'rgba(126,102,103,0.10)',
};

// Branding is split into parts, so a provider sees one group of related
// settings at a time instead of every section in one long page. Custom is
// where they make a plain page of their own (features/providers/CustomPageMaker).
type BrandingPart = 'colours' | 'layout' | 'name' | 'custom';

/** What Get ideas → Use this look replaces, so Undo can put it back. */
interface LookSnapshot {
  themeChoice: string;
  customBackdrop: string;
  customCard: string;
  customAccent: string;
  sheetColor: string;
  heroFinish: HeroFinish;
  pageStyle: PageStyleKey;
  brandFont: string;
  nameCase: NameCase | null;
  heroMotion: HeroMotion;
  sectionOrder: PageBlockKey[] | null;
  backgroundImage: string | null;
  topPhotos: boolean;
}
const BRANDING_PARTS: { key: BrandingPart; label: string }[] = [
  // Owner, 2026-12-02: Colours before Layout, and Branding opens on it.
  { key: 'colours', get label() { return tr('providerProfile.ui.colours'); } },
  { key: 'layout', get label() { return tr('providerProfile.ui.layout'); } },
  { key: 'name', get label() { return tr('providerProfile.ui.name'); } },
  { key: 'custom', get label() { return tr('providerProfile.themePicker.custom'); } },
];

// Background gradients are derived from the Colour Theme's backdrop colour
// (saved as [backdrop, sheetColor]) — there is no separate gradient picker.
// All colour-set options and swatches live in features/providers/ProviderThemePicker.

async function uploadBackgroundImage(
  userId: string,
  localUri: string
): Promise<string> {
  const ext = localUri.split('.').pop()?.toLowerCase() ?? 'jpg';
  const storagePath = `${userId}/background.${ext}`;
  // fetch(localUri).blob() is unreliable for file:// URIs in React Native
  // ("Network request failed") — uploadToStorage reads via expo-file-system
  // and uploads as bytes instead, same as the provider logo upload.
  const url = await uploadToStorage('provider-backgrounds', storagePath, localUri);
  // The storage path is deterministic (one background.<ext> per provider,
  // upserted in place), so a new photo lands at the SAME public URL as the old
  // one. expo-image and the CDN both cache by URL, so clients would keep
  // showing the previous photo. Append a version query so each save produces a
  // distinct URL that forces a refetch — Supabase ignores unknown query params
  // when serving the object but caches by the full URL.
  return `${url}?v=${Date.now()}`;
}

export default function BrandingScreen({ navigation }: any) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { isDarkMode } = useTheme();
  const { user, myBookingMode } = useAuth();
  const P = isDarkMode ? DARK : LIGHT;
  // Link-only pros get a smaller set; the rest shows locked (see
  // LINK_ONLY_THEMES).
  const limited = myBookingMode === 'external';

  const [loading, setLoading]       = useState(true);
  const [saving, setSaving]         = useState(false);
  const [userId, setUserId]         = useState<string | null>(null);
  const [providerId, setProviderId] = useState<string | null>(null);

  const [gradient, setGradient]           = useState<[string, string, ...string[]]>(['#EDE8E2', '#C4A8AE', (isDarkMode ? '#AF9197' : '#5C4033')]);
  const [accentColor, setAccentColor]     = useState((isDarkMode ? '#AF9197' : '#5C4033'));
  // Colour theme — preset key, or 'custom' with the three colours below
  const [themeChoice, setThemeChoice]         = useState<string>(DEFAULT_PROVIDER_THEME);
  const [customBackdrop, setCustomBackdrop]   = useState('#E3C7CF');
  const [customCard, setCustomCard]           = useState('#F9E9EE');
  const [customAccent, setCustomAccent]       = useState('#D98BA6');
  const [sheetColor, setSheetColor]           = useState(SHEET_BG);
  const [heroFinish, setHeroFinish]           = useState<HeroFinish>(DEFAULT_HERO_FINISH);
  const [heroMotion, setHeroMotion]           = useState<HeroMotion>(DEFAULT_HERO_MOTION);
  // Where the preview card's words end, across, for the cartoons' stage.
  const [previewWordsRight, setPreviewWordsRight] = useState<number | undefined>(undefined);
  // True once the provider has chosen a finish (or saved one other than the
  // default), so picking another background no longer switches it to Sheen.
  const finishPickedRef = useRef(false);
  const finishRailRef = useRef<ScrollViewInstance>(null);
  const finishRailScrolledRef = useRef(false);
  const [cardShape, setCardShape]             = useState<CardShape>(DEFAULT_CARD_SHAPE);
  const [pageStyle, setPageStyle]             = useState<PageStyleKey>(DEFAULT_PAGE_STYLE);
  const [policyLook, setPolicyLook]           = useState<PolicyPictureLook>(DEFAULT_POLICY_PICTURE_LOOK);
  // Branding → Custom's picks; they only show while the page style is Custom.
  const [customChoices, setCustomChoices]     = useState<CustomChoices>(DEFAULT_CUSTOM_CHOICES);
  // Monogram's letters (Name tab); '' takes the initials of their name.
  const [monogramLetters, setMonogramLetters] = useState('');
  // The name's lettering (Name tab): AA, Ab or aa; null keeps the style's own.
  const [nameCase, setNameCase]               = useState<NameCase | null>(null);
  // Each style's own on/off extra (Typeset's script titles), kept per style:
  // trying another style and coming back keeps the choice, and one style's
  // choice never switches another's on.
  const [extras, setExtras]                 = useState<Partial<Record<PageStyleKey, boolean>>>({});
  const styleExtra = !!extras[pageStyle];
  const setStyleExtra = useCallback((on: boolean) => setExtras(prev => ({ ...prev, [pageStyle]: on })), [pageStyle]);
  // The selfie sign-off at the foot of the page, on any style (owner,
  // 2026-12-08: "add selfie stuff to all layouts"). It stays as it is when
  // the provider changes style.
  const [selfies, setSelfies]               = useState(false);
  // Your Photos: the style's top with their photos (the default) or without
  // (owner, 2026-12-30). One setting for every style, like the picks.
  const [topPhotos, setTopPhotos]           = useState(true);
  const [blurBackground, setBlurBackground] = useState(false);
  // Branding → Layout: the intro the page opens with and how the rest of it
  // arrives (owner's picks, 2026-12-09). Both start off. introPlaying is the
  // "Watch it" replay over the full-screen preview.
  const [pageIntro, setPageIntro]           = useState<PageIntro>(DEFAULT_PAGE_INTRO);
  const [pageReveal, setPageReveal]         = useState<PageReveal>(DEFAULT_PAGE_REVEAL);
  const [introPlaying, setIntroPlaying]     = useState(false);
  // Branding → Layout: the provider's own order of their page sections. Null
  // follows the page style; it's kept when they change style.
  const [sectionOrder, setSectionOrder]     = useState<PageBlockKey[] | null>(null);
  // Branding → Layout: the provider's own names for their sections (✎ on each row).
  const [ownSectionNames, setOwnSectionNames] = useState<SectionTitles | null>(null);
  // Preview → Options: the photos picked for the spots below the top.
  const [pagePhotoPicks, setPagePhotoPicks] = useState<PagePhotoPicks | null>(null);
  // While a section row is carried, the screen holds still under the finger.
  const [sectionDragging, setSectionDragging] = useState(false);
  // A link-only page has no Reviews and shows Specialities for its prices.
  const [isLinkOnly, setIsLinkOnly]         = useState(false);
  // What the full preview needs that Branding doesn't edit: the name, the
  // logo's framing and the line under the name. From the saved profile cache.
  const [previewOpen, setPreviewOpen]         = useState(false);
  // Get ideas: the lookbook of example pages, and the look last taken from it
  // with what it replaced, so Undo puts their own back before they save.
  const [lookbookOpen, setLookbookOpen]       = useState(false);
  const [triedLook, setTriedLook]             = useState<{ name: string; before: LookSnapshot } | null>(null);
  // Custom's Tap Your Page: the full preview with each part tappable, and
  // the part they're changing (null is the usual preview).
  const [tapPart, setTapPart]                 = useState<CustomPartKey | null>(null);
  const [profileName, setProfileName]         = useState('Your Business');
  const [logoFraming, setLogoFraming]         = useState<LogoFraming | null>(null);
  const [metaLabels, setMetaLabels]           = useState<string[]>([]);
  const [pillLabels, setPillLabels]           = useState<string[]>([]);
  const [heroKicker, setHeroKicker]           = useState('');
  const [heroLocation, setHeroLocation]       = useState('');
  const [backgroundImage, setBackgroundImage] = useState<string | null>(null);
  // Which of our ready-made backgrounds they picked, if the one behind their
  // page is one of ours; only for showing it picked in the row.
  const [readyBackgroundKey, setReadyBackgroundKey] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage]   = useState(false);
  // Branding → A photo of you (providers.portrait_url), beside their About.
  const [portraitUrl, setPortraitUrl]         = useState<string | null>(null);
  const [uploadingPortrait, setUploadingPortrait] = useState(false);
  // Branding → A cut-out of you (providers.cutout_url), Glaze's top.
  const [cutoutUrl, setCutoutUrl]             = useState<string | null>(null);
  const [uploadingCutout, setUploadingCutout] = useState(false);
  const [brandFont, setBrandFont]             = useState<string>(DEFAULT_PROVIDER_FONT);
  const [lockedOpen, setLockedOpen]           = useState(false);
  const [imageToCrop, setImageToCrop]         = useState<string | null>(null);
  // Custom → "From your photos": colours found in the logo and background
  // photo, plus any photo chosen just for its colours.
  const [logoUrl, setLogoUrl]                 = useState<string | null>(null);
  const [photoColours, setPhotoColours]       = useState<string[]>([]);
  const [photoColoursLoading, setPhotoColoursLoading] = useState(false);
  const photoColoursFor = useRef<string | null>(null);
  // The colour square and hue bar take a vertical drag, so the page stops
  // scrolling while a finger is on them.
  const [colourDragging, setColourDragging]   = useState(false);
  // Branding → Your Photos (Hush): their work photos and the ones picked for
  // its hero, saved with everything else.
  const [portfolioItems, setPortfolioItems]   = useState<DbPortfolioItem[]>([]);
  const [portfolioLoadState, setPortfolioLoadState] = useState<'loading' | 'ready' | 'error'>('loading');
  // Their About and categories, so Preview reads like their page (services stay outlines).
  const [previewContent, setPreviewContent]   = useState<PreviewContent | undefined>(undefined);
  const [previewDetails, setPreviewDetails]   = useState<PreviewDetails | undefined>(undefined);
  const [previewHours, setPreviewHours]       = useState<WeeklyOpeningHoursDay[] | null>(null);
  const [previewPolicyPages, setPreviewPolicyPages] = useState<string[]>([]);
  const [previewPolicyEdges, setPreviewPolicyEdges] = useState<Record<string, PolicyImageEdge>>({});
  const [previewRating, setPreviewRating] = useState<string | undefined>(undefined);
  const [heroPicked, setHeroPicked]             = useState<string[]>([]);
  const savedHeroPicked = useRef<string[]>([]);
  // How each hero photo is framed, by portfolio item id (null = centred).
  const [heroFrames, setHeroFrames]             = useState<Record<string, HeroPhotoFrame | null>>({});
  const savedHeroFrames = useRef<Record<string, HeroPhotoFrame | null>>({});
  // Photos for the top that aren't in their portfolio (in_portfolio = false),
  // and the ones added from their phone on this visit (owner, 2026-12-20).
  const [topOnlyItems, setTopOnlyItems]       = useState<DbPortfolioItem[]>([]);
  const [addedItems, setAddedItems]           = useState<DbPortfolioItem[]>([]);
  const [addingTopPhoto, setAddingTopPhoto]   = useState(false);
  // "Also show it in my portfolio", by id, for those photos only: ticked to
  // start with, and an untick stays an untick. Saved with everything else.
  const [inPortfolio, setInPortfolio]         = useState<Record<string, boolean>>({});
  const savedInPortfolio = useRef<Record<string, boolean>>({});
  const [part, setPart]                       = useState<BrandingPart>('colours');

  useEffect(() => {
    let active = true;
    // Show the last saved appearance immediately. The authoritative branding
    // row still refreshes below, but opening this editor should not be held up
    // by an auth lookup plus a provider query.
    if (user?.id) {
      void getCachedProviderData(user.id).then(cached => {
        if (!cached || !active) return;
        setUserId(user.id);
        setGradient(cached.gradient);
        setAccentColor(cached.accentColor);
        setBackgroundImage(cached.backgroundImage);
        setLogoUrl(cached.logo);
        setBrandFont((cached as { brandFont?: string }).brandFont ?? DEFAULT_PROVIDER_FONT);
        if (cached.providerName?.trim()) setProfileName(cached.providerName.trim());
        setLogoFraming(cached.logoFraming ?? null);
        {
          // The same line the profile prints under the name (and Cover's pills).
          const labels = heroLabelsFrom(cached);
          setMetaLabels(labels.metaLabels);
          setPillLabels(labels.pillLabels);
          setHeroKicker(labels.kicker);
          setHeroLocation(labels.location);
        }
        // Their own words, categories, policy pictures and rating for the preview.
        setPreviewContent(previewContentFrom(cached));
        setPreviewDetails(previewDetailsFrom(cached, { linkOnly: cached.bookingMode === 'external' && !!cached.externalBookingUrl?.trim() }));
        setPreviewPolicyPages(policyImageUrls(cached.bookingPolicies));
        setPreviewPolicyEdges(policyImageEdges(cached.bookingPolicies));
        setPreviewRating(String(Number(cached.rating) || 0));
        const { base, sheet, finish, shape, pageStyle: cachedPageStyle, policyLook: cachedPolicyLook, custom: cachedCustom, monogram: cachedMonogram, styleExtra: cachedStyleExtra, motion: cachedMotion, nameCase: cachedNameCase, selfies: cachedSelfies, intro: cachedIntro, reveal: cachedReveal, topPhotos: cachedTopPhotos, blurBackground: cachedBlurBackground } = parseThemeKey(cached.profileTheme);
        setCardShape(shape);
        setPageStyle(cachedPageStyle);
        setPolicyLook(cachedPolicyLook);
        setCustomChoices(cachedCustom);
        setMonogramLetters(cachedMonogram);
        setExtras(cachedStyleExtra ? { [cachedPageStyle]: true } : {});
        setNameCase(cachedNameCase);
        setSelfies(cachedSelfies);
        setTopPhotos(cachedTopPhotos);
        setBlurBackground(cachedBlurBackground);
        setPageIntro(cachedIntro);
        setPageReveal(cachedReveal);
        setSectionOrder(cached.sectionOrder ?? null);
        setOwnSectionNames(cached.sectionTitles ?? null);
        setIsLinkOnly(cached.bookingMode === 'external' && !!cached.externalBookingUrl?.trim());
        setSheetColor(sheet);
        setHeroFinish(finish);
        setHeroMotion(cachedMotion);
        finishPickedRef.current = finish !== DEFAULT_HERO_FINISH;
        const custom = decodeCustomTheme(base);
        if (custom) {
          setThemeChoice('custom');
          setCustomBackdrop(custom.backdrop);
          setCustomCard(custom.card);
          setCustomAccent(custom.accent);
        } else if (base) setThemeChoice(base);
        setLoading(false);
      }).catch(() => {});
    }
    (async () => {
      try {
        const data = await getMyProviderBranding(user?.id);

        if (data) {
          setUserId(data.userId);
          setProviderId(data.id);
          if (data.gradient && data.gradient.length >= 2) {
            setGradient(data.gradient as [string, string, ...string[]]);
          }
          if (data.accent_color) setAccentColor(data.accent_color);
          if (data.background_image_url) setBackgroundImage(data.background_image_url);
          if (data.logo_url) setLogoUrl(data.logo_url);
          setPortraitUrl(data.portrait_url ?? null);
          setCutoutUrl(data.cutout_url ?? null);
          if (data.brand_font) setBrandFont(data.brand_font);
          const { base, sheet, finish, shape, pageStyle: savedPageStyle, policyLook: savedPolicyLook, custom: savedCustom, monogram: savedMonogram, styleExtra: savedStyleExtra, motion: savedMotion, nameCase: savedNameCase, selfies: savedSelfies, intro: savedIntro, reveal: savedReveal, topPhotos: savedTopPhotos, blurBackground: savedBlurBackground } = parseThemeKey(data.profile_theme);
          setCardShape(shape);
          setPageStyle(savedPageStyle);
          setPolicyLook(savedPolicyLook);
          setCustomChoices(savedCustom);
          setMonogramLetters(savedMonogram);
          setExtras(savedStyleExtra ? { [savedPageStyle]: true } : {});
          setNameCase(savedNameCase);
          setSelfies(savedSelfies);
          setTopPhotos(savedTopPhotos);
          setBlurBackground(savedBlurBackground);
          setPageIntro(savedIntro);
          setPageReveal(savedReveal);
          setSectionOrder(normalizeSectionOrder(data.section_order));
          setOwnSectionNames(normalizeSectionTitles(data.section_titles));
          setPagePhotoPicks(normalizePagePhotoPicks(data.page_photo_picks));
          setSheetColor(sheet);
          setHeroFinish(finish);
          setHeroMotion(savedMotion);
          finishPickedRef.current = finish !== DEFAULT_HERO_FINISH;
          const custom = decodeCustomTheme(base);
          if (custom) {
            setThemeChoice('custom');
            setCustomBackdrop(custom.backdrop);
            setCustomCard(custom.card);
            setCustomAccent(custom.accent);
          } else if (base) {
            setThemeChoice(base);
          }
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [user?.id]);

  const pickImage = useCallback(async () => {
    if (!userId) { Alert.alert(tr('providerProfile.branding.notSignedIn')); return; }
    // Avoid asking the native permission service again once access is already
    // granted. That extra hop delayed the picker even for returning providers.
    let permission = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!permission.granted) permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(tr('providerProfile.portfolio.permissionTitle'), tr('providerProfile.branding.permissionBody'));
      return;
    }
    // No allowsEditing: iOS's editor ignores `aspect` and only crops to a
    // square, which cut most of a portrait photo away. ImageCropModal starts
    // on the whole photo instead, so leaving it alone keeps the full image.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });
    if (result.canceled || !result.assets[0]) return;
    setReadyBackgroundKey(null);
    setImageToCrop(result.assets[0].uri);
  }, [userId]);

  // Read colours out of the logo and background photo the first time Custom
  // is open, and again only if either photo changes. Nothing is fetched for a
  // provider who never opens Custom.
  useEffect(() => {
    if (themeChoice !== 'custom' || limited) return;
    const sources = [logoUrl, backgroundImage].filter((u): u is string => !!u);
    const key = sources.join('|');
    if (sources.length === 0 || photoColoursFor.current === key) return;
    photoColoursFor.current = key;
    let active = true;
    setPhotoColoursLoading(true);
    void Promise.allSettled(sources.map(uri => coloursFromPhoto(uri, 5))).then(results => {
      if (!active) return;
      const found: string[] = [];
      for (const result of results) {
        if (result.status === 'fulfilled') found.push(...result.value);
        else logger.warn('[Branding] could not read colours from a photo:', result.reason);
      }
      setPhotoColours([...new Set(found)].slice(0, 8));
      setPhotoColoursLoading(false);
    });
    return () => { active = false; };
  }, [themeChoice, limited, logoUrl, backgroundImage]);

  // Any photo from the library, used only for its colours (nothing uploads).
  const chooseColourPhoto = useCallback(async () => {
    let permission = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!permission.granted) permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(tr('providerProfile.portfolio.permissionTitle'), tr('providerProfile.ui.allowAccessToYourPhotoLibrary'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.5 });
    if (result.canceled || !result.assets[0]) return;
    setPhotoColoursLoading(true);
    try {
      const found = await coloursFromPhoto(result.assets[0].uri, 6);
      // The chosen photo's colours lead; the logo/background ones follow.
      setPhotoColours(existing => [...new Set([...found, ...existing])].slice(0, 10));
    } catch (e) {
      logger.warn('[Branding] could not read colours from the chosen photo:', e);
      Alert.alert(tr('providerProfile.ui.couldnTReadThatPhoto'), tr('providerProfile.ui.tryADifferentPhotoOrPick'));
    } finally {
      setPhotoColoursLoading(false);
    }
  }, []);

  const handleImageCropped = useCallback(async (localUri: string) => {
    setImageToCrop(null);
    if (!userId) return;
    const previousImage = backgroundImage;
    // The provider chose this image already; show it now, rather than making
    // the preview wait for the storage upload to finish.
    setBackgroundImage(localUri);
    setUploadingImage(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const url = await uploadBackgroundImage(userId, localUri);
      setBackgroundImage(url);
    } catch (e: any) {
      setBackgroundImage(previousImage);
      Alert.alert(tr('providerProfile.portfolio.uploadFailedTitle'), toUserMessage(e, 'Could not upload that image. Please try again.', 'BrandingScreen.upload'));
    } finally {
      setUploadingImage(false);
    }
  }, [userId, backgroundImage]);

  // A photo of you: picked square from the library, uploaded straight away
  // to their own folder (like the logo), saved with the rest on Save.
  const choosePortrait = useCallback(async () => {
    if (!userId) return;
    let permission = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!permission.granted) permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(tr('providerProfile.portfolio.permissionTitle'), tr('providerProfile.ui.allowAccessToYourPhotoLibrary'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 0.8 });
    if (result.canceled || !result.assets[0]) return;
    const previous = portraitUrl;
    const localUri = result.assets[0].uri;
    setPortraitUrl(localUri);
    setUploadingPortrait(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      setPortraitUrl(await uploadToStorage('provider-logos', `${userId}/portrait-${Date.now()}.jpg`, localUri));
    } catch (e: any) {
      setPortraitUrl(previous);
      Alert.alert(tr('providerProfile.portfolio.uploadFailedTitle'), toUserMessage(e, 'Could not upload that photo. Please try again.', 'BrandingScreen.portrait'));
    } finally {
      setUploadingPortrait(false);
    }
  }, [userId, portraitUrl]);

  const removePortrait = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setPortraitUrl(null);
  }, []);

  // A cut-out of you (Glaze): picked whole and in its own format, since
  // cropping or converting here would flatten its see-through parts, then
  // uploaded keeping its PNG.
  const chooseCutout = useCallback(async () => {
    if (!userId) return;
    let permission = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!permission.granted) permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(tr('providerProfile.portfolio.permissionTitle'), tr('providerProfile.ui.allowAccessToYourPhotoLibrary'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: false,
      quality: 1,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
    if (result.canceled || !result.assets[0]) return;
    const previous = cutoutUrl;
    setUploadingCutout(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    try {
      const uploaded = await uploadToStorage('provider-logos', `${userId}/cutout-${Date.now()}.png`, result.assets[0].uri, 'cutout');
      if (!glazeCutout(uploaded)) {
        // No see-through parts, so it uploaded as an ordinary photo: say so
        // rather than standing a rectangle in front of their name.
        setCutoutUrl(previous);
        Alert.alert('That photo isn\'t a cut-out', 'It still has its background. In Photos, press and hold yourself until you lift out, tap Share, then Save Image, and add that one.');
        return;
      }
      setCutoutUrl(uploaded);
    } catch (e: any) {
      setCutoutUrl(previous);
      Alert.alert(tr('providerProfile.portfolio.uploadFailedTitle'), toUserMessage(e, 'Could not upload that photo. Please try again.', 'BrandingScreen.cutout'));
    } finally {
      setUploadingCutout(false);
    }
  }, [userId, cutoutUrl]);

  const removeCutout = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setCutoutUrl(null);
  }, []);

  const removeImage = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setBackgroundImage(null);
    setReadyBackgroundKey(null);
  }, []);

  // One of our ready-made backgrounds: uploaded as their own background
  // photo, the same as one chosen from their phone, so the page, the
  // website and older builds all draw it the same way.
  const chooseReadyBackground = useCallback(async (background: ReadyBackground) => {
    try {
      const asset = Asset.fromModule(background.source as number);
      await asset.downloadAsync();
      if (!asset.localUri) throw new Error(`No local file for ready background ${background.key}`);
      setReadyBackgroundKey(background.key);
      await handleImageCropped(asset.localUri);
    } catch (e) {
      logger.error('[Branding] ready background failed:', e);
      setReadyBackgroundKey(null);
      Alert.alert(tr('providerProfile.portfolio.uploadFailedTitle'), toUserMessage(e, 'Could not add that background. Please try again.', 'BrandingScreen.readyBackground'));
    }
  }, [handleImageCropped]);

  useEffect(() => {
    if (!providerId) return;
    let active = true;
    getProviderPortfolio(providerId)
      .then(({ work, topOnly }) => {
        if (!active) return;
        const picks = savedHeroPicks([...topOnly, ...work], HERO_PHOTO_LIMIT);
        setPortfolioItems(work);
        setTopOnlyItems(topOnly);
        const ticks = Object.fromEntries(topOnly.map(item => [item.id, false]));
        setInPortfolio(ticks);
        savedInPortfolio.current = ticks;
        setPortfolioLoadState('ready');
        setHeroPicked(picks);
        savedHeroPicked.current = picks;
        const frames = Object.fromEntries([...topOnly, ...work].filter(item => item.hero_frame).map(item => [item.id, item.hero_frame]));
        setHeroFrames(frames);
        savedHeroFrames.current = frames;
      })
      .catch(e => {
        if (!active) return;
        setPortfolioLoadState('error');
        logger.warn('[Branding] could not load the portfolio for Your Photos:', e);
      });
    return () => { active = false; };
  }, [providerId]);

  // Their week, so the Preview's foot shows their hours as the page does.
  useEffect(() => {
    if (!providerId) return;
    let active = true;
    AvailabilityService.getWeeklyOpeningHours(providerId)
      .then(hours => { if (active) setPreviewHours(hours); })
      .catch(e => logger.warn('[Branding] could not load opening hours for the Preview:', e));
    return () => { active = false; };
  }, [providerId]);


  // The font shows on every style: a few letter the name in it from the
  // start; the rest keep their own lettering while it's on Classic.
  const keepsOwnLettering = !heroLettersInBrandFont(getPageStyle(pageStyle, customChoices));
  // Editorial shows one picked photo, Snapshot and Hush three.
  const heroPickLimit = heroPhotoPickLimit(getPageStyle(pageStyle, customChoices));
  const picksHeroPhotos = heroPickLimit > 0;
  // Moving to a style that shows fewer (Snapshot's 3 → Editorial's 1) keeps
  // the picks that style shows, so the count never reads "3 of 1".
  useEffect(() => {
    if (heroPickLimit > 0 && heroPicked.length > heroPickLimit) {
      setHeroPicked(heroPicked.slice(0, heroPickLimit));
    }
  }, [heroPickLimit, heroPicked, portfolioItems]);
  // Every photo the top can pick from: the ones added here first, then the
  // top-only ones, then their portfolio, each with its tick as it stands.
  const topPhotoItems = useMemo(
    () => [...addedItems, ...topOnlyItems, ...portfolioItems].map(item =>
      (item.id in inPortfolio ? { ...item, in_portfolio: inPortfolio[item.id] ?? true } : item)),
    [addedItems, topOnlyItems, portfolioItems, inPortfolio],
  );
  // The photos the hero shows with these picks, in its order.
  // None when they turned photos off at the top (heroPhotosForPage's rule).
  const shownHeroPhotos = useMemo(
    () => (picksHeroPhotos
      ? (topPhotos ? heroPhotos(markHeroPicks(topPhotoItems, heroPicked), heroPickLimit) : [])
      : portfolioItems.slice(0, 3)),
    [picksHeroPhotos, topPhotos, topPhotoItems, portfolioItems, heroPicked, heroPickLimit],
  );
  // A photo from their phone for the top: uploaded straight away like the
  // portfolio's own uploads, picked if there's room, and ticked to show in
  // their portfolio too until they untick it.
  const addTopPhoto = useCallback(async () => {
    if (!userId || !providerId) return;
    let permission = await ImagePicker.getMediaLibraryPermissionsAsync();
    if (!permission.granted) permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert(tr('providerProfile.portfolio.permissionTitle'), tr('providerProfile.ui.allowAccessToYourPhotoLibrary'));
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    const asset = result.canceled ? undefined : result.assets[0];
    if (!asset) return;
    setAddingTopPhoto(true);
    try {
      const ext = asset.uri.split('.').pop()?.toLowerCase() ?? 'jpg';
      const publicUrl = await uploadToStorage('portfolio', `${userId}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`, asset.uri);
      const item = await addPortfolioItem(providerId, publicUrl, asset.width && asset.height ? asset.width / asset.height : 1);
      setAddedItems(prev => [item, ...prev]);
      setInPortfolio(prev => ({ ...prev, [item.id]: true }));
      savedInPortfolio.current = { ...savedInPortfolio.current, [item.id]: true };
      setHeroPicked(prev => (prev.length < heroPickLimit ? [...prev, item.id] : prev));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      logger.error('[Branding] top photo upload failed:', e);
      Alert.alert(tr('providerProfile.portfolio.uploadFailedTitle'), toUserMessage(e, 'Could not upload that photo. Please try again.', 'BrandingScreen.topPhoto'));
    } finally {
      setAddingTopPhoto(false);
    }
  }, [userId, providerId, heroPickLimit]);
  // The minus on a photo added in Your Photos (owner, 2026-12-20): removed
  // straight away, like a portfolio photo, after asking. Then it's forgotten
  // everywhere this screen holds it, so Save doesn't send it again.
  const removeTopPhoto = useCallback((item: DbPortfolioItem) => {
    const showsInPortfolio = inPortfolio[item.id] ?? true;
    const portfolioCount = portfolioItems.length + Object.values(inPortfolio).filter(Boolean).length;
    Alert.alert(
      tr('providerProfile.portfolio.removeTitle'),
      showsInPortfolio && portfolioCount <= 1 ? tr('providerProfile.portfolio.removeLastBody') : tr('providerProfile.portfolio.removeBody'),
      [
        { text: tr('common.cancel'), style: 'cancel' },
        {
          text: tr('common.remove'),
          style: 'destructive',
          onPress: async () => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
            try {
              await deletePortfolioItem(item.id);
            } catch (e) {
              logger.error('[Branding] top photo remove failed:', e);
              Alert.alert(tr('providerProfile.portfolio.removeFailedTitle'), toUserMessage(e, tr('providerProfile.portfolio.removeFailed'), 'BrandingScreen.removeTopPhoto'));
              return;
            }
            const without = <T,>(held: Record<string, T>): Record<string, T> =>
              Object.fromEntries(Object.entries(held).filter(([id]) => id !== item.id));
            setAddedItems(prev => prev.filter(p => p.id !== item.id));
            setTopOnlyItems(prev => prev.filter(p => p.id !== item.id));
            setHeroPicked(prev => prev.filter(id => id !== item.id));
            savedHeroPicked.current = savedHeroPicked.current.filter(id => id !== item.id);
            setInPortfolio(prev => without(prev));
            savedInPortfolio.current = without(savedInPortfolio.current);
            setHeroFrames(prev => without(prev));
            savedHeroFrames.current = without(savedHeroFrames.current);
            // The file too, best effort, as Info & Reg does: the row is what counts.
            const marker = '/portfolio/';
            const at = item.image_url.indexOf(marker);
            if (at !== -1) {
              removePortfolioStorageObject(decodeURIComponent(item.image_url.slice(at + marker.length)))
                .catch(e => logger.warn('[Branding] could not remove the photo file:', e));
            }
          },
        },
      ],
    );
  }, [inPortfolio, portfolioItems.length]);
  const toggleInPortfolio = useCallback((id: string, next: boolean) => {
    setInPortfolio(prev => ({ ...prev, [id]: next }));
  }, []);
  // The preview's hero, as the profile will show it with these picks and frames.
  const previewPhotoUris = useMemo(() => shownHeroPhotos.map(item => item.image_url), [shownHeroPhotos]);
  const previewPhotoFrames = useMemo(
    () => heroPhotoFramesOf(shownHeroPhotos.map(item => ({ ...item, hero_frame: heroFrames[item.id] ?? null }))),
    [shownHeroPhotos, heroFrames],
  );
  const setHeroFrame = useCallback((itemId: string, frame: HeroPhotoFrame | null) => {
    setHeroFrames(prev => ({ ...prev, [itemId]: frame }));
  }, []);

  const handleSave = useCallback(async () => {
    if (!providerId) return;
    setSaving(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    try {
      // The colour set drives everything: accent_color and the hero gradient are
      // both derived from it so the client-facing profile always matches.
      const isCustom = themeChoice === 'custom';
      const preset = PROVIDER_THEMES.find(t => t.key === themeChoice);
      const resolvedAccent = isCustom ? customAccent : preset?.tokens.accent ?? accentColor;
      // Presets with a genuine two-tone gradient (Sunset, Aurora, etc.) keep their
      // own colour-to-colour blend; everything else falls back to backdrop→sheet.
      const resolvedGradient: [string, string] = isCustom
        ? [customBackdrop, sheetColor]
        : preset?.tokens.gradient ?? [preset?.tokens.hero ?? SHEET_BG, sheetColor];
      const baseKey = isCustom ? encodeCustomTheme(customBackdrop, customCard, customAccent) : themeChoice;

      const resolvedProfileTheme = encodeThemeKey(baseKey, sheetColor, heroFinish, cardShape, pageStyle, policyLook, customChoices, monogramLetters, styleExtra, heroMotion, nameCase, selfies, pageIntro, pageReveal, topPhotos, blurBackground);

      // Ticks "Choose your page style & colours" on the setup checklist.
      // Started alongside the real save and never fails it: a lost marker
      // only leaves that suggestion unticked.
      const brandingMarker = mergeProviderAutomationSettings(providerId, { brandingSaved: true })
        .catch(err => logger.error('[Branding] setup marker save failed:', err));

      await updateProviderBranding(providerId, {
        gradient: resolvedGradient,
        accent_color: resolvedAccent,
        background_image_url: backgroundImage,
        portrait_url: portraitUrl,
        cutout_url: cutoutUrl,
        profile_theme: resolvedProfileTheme,
        section_order: sectionOrder,
        section_titles: ownSectionNames,
        page_photo_picks: pagePhotoPicks,
        brand_font: brandFont,
      });
      // The picked photos live on the portfolio rows, so they save on their own.
      const picksChanged = heroPicked.length !== savedHeroPicked.current.length
        || heroPicked.some(id => !savedHeroPicked.current.includes(id));
      if (picksChanged) {
        await setHeroPortfolioPhotos(providerId, heroPicked);
        savedHeroPicked.current = heroPicked;
      }
      // Each moved photo's frame lives on its own portfolio row too.
      const changedFrames = Object.fromEntries(
        Object.entries(heroFrames).filter(([id, frame]) =>
          JSON.stringify(frame ?? null) !== JSON.stringify(savedHeroFrames.current[id] ?? null)),
      );
      if (Object.keys(changedFrames).length > 0) {
        await setHeroPhotoFrames(providerId, changedFrames);
        savedHeroFrames.current = heroFrames;
      }
      // "Also show it in my portfolio", for the ticks that changed.
      const changedTicks = Object.fromEntries(
        Object.entries(inPortfolio).filter(([id, on]) => savedInPortfolio.current[id] !== on),
      );
      if (Object.keys(changedTicks).length > 0) {
        await setPortfolioItemsInPortfolio(providerId, changedTicks);
        savedInPortfolio.current = inPortfolio;
      }
      await brandingMarker;

      // Keep My Profile's render cache in step with the DB so returning to it
      // doesn't flash the previous colours/photo for a frame before the live
      // row loads. Best-effort — the save already succeeded regardless.
      if (userId) {
        await patchCachedProviderBranding(userId, {
          gradient: resolvedGradient,
          accentColor: resolvedAccent,
          backgroundImage,
          profileTheme: resolvedProfileTheme,
          sectionOrder,
          sectionTitles: ownSectionNames,
        });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      navigation.goBack();
    } catch (e: any) {
      Alert.alert(tr('providerProfile.branding.saveFailedTitle'), toUserMessage(e, 'Could not save your changes.', 'BrandingScreen.save'));
    } finally {
      setSaving(false);
    }
  }, [providerId, userId, accentColor, backgroundImage, themeChoice, customBackdrop, customCard, customAccent, sheetColor, heroFinish, heroMotion, cardShape, pageStyle, policyLook, customChoices, monogramLetters, styleExtra, nameCase, selfies, pageIntro, pageReveal, topPhotos, blurBackground, sectionOrder, ownSectionNames, pagePhotoPicks, brandFont, heroPicked, heroFrames, inPortfolio, portraitUrl, cutoutUrl, navigation]);

  // The style on screen, and its sections in the order the provider has
  // dragged them (or the style's own), for the order card and the preview.
  const liveStyle = useMemo(() => getPageStyle(pageStyle, customChoices), [pageStyle, customChoices]);
  const liveSectionOrder = useMemo(() => resolveBlockOrder(sectionOrder, liveStyle), [sectionOrder, liveStyle]);

  // A change made in the full Preview (its Options, or Custom's Tap Your
  // Page) scrolls the page to where it shows (owner, 2026-12-24).
  const [previewJump, setPreviewJump] = useState<PreviewJump | null>(null);
  const jumpPreviewTo = useCallback((place: PreviewPlace | null) => {
    if (place) setPreviewJump(prev => ({ place, n: (prev?.n ?? 0) + 1 }));
  }, []);
  useJumpOnChange(cutoutUrl, previewOpen, () => 'top', jumpPreviewTo);
  useJumpOnChange(heroPicked, previewOpen, () => 'top', jumpPreviewTo);
  useJumpOnChange(heroFrames, previewOpen, () => 'top', jumpPreviewTo);
  useJumpOnChange(portraitUrl, previewOpen, () => 'about', jumpPreviewTo);
  useJumpOnChange(pagePhotoPicks, previewOpen, pickedSpotPlace, jumpPreviewTo);
  // Typeset's section titles; a new style picked isn't a change to them.
  const styleWithTitles = `${pageStyle}:${styleExtra ? 'script' : 'caps'}`;
  useJumpOnChange(styleWithTitles, previewOpen, (before, after) => (before.split(':')[0] === after.split(':')[0] ? 'sheet' : null), jumpPreviewTo);
  useJumpOnChange(sectionOrder, previewOpen, (before, after) => movedBlock(resolveBlockOrder(before, liveStyle), resolveBlockOrder(after, liveStyle)), jumpPreviewTo);
  useJumpOnChange(ownSectionNames, previewOpen, renamedBlock, jumpPreviewTo);
  useJumpOnChange(policyLook, previewOpen, (_, after) => policyLookPlace(after), jumpPreviewTo);
  useJumpOnChange(cardShape, previewOpen, () => 'services', jumpPreviewTo);
  // Tap Your Page: to the part picked, and again to it once it's changed.
  useJumpOnChange(tapPart, previewOpen, (_, after) => (after ? customPartPlace(after) : null), jumpPreviewTo);
  useJumpOnChange(customChoices, previewOpen, () => (tapPart ? customPartPlace(tapPart) : null), jumpPreviewTo);

  // The profile_theme the on-screen choices would save, for the preview.
  const liveThemeKey = encodeThemeKey(
    themeChoice === 'custom' ? encodeCustomTheme(customBackdrop, customCard, customAccent) : themeChoice,
    sheetColor,
    heroFinish,
    cardShape,
    pageStyle,
    policyLook,
    customChoices,
    monogramLetters,
    styleExtra,
    heroMotion,
    nameCase,
    selfies,
    pageIntro,
    pageReveal,
    topPhotos,
    blurBackground,
  );

  // Both stacks that open Branding for a link-only pro (Home, Settings) have
  // the Full CERVICED experience page.
  const showLocked = useCallback(() => setLockedOpen(true), []);

  // Single handler for the shared picker — keeps the live preview in sync
  const handleThemeChange = useCallback((next: ThemeSelection) => {
    setThemeChoice(next.themeChoice);
    setCustomBackdrop(next.customBackdrop);
    setCustomCard(next.customCard);
    setCustomAccent(next.customAccent);
    setSheetColor(next.sheetColor);
    const preset = PROVIDER_THEMES.find(t => t.key === next.themeChoice);
    const accent = next.themeChoice === 'custom' ? next.customAccent : preset?.tokens.accent ?? next.customAccent;
    const isCustom = next.themeChoice === 'custom';
    const resolvedGradient: [string, string] = isCustom
      ? [next.customBackdrop, next.sheetColor]
      : preset?.tokens.gradient ?? [preset?.tokens.hero ?? next.customBackdrop, next.sheetColor];
    setAccentColor(accent);
    setGradient(resolvedGradient);
    setHeroFinish(current => heroFinishAfterBackgroundChange(current, limited, finishPickedRef.current));
  }, [limited]);

  // Picking a style. Maison opens in its own lettering rather than the font
  // they'd picked for another style, and Cocoa in its own colours; leaving
  // either before changing them puts theirs back (brandFontOnStyleSwitch,
  // coloursOnStyleSwitch).
  const keptFontRef = useRef<string | null>(null);
  const keptColoursRef = useRef<StyleColourPick | null>(null);
  const pickStyle = useCallback((next: PageStyleKey) => {
    const from = getPageStyle(pageStyle, customChoices);
    const to = getPageStyle(next, customChoices);
    const switched = brandFontOnStyleSwitch(from, to, brandFont, keptFontRef.current);
    keptFontRef.current = switched.kept;
    if (switched.font !== brandFont) setBrandFont(switched.font);
    const colours = coloursOnStyleSwitch(from, to, { themeChoice, customBackdrop, customCard, customAccent, sheetColor }, keptColoursRef.current);
    keptColoursRef.current = colours.kept;
    if (from.ownColours || to.ownColours) handleThemeChange(colours.pick);
    setPageStyle(next);
  }, [pageStyle, customChoices, brandFont, themeChoice, customBackdrop, customCard, customAccent, sheetColor, handleThemeChange]);

  // Get ideas → Use this look: the example's style, colours, name font and
  // lettering, never their photos, words or services. Unsaved, like any
  // other change here, and Undo puts back what it replaced.
  const applyLook = useCallback((look: LookbookLook, label: string, takeColours: boolean) => {
    const before: LookSnapshot = { themeChoice, customBackdrop, customCard, customAccent, sheetColor, heroFinish, pageStyle, brandFont, nameCase, heroMotion, sectionOrder, backgroundImage, topPhotos };
    keptFontRef.current = null;
    keptColoursRef.current = null;
    setPageStyle(look.pageStyle);
    if (takeColours) handleThemeChange(lookColourPick(look));
    // A pattern is the look's own idea, so it comes with or without the
    // example's colours; otherwise their finish goes back to the plain one
    // only when they take the example's colours.
    if (takeColours || look.finish !== DEFAULT_HERO_FINISH) setHeroFinish(look.finish);
    // A pattern is drawn only where there's no photo behind the page, so a
    // pattern look takes their photo away (Undo puts it back).
    if (look.finish !== DEFAULT_HERO_FINISH) {
      setBackgroundImage(null);
      setReadyBackgroundKey(null);
    }
    setTopPhotos(look.topPhotos);
    setBrandFont(look.brandFont);
    setNameCase(look.nameCase);
    setHeroMotion(look.motion);
    setSectionOrder(look.sectionOrder ? [...look.sectionOrder] : null);
    setTriedLook(prev => ({ name: label, before: prev?.before ?? before }));
    setLookbookOpen(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    // A look with a picture behind it: that picture becomes their
    // background, uploaded the same way as one chosen from their phone.
    if (look.background) void chooseReadyBackground(look.background);
  }, [themeChoice, customBackdrop, customCard, customAccent, sheetColor, heroFinish, pageStyle, brandFont, nameCase, heroMotion, sectionOrder, backgroundImage, topPhotos, handleThemeChange, chooseReadyBackground]);

  const takeLook = useCallback((look: LookbookLook, label: string) => {
    if (limited && look.pageStyle !== DEFAULT_PAGE_STYLE) {
      setLookbookOpen(false);
      showLocked();
      return;
    }
    const pick = { themeChoice, customBackdrop, customCard, customAccent, sheetColor };
    if (!madeOwnColours(pick, getPageStyle(pageStyle, customChoices))) {
      applyLook(look, label, true);
      return;
    }
    Alert.alert(
      'Keep your own colours?',
      `You made your own colours. ${getPageStyle(look.pageStyle).name} can use yours, or the ones in this example.`,
      [
        { text: "Use the example's", onPress: () => applyLook(look, label, true) },
        { text: 'Keep mine', onPress: () => applyLook(look, label, false) },
      ],
    );
  }, [limited, showLocked, themeChoice, customBackdrop, customCard, customAccent, sheetColor, pageStyle, customChoices, applyLook]);

  const undoLook = useCallback(() => {
    if (!triedLook) return;
    const b = triedLook.before;
    keptFontRef.current = null;
    keptColoursRef.current = null;
    handleThemeChange({ themeChoice: b.themeChoice, customBackdrop: b.customBackdrop, customCard: b.customCard, customAccent: b.customAccent, sheetColor: b.sheetColor });
    setHeroFinish(b.heroFinish);
    setPageStyle(b.pageStyle);
    setBrandFont(b.brandFont);
    setNameCase(b.nameCase);
    setHeroMotion(b.heroMotion);
    setSectionOrder(b.sectionOrder);
    setBackgroundImage(b.backgroundImage);
    setReadyBackgroundKey(null);
    setTopPhotos(b.topPhotos);
    setTriedLook(null);
    Haptics.selectionAsync().catch(() => {});
  }, [triedLook, handleThemeChange]);

  // What the intro opens onto, as on the profile: with no content area the
  // page is the backdrop colour.
  const introPage = liveStyle.barePage ? gradient[0] ?? sheetColor : sheetColor;

  // The preview's words follow the backdrop's lead colour, so pale sets like
  // Oat Milk read in ink rather than shadowed white.
  const previewOnLight = !backgroundImage && !isDarkColor(gradient[0]);
  const previewInk = previewOnLight ? '#26201E' : '#FFFFFF';
  const accentInk = isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740';

  // The Layout tab's settings, as elements both the tab and the full
  // Preview's Options drawer render, so the two never drift apart.
  const portraitSection = (
    <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
      <Text style={[styles.sectionTitle, { color: P.text }]}>A photo of you</Text>
      <Text style={[styles.sectionSub, { color: P.sub }]}>
        Optional. Clients see it in a circle beside your About, so they know who they're booking with.
      </Text>
      <View style={styles.portraitRow}>
        <TouchableOpacity onPress={choosePortrait} activeOpacity={0.8} disabled={uploadingPortrait} accessibilityRole="button" accessibilityLabel={portraitUrl ? 'Change your photo' : 'Add a photo of you'}>
          {portraitUrl ? (
            <Image source={{ uri: portraitUrl }} style={[styles.portrait, { borderColor: P.border }]} fadeDuration={0} />
          ) : (
            <View style={[styles.portrait, styles.portraitEmpty, { borderColor: P.border, backgroundColor: P.surface }]}>
              <Text style={[styles.portraitPlus, { color: P.sub }]}>+</Text>
            </View>
          )}
          {uploadingPortrait ? <ActivityIndicator style={StyleSheet.absoluteFill} color={P.text} /> : null}
        </TouchableOpacity>
        <View style={styles.portraitActions}>
          <TouchableOpacity onPress={choosePortrait} activeOpacity={0.7} disabled={uploadingPortrait} accessibilityRole="button">
            <Text style={[styles.portraitAction, { color: P.text }]}>{portraitUrl ? 'Change photo' : 'Add a photo'}</Text>
          </TouchableOpacity>
          {portraitUrl ? (
            <TouchableOpacity onPress={removePortrait} activeOpacity={0.7} disabled={uploadingPortrait} accessibilityRole="button">
              <Text style={[styles.portraitAction, { color: P.sub }]}>Remove</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  );
  // Glaze's top, Zine's and Billboard's (or Custom with one of them): the
  // cut-out that stands in front of their name, is stuck onto Zine's
  // collage, or stands beside Billboard's name and by Stay connected.
  const cutoutCopy = liveStyle.hero === 'zineTop'
    ? { what: 'Zine sticks you onto its collage with a white edge, like a sticker.', without: 'Without one, the first of Your Photos goes there instead.' }
    : liveStyle.hero === 'billboardTop'
      ? { what: 'Billboard stands you beside your name, and again by Stay connected.', without: 'Without one, your name stands on its own.' }
      : { what: 'Glaze stands you in front of your name.', without: 'Without one, your name stands on its own.' };
  const cutoutSection = liveStyle.hero === 'glazeTop' || liveStyle.hero === 'zineTop' || liveStyle.hero === 'billboardTop' ? (
    <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
      <Text style={[styles.sectionTitle, { color: P.text }]}>A cut-out of you</Text>
      <Text style={[styles.sectionSub, { color: P.sub }]}>
        {cutoutCopy.what} On iPhone, open a photo of you in Photos, press and hold yourself until you lift out, tap Share, then Save Image, and add that photo here. {cutoutCopy.without}
      </Text>
      <View style={styles.portraitRow}>
        <TouchableOpacity onPress={chooseCutout} activeOpacity={0.8} disabled={uploadingCutout} accessibilityRole="button" accessibilityLabel={cutoutUrl ? 'Change your cut-out' : 'Add a cut-out of you'}>
          {cutoutUrl ? (
            <Image source={{ uri: cutoutUrl }} style={[styles.portrait, styles.cutoutThumb, { borderColor: P.border, backgroundColor: P.surface }]} resizeMode="contain" fadeDuration={0} />
          ) : (
            <View style={[styles.portrait, styles.portraitEmpty, { borderColor: P.border, backgroundColor: P.surface }]}>
              <Text style={[styles.portraitPlus, { color: P.sub }]}>+</Text>
            </View>
          )}
          {uploadingCutout ? <ActivityIndicator style={StyleSheet.absoluteFill} color={P.text} /> : null}
        </TouchableOpacity>
        <View style={styles.portraitActions}>
          <TouchableOpacity onPress={chooseCutout} activeOpacity={0.7} disabled={uploadingCutout} accessibilityRole="button">
            <Text style={[styles.portraitAction, { color: P.text }]}>{cutoutUrl ? 'Change cut-out' : 'Add a cut-out'}</Text>
          </TouchableOpacity>
          {cutoutUrl ? (
            <TouchableOpacity onPress={removeCutout} activeOpacity={0.7} disabled={uploadingCutout} accessibilityRole="button">
              <Text style={[styles.portraitAction, { color: P.sub }]}>Remove</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>
    </View>
  ) : null;
  // Your Photos (Editorial, Bow, Snapshot, Hush…): the photos their hero opens on.
  // Photos at the top are on to start with; off, the style draws its top
  // without them and the picker steps aside (owner, 2026-12-30).
  const heroPhotosSection = picksHeroPhotos ? (
    <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
      <View style={styles.switchRow}>
        <Text style={[styles.sectionTitle, styles.switchText, { color: P.text }]}>{tr('providerProfile.ui.yourPhotos')}</Text>
        <Switch
          value={topPhotos}
          onValueChange={on => {
            Haptics.selectionAsync().catch(() => {});
            setTopPhotos(on);
          }}
          trackColor={{ false: isDarkMode ? '#3A3A3C' : '#D1D1D6', true: P.accent }}
          thumbColor={topPhotos ? '#fff' : isDarkMode ? '#E5E5EA' : '#f4f3f4'}
          accessibilityLabel="Photos at the top"
        />
      </View>
      <Text style={[styles.sectionSub, { color: P.sub }]}>
        {!topPhotos
          ? `${getPageStyle(pageStyle).name}'s top shows without photos. Switch this on to show yours.`
          : heroPickLimit === 1
          ? `${getPageStyle(pageStyle).name} shows one of your photos at the top. Tap the one you want. Nothing picked? Your newest shows.`
          : `${getPageStyle(pageStyle).name} shows ${heroPickLimit} of your photos at the top. Tap the ones you want. Pick fewer and your newest fill the rest.`}
      </Text>
      {topPhotos ? (
        <>
          <HeroPhotoPicker
            items={topPhotoItems}
            picked={heroPicked}
            onChange={setHeroPicked}
            limit={heroPickLimit}
            accent={accentColor}
            subColor={P.sub}
            textColor={P.text}
            onAddPhoto={addTopPhoto}
            adding={addingTopPhoto}
            inPortfolio={inPortfolio}
            onToggleInPortfolio={toggleInPortfolio}
            onRemove={removeTopPhoto}
          />
          <HeroPhotoAdjustRow
            photos={shownHeroPhotos}
            frames={heroFrames}
            onChange={setHeroFrame}
            hero={getPageStyle(pageStyle, customChoices).hero}
            accent={accentColor}
            textColor={P.text}
            subColor={P.sub}
            borderColor={P.border}
          />
        </>
      ) : null}
    </View>
  ) : null;
  // The photo spots further down this style (After Dark's and Linen's About, Glaze's
  // menu, every "Tag me" foot), each picked like the top's. In the
  // Preview's Options drawer only (owner, 2026-12-19).
  const photoSpots = pagePhotoSpots(getPageStyle(pageStyle, customChoices), selfies);
  const pagePhotosSection = photoSpots.length > 0 && portfolioItems.length > 0 ? (
    <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
      <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.pagePhotos.title')}</Text>
      <Text style={[styles.sectionSub, { color: P.sub }]}>
        {tr('providerProfile.pagePhotos.sub', { style: getPageStyle(pageStyle).name })}
      </Text>
      {photoSpots.map(({ spot, count }) => (
        <View key={spot} style={styles.photoSpot}>
          <Text style={[styles.photoSpotTitle, { color: P.text }]}>{tr(PHOTO_SPOT_LABEL[spot])}</Text>
          <Text style={[styles.photoSpotHint, { color: P.sub }]}>
            {`${tr(spot === 'about' && getPageStyle(pageStyle, customChoices).linenPage ? 'providerProfile.pagePhotos.aboutHintLinen' : PHOTO_SPOT_HINT[spot])} ${count === 1 ? tr('providerProfile.pagePhotos.pickOne') : tr('providerProfile.pagePhotos.pickUpTo', { count })}`}
          </Text>
          <HeroPhotoPicker
            items={portfolioItems}
            picked={(pagePhotoPicks?.[spot] ?? []).slice(0, count)}
            onChange={ids => setPagePhotoPicks(prev => withSpotPicks(prev, spot, ids))}
            limit={count}
            accent={accentColor}
            subColor={P.sub}
          />
        </View>
      ))}
    </View>
  ) : null;
  // How their uploaded policy pages sit in the profile. Templates only:
  // Classic keeps them behind the button.
  const policyPicturesSection = pageStyle !== DEFAULT_PAGE_STYLE ? (
    <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
      <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.policyPictures')}</Text>
      <Text style={[styles.sectionSub, { color: P.sub }]}>
        {tr('providerProfile.ui.howThePolicyPicturesYouAdded')}
      </Text>
      <View style={styles.policyLookGrid}>
        {POLICY_PICTURE_LOOKS.map(look => {
          const selected = policyLook === look.key;
          const pageColour = accentColor;
          return (
            <TouchableOpacity
              key={look.key}
              style={styles.policyLookOption}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setPolicyLook(look.key);
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${look.name}: ${look.description}`}
            >
              <View style={[styles.policyLookPreview, { backgroundColor: sheetColor, borderColor: selected ? P.text : P.border }, selected && styles.finishSwatchOn]}>
                {look.key !== 'melt' && look.key !== 'bleed' ? (
                  <PolicyLookSmallPreview look={look.key} pageColour={pageColour} sheet={sheetColor} />
                ) : (
                <>
                {look.key === 'melt' ? (
                  <LinearGradient colors={[sheetColor, pageColour]} style={styles.policyLookFade} />
                ) : (
                  <View style={[styles.policyLookWave, { backgroundColor: pageColour }]} />
                )}
                <View style={[styles.policyLookPage, { backgroundColor: pageColour }]}>
                  <View style={styles.policyLookLine} />
                  <View style={[styles.policyLookLine, styles.policyLookLineShort]} />
                  <View style={styles.policyLookLine} />
                </View>
                {look.key === 'melt' ? (
                  <LinearGradient colors={[pageColour, sheetColor]} style={styles.policyLookFade} />
                ) : (
                  <View style={[styles.policyLookWave, styles.policyLookWaveBottom, { backgroundColor: pageColour }]} />
                )}
                </>
                )}
              </View>
              <Text style={[styles.finishName, { color: selected ? P.text : P.sub }]}>{look.name}</Text>
              <Text style={[styles.policyLookDescription, { color: P.sub }]}>{look.description}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  ) : null;
  // The corners of the service cards and category pills.
  const cardShapeSection = (
    <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
      <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.cardShape')}</Text>
      <Text style={[styles.sectionSub, { color: P.sub }]}>
        {tr('providerProfile.ui.theCornersOfYourServiceCards')}
      </Text>
      <View style={styles.finishRow}>
        {CARD_SHAPES.map(shape => {
          const selected = cardShape === shape.key;
          const square = shape.key === 'square';
          return (
            <TouchableOpacity
              key={shape.key}
              style={styles.finishOption}
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setCardShape(shape.key);
              }}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={`${shape.name}: ${shape.description}`}
            >
              <View style={[styles.shapePreview, { backgroundColor: sheetColor, borderColor: selected ? P.text : P.border }, selected && styles.finishSwatchOn]}>
                <View style={styles.shapePillRow}>
                  <View style={[styles.shapePill, { backgroundColor: accentColor }, square && styles.shapeSquare]} />
                  <View style={[styles.shapePill, styles.shapePillIdle, square && styles.shapeSquare]} />
                </View>
                <View style={[styles.shapeCard, square && styles.shapeSquare]}>
                  <View style={[styles.shapeThumb, { backgroundColor: accentColor }]} />
                  <View style={styles.shapeLines}>
                    <View style={styles.shapeLineLong} />
                    <View style={styles.shapeLineShort} />
                  </View>
                </View>
              </View>
              <Text style={[styles.finishName, { color: selected ? P.text : P.sub }]}>{shape.name}</Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
  // Opens the full preview: the top of the profile as clients will see it
  // with these choices, saved or not.
  // ── The Branding walk-through (brandingTour.ts) ─────────────────────────
  // Its first half rings Preview, the four parts and the ⓘ on the first visit
  // to Branding; its second half plays inside Preview the first time that
  // opens. The ⓘ by the title replays the first half and owes the second
  // again. Both are recorded as seen when shown, as My Profile's is.
  const isFocused = useIsFocused();
  const [showTour, setShowTour] = useState(false);
  const [previewTourOwed, setPreviewTourOwed] = useState(false);
  const tourCheckedRef = useRef(false);
  const tourTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tourPreviewRef = useRef<ViewInstance>(null);
  const tourPartsRef = useRef<ViewInstance>(null);
  const tourInfoRef = useRef<ViewInstance>(null);
  const tourSteps = useMemo<CoachMarkStep[]>(() => {
    const refs: Record<BrandingTourKey, React.RefObject<ViewInstance | null>> = {
      preview: tourPreviewRef,
      parts: tourPartsRef,
      info: tourInfoRef,
    };
    return BRANDING_TOUR_STEPS.map(step => ({ ...step, target: { ref: refs[step.key] } }));
  }, []);
  useEffect(() => {
    // Only once the screen is drawn: before that there's nothing to ring.
    if (tourCheckedRef.current || !user?.id || loading) return;
    tourCheckedRef.current = true;
    const id = user.id;
    void (async () => {
      const [branding, preview] = await Promise.all([
        resolveTourForUser(TOUR_KEYS.PROVIDER_BRANDING, tourSteps, id),
        resolveTourForUser(TOUR_KEYS.PROVIDER_BRANDING_PREVIEW, [{ key: 'preview' }], id),
      ]);
      if (preview.show) setPreviewTourOwed(true);
      if (!branding.show) return;
      void recordTourSeen(TOUR_KEYS.PROVIDER_BRANDING, id, branding.stampVersion);
      tourTimerRef.current = setTimeout(() => setShowTour(true), 700);
    })();
  }, [user?.id, loading, tourSteps]);
  useEffect(() => () => {
    if (tourTimerRef.current) clearTimeout(tourTimerRef.current);
  }, []);
  const finishTour = useCallback(() => setShowTour(false), []);
  const replayTour = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    setShowTour(true);
    setPreviewTourOwed(true);
  }, []);
  const previewTourShown = useCallback(() => {
    setPreviewTourOwed(false);
    if (user?.id) void recordTourSeen(TOUR_KEYS.PROVIDER_BRANDING_PREVIEW, user.id);
  }, [user?.id]);

  const previewButton = (
    <TouchableOpacity
      ref={tourPreviewRef}
      style={styles.previewButton}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        setPreviewOpen(true);
      }}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={tr('providerProfile.ui.previewYourProfile')}
    >
      <Ionicons name="eye-outline" size={15} color="#1F1A18" />
      <Text style={styles.previewButtonText}>{tr('providerProfile.ui.preview')}</Text>
    </TouchableOpacity>
  );
  // Typeset's section titles: its own heavy capitals, or Serenade's script
  // in a pill (owner, 2026-12-02).
  const sectionTitlesSection = pageStyle === 'typeset' ? (
    // Typeset's section titles: its own heavy capitals, or Serenade's
            // script in a pill (owner, 2026-12-02).
            <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
    <Text style={[styles.sectionTitle, { color: P.text }]}>Section titles</Text>
    <Text style={[styles.sectionSub, { color: P.sub }]}>
      How the titles of your sections are written: About, Policies, Services and the rest.
    </Text>
    <View style={styles.titleChoiceRow}>
      {([false, true] as const).map(script => {
        const on = styleExtra === script;
        return (
          <TouchableOpacity
            key={script ? 'script' : 'caps'}
            style={[styles.titleChoice, { borderColor: on ? P.text : P.border, backgroundColor: P.surface }]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setStyleExtra(script);
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            accessibilityLabel={script ? 'Script, as on Serenade' : 'Heavy capitals'}
          >
            <Text style={withScriptRoom([script ? styles.titleChoiceScript : styles.titleChoiceCaps, { color: P.text }])} numberOfLines={1}>
              {script ? 'Book a Service' : 'BOOK A SERVICE'}
            </Text>
            <Text style={[styles.titleChoiceLabel, { color: P.sub }]}>{script ? 'Script' : 'Heavy capitals'}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
            </View>
  ) : null;
  const sectionOrderSection = (
    <SectionOrderCard
      order={liveSectionOrder}
      hasSavedOrder={sectionOrder !== null}
      style={liveStyle}
      policyPlacement={policyPicturePlacement(policyLook)}
      isLinkOnly={isLinkOnly}
      styleName={liveStyle.name}
      colours={P}
      onChange={setSectionOrder}
      onReset={() => setSectionOrder(null)}
      titles={ownSectionNames}
      onChangeTitles={setOwnSectionNames}
      onDraggingChange={setSectionDragging}
    />
  );
  // The selfie sign-off at the foot of the page, on every style, off to
  // start with (owner, 2026-12-08: "can be optional", then "all layouts").
  const selfieSignOffSection = (
    <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
      <View style={styles.switchRow}>
        <View style={styles.switchText}>
          <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.selfieSignOff')}</Text>
          <Text style={[styles.sectionSub, { color: P.sub }]}>{tr('providerProfile.ui.selfieSignOffHelp')}</Text>
        </View>
        <Switch
          value={selfies}
          onValueChange={on => {
            Haptics.selectionAsync().catch(() => {});
            setSelfies(on);
          }}
          trackColor={{ false: isDarkMode ? '#3A3A3C' : '#D1D1D6', true: P.accent }}
          thumbColor={selfies ? '#fff' : isDarkMode ? '#E5E5EA' : '#f4f3f4'}
          accessibilityLabel={tr('providerProfile.ui.selfieSignOff')}
        />
      </View>
    </View>
  );

  // Page Intro and Section Reveal (constants/pageMotion). Flip-through
  // deals their work in, so it waits until there are photos to deal.
  const introPhotoUris = portfolioItems.map(item => item.image_url);
  const canFlipThrough = !!flipThroughPhotos(introPhotoUris);
  const motionChoice = (
    key: string,
    name: TranslationKey,
    help: TranslationKey,
    selected: boolean,
    onPick: () => void,
    unavailable?: TranslationKey,
  ) => (
    <TouchableOpacity
      key={key}
      style={[styles.motionChoice, { borderColor: selected ? P.text : P.border, backgroundColor: P.surface }, unavailable && styles.motionChoiceOff]}
      onPress={() => {
        Haptics.selectionAsync().catch(() => {});
        if (!unavailable) onPick();
      }}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled: !!unavailable }}
      accessibilityLabel={`${tr(name)}: ${tr(unavailable ?? help)}`}
    >
      <Text style={[styles.motionChoiceName, { color: P.text }]}>{tr(name)}</Text>
      <Text style={[styles.motionChoiceHelp, { color: P.sub }]}>{tr(unavailable ?? help)}</Text>
    </TouchableOpacity>
  );
  const INTRO_COPY: Record<PageIntro, [TranslationKey, TranslationKey]> = {
    none: ['providerProfile.ui.pageIntroNone', 'providerProfile.ui.pageIntroNoneHelp'],
    softFocus: ['providerProfile.ui.pageIntroSoftFocus', 'providerProfile.ui.pageIntroSoftFocusHelp'],
    nameWindow: ['providerProfile.ui.pageIntroNameWindow', 'providerProfile.ui.pageIntroNameWindowHelp'],
    marquee: ['providerProfile.ui.pageIntroMarquee', 'providerProfile.ui.pageIntroMarqueeHelp'],
    flipThrough: ['providerProfile.ui.pageIntroFlipThrough', 'providerProfile.ui.pageIntroFlipThroughHelp'],
    openFromLine: ['providerProfile.ui.pageIntroOpenFromLine', 'providerProfile.ui.pageIntroOpenFromLineHelp'],
  };
  const REVEAL_COPY: Record<PageReveal, [TranslationKey, TranslationKey]> = {
    still: ['providerProfile.ui.revealStill', 'providerProfile.ui.revealStillHelp'],
    rise: ['providerProfile.ui.revealRise', 'providerProfile.ui.revealRiseHelp'],
    sharpen: ['providerProfile.ui.revealSharpen', 'providerProfile.ui.revealSharpenHelp'],
    unfold: ['providerProfile.ui.revealUnfold', 'providerProfile.ui.revealUnfoldHelp'],
    dealtIn: ['providerProfile.ui.revealDealtIn', 'providerProfile.ui.revealDealtInHelp'],
    iris: ['providerProfile.ui.revealIris', 'providerProfile.ui.revealIrisHelp'],
  };
  const pageMotionSections = (
    <>
      <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.pageIntro')}</Text>
        <Text style={[styles.sectionSub, { color: P.sub }]}>{tr('providerProfile.ui.pageIntroHelp')}</Text>
        <View style={styles.motionChoices}>
          {PAGE_INTROS.map(key => motionChoice(
            key,
            INTRO_COPY[key][0],
            INTRO_COPY[key][1],
            pageIntro === key,
            () => setPageIntro(key),
            key === 'flipThrough' && !canFlipThrough ? 'providerProfile.ui.pageIntroNeedsPhotos' : undefined,
          ))}
        </View>
        {pageIntro !== 'none' ? (
          <TouchableOpacity
            style={[styles.watchIntro, { backgroundColor: P.accent }]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              setIntroPlaying(true);
              setPreviewOpen(true);
            }}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={tr('providerProfile.ui.watchIntro')}
          >
            <Ionicons name="play" size={14} color={isDarkColor(P.accent) ? '#FFFFFF' : '#1A1815'} />
            <Text style={[styles.watchIntroText, { color: isDarkColor(P.accent) ? '#FFFFFF' : '#1A1815' }]}>{tr('providerProfile.ui.watchIntro')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
        <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.sectionReveal')}</Text>
        <Text style={[styles.sectionSub, { color: P.sub }]}>{tr('providerProfile.ui.sectionRevealHelp')}</Text>
        <View style={styles.motionChoices}>
          {PAGE_REVEALS.map(key => motionChoice(key, REVEAL_COPY[key][0], REVEAL_COPY[key][1], pageReveal === key, () => setPageReveal(key)))}
        </View>
      </View>
    </>
  );

  if (loading) {
    return (
      <View style={[styles.centred, { backgroundColor: P.bg }]}>
        <ActivityIndicator color={P.accent} />
      </View>
    );
  }

  return (
    <View style={[styles.bg, { backgroundColor: P.bg }]}>
      <FocusAwareStatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      <ImageCropModal
        uri={imageToCrop}
        accent={P.accent}
        onAccent={isDarkColor(P.accent) ? '#FFFFFF' : '#1A1815'}
        onCancel={() => setImageToCrop(null)}
        onDone={handleImageCropped}
      />
      <Lookbook
        visible={lookbookOpen}
        onClose={() => setLookbookOpen(false)}
        sample={LOOKBOOK_SAMPLE}
        onUseLook={takeLook}
        palette={P}
      />
      <Modal
        visible={previewOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => { setPreviewOpen(false); setTapPart(null); setIntroPlaying(false); }}
      >
        {/* A Modal is its own native surface, so it needs its own safe-area provider. */}
        <SafeAreaProvider>
          <BrandingPreviewFrame
            onClose={() => { setPreviewOpen(false); setTapPart(null); setIntroPlaying(false); }}
            pageStyle={pageStyle}
            onPickStyle={pickStyle}
            isLocked={key => limited && key !== DEFAULT_PAGE_STYLE}
            onLockedPress={() => {
              setPreviewOpen(false);
              showLocked();
            }}
            palette={P}
            thumb={{ gradient, accent: accentColor, sheet: sheetColor, cardColour: resolveProviderTheme(liveThemeKey).card, backgroundImage }}
            walkThrough={previewTourOwed}
            onWalkThroughShown={previewTourShown}
            // Mockup C "Arrange it here" (owner, 2026-12-19): only what sets
            // out the page (the picked style's own first, cut-out included),
            // not the sign-off or the intro and reveal, in a drawer that
            // changes the page behind it.
            options={(
              <>
                {cutoutSection || heroPhotosSection || pagePhotosSection || sectionTitlesSection ? (
                  <Text style={[styles.drawerOverline, { color: P.sub }]}>
                    {tr('providerProfile.ui.previewOptionsFor', { style: liveStyle.name })}
                  </Text>
                ) : null}
                {cutoutSection}
                {heroPhotosSection}
                {pagePhotosSection}
                {sectionTitlesSection}
                <Text style={[styles.drawerOverline, { color: P.sub }]}>{tr('providerProfile.ui.previewForEveryStyle')}</Text>
                {sectionOrderSection}
                {portraitSection}
                {policyPicturesSection}
                {cardShapeSection}
              </>
            )}
            optionsScrollEnabled={!sectionDragging}
            renderBar={tapPart ? bottomInset => (
              <CustomTapPanel
                part={tapPart}
                onPartChange={setTapPart}
                choices={customChoices}
                onPick={(key, value) => {
                  setCustomChoices(prev => withPart(prev, key, value));
                  pickStyle('custom');
                }}
                accent={accentColor}
                bottomInset={bottomInset}
              />
            ) : undefined}
          >
            <ProfileStylePreview
              themeKey={liveThemeKey}
              gradient={gradient}
              accent={accentColor}
              backgroundImage={backgroundImage}
              brandFont={brandFont}
              name={profileName}
              logoUri={logoUrl}
              logoFraming={logoFraming}
              portraitUri={portraitUrl}
              cutoutUri={cutoutUrl}
              metaLabels={metaLabels}
              pillLabels={pillLabels}
              kicker={heroKicker}
              location={heroLocation}
              photoUris={previewPhotoUris}
              photoFrames={previewPhotoFrames}
              portfolio={portfolioItems}
              photoPicks={pagePhotoPicks}
              content={previewContent}
              policyPages={previewPolicyPages}
              policyEdges={previewPolicyEdges}
              rating={previewRating}
              details={previewDetails}
              openingHours={previewHours}
              sectionOrder={sectionOrder}
              sectionTitles={ownSectionNames}
              // Clears the Options bar along the preview's foot.
              pinnedBarBottom={tapPart ? 40 : 120}
              editParts={tapPart ? { active: tapPart, onPress: setTapPart, accent: accentColor } : undefined}
              jumpTo={previewJump}
            >
              {/* Room for the Options bar, or the taller Tap Your Page panel. */}
              <View style={{ height: tapPart ? 150 : 90 }} />
            </ProfileStylePreview>
          </BrandingPreviewFrame>
          {/* Page Intro's "Watch it": the intro plays over the full preview. */}
          {introPlaying && pageIntro !== 'none' ? (
            <PageIntroOverlay
              intro={pageIntro}
              status="playing"
              photos={flipThroughPhotos(introPhotoUris) ?? []}
              name={profileName || tr('providerProfile.branding.previewName')}
              fontFamily={resolveProviderFontFamily(brandFont)}
              colours={{
                hero: gradient[0] ?? sheetColor,
                sheet: introPage,
                nameWindow: nameWindowScreen(introPage, sheetInk(introPage).text, !!liveStyle.barePage),
                accent: accentColor,
              }}
              focusY={Dimensions.get('window').height * 0.32}
              onClearing={() => {}}
              onDone={() => setIntroPlaying(false)}
            />
          ) : null}
        </SafeAreaProvider>
      </Modal>
      <SafeAreaView style={{ flex: 1 }}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll} scrollEnabled={!colourDragging && !sectionDragging}>

          {/* Header */}
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }}
            activeOpacity={0.7}
          >
            <Text style={[styles.backArrow, { color: P.text }]}>{'←'}</Text>
          </TouchableOpacity>
          <View style={styles.titleRow}>
            <Text style={[styles.title, { color: P.text }]}>{tr('providerProfile.businessProfile.branding.title')}</Text>
            {/* Replays the walk-through (brandingTour.ts). */}
            <TouchableOpacity
              ref={tourInfoRef}
              onPress={replayTour}
              hitSlop={10}
              activeOpacity={0.7}
              style={[styles.infoBtn, { backgroundColor: P.surface }]}
              accessibilityRole="button"
              accessibilityLabel="How to use Branding"
            >
              <Ionicons name="information" size={15} color={P.text} />
            </TouchableOpacity>
          </View>
          <Text style={[styles.subtitle, { color: P.sub }]}>
            {tr('providerProfile.branding.subtitle')}
          </Text>

          {/* Live preview: their colours, moving background and font. */}
          <View style={styles.previewWrapper}>
            {backgroundImage ? (
              <>
                <Image source={{ uri: backgroundImage }} style={styles.previewBg} resizeMode="cover" fadeDuration={0} blurRadius={blurBackground ? BACKGROUND_PHOTO_BLUR_RADIUS : 0} />
                <LinearGradient
                  colors={['rgba(0,0,0,0.18)', 'transparent', 'rgba(0,0,0,0.35)']}
                  locations={[0, 0.5, 1]}
                  style={StyleSheet.absoluteFill}
                />
              </>
            ) : (
              <ProfileHeroBackdrop colors={gradient} finish={heroFinish} motion={heroMotion} cartoonsLeft={previewWordsRight} contentArea={sheetColor} style={StyleSheet.absoluteFill} />
            )}
            {previewButton}
            <View style={styles.previewContent}>
              {/* Measured so the cartoon moving backgrounds play to the right
                  of these words, not behind them. */}
              <View style={styles.previewWords} onLayout={e => { const { x, width } = e.nativeEvent.layout; const right = Math.ceil(x + width); setPreviewWordsRight(prev => (prev === right ? prev : right)); }}>
              <View style={[styles.previewAccentChip, { backgroundColor: accentColor }]}>
                <Text style={withScriptRoom([styles.previewAccentLabel, { color: accentInk }])}>{tr('providerProfile.themePicker.accent')}</Text>
              </View>
              <Text style={[styles.previewName, { fontFamily: resolveProviderFontFamily(brandFont), fontSize: 20 * resolveProviderFontScale(brandFont), color: previewInk }, !previewOnLight && styles.previewShadow]}>{tr('providerProfile.branding.previewName')}</Text>
              <Text style={[styles.previewSub, { color: previewInk, opacity: 0.75 }]}>{tr('providerProfile.branding.previewSub')}</Text>
              </View>
            </View>
          </View>

          {/* Get ideas: example pages for anyone who can't yet picture theirs
              (owner, 2026-12-30). While a look from it is on, the card says
              so and offers Undo until they save. */}
          {triedLook ? (
            <View style={[styles.section, styles.ideasCard, { backgroundColor: P.card, borderColor: P.border }]}>
              <View style={styles.ideasWords}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{`You're trying ${triedLook.name}`}</Text>
                <Text style={[styles.sectionSub, { color: P.sub }]}>Your photos and words are still yours. Save to keep it.</Text>
              </View>
              <TouchableOpacity onPress={undoLook} activeOpacity={0.7} accessibilityRole="button" style={[styles.ideasButton, { borderColor: P.border }]}>
                <Text style={[styles.ideasButtonText, { color: P.text }]}>Undo</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              onPress={() => {
                Haptics.selectionAsync().catch(() => {});
                setLookbookOpen(true);
              }}
              activeOpacity={0.85}
              accessibilityRole="button"
              style={[styles.section, styles.ideasCard, { backgroundColor: P.card, borderColor: P.border }]}
            >
              <View style={styles.ideasWords}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>Not sure where to start?</Text>
                <Text style={[styles.sectionSub, { color: P.sub }]}>See every style shown a few different ways, then take the one you like.</Text>
              </View>
              <View style={[styles.ideasButton, { borderColor: P.border }]}>
                <Text style={[styles.ideasButtonText, { color: P.text }]}>Get ideas</Text>
              </View>
            </TouchableOpacity>
          )}

          {/* Layout / Colours / Name: one group of related settings at a time. */}
          <View ref={tourPartsRef} collapsable={false} style={[styles.partSwitch, { backgroundColor: P.surface }]}>
            {BRANDING_PARTS.map(p => {
              const selected = part === p.key;
              return (
                <TouchableOpacity
                  key={p.key}
                  style={[styles.partOption, selected && { backgroundColor: P.card }]}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    setPart(p.key);
                  }}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                >
                  <Text style={[styles.partLabel, { color: selected ? P.text : P.sub }]}>{p.label}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {part === 'layout' && (
            <>
              {/* Page style — the layout and decoration of the whole profile */}
              <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.pageStyle')}</Text>
                <Text style={[styles.sectionSub, { color: P.sub }]}>
                  {tr('providerProfile.ui.theLayoutOfYourWholeProfile')}
                </Text>
                {portfolioLoadState === 'ready' && portfolioItems.length === 0 ? (
                  <Text style={[styles.sectionSub, { color: P.sub }]}>
                    {tr('providerProfile.ui.addWorkPhotosInMyServices')}
                  </Text>
                ) : portfolioLoadState === 'error' ? (
                  <Text style={[styles.sectionSub, { color: P.sub }]}>
                    {tr('providerProfile.ui.yourWorkPhotosCouldNotBe')}
                  </Text>
                ) : null}
                <PageStylePicker
                  value={pageStyle}
                  onChange={pickStyle}
                  isLocked={key => limited && key !== DEFAULT_PAGE_STYLE}
                  onLockedPress={showLocked}
                  gradient={gradient}
                  accent={accentColor}
                  sheet={sheetColor}
                  cardColour={resolveProviderTheme(liveThemeKey).card}
                  backgroundImage={backgroundImage}
                  textColor={P.text}
                  subColor={P.sub}
                  borderColor={P.border}
                />
              </View>

              {/* This style's own settings, straight under the row. */}
              {heroPhotosSection}
              {sectionTitlesSection}

              {sectionOrderSection}

              {portraitSection}
              {cutoutSection}
              {policyPicturesSection}
              {cardShapeSection}
            </>
          )}

          {part === 'colours' && (
            <>
              {/* Profile theme — accent + card colour + backdrop sets */}
              <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.branding.theme')}</Text>
                <Text style={[styles.sectionSub, { color: P.sub }]}>
                  {tr('providerProfile.ui.twoBackdropColoursAndAnAccent')}
                </Text>
                <ProviderThemePicker
                  value={{ themeChoice, customBackdrop, customCard, customAccent, sheetColor }}
                  onChange={handleThemeChange}
                  pageStyle={liveStyle}
                  textColor={P.text}
                  subColor={P.sub}
                  borderColor={P.border}
                  sepColor={P.sep}
                  unlockedThemes={limited ? LINK_ONLY_THEMES : undefined}
                  onLockedPress={showLocked}
                  photoColours={photoColours}
                  photoColoursLoading={photoColoursLoading}
                  onChoosePhoto={chooseColourPhoto}
                  onColourDraggingChange={setColourDragging}
                />
              </View>

              {/* Hero finish — how the two backdrop colours are drawn */}
              <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.heroFinish')}</Text>
                <Text style={[styles.sectionSub, { color: P.sub }]}>
                  {backgroundImage
                    ? tr('providerProfile.ui.yourBackgroundPhotoIsShowingInstead')
                    : tr('providerProfile.ui.howYourTwoColoursBlendBehind')}
                </Text>
                {/* Spotlight and Haze have a background of their own all the
                    way down, so only the plain colour shows: say why the rest
                    are greyed out. */}
                {!backgroundImage && liveStyle.barePage && (liveStyle.hazePage || liveStyle.satinPage) ? (
                  <Text style={[styles.sectionSub, { color: P.sub }]}>
                    {tr('providerProfile.ui.styleHasOwnBackground', { style: liveStyle.name })}
                  </Text>
                ) : null}
                {/* Dimmed while a photo is showing: the photo covers the finish.
                    Eighteen finishes since 2026-12-05, so a rail you swipe,
                    opened at the one that's picked. */}
                <ScrollView
                  ref={finishRailRef}
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={[styles.finishRail, backgroundImage ? styles.finishRowCovered : null]}
                  contentContainerStyle={styles.finishRailContent}
                >
                  {HERO_FINISHES.map(f => {
                    const selected = heroFinish === f.key;
                    const locked = limited && !LINK_ONLY_HERO_FINISHES.includes(f.key);
                    const hidden = !finishShowsOnStyle(f.key, liveStyle);
                    return (
                      <TouchableOpacity
                        key={f.key}
                        style={[styles.finishRailOption, (locked || hidden) && styles.finishLocked]}
                        onLayout={selected ? e => {
                          if (finishRailScrolledRef.current) return;
                          finishRailScrolledRef.current = true;
                          finishRailRef.current?.scrollTo({ x: Math.max(0, e.nativeEvent.layout.x - 24), animated: false });
                        } : undefined}
                        onPress={() => {
                          if (hidden && !locked) return;
                          Haptics.selectionAsync().catch(() => {});
                          if (locked) showLocked();
                          else {
                            finishPickedRef.current = true;
                            setHeroFinish(f.key);
                          }
                        }}
                        activeOpacity={hidden && !locked ? 1 : 0.8}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled: hidden && !locked }}
                        accessibilityLabel={`${f.name}: ${f.description}${locked ? ', locked' : ''}`}
                      >
                        <View style={[styles.finishSwatch, { borderColor: selected ? P.text : P.border }, selected && styles.finishSwatchOn]}>
                          <ProfileHeroBackdrop colors={gradient} finish={f.key} contentArea={sheetColor} style={StyleSheet.absoluteFill} />
                          {locked && (
                            <View style={styles.finishLock}>
                              <Ionicons name="lock-closed" size={12} color="#FFFFFF" />
                            </View>
                          )}
                        </View>
                        <Text style={[styles.finishName, { color: selected ? P.text : P.sub }]}>{f.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Moving background — something moving gently behind the name */}
              <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.ui.movingBackground')}</Text>
                <Text style={[styles.sectionSub, { color: P.sub }]}>
                  {backgroundImage
                    ? tr('providerProfile.ui.yourBackgroundPhotoIsShowingInstead')
                    : tr('providerProfile.ui.somethingMovingGentlyBehindYourName')}
                </Text>
                {/* Each swatch moves as it would on the page, over the finish picked above. */}
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={[styles.finishRail, backgroundImage ? styles.finishRowCovered : null]}
                  contentContainerStyle={styles.finishRailContent}
                >
                  {HERO_MOTIONS.map(m => {
                    const selected = heroMotion === m.key;
                    const locked = limited && !LINK_ONLY_HERO_MOTIONS.includes(m.key);
                    return (
                      <TouchableOpacity
                        key={m.key}
                        style={[styles.finishRailOption, locked && styles.finishLocked]}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          if (locked) showLocked();
                          else setHeroMotion(m.key);
                        }}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${m.name}: ${m.description}${locked ? ', locked' : ''}`}
                      >
                        <View style={[styles.finishSwatch, { borderColor: selected ? P.text : P.border }, selected && styles.finishSwatchOn]}>
                          <ProfileHeroBackdrop colors={gradient} finish={heroFinish} motion={m.key} contentArea={sheetColor} style={StyleSheet.absoluteFill} />
                          {locked && (
                            <View style={styles.finishLock}>
                              <Ionicons name="lock-closed" size={12} color="#FFFFFF" />
                            </View>
                          )}
                        </View>
                        <Text style={[styles.finishName, styles.motionName, { color: selected ? P.text : P.sub }]} numberOfLines={2}>{m.name}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              </View>

              {/* Background image */}
              <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
                <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.branding.image')}</Text>
                <Text style={[styles.sectionSub, { color: P.sub }]}>
                  {tr('providerProfile.ui.aPhotoShowsBehindYourProfile')}
                </Text>
                <View style={styles.imageRow}>
                  {backgroundImage ? (
                    <Image source={{ uri: backgroundImage }} style={styles.imageThumb} resizeMode="cover" fadeDuration={0} />
                  ) : (
                    <View style={[styles.imagePlaceholder, { backgroundColor: P.surface, borderColor: P.border }]}>
                      <Text style={[styles.imagePlaceholderText, { color: P.sub }]}>{tr('providerProfile.branding.noImage')}</Text>
                    </View>
                  )}
                  <View style={styles.imageActions}>
                    <TouchableOpacity
                      style={[styles.imageBtn, { backgroundColor: accentColor }]}
                      onPress={pickImage}
                      activeOpacity={0.8}
                      disabled={uploadingImage}
                    >
                      {uploadingImage ? (
                        <ActivityIndicator color={isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740'} size="small" />
                      ) : (
                        <Text style={[styles.imageBtnText, { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>{backgroundImage ? tr('common.change') : tr('providerProfile.branding.chooseImage')}</Text>
                      )}
                    </TouchableOpacity>
                    {backgroundImage && (
                      <TouchableOpacity
                        style={[styles.imageBtn, styles.imageBtnRemove, { borderColor: P.border }]}
                        onPress={removeImage}
                        activeOpacity={0.8}
                      >
                        <Text style={[styles.imageBtnText, { color: P.sub }]}>{tr('common.remove')}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                </View>
                {/* Our ready-made backgrounds, for a provider without a
                    photo of their own (owner, 2026-12-31: "both"). */}
                <Text style={[styles.readyTitle, { color: P.sub }]}>{tr('providerProfile.branding.readyBackgrounds')}</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.readyRow}>
                  {READY_BACKGROUNDS.map(bg => {
                    const picked = !!backgroundImage && readyBackgroundKey === bg.key;
                    return (
                      <TouchableOpacity
                        key={bg.key}
                        onPress={() => {
                          Haptics.selectionAsync().catch(() => {});
                          void chooseReadyBackground(bg);
                        }}
                        disabled={uploadingImage}
                        activeOpacity={0.8}
                        accessibilityRole="button"
                        accessibilityState={{ selected: picked }}
                        accessibilityLabel={tr('providerProfile.branding.useReadyBackground', { name: bg.name })}
                        style={[styles.readyThumb, { borderColor: picked ? accentColor : P.border }, picked && styles.readyThumbPicked]}
                      >
                        <Image source={bg.source} style={styles.readyImage} resizeMode="cover" fadeDuration={0} />
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
                {/* Blur the photo behind the page, so it reads as colour and
                    light rather than a picture (owner, 2026-12-31). Off to
                    start with; only shown once there's a photo to blur. */}
                {backgroundImage ? (
                  <View style={[styles.switchRow, styles.blurRow, { borderTopColor: P.border }]}>
                    <View style={styles.switchText}>
                      <Text style={[styles.blurTitle, { color: P.text }]}>{tr('providerProfile.branding.blurPhoto')}</Text>
                      <Text style={[styles.sectionSub, styles.blurSub, { color: P.sub }]}>
                        {blurBackground ? tr('providerProfile.branding.blurPhotoOn') : tr('providerProfile.branding.blurPhotoOff')}
                      </Text>
                    </View>
                    <Switch
                      value={blurBackground}
                      onValueChange={on => {
                        Haptics.selectionAsync().catch(() => {});
                        setBlurBackground(on);
                      }}
                      trackColor={{ false: isDarkMode ? '#3A3A3C' : '#D1D1D6', true: P.accent }}
                      thumbColor={blurBackground ? '#fff' : isDarkMode ? '#E5E5EA' : '#f4f3f4'}
                      accessibilityLabel={tr('providerProfile.branding.blurPhoto')}
                    />
                  </View>
                ) : null}
              </View>
            </>
          )}

          {part === 'custom' && (
            <CustomPageMaker
              choices={customChoices}
              onChange={setCustomChoices}
              active={pageStyle === 'custom'}
              onUse={() => pickStyle('custom')}
              brandFont={brandFont}
              onBrandFontChange={setBrandFont}
              cardShape={cardShape}
              onCardShapeChange={setCardShape}
              onOpenColours={() => setPart('colours')}
              onOpenTapEdit={() => { setTapPart('top'); setPreviewOpen(true); }}
              locked={limited}
              onLockedPress={showLocked}
              accent={accentColor}
              P={P}
            />
          )}

          {part === 'layout' && selfieSignOffSection}
          {part === 'layout' && pageMotionSections}

          {part === 'name' && takesMonogramLetters(pageStyle) && (
            // Monogram's top draws these letters: the first as a tall capital,
            // the second in script across it. Empty takes their initials.
            <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
              <Text style={[styles.sectionTitle, { color: P.text }]}>Your monogram</Text>
              <Text style={[styles.sectionSub, { color: P.sub }]}>
                Up to three letters for the top of your page, in capitals, lowercase or a mix. With two, the second is in script across the first. With three, the middle one is in script between the other two. Leave it empty to use the first letters of your business name.
              </Text>
              <TextInput
                value={monogramLetters}
                onChangeText={text => setMonogramLetters(cleanMonogramLetters(text))}
                placeholder="Abc"
                placeholderTextColor={P.sub}
                maxLength={MONOGRAM_MAX_LETTERS}
                autoCapitalize="none"
                autoCorrect={false}
                spellCheck={false}
                autoComplete="off"
                accessibilityLabel="Your monogram letters"
                style={[styles.monogramInput, { color: P.text, borderColor: P.border, backgroundColor: P.surface }]}
              />
            </View>
          )}

          {part === 'name' && (
            // The name's lettering at the top of the page (owner, 2026-12-08:
            // "AA Ab aa"; Aa added 2026-12-30 for names typed in capitals). Nothing picked keeps the style's own capitals or
            // lowercase; tapping the picked one again goes back to that.
            <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
              <Text style={[styles.sectionTitle, { color: P.text }]}>Capitals</Text>
              <Text style={[styles.sectionSub, { color: P.sub }]}>
                {`How your business name is lettered at the top of your page. Pick nothing to keep ${getPageStyle(pageStyle).name}'s own.`}
              </Text>
              <View style={styles.titleChoiceRow}>
                {NAME_CASES.map(choice => {
                  const on = nameCase === choice;
                  return (
                    <TouchableOpacity
                      key={choice}
                      style={[styles.titleChoice, { borderColor: on ? P.text : P.border, backgroundColor: P.surface }]}
                      onPress={() => {
                        Haptics.selectionAsync().catch(() => {});
                        setNameCase(on ? null : choice);
                      }}
                      activeOpacity={0.85}
                      accessibilityRole="button"
                      accessibilityState={{ selected: on }}
                      accessibilityLabel={NAME_CASE_LABELS[choice]}
                    >
                      <Text style={[styles.nameCaseSample, { color: P.text }]} numberOfLines={1}>{NAME_CASE_SAMPLES[choice]}</Text>
                      <Text style={[styles.titleChoiceLabel, { color: P.sub }]}>{NAME_CASE_LABELS[choice]}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          )}

          {part === 'name' && (
            <View style={[styles.section, { backgroundColor: P.card, borderColor: P.border }]}>
              <Text style={[styles.sectionTitle, { color: P.text }]}>{tr('providerProfile.branding.font')}</Text>
              <Text style={[styles.sectionSub, { color: P.sub }]}>
                {getPageStyle(pageStyle, customChoices).titlesTakeNameFont
                  // Maison: the font letters the name and every section's titles.
                  ? `Your business name and the titles across your page. Tap your font again to unselect it and go back to ${getPageStyle(pageStyle).name}'s own lettering.`
                  : keepsOwnLettering
                  ? `How your business name appears on your profile. Tap your font again to unselect it and go back to ${getPageStyle(pageStyle).name}'s own lettering.`
                  : `${tr('providerProfile.ui.howYourBusinessNameAppearsOn')} Tap your font again to unselect it and go back to Classic.`}
              </Text>
              <ProviderFontPicker
                value={brandFont}
                onChange={setBrandFont}
                accentColor={accentColor}
                textColor={P.text}
                subColor={P.sub}
                borderColor={P.border}
                cardColor={P.surface}
                unlockedFonts={limited ? LINK_ONLY_FONTS : undefined}
                onLockedPress={showLocked}
              />
            </View>
          )}

        </ScrollView>
        {/* Save stays on screen, so there is no scrolling to the end to find it. */}
        <View style={[styles.saveBar, { backgroundColor: P.bg, borderTopColor: P.border }]}>
          <TouchableOpacity
            style={[styles.saveBtn, { backgroundColor: accentColor, opacity: saving ? 0.7 : 1 }]}
            onPress={handleSave}
            activeOpacity={0.85}
            disabled={saving || uploadingImage}
          >
            {saving ? (
              <ActivityIndicator color={isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740'} />
            ) : (
              <Text style={[styles.saveBtnText, { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>{tr('providerProfile.kit.saveChanges')}</Text>
            )}
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <FullCervicedLockedSheet
        visible={lockedOpen}
        title={tr('providerProfile.ui.unlockTheRestOfYourBranding')}
        note="You can use the App, Blush, Grey and Charcoal colours, the Classic, Chunky & Rounded, Smooth & Rounded and Bakbak fonts, and the Blend finish now."
        onClose={() => setLockedOpen(false)}
        onSeeMore={() => navigation.navigate('FullCervicedFeatures')}
      />
      {/* Waits behind Preview and the locked sheet rather than stacking on them. */}
      <CoachMarkTour
        visible={showTour && isFocused && !previewOpen && !lockedOpen}
        steps={tourSteps}
        onFinish={finishTour}
      />
    </View>
  );
}

/** Branding's drawing of a Policy Pictures choice other than Melt in and
 *  Bleed: the profile as grey lines, with the pages drawn in that design. */
function PolicyLookSmallPreview({ look, pageColour, sheet }: { look: Exclude<PolicyPictureLook, 'melt' | 'bleed'>; pageColour: string; sheet: string }) {
  const line = isDarkColor(sheet) ? 'rgba(255,255,255,0.28)' : 'rgba(38,32,30,0.16)';
  const lines = (
    <>
      <View style={[styles.smallLine, { backgroundColor: line }]} />
      <View style={[styles.smallLine, styles.smallLineShort, { backgroundColor: line }]} />
      <View style={[styles.smallLine, { backgroundColor: line }]} />
    </>
  );
  return (
    <View style={styles.smallPreview}>
      {look === 'story' ? (
        <View style={styles.smallRings}>
          <View style={[styles.smallRing, { borderColor: pageColour }]} />
        </View>
      ) : null}
      {lines}
      {look === 'thumbs' ? (
        <View style={styles.smallThumbs}>
          {[0, 1, 2].map(i => <View key={i} style={[styles.smallThumb, { backgroundColor: pageColour }]} />)}
        </View>
      ) : null}
      {look === 'button' ? (
        <View style={[styles.smallButton, { borderColor: line }]}>
          <View style={[styles.smallButtonDoc, { backgroundColor: pageColour }]} />
          <View style={[styles.smallLine, styles.smallLineShort, { backgroundColor: line, height: 3 }]} />
        </View>
      ) : null}
      {look === 'framed' ? (
        <View style={styles.smallFrame}>
          <View style={[styles.smallFramePage, { backgroundColor: pageColour }]} />
        </View>
      ) : null}
      {look === 'swipe' ? (
        <>
          <View style={styles.smallSwipeRow}>
            <View style={[styles.smallSwipePage, { backgroundColor: pageColour }]} />
            <View style={[styles.smallSwipePage, styles.smallSwipeNext, { backgroundColor: pageColour }]} />
          </View>
          <View style={styles.smallDots}>
            {[1, 0.3, 0.3].map((opacity, i) => <View key={i} style={[styles.smallDot, { backgroundColor: pageColour, opacity }]} />)}
          </View>
        </>
      ) : null}
      {look === 'fan' ? (
        <View style={styles.smallFan}>
          {[-10, 10, 0].map(tilt => (
            <View key={tilt} style={[styles.smallFanCard, { backgroundColor: pageColour, opacity: tilt === 0 ? 1 : 0.6, transform: [{ translateX: tilt * 0.7 }, { rotate: `${tilt}deg` }] }]} />
          ))}
        </View>
      ) : null}
      {look === 'peek' ? (
        <View style={styles.smallPeek}>
          <LinearGradient colors={[pageColour, sheet]} style={StyleSheet.absoluteFill} />
        </View>
      ) : null}
      {look === 'story' ? lines : null}
    </View>
  );
}

/** Branding → Name's four lettering choices, drawn as their own letters. */
const NAME_CASE_SAMPLES: Readonly<Record<NameCase, string>> = { upper: 'AA', asWritten: 'Ab', normal: 'Aa', lower: 'aa' };
const NAME_CASE_LABELS: Readonly<Record<NameCase, string>> = { upper: 'Capitals', asWritten: 'As written', normal: 'Normal', lower: 'Lowercase' };

// Each photo spot's name and where it sits, in the Options drawer.
const PHOTO_SPOT_LABEL = {
  tagMe: 'providerProfile.pagePhotos.tagMe',
  about: 'providerProfile.pagePhotos.about',
  policies: 'providerProfile.pagePhotos.policies',
  menu: 'providerProfile.pagePhotos.menu',
} as const satisfies Record<PagePhotoSpot, TranslationKey>;
const PHOTO_SPOT_HINT = {
  tagMe: 'providerProfile.pagePhotos.tagMeHint',
  about: 'providerProfile.pagePhotos.aboutHint',
  policies: 'providerProfile.pagePhotos.policiesHint',
  menu: 'providerProfile.pagePhotos.menuHint',
} as const satisfies Record<PagePhotoSpot, TranslationKey>;

const styles = StyleSheet.create({
  photoSpot: { marginTop: 14 },
  photoSpotTitle: { fontSize: 14, fontWeight: '600', marginBottom: 2 },
  photoSpotHint: { fontSize: 12, lineHeight: 16, marginBottom: 8 },
  // Business Name Font on a style that letters the name itself.
  bg:      { flex: 1 },
  centred: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll:  { paddingHorizontal: 20, paddingBottom: 24 },

  backBtn:   { marginTop: 12, marginBottom: 24 },
  backArrow: { fontSize: 22, fontWeight: '900' },
  title:     { fontFamily: 'BakbakOne-Regular', fontSize: 26, marginBottom: 6 },
  titleRow:  { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  infoBtn:   { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  subtitle:  { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 13, marginBottom: 28, opacity: 0.8 },

  previewWrapper: {
    height: 180,
    borderRadius: 18,
    overflow: 'hidden',
    marginBottom: 16,
    justifyContent: 'flex-end',
  },
  previewBg: {
    ...StyleSheet.absoluteFill,
  },
  ideasCard: { flexDirection: 'row', alignItems: 'center' },
  ideasWords: { flex: 1, marginRight: 12 },
  ideasButton: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  ideasButtonText: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },
  previewButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 14,
    borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.92)',
  },
  previewButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    color: '#1F1A18',
  },
  previewContent: {
    padding: 18,
  },
  previewWords: { alignSelf: 'flex-start' },
  previewAccentChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    marginBottom: 8,
  },
  previewAccentLabel: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 9,
    color: '#fff',
    letterSpacing: 1.2,
  },
  previewName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 20,
    color: '#fff',
  },
  previewShadow: {
    textShadowColor: 'rgba(0,0,0,0.4)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  previewSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 11,
    color: 'rgba(255,255,255,0.75)',
    marginTop: 2,
  },

  partSwitch: {
    flexDirection: 'row',
    padding: 4,
    gap: 4,
    borderRadius: 14,
    marginBottom: 20,
  },
  partOption: {
    flex: 1,
    minHeight: 38,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  partLabel: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },

  section: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.07,
    shadowRadius: 8,
    elevation: 2,
  },
  sectionTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    marginBottom: 4,
  },
  portraitRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  portrait: { width: 84, height: 84, borderRadius: 42, borderWidth: 1.5 },
  portraitEmpty: { alignItems: 'center', justifyContent: 'center', borderStyle: 'dashed' },
  // A cut-out is tall and see-through: shown whole on a soft square, not cropped to a circle.
  cutoutThumb: { borderRadius: 16 },
  portraitPlus: { fontSize: 30, lineHeight: 34 },
  portraitActions: { gap: 12 },
  portraitAction: { fontFamily: 'BakbakOne-Regular', fontSize: 14 },
  titleChoiceRow: { flexDirection: 'row', gap: 10, marginTop: 12 },
  titleChoice: { flex: 1, borderWidth: 1.5, borderRadius: 14, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', gap: 4 },
  titleChoiceCaps: { fontFamily: 'Archivo-ExtraBold', fontSize: 13 },
  titleChoiceScript: { fontFamily: 'GreatVibes_400Regular', fontSize: 20, lineHeight: 26, paddingHorizontal: 4 },
  titleChoiceLabel: { fontSize: 11 },
  nameCaseSample: { fontFamily: 'Archivo-ExtraBold', fontSize: 22, letterSpacing: 1 },
  monogramInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    fontFamily: 'Italiana_400Regular',
    fontSize: 28,
    letterSpacing: 6,
    alignSelf: 'flex-start',
    minWidth: 120,
    textAlign: 'center',
  },
  // Outline's sign-off: the words on the left, the switch on the right.
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  motionChoices: { gap: 8 },
  motionChoice: { borderWidth: 1.5, borderRadius: 14, paddingVertical: 11, paddingHorizontal: 14, gap: 3 },
  motionChoiceOff: { opacity: 0.55 },
  motionChoiceName: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },
  motionChoiceHelp: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12, lineHeight: 16 },
  watchIntro: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, marginTop: 12, paddingVertical: 9, paddingHorizontal: 16, borderRadius: 999 },
  watchIntroText: { fontFamily: 'BakbakOne-Regular', fontSize: 13 },
  switchText: { flex: 1 },
  blurRow: { marginTop: 14, paddingTop: 14, borderTopWidth: StyleSheet.hairlineWidth },
  readyTitle: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 12, marginTop: 16, marginBottom: 8 },
  readyRow: { gap: 8, paddingRight: 4 },
  readyThumb: { width: 54, height: 96, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  readyThumbPicked: { borderWidth: 2 },
  readyImage: { width: '100%', height: '100%' },
  blurTitle: { fontSize: 15, fontWeight: '600' },
  blurSub: { marginTop: 2, marginBottom: 0 },
  sectionSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 12,
    marginBottom: 16,
    opacity: 0.8,
  },

  finishRow: { flexDirection: 'row', gap: 10 },
  finishRowCovered: { opacity: 0.45 },
  // Bleeds to the card's edges so the swatches scroll under its padding.
  finishRail: { marginHorizontal: -18 },
  finishRailContent: { paddingHorizontal: 18, gap: 10 },
  finishRailOption: { width: 64, alignItems: 'center', gap: 6 },
  // "Flowing Finish" takes two lines under its swatch.
  motionName: { textAlign: 'center' },
  finishOption: { flex: 1, alignItems: 'center', gap: 6 },
  finishSwatch: {
    width: '100%',
    aspectRatio: 0.8,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  finishSwatchOn: { borderWidth: 2.5 },
  finishLocked: { opacity: 0.55 },
  finishLock: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.25)' },
  policyLookGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  policyLookOption: { width: '31%', flexGrow: 1 },
  // The small choices: the profile as grey lines, with circles, thumbnails or a button.
  smallPreview: { flex: 1, paddingHorizontal: 10, paddingVertical: 10, gap: 6 },
  smallLine: { height: 4, borderRadius: 2, width: '85%' },
  smallLineShort: { width: '55%' },
  smallRings: { flexDirection: 'row', gap: 5, marginBottom: 4 },
  smallRing: { width: 18, height: 18, borderRadius: 9, borderWidth: 2 },
  smallThumbs: { flexDirection: 'row', gap: 5, marginTop: 4 },
  smallThumb: { width: 16, height: 22, borderRadius: 2 },
  smallButton: { height: 14, borderRadius: 4, borderWidth: 1, marginTop: 4, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 4, gap: 3 },
  smallButtonDoc: { width: 5, height: 7, borderRadius: 1 },
  smallFrame: { alignSelf: 'center', padding: 3, marginTop: 2, backgroundColor: '#FFFFFF', shadowColor: '#000000', shadowOpacity: 0.15, shadowRadius: 3, shadowOffset: { width: 0, height: 1 } },
  smallFramePage: { width: 34, height: 40 },
  smallSwipeRow: { flexDirection: 'row', gap: 4, marginTop: 2, overflow: 'hidden' },
  smallSwipePage: { width: '78%', height: 40, borderRadius: 2 },
  smallSwipeNext: { opacity: 0.5 },
  smallDots: { flexDirection: 'row', gap: 3, alignSelf: 'center' },
  smallDot: { width: 4, height: 4, borderRadius: 2 },
  smallFan: { height: 48, alignItems: 'center', justifyContent: 'center', marginTop: 2 },
  smallFanCard: { position: 'absolute', width: 26, height: 36, borderRadius: 2 },
  smallPeek: { height: 40, borderRadius: 2, overflow: 'hidden', marginTop: 2 },
  policyLookPreview: { height: 116, borderRadius: 14, borderWidth: 1.5, overflow: 'hidden', justifyContent: 'center' },
  policyLookFade: { height: 18 },
  policyLookWave: { height: 12, marginTop: 6, borderTopLeftRadius: 60, borderTopRightRadius: 14 },
  policyLookWaveBottom: { marginTop: 0, marginBottom: 6, borderTopLeftRadius: 0, borderTopRightRadius: 0, borderBottomLeftRadius: 14, borderBottomRightRadius: 60 },
  policyLookPage: { height: 54, paddingHorizontal: 14, justifyContent: 'center', gap: 6 },
  policyLookLine: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.75)', width: '80%', alignSelf: 'center' },
  policyLookLineShort: { width: '55%' },
  policyLookDescription: { fontSize: 11, lineHeight: 14, marginTop: 2 },
  finishName: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 11 },

  // Card Shape previews: a mini category-pill row over a mini service card.
  shapePreview: {
    width: '100%',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 10,
  },
  shapePillRow: { flexDirection: 'row', gap: 6 },
  shapePill: { width: 44, height: 16, borderRadius: 8 },
  shapePillIdle: { backgroundColor: 'rgba(255,255,255,0.85)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(0,0,0,0.12)' },
  shapeCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 8,
    borderRadius: 14,
    backgroundColor: 'rgba(255,255,255,0.85)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(0,0,0,0.12)',
  },
  shapeSquare: { borderRadius: 0 },
  // The service photo stays a circle in both shapes, as on the profile.
  shapeThumb: { width: 22, height: 22, borderRadius: 11, opacity: 0.7 },
  shapeLines: { flex: 1, gap: 4 },
  shapeLineLong: { height: 5, borderRadius: 2.5, backgroundColor: 'rgba(0,0,0,0.18)', width: '85%' },
  shapeLineShort: { height: 5, borderRadius: 2.5, backgroundColor: 'rgba(0,0,0,0.1)', width: '50%' },

  imageRow:    { flexDirection: 'row', alignItems: 'center', gap: 14 },
  imageThumb:  { width: 80, height: 80, borderRadius: 12 },
  imagePlaceholder: {
    width: 80, height: 80, borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center', justifyContent: 'center',
  },
  imagePlaceholderText: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 10, textAlign: 'center' },
  imageActions: { flex: 1, gap: 8 },
  imageBtn: {
    paddingVertical: 10, paddingHorizontal: 16,
    borderRadius: 12, alignItems: 'center',
  },
  imageBtnRemove: {
    backgroundColor: 'transparent',
    borderWidth: StyleSheet.hairlineWidth,
  },
  imageBtnText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    color: '#fff',
  },

  saveBar: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 6,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  saveBtn: {
    minHeight: 52,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Headings inside the full Preview's Options drawer.
  drawerOverline: { fontFamily: 'BakbakOne-Regular', fontSize: 11, letterSpacing: 1.4, textTransform: 'uppercase', marginTop: 18, marginBottom: 10 },
  saveBtnText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    color: '#fff',
    letterSpacing: 0.5,
  },
});
