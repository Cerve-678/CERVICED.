import { useDescriptionTopics } from '../../features/providers/useDescriptionTopics';
import { SKIN_TONES } from '../../constants/skinTones';
import React, { useState, useCallback, useMemo, useRef, useEffect, useContext, createContext } from 'react';
import { memoWhileHidden } from '../../components/memoWhileHidden';
import { FreezeWhenFar } from '../../components/FreezeWhenFar';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
  StatusBar,
  FlatList,
  Dimensions,
  Alert,
  TextInput,
  Modal,
  Platform,
  Keyboard,
  ActivityIndicator,
  Switch,
  Animated,
  PanResponder,
  useWindowDimensions,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { ImageCropModal } from '../../components/ImageCropModal';
import { TapToEditTextInput } from '../../components/TapToEditTextInput';
import type { ViewInstance } from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import ReAnimated, { LinearTransition } from 'react-native-reanimated';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView, WindowControlsInsetProvider } from '../../components/SafeArea';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import ProfileHeroBackdrop from '../../features/providers/ProfileHeroBackdrop';
import { StackScreenProps } from '@react-navigation/stack';
import { useRoute, type RouteProp } from '@react-navigation/native';
import { useHideTabBar } from '../../navigation/useHideTabBar';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
// Icon imports
import { BellIcon } from '../../components/IconLibrary';
import CategoryTabPill from '../../features/providers/CategoryTabPill';
import { ProfileStylePreview } from '../../features/providers/ProfileStylePreview';
import { heroLabelsFrom, previewContentFrom, previewDetailsFrom } from '../../features/providers/previewContent';
import { policyImageEdges, policyImageUrls } from '../../features/providers/policyImages';
import { heroPhotosForPage } from '../../features/providers/heroPhotos';
import { getPageStyle, heroPhotoPickLimit } from '../../constants/pageStyles';
import { heroPhotoFramesOf } from '../../features/providers/HeroPhoto';
import { DEFAULT_PROVIDER_FONT } from '../../constants/providerFonts';
import AddressPicker from '../../components/AddressPicker';
import { Ionicons } from '@expo/vector-icons';

// Theme import — this screen never follows the APP's dark/light mode (see
// useScreenStyles/useChrome and InfoRegChromeContext further down), so
// useTheme() is never called here. The chrome comes from
// features/provider-registration/infoRegChromeTheme: the app default during
// first-time signup, then the provider's own branding once they're editing.
import {
  APP_DEFAULT_CHROME_THEME,
  resolveChromeTheme,
  type InfoRegChromeTheme,
} from '../../features/provider-registration/infoRegChromeTheme';
import { HAIR_TYPES } from '../../constants/hairTypes';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';

// Auth
import { useAuth } from '../../contexts/AuthContext';
import { useAppDialog } from '../../components/AppDialog';

// Supabase registration service
import { saveProviderToSupabase, saveOneServiceToSupabase, loadProviderFromSupabase, getCachedProviderData, saveProviderPolicies, loadProviderPolicies, uploadToStorage, ServiceDescriptionVerificationError } from '../../services/providerRegistrationService';
import type { ProviderRegistrationData, ServiceImageDraft } from '../../services/providerRegistrationService';
import { normalizeExternalBookingUrl } from '../../features/providers/externalBookingLink';
import { ExpandableAboutText, revealIfScrolledPast } from '../../features/providers/ExpandableAboutText';
import { transferFromAcuity } from '../../services/acuityTransferService';
import { loadListingClaim, isClaimGuardError, displayHandle, type ProviderClaim } from '../../services/providerClaimService';
import { getProviderPortfolio, addPortfolioItem, deletePortfolioItem, getProviderIdForUserId, getUserSignupPrefillInfo, getUserBusinessInfo, replaceMyProviderSpecialties, getProviderSpecialties, removePortfolioStorageObject, getMyProviderTermsText, saveMyProviderTermsText, getServiceDescriptionHistory, saveServiceDescriptionDraft, getMyProviderRelease } from '../../services/databaseService';
import type { ServiceDescriptionRevision } from '../../services/databaseService';
import { splitPortfolioByKind, VENUE_PORTFOLIO_CATEGORY } from '../../features/providers/venuePhotos';
import type { DbPortfolioItem, LogoCardFrame, LogoCardSlot } from '../../types/database';
import { FramedLogo, LogoCircle } from '../../components/FramedLogo';
import { LogoCardFramer } from '../../features/provider-registration/LogoCardFramer';
import { slotsPillText } from '../../utils/slotsRowText';
import { DEFAULT_RELEASE_TIME, releaseTimeLabel } from '../../utils/bookingHorizon';
import { ReleaseDayPicker, RELEASE_DAY_EXPLAINER } from '../../features/business-details/ReleaseDayPicker';
import { LOGO_CARD_SIZES } from '../../utils/logoFraming';

import {
  DEFAULT_PROVIDER_THEME,
  parseThemeKey,
  resolveProviderTheme,
  themeBrandingColours,
  withAlpha,
  isDarkColor,
  blend,
} from '../../constants/providerThemes';

// Navigation types
import { ProfileStackParamList, type ProviderServicesStackParamList } from '../../navigation/types';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { logger } from '../../utils/logger';
import { openLegalPage } from '../../utils/legalPage';
import { reorderCategoriesWithinType } from '../../utils/reorderCategories';
import { formatLongDate } from '../../utils/dateUtils';
import { ServiceImageCarousel } from '../../features/provider-registration/ServiceImageCarousel';
import { useVerticalDragReorder } from '../../features/provider-registration/useVerticalDragReorder';
import { ProviderSpecialitiesSection } from '../../features/providers/ProviderProfileSections';
import { DurationPicker } from '../../features/provider-registration/DurationPicker';
import { BufferPicker, bufferOptionLabel } from '../../features/provider-registration/BufferPicker';
import { SERVICE_BUFFER_BEFORE_OPTS, SERVICE_BUFFER_AFTER_OPTS } from '../../features/business-details/options';
import { ChipSelect } from '../../features/provider-registration/ChipSelect';
import {
  BOOKING_INSTRUCTION_SUGGESTIONS,
  selectedBookingInstructions,
  toggleBookingInstruction,
} from '../../features/business-details/bookingInstructions';
import AreaPicker from '../../components/AreaPicker';
import { RequiredLabel } from '../../features/provider-registration/RequiredLabel';
import { createServiceDraft, upsertServiceInList } from '../../features/provider-registration/serviceDraft';
import { serviceTypeOptionsFor, type ServiceTypeKey } from '../../constants/serviceTypes';
import { fillProfileFromSignup } from '../../features/provider-registration/signupAnswers';
import {
  keepUnpublishedServices, readUnpublishedServices, unpublishedServicesOf, withUnpublishedServices,
} from '../../features/provider-registration/unpublishedServices';
import {
  applyRuleToServices,
  defaultAddOnKeysForCategory,
  mergeAddOns,
  removeAddOnFromServices,
  removeCategoryFromLibrary,
  renameCategoryInLibrary,
  MAX_ADD_ONS,
  type AddOnLibraryItem,
} from '../../features/provider-registration/addOnLibrary';
import { AddOnLibrarySection } from '../../features/provider-registration/AddOnLibrarySection';
import { AddOnEditorModal, type AddOnEditorResult } from '../../features/provider-registration/AddOnEditorModal';
import { ServiceAddOnsField } from '../../features/provider-registration/ServiceAddOnsField';
import { InfoRegPager } from '../../features/provider-registration/InfoRegPager';
import {
  CATEGORY_KINDS,
  OCCASION_TAGS_BY_CATEGORY,
  OCCASION_TAGS_DEFAULT,
  OUTCOME_TAGS_BY_CATEGORY,
  SERVICE_TEMPLATES_BY_CATEGORY,
  STYLE_TAGS_BY_CATEGORY,
  TECHNIQUE_TAGS_BY_CATEGORY,
  TREND_NAMES_BY_CATEGORY,
  DESCRIPTION_PROBLEM_COPY,
  TAG_GROUP_KEYS,
  audiencesOfRow,
  descriptionProblem,
  hasNoTags,
  inferCategoryKind,
  mergeTagGroups,
  parseTypedTags,
  suggestServiceDetails,
  tagLabel,
  toggleAudience,
  type CategoryKind,
  type ServiceAudienceKey,
  type ServiceTagGroups,
  type ServiceTemplate,
  matchTypedTag,
  suggestedFirst,
} from '../../features/providers/serviceTags';
import {
  INFO_REG_SECTIONS as EDITOR_SECTIONS,
  LINK_ONLY_INFO_REG_SECTIONS as LINK_ONLY_EDITOR_SECTIONS,
  infoRegSectionIndex,
  type InfoRegSectionKey as EditorSectionKey,
} from '../../features/provider-registration/infoRegSections';
import { toUserMessage } from '../../utils/userFacingError';
import { PackFormHint, type PackFormKind } from '../../features/info-packs/PackFormHint';
import { TOUR_KEYS } from '../../utils/coachMarkTours';

import {
  ADDRESS_RELEASE_OPTS,
  BUSINESS_TYPE_OPTS,
  businessTypeLabel,
  isAddressReleaseAllowed,
  reconcileAddressReleasePolicy,
  ALL_SERVICE_TYPE_OPTS,
  SERVICE_CATEGORY_OPTS,
  SERVICE_TYPE_OPTS,
  type AddressReleasePolicy,
  type BusinessType,
} from '../../features/business-details/options';
import { readableDialog, readableSheet } from '../../constants/readableWidth';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';

type InfoRegScreenProps = StackScreenProps<ProfileStackParamList, 'ProfileMain'>;




/**
 * Tap feedback. This screen is the longest form in the app and had haptics on
 * only 8 of its ~50 controls, so a chip tap felt dead while the section "Next"
 * button beside it didn't — inconsistent feedback reads as an unresponsive
 * control, not as restraint. One helper per intent, so each control's feedback
 * is a decision rather than whatever the nearest line happened to use:
 *   tapSelect — picking or toggling something (chips, pills, tabs, suggestions)
 *   tapLight  — navigational chrome (close, cancel, back, skip)
 *   tapMedium — a committing action (save, submit, add, publish)
 *   tapWarn   — removing something
 * All .catch()ed: haptics reject on simulators and unsupported hardware, and a
 * failed buzz must never take the form action down with it.
 */
const tapSelect = () => { Haptics.selectionAsync().catch(() => {}); };
const tapLight  = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
const tapMedium = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); };
const tapWarn   = () => { Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {}); };

// Hero → content transition, copied from ProviderProfileScreen: the logo/name/
// rating/slots float directly over the hero photo/gradient, then the content
// sheet rises over it with a rounded lip. Keep this in sync with that screen.
const PREVIEW_SHEET_LIP_RADIUS = 36;

// SERVICE_CATEGORY_OPTS (imported above) replaces what used to be a second,
// separately-maintained copy of these seven strings in this file.
const SERVICE_CATEGORIES: readonly string[] = SERVICE_CATEGORY_OPTS;

// Chips show the human label, never the raw DB code — 'MUA' is a column value,
// not a word a provider should have to recognise as "Makeup". Resolves against
// the full list so a provider stamped with a retired type still reads properly
// in the locked view.
const serviceTypeLabelFor = (value: string): string =>
  ALL_SERVICE_TYPE_OPTS.find(o => o.value === value)?.label ?? value;

// businessTypeLabel() from the canonical table replaces what used to be a
// fourth copy of these four strings in this file.

// Maps a missing-required roll-up label (sectionSummaries' own row.label) to
// the registerField() key of its actual input, for the roll-up's tap-to-jump.
// Only 'Business name' and "Where you're based" have a registered field to
// scroll to today — 'Business type' and 'Full address' aren't wrapped in
// registerField, so tapping those chips still pages to the right section
// (Address Confirmation) but can't scroll further to the specific field.
const MISSING_FIELD_KEY: Partial<Record<string, string>> = {
  'Business name': 'businessName',
  "Where you're based": 'location',
};

// Stable empty references for the pre-save-attempt display state (see
// hasAttemptedSave) — plain `[]`/`new Set()` literals inline would be a new
// reference every render, forcing every consumer to re-render for nothing.
const EMPTY_STRING_ARRAY: string[] = [];
const EMPTY_STRING_SET = new Set<string>();
const EMPTY_MISSING_ENTRIES: { label: string; section: EditorSectionKey }[] = [];

/** The app's semantic warn colour — same amber used for pending/attention
 *  states elsewhere (e.g. ProviderBookingDetailScreen's STATUS_COLORS).
 *  Deliberately NOT the provider's accent: an accent-coloured warning would
 *  read as branding on some profiles and as an error on others. */
const REVIEW_WARN_COLOR = '#FF9500';

// Provider data interface for registration
// ProviderRegistrationData now comes from providerRegistrationService — kept
// as a single source of truth so fields (like profileTheme) never drift out
// of sync between the two.

// ─── Policy types ────────────────────────────────────────────────────────────
type CancelNotice     = 'none' | '24h' | '48h' | '72h';
type CancelPenalty    = 'none' | 'deposit' | 'half';
type RescheduleNotice = 'same_day' | '24h' | '48h' | '72h';
type MaxReschedules   = '1' | '2' | 'unlimited';
type NoShowAction     = 'none' | 'warn' | 'charge_deposit';
type WaitlistSelectionMethod = 'fifo' | 'manual';

interface ProviderPolicies {
  cancelNotice:     CancelNotice;
  cancelPenalty:    CancelPenalty;
  cancelNote:       string;
  rescheduleNotice: RescheduleNotice;
  maxReschedules:   MaxReschedules;
  rescheduleNote:   string;
  noShowAction:     NoShowAction;
  noShowNote:       string;
  /** Free-text disclosure only — the provider describes their refund policy
   *  in their own words. Deliberately NOT a percentage/amount field: this
   *  app has no refund-processing infra and never calculates or enforces a
   *  refund automatically (see CLAUDE.md's payment liability-boundary
   *  rules), so a numeric field here would misleadingly imply automated
   *  enforcement that doesn't exist. Same free-text-only pattern as
   *  cancelNote/depositNote/noShowNote above. */
  refundPolicyNote: string;
  /** Minutes past the booked start time before "No Show" can be marked
   *  (server-enforced in provider_update_booking_status()). '0' = no grace,
   *  matches the app's historical instant-eligible behavior. String field
   *  like the other numeric policy inputs (e.g. depositAmount) — parsed at
   *  the read site. */
  noShowGraceMinutes: string;
  /** Optional instructions stamped onto every new booking (e.g. "please
   *  arrive 10 minutes early") — shown to clients in their booking details
   *  and their day-before reminder */
  bookingInstructions: string;
  /** Optional photo of a fuller policy document (e.g. a house-rules sheet,
   *  a scanned consent form) — shown to clients via a pop-up on their
   *  profile view, on top of the structured fields above. */
  policyImageUrl: string;
  /** Waitlist candidate-selection strategy for invite_next_waitlist_entry().
   *  'manual' is a reserved value for a future feature — the RPC still runs
   *  plain FIFO for it today (see fix_waitlist_selection_method_hook.sql).
   *  No UI control yet: InfoRegScreen has no existing waitlist-settings
   *  section (waitlistEnabled/autoAcceptWaitlist live in a different JSONB
   *  column, automation_settings, edited on ProviderAutomationsScreen) — this
   *  field exists so the schema isn't a dead end for a later manual-
   *  selection UI, not because it's editable here today. */
  waitlistSelectionMethod: WaitlistSelectionMethod;
}

const DEFAULT_POLICIES: ProviderPolicies = {
  cancelNotice:     '24h',
  cancelPenalty:    'none',
  cancelNote:       '',
  rescheduleNotice: '24h',
  maxReschedules:   '1',
  rescheduleNote:   '',
  noShowAction:     'none',
  noShowNote:       '',
  refundPolicyNote: '',
  noShowGraceMinutes: '0',
  bookingInstructions: '',
  policyImageUrl:   '',
  waitlistSelectionMethod: 'fifo',
};

// The pager tab that gets a "!" while services put back for the provider
// still need a price and time.
const ATTENTION_SERVICES: readonly EditorSectionKey[] = ['services'];
const NO_ATTENTION: readonly EditorSectionKey[] = [];

interface ServiceData {
  id: number;
  // The real services.id, when this service already exists in the DB — null
  // for one created in this editing session. A
  // provider re-saving ANY service used to regenerate every service's id,
  // which orphaned every client cart item and booking pointing at the old
  // one (bookings.service_id is ON DELETE SET NULL — 96% of live bookings
  // had already lost this link before this field existed).
  dbId: string | null;
  name: string;
  price: number;
  duration: string;
  // Blank = no override. before defaults to 0; after inherits the provider's global buffer.
  bufferBeforeMins: number | null;
  bufferAfterMins: number | null;
  description: string;
  images: ServiceImageDraft[];
  /** Keys of the provider's add-ons ticked on this service (see
   *  features/provider-registration/addOnLibrary). */
  addOnKeys: string[];
  // Discoverability tags
  tags: string[];
  techniqueTags: string[];
  outcomeTags: string[];
  occasionTags: string[];
  trendNames: string[];
  // Safety
  isPregnancySafe: boolean;
  patchTestRequired: boolean;
  minAge: number | null;
  contraindications: string[];
  aftercareNotes: string;
  serviceType: ServiceTypeKey | '';
  // Hair types this service suits (HAIR_TYPES vocabulary). Empty = suits all.
  hairTypesSuitable: string[];
  skinTonesSuitable?: string[];
  // Who this specific service is for: one or more of women, men, they/them
  // and kids. Empty = not stated yet; the editor asks for at least one.
  audiences: ServiceAudienceKey[];
  /** Put back for the provider after it was lost; still needs a price and
   *  time. Hidden from clients until they save it. */
  needsAttention?: boolean;
}

// Categories where a patch test is standard professional practice before the
// treatment itself (chemical colour/lightener, lash/brow tint and adhesive,
// chemical peels and similar) — defaulted on for a brand-new service so the
// provider has to actively opt out rather than remember to opt in. NAILS and
// MUA aren't defaulted on: patch testing isn't standard practice for most
// services in those categories. This only affects the default shown when
// adding a new service — never overrides a value the provider already set.
/** Who a draft is for. A draft kept on the phone from before "Who's it
 *  for?" took several answers carries the single `audience` instead. */
function audiencesOfDraft(service: ServiceData | null | undefined): ServiceAudienceKey[] {
  if (!service) return [];
  return audiencesOfRow(service as { audiences?: string[] | null; audience?: string | null });
}

const PATCH_TEST_DEFAULT_CATEGORIES: ReadonlySet<CategoryKind> = new Set(['HAIR', 'LASHES', 'BROWS', 'AESTHETICS']);


// icon = an Ionicons glyph name (no emoji — rendered via <Ionicons name={...} />)
// blurb = short label shown on the picker card itself; description = the
// fuller, client-facing text pre-filled into the category's description box
// when this kind is chosen (still editable before saving).
const CATEGORY_META: Record<CategoryKind, { icon: string; label: string; blurb: string; description: string }> = {
  HAIR:       { icon: 'cut-outline',            get label() { return tr('beautyProfile.hello.hair'); },       blurb: 'Cuts, colour, braids, extensions', description: 'Cuts, colour, treatments and styling — from a fresh trim to a full colour transformation, tailored to your hair type and the look you\'re after.' },
  NAILS:      { icon: 'color-palette-outline',  get label() { return tr('beautyProfile.hello.nails'); },      blurb: 'Gel, acrylic, BIAB, nail art', description: 'Manicures, pedicures and nail enhancements — gel, acrylic, BIAB and nail art, finished to last and look salon-fresh for weeks.' },
  LASHES:     { icon: 'eye-outline',            get label() { return tr('maintenance.add.type.lashes'); },     blurb: 'Classic, volume, lifts', description: 'Lash extensions, lifts and tints — classic to volume sets, for fuller, longer-looking lashes without daily mascara.' },
  BROWS:      { icon: 'contrast-outline',       get label() { return tr('maintenance.add.type.brows'); },      blurb: 'Lamination, microblading, tint', description: 'Brow shaping, tinting and semi-permanent makeup — defined, symmetrical brows that frame your face and hold their shape.' },
  MUA:        { icon: 'brush-outline',          get label() { return tr('beautyProfile.hello.makeup'); },     blurb: 'Glam, bridal, editorial', description: 'Makeup for every occasion — bridal, glam and editorial looks, camera-ready and built to last.' },
  AESTHETICS: { icon: 'sparkles-outline',       get label() { return tr('providerProfile.opt.cat.aesthetics'); }, blurb: 'Facials, peels, injectables', description: 'Skin and injectable treatments — facials, peels and anti-ageing treatments to refresh, firm and even out your skin.' },
  OTHER:      { icon: 'apps-outline',           get label() { return tr('maintenance.add.type.misc'); },      blurb: 'Anything else you offer', description: '' },
};

// Subcategory suggestions shown when a provider adds a category — scoped to
// their OWN declared business type (providerData.providerService) instead of
// the generic Hair/Nails/etc list, so an aesthetics provider sees "Lip
// Fillers", "Botox", "Chemical Peels"… not "Hair", "Nails". Tapping one adds
// it directly as a named category (same as typing it manually).
interface SubcategorySuggestion {
  name: string;
  /** Pre-filled into the category's description box when tapped — still
   *  editable before saving. */
  description: string;
}
const SUBCATEGORY_SUGGESTIONS_BY_CATEGORY: Record<CategoryKind, SubcategorySuggestion[]> = {
  HAIR: [
    { name: 'Cuts & Styling',        description: 'Precision cuts and styling finished to suit your face shape and lifestyle.' },
    { name: 'Colour',                description: 'Full colour, root touch-ups and toning for vibrant, long-lasting results.' },
    { name: 'Balayage & Highlights', description: 'Hand-painted or foiled highlights for natural, sun-kissed dimension.' },
    { name: 'Braids & Locs',         description: 'Protective braiding and loc styles, neat at the root and built to last.' },
    { name: 'Extensions & Wigs',     description: 'Length and volume with extensions or a seamless, natural-looking wig install.' },
    { name: 'Treatments',            description: 'Deep conditioning and repair treatments to restore shine and strength.' },
    { name: 'Blow Dry Bar',          description: 'Wash and blow dry services for a salon-fresh finish, no cut required.' },
    { name: "Men's Hair",            description: "Cuts, fades and beard grooming tailored to men's hair and styles." },
  ],
  NAILS: [
    { name: 'Manicure',   description: 'Shape, cuticle care and polish for clean, healthy-looking hands.' },
    { name: 'Pedicure',   description: 'Soak, shape and polish for smooth, well-groomed feet.' },
    { name: 'Gel',        description: 'Chip-resistant gel polish that stays glossy for weeks.' },
    { name: 'Acrylic',    description: 'Durable acrylic extensions shaped and finished to your chosen length.' },
    { name: 'BIAB',       description: 'Builder gel overlay that strengthens natural nails while they grow.' },
    { name: 'Nail Art',   description: 'Hand-painted designs and embellishments to personalise your set.' },
    { name: 'Extensions', description: 'Added length and shape using gel, acrylic or tips.' },
  ],
  LASHES: [
    { name: 'Classic Lashes', description: 'One extension per natural lash for a subtle, everyday enhancement.' },
    { name: 'Hybrid Lashes',  description: 'A mix of classic and volume fans for texture with added fullness.' },
    { name: 'Volume Lashes',  description: 'Lightweight fans for a fuller, more dramatic lash look.' },
    { name: 'Lash Lifts',     description: 'Curls and lifts your natural lashes without extensions.' },
    { name: 'Lash Tinting',   description: 'Darkens natural lashes for definition with no extensions needed.' },
  ],
  BROWS: [
    { name: 'Brow Shaping',    description: 'Waxing or threading to define and clean up your natural brow shape.' },
    { name: 'Brow Tinting',    description: 'Semi-permanent tint to darken and define sparse or fair brows.' },
    { name: 'Brow Lamination', description: 'Brushed-up, fluffy brows that hold their shape for weeks.' },
    { name: 'Microblading',    description: 'Semi-permanent hair-stroke tattoo for naturally fuller-looking brows.' },
    { name: 'Ombré Brows',     description: 'Soft, powdered semi-permanent makeup for defined, filled-in brows.' },
    { name: 'Threading',       description: 'Precise thread shaping for clean, natural brow lines.' },
  ],
  MUA: [
    { name: 'Bridal Makeup',   description: 'Long-wear makeup designed to look flawless all day and in photos.' },
    { name: 'Special Occasion', description: 'Glam looks for parties, nights out and celebrations.' },
    { name: 'Editorial',       description: 'Bold, camera-ready looks for photography and creative shoots.' },
    { name: 'Full Glam',       description: 'Full-coverage glam makeup built for photos and a big night out.' },
    { name: 'Soft Glam',       description: 'Everyday-wearable glam with soft definition and a lit-from-within glow.' },
    { name: 'Natural / Everyday', description: 'Fresh, skin-like makeup that enhances your features for daily wear.' },
    { name: 'Airbrush Makeup', description: 'Lightweight, buildable airbrush foundation for flawless, long-wear coverage.' },
    { name: 'SFX Makeup',      description: 'Special-effects makeup for creative, theatrical or costume looks.' },
    { name: 'Makeup Lessons',  description: 'One-to-one lessons to learn techniques tailored to your face.' },
  ],
  AESTHETICS: [
    { name: 'Lip Fillers',        description: 'Subtle to fuller lip enhancement for natural-looking volume.' },
    { name: 'Anti-Wrinkle',       description: 'Targeted injections to soften fine lines and prevent new ones forming.' },
    { name: 'Dermal Fillers',     description: 'Contours and lifts the face for a naturally sculpted look.' },
    { name: 'Chemical Peels',     description: 'Resurfacing treatment to brighten tone and refine texture.' },
    { name: 'Microneedling',      description: 'Collagen-boosting treatment to improve texture and firmness.' },
    { name: 'Skin Boosters',      description: 'Hydrating micro-injections for deep, long-lasting skin quality.' },
    { name: 'HydraFacial',        description: 'Deep cleanse, exfoliation and hydration for an instant glow.' },
    { name: 'Dermaplaning',       description: 'Gentle exfoliation that removes peach fuzz for smoother skin.' },
    { name: 'Thread Lifts',       description: 'Dissolvable threads to lift and tighten skin without surgery.' },
    { name: 'Fat Dissolving',     description: 'Targeted injections to break down small pockets of stubborn fat.' },
    { name: 'LED Light Therapy',  description: 'Light-based treatment to calm skin, reduce acne or boost collagen.' },
    { name: 'Radiofrequency',     description: 'Heat energy treatment to firm and tighten loose skin.' },
    { name: 'Cryotherapy',        description: 'Cooling treatment to de-puff, tighten pores or reduce fat.' },
    { name: 'Lymphatic Drainage', description: 'Gentle massage technique to reduce puffiness and support circulation.' },
  ],
  OTHER: [],
};

// Placeholder example for the "name your own" category field — matches the
// provider's own business type instead of a fixed hair-specific example.
const CATEGORY_NAME_EXAMPLE_BY_CATEGORY: Record<CategoryKind, string> = {
  HAIR:       'e.g., Knotless Braids',
  NAILS:      'e.g., Ombré Nails',
  LASHES:     'e.g., Wet-Look Lashes',
  BROWS:      'e.g., Ombré Brows',
  MUA:        'e.g., Editorial Makeup',
  AESTHETICS: 'e.g., Lip Fillers',
  OTHER:      'e.g., Bridal Package',
};

// Starter contraindications — common, well-established conditions
// practitioners routinely screen for, tailored to the kind of treatment the
// service belongs to (the same catKey used for style/technique/outcome tags
// above) rather than one generic aesthetics-flavoured list shown to every
// provider type. Capped at 6 per kind to keep the chip row scannable — tap to
// add instantly; providers can still type their own for anything
// treatment-specific.
// TODO: revisit with a proper pass on current per-treatment guidance — see the
// research prompt in the PR/commit notes for sourcing more specific ones.
const COMMON_CONTRAINDICATIONS_BY_CATEGORY: Record<CategoryKind, string[]> = {
  AESTHETICS: [
    'Pregnant or breastfeeding',
    'Blood thinning medication',
    'Autoimmune condition',
    'Keloid scarring history',
    'Allergy to local anaesthetic',
    'Uncontrolled diabetes',
  ],
  HAIR: [
    'Scalp psoriasis / eczema',
    'Recent chemical treatment',
    'Allergy to hair dye / PPD',
    'Open scalp sores or cuts',
    'Pregnant or breastfeeding',
    'Under 18 without guardian consent',
  ],
  NAILS: [
    'Nail fungus or infection',
    'Allergy to acrylic / gel products',
    'Broken skin around the nail',
    'Diabetes with poor circulation',
    'Recent nail surgery',
    'Under 18 without guardian consent',
  ],
  LASHES: [
    'Allergy to lash adhesive / latex',
    'Active eye infection',
    'Recent eye surgery',
    'Sensitive or watery eyes',
    'Pregnant or breastfeeding',
    'Under 18 without guardian consent',
  ],
  BROWS: [
    'Allergy to tint / henna',
    'Active skin infection in area',
    'Recent Botox in the brow area',
    'Keloid scarring history',
    'Pregnant or breastfeeding',
    'Under 18 without guardian consent',
  ],
  MUA: [
    'Active cold sore / skin infection',
    'Allergy to makeup products',
    'Active acne in treatment area',
    'Recent facial treatment / peel',
    'Sensitive skin / rosacea',
    'Under 18 without guardian consent',
  ],
  OTHER: [
    'Pregnant or breastfeeding',
    'Active skin infection in area',
    'Known allergy to products used',
    'Recent surgery in treatment area',
    'Uncontrolled diabetes',
    'Under 18 without guardian consent',
  ],
};

// Narrows templates + technique/outcome tags to the SPECIFIC subcategory a
// provider picked (e.g. "Microneedling"), instead of the whole parent kind's
// generic list (which would show every Aesthetics technique — botox, filler,
// laser — under a Microneedling category). Keyed by exact subcategory name
// from SUBCATEGORY_SUGGESTIONS_BY_CATEGORY; every string reused here must
// already exist in the relevant TECHNIQUE/OUTCOME pool or template list —
// no new tag values are invented here, only narrowed subsets.
interface SubcategoryVariantGroup {
  /** e.g. "Volume", "Areas" — shown above the option chips. */
  label: string;
  /** e.g. ["0.5ml", "1ml", "1.5ml", "2ml"] for Lip Fillers, ["1 area", "2 areas", ...] for Anti-Wrinkle. */
  options: string[];
  duration?: string;
  serviceType?: ServiceData['serviceType'];
}
interface SubcategoryScope {
  templates?: string[];
  techniques?: string[];
  outcomes?: string[];
  /** Treatment-specific option rows (e.g. ml size, area count) offered as
   *  chips in the template picker, instead of every subcategory sharing the
   *  same flat template list — a lip filler and an anti-wrinkle treatment
   *  have genuinely different variant shapes. */
  variantGroups?: SubcategoryVariantGroup[];
}
// Builds a one-off ServiceTemplate for a tapped variant chip (e.g. "0.5ml"
// under Lip Fillers) — keeps variant naming/tags consistent without needing
// a hand-written template entry for every possible size/area combination.
const buildVariantTemplate = (
  categoryName: string,
  group: SubcategoryVariantGroup,
  option: string,
  scope?: SubcategoryScope,
): ServiceTemplate => ({
  name: `${categoryName} (${option})`,
  duration: group.duration ?? '30 min',
  serviceType: group.serviceType ?? 'treatment',
  description: `${categoryName} — ${option}.`,
  ...(scope?.techniques ? { techniqueTags: scope.techniques } : {}),
  ...(scope?.outcomes ? { outcomeTags: scope.outcomes } : {}),
});
const SUBCATEGORY_SCOPE: Record<string, SubcategoryScope> = {
  // HAIR
  'Cuts & Styling':        { templates: ['Cut & Blow Dry', 'Dry Cut'] },
  'Colour':                { templates: ['Root Tint', 'Toner / Gloss', 'Half Head Highlights'], techniques: ['colour', 'ombre'] },
  'Balayage & Highlights':  { templates: ['Full Head Highlights', 'Balayage', 'Half Head Highlights'], techniques: ['balayage', 'highlights'] },
  'Braids & Locs':          { templates: ['Knotless Braids', 'Box Braids', 'Boho Knotless Braids', 'Goddess Braids', 'French Curl Braids', 'Fulani Braids', 'Stitch Braids', 'Feed-in Braids', 'Lemonade Braids', 'Micro Braids', 'Cornrows', 'Braided Ponytail', 'Crochet Braids', 'Two-Strand Twists', 'Passion Twists', 'Senegalese Twists', 'Marley Twists', 'Spring Twists', 'Island Twists', 'Mini Twists', 'Flat Twists', 'Starter Locs', 'Loc Retwist', 'Interlocking', 'Microlocs', 'Instant Locs', 'Loc Repair', 'Loc Detox', 'Loc Styling', 'Barrel Twists', 'Faux Locs', 'Soft Locs', 'Butterfly Locs', 'Goddess Locs', 'Braid Takedown'], techniques: ['braids', 'locs', 'twists'] },
  'Extensions & Wigs':      { templates: ['Wig Install', 'Frontal Wig Install', 'Closure Wig Install', 'Glueless Wig Install', 'Wig Customisation', 'Wig Revamp', 'Weave Install', 'Quick Weave', 'Tape-In Extensions', 'Micro Ring Extensions', 'Nano Ring Extensions', 'Keratin Bond Extensions', 'Clip-In Fitting', 'Sleek Ponytail'], techniques: ['extensions'] },
  'Treatments':             { templates: ['Keratin Treatment', 'Silk Press', 'Deep Conditioning Treatment', 'Relaxer Retouch', 'Wash & Go', 'Twist-Out'], techniques: ['keratin', 'relaxer'] },
  'Blow Dry Bar':           { templates: ['Blow Dry'] },
  "Men's Hair":             { templates: ['Cut & Blow Dry', "Men's Haircut", 'Beard Trim'] },
  // NAILS
  'Manicure':               { templates: ['Gel Manicure', 'Soak Off & Removal', 'Classic Manicure'], techniques: ['gel'] },
  'Pedicure':               { templates: ['Gel Pedicure', 'Classic Pedicure'], techniques: ['gel'] },
  'Gel':                    { templates: ['Gel Manicure', 'Gel-X Extensions', 'Gel Pedicure', 'Dip Powder Set'], techniques: ['gel', 'gel-x', 'dip-powder'] },
  'Acrylic':                { templates: ['Acrylic Full Set', 'Infill'], techniques: ['acrylic'] },
  'BIAB':                   { templates: ['BIAB Overlay'], techniques: ['biab'] },
  'Nail Art':               { templates: ['Nail Art (per nail)', 'French Tips'], techniques: ['nail-art', 'chrome', 'french'] },
  // NAILS "Extensions" collides in name with HAIR's "Extensions & Wigs" — fine,
  // they're different exact strings so both resolve independently.
  'Extensions':             { templates: ['Acrylic Full Set', 'Gel-X Extensions', 'Infill'], techniques: ['acrylic', 'gel-x'] },
  // LASHES
  'Classic Lashes':         { templates: ['Classic Full Set', 'Infill (2–3 weeks)'], techniques: ['classic'] },
  'Hybrid Lashes':          { templates: ['Hybrid Full Set', 'Infill (2–3 weeks)'], techniques: ['hybrid'] },
  'Volume Lashes':          { templates: ['Volume Full Set', 'Mega Volume', 'Infill (2–3 weeks)', 'Wispy Lash Set', 'Russian Volume Set'], techniques: ['volume', 'mega-volume', 'russian', 'wispy'] },
  'Lash Lifts':             { templates: ['Lash Lift & Tint'], techniques: ['lash-lift'] },
  'Lash Tinting':           { templates: ['Lash Lift & Tint', 'Lash Tint Only'], techniques: ['lash-tint'] },
  // BROWS
  'Brow Shaping':           { templates: ['Brow Wax & Tint', 'HD Brows'], techniques: ['waxing', 'hd-brows'] },
  'Brow Tinting':           { templates: ['Brow Wax & Tint', 'Brow Henna'], techniques: ['tinting'] },
  'Brow Lamination':        { templates: ['Brow Lamination'], techniques: ['lamination'] },
  'Microblading':           { templates: ['Microblading', 'Brow Mapping Consultation'], techniques: ['microblading'] },
  'Ombré Brows':            { templates: ['Powder / Ombré Brows', 'Combo Brows'], techniques: ['powder-brow', 'combo-brow'] },
  'Threading':              { templates: ['Threading'], techniques: ['threading'] },
  // MUA
  'Bridal Makeup':          { templates: ['Bridal Makeup', 'Bridal Trial'], techniques: ['bridal'] },
  'Special Occasion':       { templates: ['Full Glam', 'Soft Glam', 'Airbrush Makeup'], techniques: ['full-glam', 'airbrush'] },
  'Editorial':              { templates: ['Full Glam', 'Editorial / Photoshoot Makeup', 'SFX Makeup'], techniques: ['editorial', 'sfx', 'cut-crease'] },
  'Full Glam':              { templates: ['Full Glam'], techniques: ['full-glam'], outcomes: ['glow', 'coverage', 'dramatic'] },
  'Soft Glam':              { templates: ['Soft Glam'], outcomes: ['glow', 'natural-look'] },
  'Natural / Everyday':     { templates: ['Everyday Makeup', 'No-Makeup Makeup', 'Natural Glam', 'Clean Girl Makeup', 'Dewy / Glowy Glam', 'Matte Glam', 'Soft Glam'], techniques: ['natural', 'dewy'], outcomes: ['natural-look', 'glow', 'definition', 'radiance', 'longevity'] },
  'Airbrush Makeup':        { templates: ['Airbrush Makeup'], techniques: ['airbrush'], outcomes: ['coverage', 'longevity'] },
  'SFX Makeup':             { templates: ['SFX Makeup'], techniques: ['sfx'], outcomes: ['dramatic'] },
  'Makeup Lessons':         { templates: ['Makeup Lesson'] },
  // AESTHETICS
  'Lip Fillers':            { templates: ['Skin Consultation'], techniques: ['filler'], outcomes: ['hydration', 'definition'],
                              variantGroups: [{ get label() { return tr('providerSetup.ui.volume'); }, options: ['0.5ml', '1ml', '1.5ml', '2ml'], duration: '45 min', serviceType: 'enhancement' }] },
  'Anti-Wrinkle':           { templates: ['Skin Consultation'], techniques: ['botox'], outcomes: ['smoothness', 'rejuvenation'],
                              variantGroups: [{ get label() { return tr('providerSetup.ui.areas'); }, options: ['1 area', '2 areas', '3 areas', 'Full Face'], duration: '30 min', serviceType: 'treatment' }] },
  'Dermal Fillers':         { templates: ['Skin Consultation'], techniques: ['filler'], outcomes: ['lifting', 'definition', 'firmness'],
                              variantGroups: [{ get label() { return tr('providerSetup.ui.area'); }, options: ['Cheeks', 'Jawline', 'Chin', 'Tear Trough'], duration: '45 min', serviceType: 'enhancement' }] },
  'Chemical Peels':         { templates: ['Chemical Peel', 'Skin Consultation'], techniques: ['chemical-peel'], outcomes: ['glow', 'smoothness'],
                              variantGroups: [{ get label() { return tr('providerSetup.ui.depth'); }, options: ['Light', 'Medium', 'Deep'], duration: '30 min', serviceType: 'treatment' }] },
  'Microneedling':          { templates: ['Microneedling', 'Skin Consultation'], techniques: ['microneedling', 'prp'], outcomes: ['firmness', 'rejuvenation', 'smoothness'] },
  'Skin Boosters':          { templates: ['Skin Booster Treatment', 'Skin Consultation'], techniques: ['mesotherapy', 'filler'], outcomes: ['hydration', 'glow'] },
  'HydraFacial':            { templates: ['HydraFacial', 'Skin Consultation'], techniques: ['hydrafacial'], outcomes: ['glow', 'hydration'],
                              variantGroups: [{ get label() { return tr('providerSetup.ui.tier'); }, options: ['Signature', 'Deluxe', 'Platinum'], duration: '1 hr', serviceType: 'treatment' }] },
  'Dermaplaning':           { templates: ['Dermaplaning', 'Skin Consultation'], techniques: ['dermaplaning'], outcomes: ['smoothness', 'glow'] },
  'Thread Lifts':           { templates: ['Thread Lift', 'Skin Consultation'], techniques: ['filler'], outcomes: ['lifting', 'firmness'] },
  'Fat Dissolving':         { templates: ['Skin Consultation'], techniques: ['mesotherapy'], outcomes: ['reduction'],
                              variantGroups: [{ get label() { return tr('providerSetup.ui.areas'); }, options: ['1 area', '2 areas', '3+ areas'], duration: '30 min', serviceType: 'treatment' }] },
  'LED Light Therapy':      { templates: ['Red Light Therapy (Anti-Ageing)', 'Blue Light Therapy (Acne)', 'Combination LED Therapy', 'Skin Consultation'], techniques: ['led-therapy'], outcomes: ['radiance', 'even-tone', 'collagen-boost', 'pore-refinement'] },
  'Radiofrequency':         { templates: ['Radiofrequency Face Tightening', 'Radiofrequency Body Contouring', 'Skin Consultation'], techniques: ['radiofrequency'], outcomes: ['firmness', 'collagen-boost', 'reduction'] },
  'Cryotherapy':            { templates: ['Cryotherapy Facial', 'Localised Cryotherapy (Fat Freezing)', 'Skin Consultation'], techniques: ['cryotherapy'], outcomes: ['radiance', 'pore-refinement', 'reduction', 'firmness'] },
  'Lymphatic Drainage':     { templates: ['Facial Lymphatic Drainage Massage', 'Full Body Lymphatic Drainage Massage', 'Skin Consultation'], techniques: ['lymphatic-drainage'], outcomes: ['reduction', 'glow', 'firmness'] },
};

// ─── Reusable chip-select row, with a trailing "Your own" chip ────────────────
// Wraps ChipSelect with one more chip at the end. Tapping it reveals a text
// box (rather than adding a tag itself) — typing and hitting + / return adds
// what was typed to the same selected array, like the Trend Names box. Keeps
// every preset-tag section (style/occasion/technique/outcome) able to accept
// a value that isn't in the curated per-category list. What's typed is put in
// the presets' stored form first (parseTypedTags), so "Box Braids" ticks the
// existing box-braids chip instead of saving a second spelling of it, and
// "knotless, boho" adds two.
interface TagSelectWithOtherProps {
  options: string[];
  selected: string[];
  onToggle: (tag: string) => void;
  onAddOther: (tags: string[]) => void;
  accentColor?: string;
  styles: any;
}
const TagSelectWithOther: React.FC<TagSelectWithOtherProps> = ({ options, selected, onToggle, onAddOther, accentColor = '#9C27B0', styles }) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const chrome = useChrome();
  const [showOtherInput, setShowOtherInput] = useState(false);
  const [otherValue, setOtherValue] = useState('');

  const submitOther = () => {
    const typed = parseTypedTags(otherValue).map(tag => matchTypedTag(tag, options));
    if (typed.length) onAddOther([...new Set(typed)]);
    setOtherValue('');
  };

  // A selected tag that isn't one of this list's options — typed via Other, a
  // template's tag under a narrowed subcategory, or a name suggestion — still
  // gets a chip. Without it the tag was saved but invisible, so it could
  // never be seen or unticked.
  const chips = [...options, ...selected.filter(tag => !options.includes(tag))];

  return (
    <View>
      <View style={styles.chipGrid}>
        {chips.map(option => {
          const active = selected.includes(option);
          return (
            <TouchableOpacity
              key={option}
              style={[styles.chip, active && { backgroundColor: `${accentColor}2E`, borderColor: accentColor }]}
              onPress={() => { tapSelect(); onToggle(option); }}
            >
              <Text style={[styles.chipText, active && { color: accentColor }]}>{tagLabel(option)}</Text>
            </TouchableOpacity>
          );
        })}
        <TouchableOpacity
          style={[styles.chip, showOtherInput && { backgroundColor: `${accentColor}2E`, borderColor: accentColor }]}
          onPress={() => { tapSelect(); setShowOtherInput(v => !v); }}
          accessibilityLabel={tr('providerProfile.ui.addYourOwnTag')}
        >
          <Text style={[styles.chipText, showOtherInput && { color: accentColor }]}>{tr('providerSetup.ui.yourOwn')}</Text>
        </TouchableOpacity>
      </View>
      {showOtherInput && (
        <View style={[styles.addAddOnRow, { marginTop: 8 }]}>
          <View style={[styles.inputBlur, { flex: 1 }]}>
            <TextInput
              style={styles.textInput}
              value={otherValue}
              onChangeText={setOtherValue}
              placeholder={tr('providerSetup.ui.aWordClientsSearchForCommas')}
              placeholderTextColor={chrome.fg(0.4)}
              onSubmitEditing={submitOther}
              returnKeyType="done"
              autoCapitalize="none"
              autoFocus
            />
          </View>
          <TouchableOpacity style={styles.addAddOnButton} onPress={() => { tapMedium(); submitOther(); }}>
            <Text style={styles.addAddOnButtonText}>+</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

// ─── Service template picker ──────────────────────────────────────────────────
// Shown the moment a provider taps "Add Service" — pre-built options for the
// category's kind, so most services are a single tap to pre-fill.
interface ServiceTemplatePickerProps {
  visible: boolean;
  categoryName: string;
  fallbackKind?: string;
  accentColor: string;
  onPick: (template: ServiceTemplate | null) => void;
  onClose: () => void;
}
// Most dots the picker ever shows, however many templates/variants a
// category has (Aesthetics alone runs to 24 templates) — a dot per card
// would be an unreadable smear well before then. A sliding window that
// centers on the active card still says "there's more this way" without
// pretending to be a countable index. Mirrors the same tradeoff already
// made for MultiImagePill in ProviderProfileScreen.tsx.
const MAX_TEMPLATE_DOTS = 6;

type TemplatePage =
  | { type: 'scratch' }
  | { type: 'template'; template: ServiceTemplate }
  | { type: 'variant'; group: SubcategoryVariantGroup; option: string };

const pageKey = (page: TemplatePage, index: number): string => {
  if (page.type === 'scratch') return 'scratch';
  if (page.type === 'template') return `template-${page.template.name}-${index}`;
  return `variant-${page.group.label}-${page.option}`;
};

const ServiceTemplatePickerInner: React.FC<ServiceTemplatePickerProps> = ({
  visible, categoryName, fallbackKind, accentColor, onPick, onClose,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const styles = useScreenStyles();
  const chrome = useChrome();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const kind = inferCategoryKind(categoryName, fallbackKind);
  const allTemplates = SERVICE_TEMPLATES_BY_CATEGORY[kind] ?? SERVICE_TEMPLATES_BY_CATEGORY.OTHER;
  const meta = CATEGORY_META[kind];
  // If the category is a specific subcategory (e.g. "Microneedling"), narrow
  // the suggestions to just that treatment instead of every Aesthetics
  // template. Falls back to the full kind list for generic/free-typed names.
  // Generic templates (e.g. "Consultation") always show either way, so
  // there's always a safe starting point regardless of subcategory.
  const scope = SUBCATEGORY_SCOPE[categoryName.trim()];
  const templates = scope?.templates
    ? allTemplates.filter(t => t.generic || scope.templates!.includes(t.name))
    : allTemplates;
  const groupLabel = scope?.templates ? categoryName.trim().toLowerCase() : meta.label.toLowerCase();

  // Each page is exactly one screen width so native pagingEnabled snapping
  // lands cleanly — the modalContent's old 20px horizontal padding becomes
  // inner padding on each page (styles.templatePageBase) instead of
  // padding on the scroll container, which would otherwise throw off the
  // snap points.
  const cardWidth = screenWidth;
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [activeTemplateIdx, setActiveTemplateIdx] = useState(0);
  const handleTemplateScrollEnd = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    setActiveTemplateIdx(Math.round(e.nativeEvent.contentOffset.x / cardWidth));
  }, [cardWidth]);

  // One flat sequence — scratch card, then templates, then every size/area
  // variant option — so the whole picker is a single horizontal carousel
  // instead of a scratch card plus a separately-scrolled list per variant
  // group.
  const pages = useMemo<TemplatePage[]>(() => [
    { type: 'scratch' },
    ...templates.map(t => ({ type: 'template' as const, template: t })),
    ...(scope?.variantGroups?.flatMap(group =>
      group.options.map(option => ({ type: 'variant' as const, group, option }))
    ) ?? []),
  ], [templates, scope]);

  const dotWindow = useMemo(() => {
    const total = pages.length;
    if (total <= MAX_TEMPLATE_DOTS) return Array.from({ length: total }, (_, i) => i);
    const start = Math.min(
      Math.max(activeTemplateIdx - Math.floor(MAX_TEMPLATE_DOTS / 2), 0),
      total - MAX_TEMPLATE_DOTS,
    );
    return Array.from({ length: MAX_TEMPLATE_DOTS }, (_, i) => start + i);
  }, [pages.length, activeTemplateIdx]);

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.templateSheet}>
          <SafeAreaView style={styles.modalSafeArea}>
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{tr('providerSetup.ui.addAService', { category: categoryName || meta.label })}</Text>
                <Text style={styles.templateSheetSub}>{tr('providerSetup.templates.sub')}</Text>
              </View>
              <TouchableOpacity style={styles.modalCloseButton} onPress={() => { tapLight(); onClose(); }}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            {templates.length > 0 && (
              <Text style={[styles.templateGroupLabel, styles.templateCarouselLabel]}>
                {tr('providerSetup.ui.popular')} {groupLabel} services
              </Text>
            )}
            <ScrollView
              ref={scrollRef}
              horizontal
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleTemplateScrollEnd}
              scrollEventThrottle={16}
              style={styles.templateCarousel}
            >
              {pages.map((page, i) => (
                <View
                  key={pageKey(page, i)}
                  style={[styles.templatePageBase, { width: cardWidth, paddingBottom: Math.max(insets.bottom + 24, 24) }]}
                >
                  {page.type === 'scratch' && (
                    <TouchableOpacity style={[styles.templateScratchCard, { borderColor: accentColor }]} onPress={() => { tapSelect(); onPick(null); }} activeOpacity={0.85}>
                      <Ionicons name="create-outline" size={20} color={accentColor} style={styles.templateScratchIcon} />
                      <View style={{ flex: 1 }}>
                        <Text style={styles.templateScratchTitle}>{tr('providerSetup.templates.scratch')}</Text>
                        <Text style={styles.templateScratchSub}>{tr('providerSetup.templates.scratchSub')}</Text>
                      </View>
                    </TouchableOpacity>
                  )}
                  {page.type === 'template' && (
                    <TouchableOpacity style={styles.templateCard} onPress={() => { tapSelect(); onPick(page.template); }} activeOpacity={0.85}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.templateName}>{page.template.name}</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Ionicons name="time-outline" size={12} color={chrome.fg(0.5)} />
                          <Text style={styles.templateDuration}>{page.template.duration}</Text>
                        </View>
                      </View>
                      <Text style={[styles.templateAdd, { color: accentColor }]}>{tr('providerSetup.templates.use')}</Text>
                    </TouchableOpacity>
                  )}
                  {page.type === 'variant' && (
                    <TouchableOpacity
                      style={styles.templateCard}
                      onPress={() => { tapSelect(); onPick(buildVariantTemplate(categoryName.trim(), page.group, page.option, scope)); }}
                      activeOpacity={0.85}
                    >
                      <View style={styles.templateVariantBadge}>
                        <Text style={styles.templateVariantBadgeText}>{page.group.label}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.templateName}>{categoryName.trim()} ({page.option})</Text>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                          <Ionicons name="time-outline" size={12} color={chrome.fg(0.5)} />
                          <Text style={styles.templateDuration}>{page.group.duration ?? '30 min'}</Text>
                        </View>
                      </View>
                      <Text style={[styles.templateAdd, { color: accentColor }]}>{tr('providerSetup.templates.use')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              ))}
            </ScrollView>
            {pages.length > 1 && (
              <View style={styles.templateDots}>
                {dotWindow.map(i => (
                  <TouchableOpacity
                    key={i}
                    hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
                    onPress={() => { tapLight(); scrollRef.current?.scrollTo({ x: i * cardWidth, animated: true }); }}
                    activeOpacity={0.5}
                  >
                    <View
                      style={[
                        styles.templateDot,
                        activeTemplateIdx === i && [styles.templateDotActive, { backgroundColor: accentColor }],
                      ]}
                    />
                  </TouchableOpacity>
                ))}
              </View>
            )}
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
};

// buffer_before_mins NULL and 0 both resolve to no padding before a booking
// (see bufferFromRow in AvailabilityService), so a 0 written by the old typed
// field maps onto the picker's single "None" chip rather than showing up as a
// stray "0 min" custom value.
const bufferBeforeToPicker = (mins: number | null | undefined): string =>
  mins == null || mins === 0 ? '' : String(mins);

// Add/Edit Service Modal
/**
 * The FULL service editor: photos, name, price, duration, buffers,
 * description, service type, tags, hair types, safety flags, aftercare and
 * add-ons. Reached from this screen's category sections.
 *
 * There is a second, deliberately narrower editor —
 * features/providers/ServiceEditorSheet — opened from the My Services
 * dashboard for the day-to-day set (name, price, duration, description). That
 * split is intentional, not a duplicate left behind: changing a price should
 * not mean scrolling a form this long. Both write the same row; this one owns
 * every field the other doesn't touch, so a field added here needs no
 * counterpart there unless it's something providers change weekly.
 */
interface ServiceModalProps {
  visible: boolean;
  onClose: () => void;
  /** `newAddOns` are add-ons made inside this editor, which join the
   *  provider's list only now that the service is saved. */
  onSave: (service: ServiceData, newAddOns: AddOnLibraryItem[]) => Promise<void>;
  providerId: string | null;
  /** The provider's add-ons; undefined when they failed to load. */
  addOnLibrary: AddOnLibraryItem[] | undefined;
  service?: ServiceData | null;
  categoryName: string;
  /** True when editing an existing service (vs adding / template pre-fill). */
  isEditing?: boolean;
  /** Business-level service type, used when a category name can't be resolved. */
  fallbackKind?: string;
  accentColor?: string;
  /** Opens Info Packs or Forms once this service is saved. When given, the
   *  sheet shows the Info Pack / Form tip under the description. */
  onOpenPackOrForm?: (kind: PackFormKind) => void;
}

/** A ServiceData's tags in the shared group shape (serviceTags.ts). */
const tagGroupsOf = (service?: ServiceData | null): ServiceTagGroups => ({
  styleTags: service?.tags || [],
  techniqueTags: service?.techniqueTags || [],
  outcomeTags: service?.outcomeTags || [],
  occasionTags: service?.occasionTags || [],
  trendNames: service?.trendNames || [],
});

const ServiceModalInner: React.FC<ServiceModalProps> = ({
  visible,
  onClose,
  onSave,
  providerId,
  addOnLibrary,
  service,
  categoryName,
  isEditing = false,
  fallbackKind,
  accentColor = '#AF9197',
  onOpenPackOrForm,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const styles = useScreenStyles();
  const chrome = useChrome();
  // The sheet's own footer needs the LIVE inset, not just modalOverlay's
  // static BOTTOM_SAFE_GAP snapshot — that snapshot reads 0 whenever
  // initialWindowMetrics isn't ready yet at startup, which left the Save
  // button sitting flush against the bottom edge on affected launches.
  const insets = useSafeAreaInsets();
  const chromeTheme = useContext(InfoRegChromeContext);
  // Text boxes and modal background stay tinted with the provider's own
  // accent colour (matching their chosen brand aesthetic) instead of a
  // generic white/grey — just blended much closer to the page so they stay
  // legible rather than being noticeably tinted. On a dark theme that's the
  // theme's own dark page and cards, not white: the words here follow the
  // theme, so a white sheet left pale words on white (owner, 2026-12-18, all
  // black colours: "the edit services sheet doesn't adjust to the colours").
  const sheetBase = chromeTheme.isDark ? chromeTheme.bg : '#FFFFFF';
  const fieldBase = chromeTheme.isDark ? chromeTheme.card : '#FFFFFF';
  const inputTint = blend(accentColor, fieldBase, 0.96);
  // The sheet's fields are a plain tinted box with an accent-derived hairline
  // edge, matching the quick editor on the My Services dashboard — the blur +
  // drop shadow the rest of registration uses made every field read as a
  // second raised surface stacked on the sheet.
  const fieldBox = { backgroundColor: inputTint, borderColor: blend(accentColor, fieldBase, 0.7) };
  const modalTintTop = blend(accentColor, sheetBase, 0.93);
  const modalTintBottom = blend(accentColor, sheetBase, 0.82);
  const catKey = inferCategoryKind(categoryName, fallbackKind);
  const isAesthetics = catKey === 'AESTHETICS';
  const isHair = catKey === 'HAIR';
  // If the category is a specific subcategory (e.g. "Microneedling"), narrow
  // technique/outcome options to just what's relevant to it — otherwise a
  // Microneedling service would offer botox/filler/laser tags too, since
  // those all technically belong to the wider Aesthetics kind.
  const subScope = SUBCATEGORY_SCOPE[categoryName.trim()];
  const techniquOptions: string[] = subScope?.techniques ?? TECHNIQUE_TAGS_BY_CATEGORY[catKey] ?? TECHNIQUE_TAGS_BY_CATEGORY.OTHER;
  const outcomeOptions: string[] = subScope?.outcomes ?? OUTCOME_TAGS_BY_CATEGORY[catKey] ?? OUTCOME_TAGS_BY_CATEGORY.OTHER;
  const styleOptions: string[] = STYLE_TAGS_BY_CATEGORY[catKey] ?? STYLE_TAGS_BY_CATEGORY.OTHER;
  const occasionOptions: string[] = OCCASION_TAGS_BY_CATEGORY[catKey] ?? OCCASION_TAGS_DEFAULT;
  const trendOptions: string[] = TREND_NAMES_BY_CATEGORY[catKey] ?? TREND_NAMES_BY_CATEGORY.OTHER;
  const contraindicationOptions: string[] = COMMON_CONTRAINDICATIONS_BY_CATEGORY[catKey] ?? COMMON_CONTRAINDICATIONS_BY_CATEGORY.OTHER;

  const [name, setName] = useState(service?.name || '');
  const [price, setPrice] = useState(service?.price ? String(service.price) : '');
  const [duration, setDuration] = useState(service?.duration || '');
  const [bufferBefore, setBufferBefore] = useState(bufferBeforeToPicker(service?.bufferBeforeMins));
  const [bufferAfter, setBufferAfter] = useState(service?.bufferAfterMins?.toString() || '');
  const [description, setDescription] = useState(service?.description || '');
  const [descriptionHistory, setDescriptionHistory] = useState<ServiceDescriptionRevision[] | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const historyRequestRef = useRef(0);
  const [savingDraft, setSavingDraft] = useState(false);
  const [images, setImages] = useState<ServiceImageDraft[]>(service?.images || []);
  const [addOnKeys, setAddOnKeys] = useState<string[]>(service?.addOnKeys || []);
  const [pendingAddOns, setPendingAddOns] = useState<AddOnLibraryItem[]>([]);
  // Tag state
  const [selectedTags, setSelectedTags] = useState<string[]>(service?.tags || []);
  const [selectedTechniques, setSelectedTechniques] = useState<string[]>(service?.techniqueTags || []);
  const [selectedOutcomes, setSelectedOutcomes] = useState<string[]>(service?.outcomeTags || []);
  const [selectedOccasions, setSelectedOccasions] = useState<string[]>(service?.occasionTags || []);
  const [trendNames, setTrendNames] = useState<string[]>(service?.trendNames || []);
  const [trendInput, setTrendInput] = useState('');
  const [serviceType, setServiceType] = useState<ServiceData['serviceType']>(service?.serviceType || '');
  const [audiences, setAudiences] = useState<ServiceAudienceKey[]>(() => audiencesOfDraft(service));
  // Until the provider changes a tag (or who it's for) themselves, those
  // follow the name as it's typed — see the suggestion effect below. After
  // that they're the provider's and typing changes nothing.
  const [tagsTouched, setTagsTouched] = useState(false);
  const [audienceTouched, setAudienceTouched] = useState(false);
  // Safety state.
  // Model: the toggle asks the provider to FLAG a service as unsafe, not to
  // attest it's safe. Off (the default) = safe/no warning; on = "not
  // recommended during pregnancy". `isPregnancySafe` stays the source of truth
  // (true = safe), so an untoggled service defaults to true and the Switch
  // below binds to its inverse.
  const [isPregnancySafe, setIsPregnancySafe] = useState(service?.isPregnancySafe ?? true);
  const [patchTestRequired, setPatchTestRequired] = useState(
    service?.patchTestRequired ?? (!service && PATCH_TEST_DEFAULT_CATEGORIES.has(catKey))
  );
  const [minAge, setMinAge] = useState(service?.minAge?.toString() || '');
  const [contraindications, setContraindications] = useState<string[]>(service?.contraindications || []);
  const [contraindicationInput, setContraindicationInput] = useState('');
  const [aftercareNotes, setAftercareNotes] = useState(service?.aftercareNotes || '');
  const [skinTonesSuitable, setSkinTonesSuitable] = useState<string[]>(service?.skinTonesSuitable || []);
  const [hairTypesSuitable, setHairTypesSuitable] = useState<string[]>(service?.hairTypesSuitable || []);
  // Shown inline above the save button instead of an Alert, so the reason a
  // save was refused stays beside the button that refused it.
  const [error, setError] = useState<string | null>(null);
  // The duration and buffer presets live behind collapsed fields so each pair
  // can share a row; expanded, the chips span the full sheet width. Only one
  // buffer picker is open at a time — two half-width chip columns side by side
  // would each wrap to a different height and leave the row ragged.
  const [durationOpen, setDurationOpen] = useState(false);
  const [openBuffer, setOpenBuffer] = useState<'before' | 'after' | null>(null);

  // Closing with something typed or changed asks first. Compared with how the
  // form looked once it had opened, so a template's own details and the tags
  // suggested from its name don't count as the provider's changes.
  const formNow = JSON.stringify([
    name, price, duration, bufferBefore, bufferAfter, description, images, addOnKeys, pendingAddOns,
    selectedTags, selectedTechniques, selectedOutcomes, selectedOccasions, trendNames, trendInput.trim(),
    serviceType, audiences, isPregnancySafe, patchTestRequired, minAge, contraindications,
    contraindicationInput.trim(), aftercareNotes, skinTonesSuitable, hairTypesSuitable,
  ]);
  const [timesOpened, setTimesOpened] = useState(0);
  const formWhenOpenedRef = useRef(formNow);
  useEffect(() => {
    formWhenOpenedRef.current = formNow;
    // Only when the form has just been reseeded, never as it's typed in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timesOpened]);
  // The sheet's own dialog: on iOS one shown by the screen behind can't
  // appear over this Modal.
  const { showConfirm: askBeforeClosing, DialogHost: SheetDialogHost } = useAppDialog();
  const requestClose = () => {
    if (savingDraft) return;
    if (formNow === formWhenOpenedRef.current) { onClose(); return; }
    Keyboard.dismiss();
    askBeforeClosing(
      tr('providerSetup.service.closeUnsavedTitle'),
      tr('providerSetup.service.closeUnsavedBody'),
      [
        { text: tr('providerSetup.service.keepEditing'), style: 'cancel' },
        { text: tr('common.close'), style: 'destructive', onPress: onClose },
      ],
    );
  };

  const scrollViewRef = useRef<ScrollViewInstance>(null);
  // Measured Y position of each input group, captured via onLayout — lets
  // focus scroll precisely to just above the field instead of always
  // jumping to the very bottom of the form.
  const serviceInputPositions = useRef<Record<string, number>>({});
  // Real viewport height (measured, not guessed) and real keyboard height
  // (from native events) — together these tell us exactly how much visible
  // space is left ABOVE the keyboard, so a focused field can be scrolled to
  // sit just above it instead of landing behind it.
  const scrollViewHeight = useRef(0);
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, (e) => setKeyboardHeight(e.endCoordinates?.height ?? 0));
    const hideSub = Keyboard.addListener(hideEvt, () => setKeyboardHeight(0));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Tags, who it's for and a description, read from the name and heading
  // (suggestServiceDetails). Offered on a new service, or one that still has
  // no tags at all — a provider who typed their own name ("Volume spikes")
  // used to get none of what a template fills in, which is how half the live
  // services ended up with no tags. Added to what the sheet opened with (a
  // template's own tags), never replacing it. Applied from the name's change
  // handler and once on open, not from an effect that watches the name, so
  // a keystroke is one render rather than a render and then a second one.
  const applySuggestions = (nextName: string, opened: ServiceTagGroups, tags: boolean, who: boolean) => {
    const next = suggestServiceDetails({ name: nextName, categoryName, fallbackKind });
    if (tags) {
      const merged = mergeTagGroups(opened, next);
      setSelectedTags(merged.styleTags);
      setSelectedTechniques(merged.techniqueTags);
      setSelectedOutcomes(merged.outcomeTags);
      setSelectedOccasions(merged.occasionTags);
      setTrendNames(merged.trendNames);
    }
    if (who) setAudiences(next.audiences);
  };

  React.useEffect(() => {
    setName(service?.name || '');
    setPrice(service?.price ? String(service.price) : '');
    setDuration(service?.duration || '');
    setBufferBefore(bufferBeforeToPicker(service?.bufferBeforeMins));
    setBufferAfter(service?.bufferAfterMins?.toString() || '');
    setDescription(service?.description || '');
    historyRequestRef.current += 1;
    setDescriptionHistory(null);
    setHistoryLoading(false);
    setImages(service?.images || []);
    setAddOnKeys(service?.addOnKeys || []);
    setPendingAddOns([]);
    setSelectedTags(service?.tags || []);
    setSelectedTechniques(service?.techniqueTags || []);
    setSelectedOutcomes(service?.outcomeTags || []);
    setSelectedOccasions(service?.occasionTags || []);
    setTrendNames(service?.trendNames || []);
    setTrendInput('');
    setServiceType(service?.serviceType || '');
    const openedAudiences = audiencesOfDraft(service);
    setAudiences(openedAudiences);
    setTagsTouched(false);
    setAudienceTouched(false);
    const opened = tagGroupsOf(service);
    const offerTags = !isEditing || hasNoTags(opened);
    if (offerTags || openedAudiences.length === 0) {
      applySuggestions(service?.name || '', opened, offerTags, openedAudiences.length === 0);
    }
    setIsPregnancySafe(service?.isPregnancySafe ?? true);
    setPatchTestRequired(service?.patchTestRequired ?? (!service && PATCH_TEST_DEFAULT_CATEGORIES.has(catKey)));
    setMinAge(service?.minAge?.toString() || '');
    setContraindications(service?.contraindications || []);
    setContraindicationInput('');
    setAftercareNotes(service?.aftercareNotes || '');
    setHairTypesSuitable(service?.hairTypesSuitable || []);
    setSkinTonesSuitable(service?.skinTonesSuitable || []);
    setError(null);
    setDurationOpen(false);
    setOpenBuffer(null);
    setTimesOpened(count => count + 1);
    // Reseeds once per service opened. applySuggestions is a new function
    // every render and isEditing arrives with `service`; listing them would
    // wipe the form on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [service, catKey]);

  const toggleTag = (arr: string[], setArr: (v: string[]) => void) => (tag: string) => {
    setTagsTouched(true);
    setArr(arr.includes(tag) ? arr.filter(t => t !== tag) : [...arr, tag]);
  };
  const addOtherTag = (arr: string[], setArr: (v: string[]) => void) => (tags: string[]) => {
    setTagsTouched(true);
    setArr([...arr, ...tags.filter(t => !arr.includes(t))]);
  };

  const openedTags = useMemo(() => tagGroupsOf(service), [service]);
  const offerSuggestions = !isEditing || hasNoTags(openedTags);
  const suggestion = useMemo(
    () => suggestServiceDetails({ name, categoryName, fallbackKind }),
    [name, categoryName, fallbackKind],
  );
  const descriptionTopics = useDescriptionTopics(name, description);
  const handleNameChange = (text: string) => {
    setName(text);
    const tags = offerSuggestions && !tagsTouched;
    const who = !audienceTouched && audiencesOfDraft(service).length === 0;
    if (tags || who) applySuggestions(text, openedTags, tags, who);
  };
  // What the name suggested comes first, ticked, then what usually goes with
  // it, unticked, then every other option. A suggestion outside a narrowed
  // subcategory's list stays a chip after it's unticked, so the provider can
  // change their mind.
  const withSuggested = (opts: string[], group: keyof ServiceTagGroups) =>
    offerSuggestions ? suggestedFirst(opts, [...suggestion[group], ...suggestion.alsoConsider[group]]) : opts;
  const suggestedCount = offerSuggestions && !tagsTouched
    ? TAG_GROUP_KEYS.reduce((n, group) => n + suggestion[group].filter(t => !openedTags[group].includes(t)).length, 0)
    : 0;
  const descriptionHint = useMemo(() => {
    if (!description.trim()) return null;
    const problem = descriptionProblem(description, name);
    return problem ? DESCRIPTION_PROBLEM_COPY[problem] : null;
  }, [description, name]);

  // Pick several photos at once, then crop each one in ImageCropModal, in the
  // order picked. iOS's own crop (allowsEditing) only does squares and isn't
  // offered during a multi-select, so the free-shape crop runs after the
  // picker. Each crop starts as the whole photo: Use Photo without dragging
  // keeps it as it is, and Skip leaves that one out. The crop IS the framing,
  // so the photo fills its frame wherever it's shown.
  const [cropQueue, setCropQueue] = useState<{ uris: string[]; total: number }>({ uris: [], total: 0 });
  const cropping = cropQueue.uris[0] ?? null;
  const nextCrop = () => setCropQueue(prev => ({ uris: prev.uris.slice(1), total: prev.uris.length > 1 ? prev.total : 0 }));
  const handleAddImage = async () => {
    try {
      // No permission request first: picking from the library needs none on
      // iOS or Android, and asking added a round trip before every picker.
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: 10,
        orderedSelection: true,
        quality: 0.8,
      });
      const uris = result.canceled ? [] : (result.assets ?? []).map(asset => asset.uri).filter(Boolean);
      if (!uris.length) return;
      setCropQueue({ uris, total: uris.length });
    } catch (e) {
      Alert.alert(tr('providerSetup.ui.couldNotOpenYourPhotos'), toUserMessage(e, 'Please try again.', 'InfoRegScreen.addServiceImage'));
    }
  };

  const handleRemoveImage = (index: number) => setImages(images.filter((_, i) => i !== index));

  // Array order IS the stored order — it becomes service_images.sort_order on
  // save, and index 0 is the photo that leads the service everywhere it's
  // shown. Splice-then-insert rather than a swap, so dragging across several
  // slots moves one photo through them instead of exchanging the two ends.

  const handleReorderImages = (from: number, to: number) => {
    setImages(prev => {
      const next = [...prev];
      const [moved] = next.splice(from, 1);
      if (moved === undefined) return prev;
      next.splice(to, 0, moved);
      return next;
    });
  };

  // Same stored form as the presets (parseTypedTags), so "Glazed Donut!"
  // is the glazed-donut chip, and commas add several at once.
  const handleAddTrend = () => {
    const added = parseTypedTags(trendInput).filter(t => !trendNames.includes(t));
    if (added.length) {
      setTagsTouched(true);
      setTrendNames([...trendNames, ...added]);
    }
    setTrendInput('');
  };

  const handleAddContraindication = () => {
    const c = contraindicationInput.trim();
    if (c && !contraindications.includes(c)) setContraindications([...contraindications, c]);
    setContraindicationInput('');
  };

  const showDescriptionHistory = async () => {
    if (!providerId || !service) return;
    if (descriptionHistory) { historyRequestRef.current += 1; setDescriptionHistory(null); return; }
    const request = ++historyRequestRef.current;
    setHistoryLoading(true);
    try {
      const revisions = await getServiceDescriptionHistory(
        providerId, service.dbId, service.dbId ?? String(service.id),
      );
      if (request === historyRequestRef.current) setDescriptionHistory(revisions);
    } catch (cause) {
      logger.error('[ServiceModal] description history failed:', cause);
      if (request === historyRequestRef.current) setError(tr('providerSetup.ui.couldNotLoadPreviousDescriptionsPlease'));
    } finally {
      if (request === historyRequestRef.current) setHistoryLoading(false);
    }
  };

  /** Why this service can't be saved yet, shown and returned; null when it can. */
  const saveProblem = (): string | null => {
    const tagsNow: ServiceTagGroups = {
      styleTags: selectedTags,
      techniqueTags: selectedTechniques,
      outcomeTags: selectedOutcomes,
      occasionTags: selectedOccasions,
      trendNames,
    };
    const descriptionIssue = descriptionProblem(description, name);
    // A NEW service also needs what a client and Search need to find it.
    // Existing ones aren't blocked on it, so editing a price never waits on an
    // old service's tags; My Services lists those to fix instead.
    const problem =
      !name.trim() ? 'Give the service a name.'
      : !price.trim() ? 'Enter a price, or 0 if it varies.'
      : !duration.trim() ? 'Tap how long this service takes.'
      : isEditing ? null
      : descriptionIssue ? DESCRIPTION_PROBLEM_COPY[descriptionIssue]
      : hasNoTags(tagsNow) ? 'Tick at least one tag below, so clients searching for it can find this service.'
      : audiences.length === 0 ? 'Choose who this service is for.'
      : null;
    if (problem) {
      tapWarn();
      setError(problem);
      // The presets are collapsed by default, so pointing at a missing
      // duration without opening them names a control that isn't on screen.
      if (!duration.trim()) setDurationOpen(true);
      return problem;
    }
    setError(null);
    return null;
  };

  /** `then`: from the Info Pack / Form tip — once saved, open that screen. */
  const handleSave = async (then?: PackFormKind) => {
    if (saveProblem()) return;
    setSavingDraft(true);
    try {
      await onSave({
        id: service?.id || Date.now(),
        dbId: service?.dbId ?? null,
        name: name.trim(),
        price: parseFloat(price) || 0,
        duration: duration.trim(),
        bufferBeforeMins: bufferBefore.trim() ? parseInt(bufferBefore, 10) || 0 : null,
        bufferAfterMins: bufferAfter.trim() ? parseInt(bufferAfter, 10) || 0 : null,
        description: description.trim(),
        images,
        addOnKeys,
        tags: selectedTags,
        techniqueTags: selectedTechniques,
        outcomeTags: selectedOutcomes,
        occasionTags: selectedOccasions,
        trendNames,
        isPregnancySafe,
        patchTestRequired,
        minAge: minAge ? parseInt(minAge, 10) : null,
        contraindications,
        aftercareNotes: aftercareNotes.trim(),
        serviceType,
        hairTypesSuitable,
        skinTonesSuitable,
        audiences,
      }, pendingAddOns);
      onClose();
      if (then) onOpenPackOrForm?.(then);
    } catch (cause) {
      logger.error('[ServiceModal] service save failed:', cause);
      setError(tr('providerSetup.ui.serviceDidNotSave'));
    } finally {
      setSavingDraft(false);
    }
  };

  const handleInputFocus = (inputName: string) => {
    const y = serviceInputPositions.current[inputName] ?? 0;
    // Wait for the keyboard height to be known (keyboardWillShow on iOS fires
    // almost immediately; Android only gets keyboardDidShow, which lands
    // after the keyboard is already up) before computing where to scroll.
    setTimeout(() => {
      const viewportH = scrollViewHeight.current || Dimensions.get('window').height * 0.5;
      // Real space still visible above the keyboard, minus a margin so the
      // field's label sits comfortably clear of the keyboard's top edge —
      // not jammed right against it.
      const visibleAboveKeyboard = Math.max(150, viewportH - keyboardHeight - 24);
      const target = Math.max(0, y - visibleAboveKeyboard + 140);
      scrollViewRef.current?.scrollTo({ y: target, animated: true });
    }, 350);
  };

  // Choices that fit this kind of service: a lash service gets Full set /
  // Infill / Removal, a makeup one gets Event / Trial / Lesson.
  const serviceTypeOptions = useMemo(() => serviceTypeOptionsFor(catKey, serviceType), [catKey, serviceType]);

  const SERVICE_AUDIENCE_OPTS: { value: ServiceAudienceKey; label: string }[] = [
    { value: 'women',     label: tr('providerProfile.opt.women') },
    { value: 'men',       label: tr('providerProfile.opt.men') },
    { value: 'they_them', label: tr('providerProfile.ui.theyThem') },
    { value: 'kids',     label: tr('providerProfile.ui.kids') },
  ];

  return (
    <Modal visible={visible} animationType="slide" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={requestClose}>
      <KeyboardDismissView style={styles.modalOverlay}>
        {/* Tap the strip above the sheet to dismiss. Rendered first so the
            sheet paints over it, and absolute so it doesn't take part in the
            overlay's layout. This replaces the Cancel button the footer used
            to carry — the sheet now has one action, like the dashboard's. */}
        <TouchableOpacity
          style={StyleSheet.absoluteFill}
          activeOpacity={1}
          onPress={() => { if (!savingDraft) { tapLight(); requestClose(); } }}
          accessibilityRole="button"
          accessibilityLabel={tr('providerSetup.service.closeWithoutSaving')}
        />
        {/* Bottom sheet, matching the quick service editor on the My Services
            dashboard: grabber, eyebrow + title, then one accent action, and
            the same field treatment — a small uppercase label over a plain
            bordered box. It opens on the four fields that editor has (name,
            price, duration, description) so the form starts where a provider
            starts; photos, tags, safety and add-ons follow as ruled sections
            below, since this editor still owns every field that one doesn't. */}
        <LinearGradient colors={[modalTintTop, modalTintBottom]} start={{ x: 0, y: 0 }} end={{ x: 0.3, y: 1 }} style={styles.serviceModal}>
          <SafeAreaView style={styles.modalSafeArea}>
            <View style={styles.serviceSheetGrabber} />
            <View style={styles.serviceSheetHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.serviceSheetEyebrow}>{categoryName.toUpperCase()}</Text>
                {/* Shows the service's own (live) name once there is one, so
                    a provider working through several services in a row can
                    tell them apart at a glance — falls back to the generic
                    label before anything's typed. */}
                <Text style={styles.serviceSheetTitle} numberOfLines={1}>
                  {name.trim() || (isEditing ? 'Edit service' : 'New service')}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => { if (!savingDraft) { tapLight(); requestClose(); } }}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                accessibilityRole="button"
                accessibilityLabel={tr('common.close')}
              >
                <Ionicons name="close" size={22} color={accentColor} />
              </TouchableOpacity>
            </View>

            <ScrollView
              ref={scrollViewRef}
              style={styles.modalContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{ paddingBottom: 60 }}
              onLayout={(e) => { scrollViewHeight.current = e.nativeEvent.layout.height; }}
            >
              {/* Photos open the sheet. A service is picked off its picture
                  before its wording, so the field a provider is most likely to
                  skip sits where they can't scroll past it. */}
              <View style={styles.inputGroup}>
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.images')}</Text>
                <ServiceImageCarousel images={images} onAddImage={handleAddImage} onRemoveImage={handleRemoveImage} onReorder={handleReorderImages} size={100} styles={styles} />
              </View>

              {/* Service Name */}
              <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['name'] = e.nativeEvent.layout.y; }}>
                <RequiredLabel required labelStyle={styles.serviceSheetLabel} styles={styles}>{tr('providerSetup.service.name')}</RequiredLabel>
                <TextInput style={[styles.serviceSheetInput, fieldBox]} value={name} onChangeText={handleNameChange} placeholder={tr('providerSetup.service.namePlaceholder')} placeholderTextColor={chrome.fg(0.4)} onFocus={() => handleInputFocus('name')} />
                {suggestedCount > 0 ? (
                  <Text style={styles.serviceSheetHint}>
                    {suggestedCount === 1 ? tr('providerSetup.ui.tickedOneTag') : tr('providerSetup.ui.tickedTags', { count: suggestedCount })}
                  </Text>
                ) : null}
              </View>

              {/* Price and duration share one row — they're the pair a provider
                  decides together, and reading them apart is what made pricing
                  a service feel like two separate decisions. Duration stays a
                  preset tap rather than a typed value: the field collapses to
                  the chosen preset and expands the chips full-width beneath the
                  row, so the chips keep their tap targets at half the width. */}
              <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['price'] = e.nativeEvent.layout.y; }}>
                <View style={styles.serviceSheetPairRow}>
                  <View style={styles.serviceSheetPairItem}>
                    <RequiredLabel required labelStyle={styles.serviceSheetLabel} styles={styles}>{tr('providerSetup.service.price')}</RequiredLabel>
                    <TextInput style={[styles.serviceSheetInput, fieldBox]} value={price} onChangeText={setPrice} placeholder={tr('providerSetup.service.pricePlaceholder')} placeholderTextColor={chrome.fg(0.4)} keyboardType="decimal-pad" onFocus={() => handleInputFocus('price')} />
                  </View>
                  <View style={styles.serviceSheetPairItem}>
                    <RequiredLabel required labelStyle={styles.serviceSheetLabel} styles={styles}>{tr('providerSetup.service.duration')}</RequiredLabel>
                    <TouchableOpacity
                      style={[styles.serviceSheetInput, styles.serviceSheetSelect, fieldBox]}
                      onPress={() => { tapLight(); setDurationOpen(open => !open); }}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={duration ? tr('providerSetup.service.durationA11y', { duration: duration }) : tr('providerSetup.service.durationChooseA11y')}
                    >
                      <Text style={[styles.serviceSheetSelectText, !duration && { color: chrome.fg(0.4) }]} numberOfLines={1}>
                        {duration || 'Tap to choose'}
                      </Text>
                      <Ionicons name={durationOpen ? 'chevron-up' : 'chevron-down'} size={16} color={accentColor} />
                    </TouchableOpacity>
                  </View>
                </View>
                {durationOpen && (
                  <DurationPicker value={duration} onChange={(value) => { setDuration(value); if (value) setDurationOpen(false); }} accentColor={accentColor} styles={styles} />
                )}
              </View>

              {/* Description */}
              <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['serviceDescription'] = e.nativeEvent.layout.y; }}>
                <Text style={styles.serviceSheetLabel}>{tr('providerSetup.service.description')}</Text>
                <TextInput style={[styles.serviceSheetInput, styles.serviceSheetInputMultiline, fieldBox]} value={description} onChangeText={setDescription} placeholder={tr('providerProfile.serviceEditor.descriptionPlaceholder')} placeholderTextColor={chrome.fg(0.4)} multiline numberOfLines={4} onFocus={() => handleInputFocus('serviceDescription')} />
                {providerId && service ? (
                  <>
                    <TouchableOpacity onPress={() => { void showDescriptionHistory(); }} accessibilityRole="button" style={{ marginTop: 10, marginBottom: 8 }}>
                      <Text style={[styles.serviceSheetHint, { color: accentColor }]}>
                        {descriptionHistory ? tr('providerSetup.ui.hidePreviousDescriptions') : tr('providerSetup.ui.viewPreviousDescriptions')}
                      </Text>
                    </TouchableOpacity>
                    {descriptionHistory ? <Text style={styles.serviceSheetHint}>{tr('providerSetup.ui.chooseAVersionSaveThisService')}</Text> : null}
                    {historyLoading ? <ActivityIndicator color={accentColor} /> : null}
                    {descriptionHistory?.length === 0 ? <Text style={styles.serviceSheetHint}>{tr('providerSetup.ui.noPreviousDescriptionsYet')}</Text> : null}
                    {descriptionHistory?.map(revision => (
                      <TouchableOpacity
                        key={revision.id}
                        onPress={() => { setDescription(revision.description); setDescriptionHistory(null); setError(null); }}
                        accessibilityRole="button"
                        accessibilityLabel={`Restore description from ${new Date(revision.created_at).toLocaleDateString()}`}
                        style={[styles.serviceSheetInput, { marginBottom: 8, paddingVertical: 10 }, fieldBox]}
                      >
                        <Text style={styles.serviceSheetHint}>
                          {revision.source === 'draft' ? tr('providerSetup.ui.editorDraft') : tr('providerSetup.ui.published')} · {new Date(revision.created_at).toLocaleString()}
                        </Text>
                        <Text style={{ color: chrome.fg(0.9) }} numberOfLines={4}>
                          {revision.description || '(Empty description)'}
                        </Text>
                        <Text style={[styles.serviceSheetHint, { color: accentColor, marginTop: 6 }]}>{tr('providerSetup.ui.useThisDescription')}</Text>
                      </TouchableOpacity>
                    ))}
                  </>
                ) : null}
                {/* Wording offered, never written in for them. */}
                {!description.trim() && suggestion.descriptionIdeas.map(idea => (
                  <TouchableOpacity
                    key={idea}
                    style={[styles.chip, styles.serviceSheetSuggestion, { borderColor: accentColor }]}
                    onPress={() => { tapSelect(); setDescription(idea); }}
                    accessibilityRole="button"
                    accessibilityLabel={tr('providerProfile.ui.useSuggestionA11y', { idea: idea })}
                  >
                    <Ionicons name="sparkles-outline" size={14} color={accentColor} />
                    <Text style={[styles.chipText, styles.serviceSheetSuggestionText]} numberOfLines={4}>{tr('providerSetup.ui.useIdea', { idea })}</Text>
                  </TouchableOpacity>
                ))}
                {descriptionTopics.length > 0 ? (
                  <Text style={styles.serviceSheetHint}>{tr('providerProfile.ui.othersOfferingThisOftenMention')} {descriptionTopics.join(', ')}.</Text>
                ) : null}
                {descriptionHint ? <Text style={styles.serviceSheetHint}>{descriptionHint}</Text> : null}
                {onOpenPackOrForm ? (
                  <PackFormHint
                    tour={TOUR_KEYS.PROVIDER_SERVICE_PACK_TIP}
                    title={tr('providerProfile.ui.aftercareOrQuestionsBeforeTheyCome')}
                    body={tr('providerProfile.ui.putThemInAnInfoPack')}
                    // Packs and Forms list live services, and a new one
                    // here isn't live until Save & Publish.
                    note={isEditing
                      ? 'Saves this service first.'
                      : "Saves this service first. It shows in Info Packs and Forms once you've published your profile."}
                    palette={{
                      card: fieldBox.backgroundColor,
                      text: chrome.fg(0.9),
                      sub: chrome.fg(0.55),
                      border: fieldBox.borderColor,
                      accent: accentColor,
                    }}
                    // Opening Info Packs or Forms closes this sheet, so it
                    // saves first rather than throw away what's been typed.
                    // False (the reason shown, the tip kept) when it can't.
                    onOpen={kind => {
                      if (savingDraft || saveProblem()) return false;
                      void handleSave(kind);
                      return true;
                    }}
                  />
                ) : null}
              </View>

              {/* Buffer time before/after — overrides the account-wide default
                  set in Scheduling. Presets rather than typed minutes: these
                  pad the blocked span around every booking of this service, so
                  an arbitrary number (7 min, or a mistyped 300) quietly eats
                  slots the picker then can't offer. The options are derived
                  from the same BUFFER_OPTS that screen uses, so a service can't
                  be given a padding the account level doesn't offer. */}
              <View style={styles.inputGroup}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.buffer')}</Text>
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.bufferHint')}</Text>
                <View style={styles.serviceSheetPairRow}>
                  <View style={styles.serviceSheetPairItem}>
                    <Text style={styles.serviceSheetLabel}>{tr('providerSetup.service.bufferBefore')}</Text>
                    <TouchableOpacity
                      style={[styles.serviceSheetInput, styles.serviceSheetSelect, fieldBox]}
                      onPress={() => { tapLight(); setOpenBuffer(open => (open === 'before' ? null : 'before')); }}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={tr('providerSetup.service.bufferBeforeA11y', { value: bufferOptionLabel(bufferBefore, SERVICE_BUFFER_BEFORE_OPTS) })}
                    >
                      <Text style={styles.serviceSheetSelectText} numberOfLines={1}>{bufferOptionLabel(bufferBefore, SERVICE_BUFFER_BEFORE_OPTS)}</Text>
                      <Ionicons name={openBuffer === 'before' ? 'chevron-up' : 'chevron-down'} size={16} color={accentColor} />
                    </TouchableOpacity>
                  </View>
                  <View style={styles.serviceSheetPairItem}>
                    <Text style={styles.serviceSheetLabel}>{tr('providerSetup.service.bufferAfter')}</Text>
                    <TouchableOpacity
                      style={[styles.serviceSheetInput, styles.serviceSheetSelect, fieldBox]}
                      onPress={() => { tapLight(); setOpenBuffer(open => (open === 'after' ? null : 'after')); }}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={tr('providerSetup.service.bufferAfterA11y', { value: bufferOptionLabel(bufferAfter, SERVICE_BUFFER_AFTER_OPTS) })}
                    >
                      <Text style={styles.serviceSheetSelectText} numberOfLines={1}>{bufferOptionLabel(bufferAfter, SERVICE_BUFFER_AFTER_OPTS)}</Text>
                      <Ionicons name={openBuffer === 'after' ? 'chevron-up' : 'chevron-down'} size={16} color={accentColor} />
                    </TouchableOpacity>
                  </View>
                </View>
                {openBuffer === 'before' && (
                  <BufferPicker value={bufferBefore} onChange={(value) => { setBufferBefore(value); setOpenBuffer(null); }} options={SERVICE_BUFFER_BEFORE_OPTS} accentColor={accentColor} styles={styles} />
                )}
                {openBuffer === 'after' && (
                  <BufferPicker value={bufferAfter} onChange={(value) => { setBufferAfter(value); setOpenBuffer(null); }} options={SERVICE_BUFFER_AFTER_OPTS} accentColor={accentColor} styles={styles} />
                )}
              </View>

              {/* ── Service Type ─────────────────────────────────────── */}
              {/* Tag sections sit above the kind-specific blocks — these
                  describe what the service IS and are relevant to every
                  provider type, so they shouldn't be buried below
                  aesthetics-only fields most providers never see. */}
              <View style={styles.inputGroup}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerProfile.info.serviceType.title')}</Text>
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.typeHint')}</Text>
                <View style={styles.chipGrid}>
                  {serviceTypeOptions.map(({ value, label }) => {
                    const active = serviceType === value;
                    return (
                      <TouchableOpacity key={value} style={[styles.chip, active && { backgroundColor: accentColor, borderColor: accentColor }]} onPress={() => { tapSelect(); setServiceType(active ? '' : value); }}>
                        <Text style={[styles.chipText, active && styles.chipTextActive, active && { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* ── Audience ─────────────────────────────────────────── */}
              {/* Who this specific service is for — distinct from the
                  provider-level Clientele setting (who the business serves at
                  all). A "Men's Haircut" and a "Kids' Haircut" living under
                  one Hair category need to say so per service so the app can
                  suggest/match better, not just at the business level. */}
              <View style={styles.inputGroup}>
                <View style={styles.serviceSheetSectionRule} />
                {isEditing
                  ? <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.audienceTitle')}</Text>
                  : <RequiredLabel required labelStyle={styles.serviceSheetSection} styles={styles}>{tr('providerSetup.service.audienceTitle')}</RequiredLabel>}
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.audienceHint')}</Text>
                <View style={styles.chipGrid}>
                  {SERVICE_AUDIENCE_OPTS.map(({ value, label }) => {
                    const active = audiences.includes(value);
                    return (
                      <TouchableOpacity key={value} style={[styles.chip, active && { backgroundColor: accentColor, borderColor: accentColor }]} onPress={() => { tapSelect(); setAudienceTouched(true); setAudiences(current => toggleAudience(current, value)); }} accessibilityRole="checkbox" accessibilityState={{ checked: active }}>
                        <Text style={[styles.chipText, active && styles.chipTextActive, active && { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>{label}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* ── Style Tags ───────────────────────────────────────── */}
              <View style={styles.inputGroup}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.style')}</Text>
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.styleHint')}</Text>
                <TagSelectWithOther options={withSuggested(styleOptions, 'styleTags')} selected={selectedTags} onToggle={toggleTag(selectedTags, setSelectedTags)} onAddOther={addOtherTag(selectedTags, setSelectedTags)} accentColor={accentColor} styles={styles} />
              </View>

              {/* ── Occasion Tags ────────────────────────────────────── */}
              <View style={styles.inputGroup}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.occasion')}</Text>
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.occasionHint')}</Text>
                <TagSelectWithOther options={withSuggested(occasionOptions, 'occasionTags')} selected={selectedOccasions} onToggle={toggleTag(selectedOccasions, setSelectedOccasions)} onAddOther={addOtherTag(selectedOccasions, setSelectedOccasions)} accentColor={accentColor} styles={styles} />
              </View>

              {/* ── Technique Tags ───────────────────────────────────── */}
              {techniquOptions.length > 0 && (
                <View style={styles.inputGroup}>
                  <View style={styles.serviceSheetSectionRule} />
                  <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.techniques')}</Text>
                  <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.techniquesHint')}</Text>
                  <TagSelectWithOther options={withSuggested(techniquOptions, 'techniqueTags')} selected={selectedTechniques} onToggle={toggleTag(selectedTechniques, setSelectedTechniques)} onAddOther={addOtherTag(selectedTechniques, setSelectedTechniques)} accentColor={accentColor} styles={styles} />
                </View>
              )}

              {/* ── Outcome Tags ─────────────────────────────────────── */}
              {outcomeOptions.length > 0 && (
                <View style={styles.inputGroup}>
                  <View style={styles.serviceSheetSectionRule} />
                  <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.outcomes')}</Text>
                  <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.outcomesHint')}</Text>
                  <TagSelectWithOther options={withSuggested(outcomeOptions, 'outcomeTags')} selected={selectedOutcomes} onToggle={toggleTag(selectedOutcomes, setSelectedOutcomes)} onAddOther={addOtherTag(selectedOutcomes, setSelectedOutcomes)} accentColor={accentColor} styles={styles} />
                </View>
              )}

              {/* ── Trend Names ──────────────────────────────────────── */}
              <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['trendInput'] = e.nativeEvent.layout.y; }}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.trends')}</Text>
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.ui.viralNames', { category: CATEGORY_META[catKey].label.toLowerCase() })}</Text>
                {trendNames.length > 0 && (
                  <View style={styles.chipGrid}>
                    {trendNames.map(t => (
                      <TouchableOpacity key={t} style={[styles.chip, { backgroundColor: accentColor, borderColor: accentColor }]} onPress={() => { tapSelect(); setTagsTouched(true); setTrendNames(trendNames.filter(x => x !== t)); }}>
                        <Text style={[styles.chipTextActive, { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>{tagLabel(t)} ×</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}
                <View style={styles.addAddOnRow}>
                  <TextInput style={[styles.serviceSheetInput, fieldBox, { flex: 1 }]} value={trendInput} onChangeText={setTrendInput} placeholder={tr('providerSetup.ui.eGGlazedDonut')} placeholderTextColor={chrome.fg(0.4)} onSubmitEditing={handleAddTrend} returnKeyType="done" autoCapitalize="none" onFocus={() => handleInputFocus('trendInput')} />
                  <TouchableOpacity style={styles.addAddOnButton} onPress={() => { tapMedium(); handleAddTrend(); }}>
                    <Text style={styles.addAddOnButtonText}>+</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.chipGrid}>
                  {trendOptions.filter(t => !trendNames.includes(t)).map(t => (
                    <TouchableOpacity key={t} style={styles.chip} onPress={() => { tapSelect(); setTagsTouched(true); setTrendNames([...trendNames, t]); }}>
                      <Text style={styles.chipText}>{tagLabel(t)}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* ── Suitable Hair Types (HAIR only) — lets clients tell at a
                   glance whether this service fits their hair type before
                   booking. Empty selection = suits all hair types. ────── */}
              {isHair && (
                <View style={styles.inputGroup}>
                  <View style={styles.serviceSheetSectionRule} />
                  <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.hairTypes')}</Text>
                  <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.hairTypesHint')}</Text>
                  <ChipSelect options={HAIR_TYPES} selected={hairTypesSuitable} onToggle={toggleTag(hairTypesSuitable, setHairTypesSuitable)} accentColor={accentColor} styles={styles} />
                </View>
              )}

              <View style={styles.inputGroup}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.skinTones')}</Text>
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.service.skinTonesHint')}</Text>
                <TouchableOpacity onPress={() => setSkinTonesSuitable(skinTonesSuitable.length === SKIN_TONES.length ? [] : [...SKIN_TONES])}>
                  <Text style={[styles.serviceSheetHint, { color: accentColor }]}>{skinTonesSuitable.length === SKIN_TONES.length ? tr('providerSetup.service.clearSelection') : tr('providerSetup.service.selectAllSkinTones')}</Text>
                </TouchableOpacity>
                <ChipSelect options={SKIN_TONES} selected={skinTonesSuitable} onToggle={toggleTag(skinTonesSuitable, setSkinTonesSuitable)} accentColor={accentColor} styles={styles} />
              </View>

              {/* ── Aesthetics Safety Section (AESTHETICS only) — shown right
                   under the description, since this is what clients need to
                   see before booking a treatment ─────────────────────── */}
              {isAesthetics && (
                <View style={[styles.inputGroup, styles.safetyCard]}>
                  <Text style={styles.safetySectionTitle}>Treatment Safety</Text>
                  <Text style={styles.serviceSheetHint}>Required for aesthetic treatments — shown to clients under the service description</Text>

                  <View style={styles.toggleRow}>
                    <View style={styles.toggleInfo}>
                      <Text style={styles.toggleLabel}>Patch Test Required</Text>
                      <Text style={styles.toggleHint}>Client must be patch tested before this treatment</Text>
                    </View>
                    <Switch value={patchTestRequired} onValueChange={v => { tapSelect(); setPatchTestRequired(v); }} trackColor={{ false: chrome.surf(0.1), true: '#9C27B0' }} thumbColor="#fff" />
                  </View>

                  <View style={styles.toggleRow}>
                    <View style={styles.toggleInfo}>
                      <Text style={styles.toggleLabel}>Not Safe During Pregnancy</Text>
                      <Text style={styles.toggleHint}>Turn on to warn clients this treatment isn't recommended during pregnancy</Text>
                    </View>
                    <Switch value={!isPregnancySafe} onValueChange={v => { tapSelect(); setIsPregnancySafe(!v); }} trackColor={{ false: chrome.surf(0.1), true: '#9C27B0' }} thumbColor="#fff" />
                  </View>

                  <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['minAge'] = e.nativeEvent.layout.y; }}>
                    <Text style={styles.serviceSheetLabel}>Minimum Age</Text>
                    <TextInput style={[styles.serviceSheetInput, fieldBox]} value={minAge} onChangeText={setMinAge} placeholder="e.g. 18" placeholderTextColor={chrome.fg(0.4)} keyboardType="number-pad" onFocus={() => handleInputFocus('minAge')} />
                  </View>

                  <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['contraindicationInput'] = e.nativeEvent.layout.y; }}>
                    <Text style={styles.serviceSheetLabel}>Contraindications</Text>
                    <Text style={styles.serviceSheetHint}>Conditions that prevent this treatment — type your own, or tap a common one below</Text>
                    {contraindications.length > 0 && (
                      <View style={styles.chipGrid}>
                        {contraindications.map(c => (
                          <TouchableOpacity key={c} style={[styles.chip, styles.chipWarning]} onPress={() => { tapSelect(); setContraindications(contraindications.filter(x => x !== c)); }}>
                            <Text style={styles.chipTextActive}>{c} ×</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                    )}
                    <View style={styles.addAddOnRow}>
                      <TextInput style={[styles.serviceSheetInput, fieldBox, { flex: 1 }]} value={contraindicationInput} onChangeText={setContraindicationInput} placeholder="e.g. active eczema" placeholderTextColor={chrome.fg(0.4)} onSubmitEditing={handleAddContraindication} returnKeyType="done" onFocus={() => handleInputFocus('contraindicationInput')} />
                      <TouchableOpacity style={styles.addAddOnButton} onPress={() => { tapMedium(); handleAddContraindication(); }}>
                        <Text style={styles.addAddOnButtonText}>+</Text>
                      </TouchableOpacity>
                    </View>
                    {/* Starter suggestions — tailored to this service's treatment
                        kind (same catKey the style/technique/outcome tags use)
                        rather than one generic aesthetics-flavoured list shown
                        to every provider type. Below the textbox so typing
                        stays the primary action. */}
                    <View style={{ marginTop: 8 }}>
                      <ChipSelect
                        options={contraindicationOptions.filter(c => !contraindications.includes(c))}
                        selected={[]}
                        onToggle={(c) => setContraindications([...contraindications, c])}
                        accentColor={accentColor}
                        styles={styles}
                      />
                    </View>
                  </View>
                </View>
              )}

              {/* ── Pregnancy warning toggle (non-aesthetics) ─────────── */}
              {!isAesthetics && (
                <View style={styles.inputGroup}>
                  <View style={styles.toggleRow}>
                    <View style={styles.toggleInfo}>
                      <Text style={styles.toggleLabel}>Not Safe During Pregnancy</Text>
                      <Text style={styles.toggleHint}>Turn on to warn clients this service isn't recommended during pregnancy</Text>
                    </View>
                    <Switch value={!isPregnancySafe} onValueChange={v => { tapSelect(); setIsPregnancySafe(!v); }} trackColor={{ false: chrome.surf(0.1), true: '#9C27B0' }} thumbColor="#fff" />
                  </View>
                </View>
              )}

              {/* ── Aftercare Notes ──────────────────────────────────── */}
              <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['aftercareNotes'] = e.nativeEvent.layout.y; }}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.ui.aftercareNotesOptional')}</Text>
                <TextInput style={[styles.serviceSheetInput, styles.serviceSheetInputMultiline, fieldBox]} value={aftercareNotes} onChangeText={setAftercareNotes} placeholder="e.g. Avoid water for 24 hours, no oil-based products..." placeholderTextColor={chrome.fg(0.4)} multiline numberOfLines={3} onFocus={() => handleInputFocus('aftercareNotes')} />
              </View>

              {/* ── Add-Ons ──────────────────────────────────────────── */}
              <View style={styles.inputGroup} onLayout={(e) => { serviceInputPositions.current['newAddOnName'] = e.nativeEvent.layout.y; }}>
                <View style={styles.serviceSheetSectionRule} />
                <Text style={styles.serviceSheetSection}>{tr('providerSetup.service.addOns')}</Text>
                <Text style={styles.serviceSheetHint}>{tr('providerSetup.ui.extrasClientsCanAddToThis')}</Text>
                <ServiceAddOnsField
                  library={addOnLibrary}
                  pending={pendingAddOns}
                  onPendingChange={setPendingAddOns}
                  tickedKeys={addOnKeys}
                  onTickedChange={setAddOnKeys}
                  categoryName={categoryName}
                  palette={chromeTheme}
                  inputStyle={[styles.serviceSheetInput, fieldBox]}
                  onInputFocus={() => handleInputFocus('newAddOnName')}
                />
              </View>
            </ScrollView>

            <View style={[styles.serviceSheetFooter, { paddingBottom: Math.max(insets.bottom, 12) }]}>
              {error ? <Text style={styles.serviceSheetError}>{error}</Text> : null}
              <TouchableOpacity
                style={[styles.serviceSheetSave, { backgroundColor: accentColor }]}
                onPress={() => { tapMedium(); handleSave(); }}
                activeOpacity={0.85}
                disabled={savingDraft}
              >
                <Text style={[styles.serviceSheetSaveText, { color: isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740' }]}>
                  {savingDraft ? tr('common.saving') : isEditing ? 'Save changes' : 'Add service'}
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </LinearGradient>
      </KeyboardDismissView>
      <ImageCropModal
        uri={cropping}
        accent={accentColor}
        onAccent={isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740'}
        cancelLabel={cropQueue.total > 1 ? tr('common.skip') : tr('common.cancel')}
        progressLabel={cropQueue.total > 1 ? `${cropQueue.total - cropQueue.uris.length + 1} of ${cropQueue.total}` : null}
        onCancel={nextCrop}
        onDone={uri => { setImages(prev => [...prev, { uri, fit: 'cover' }]); nextCrop(); }}
      />
      <SheetDialogHost />
    </Modal>
  );
};

// Add Category Modal — pick a type (drives smart suggestions) or name your own.
interface AddCategoryModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (name: string, description: string) => void;
  existing: string[];
  /** The provider's own declared business type (providerData.providerService)
   *  — drives which subcategories are suggested, e.g. Aesthetics providers
   *  see "Lip Fillers" / "Botox", not a generic Hair/Nails/Lashes list. */
  businessKind?: string;
  accentColor?: string;
}

const AddCategoryModalInner: React.FC<AddCategoryModalProps> = ({ visible, onClose, onAdd, existing, businessKind, accentColor = '#AF9197' }) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const styles = useScreenStyles();
  const chrome = useChrome();
  const insets = useSafeAreaInsets();
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');

  const existingLower = existing.map(e => e.trim().toLowerCase());
  const isDuplicate = (name: string) => existingLower.includes(name.trim().toLowerCase());

  const myKind = (CATEGORY_KINDS as string[]).includes((businessKind ?? '').toUpperCase())
    ? (businessKind!.toUpperCase() as CategoryKind)
    : 'OTHER';
  const subcategories = SUBCATEGORY_SUGGESTIONS_BY_CATEGORY[myKind];
  // A real business type with its own subcategory list → show those instead
  // of the generic Hair/Nails/Lashes/etc grid.
  const showSubcategories = myKind !== 'OTHER' && subcategories.length > 0;

  // Tapping a suggestion fills the name + description fields rather than
  // adding immediately — the provider can still edit the description (or the
  // name) before confirming with the + button, same review-before-save
  // pattern as picking a service template.
  const pickSuggestion = (name: string, description: string) => {
    setCategoryName(name);
    setCategoryDescription(description);
  };

  const addCategory = (name: string, description: string) => {
    const trimmed = name.trim();
    if (!trimmed) {
      Alert.alert(tr('providerSetup.categoryModal.missingNameTitle'), tr('providerSetup.categoryModal.missingNameBody'));
      return;
    }
    if (isDuplicate(trimmed)) {
      Alert.alert(tr('providerSetup.categoryModal.duplicateTitle'), tr('providerSetup.categoryModal.duplicateBody', { name: trimmed }));
      return;
    }
    onAdd(trimmed, description.trim());
    setCategoryName('');
    setCategoryDescription('');
    onClose();
  };

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.templateSheet}>
          <SafeAreaView style={styles.modalSafeArea}>
            <View style={styles.sheetHandle} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>{tr('providerSetup.categoryModal.title')}</Text>
                <Text style={styles.templateSheetSub}>
                  {showSubcategories
                    ? tr('providerSetup.categoryModal.suggestedFor', { category: CATEGORY_META[myKind].label })
                    : tr('providerSetup.categoryModal.pickType')}
                </Text>
              </View>
              <TouchableOpacity style={styles.modalCloseButton} onPress={() => { tapLight(); onClose(); }}>
                <Text style={styles.modalCloseText}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView
              style={styles.modalContent}
              showsVerticalScrollIndicator={false}
              contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 24, 24) }}
            >
              <Text style={styles.templateGroupLabel}>{tr('providerSetup.categoryModal.name')}</Text>
              <Text style={styles.inputHint}>{tr('providerSetup.categoryModal.nameHint')}</Text>
              <View style={styles.addAddOnRow}>
                <View style={[styles.inputBlur, { flex: 1 }]}>
                  <TextInput
                    style={styles.textInput}
                    value={categoryName}
                    onChangeText={setCategoryName}
                    placeholder={CATEGORY_NAME_EXAMPLE_BY_CATEGORY[myKind]}
                    placeholderTextColor={chrome.fg(0.4)}
                    onSubmitEditing={() => addCategory(categoryName, categoryDescription)}
                    returnKeyType="done"
                  />
                </View>
                <TouchableOpacity style={[styles.addAddOnButton, { backgroundColor: accentColor }]} onPress={() => { tapMedium(); addCategory(categoryName, categoryDescription); }}>
                  <Text style={styles.addAddOnButtonText}>+</Text>
                </TouchableOpacity>
              </View>

              <Text style={[styles.templateGroupLabel, { marginTop: 18 }]}>{tr('providerSetup.service.description')}</Text>
              <Text style={styles.inputHint}>{tr('providerSetup.categoryModal.descriptionHint')}</Text>
              <View style={[styles.inputBlur, styles.inputBlurMultiline, { marginTop: 8 }]}>
                <TextInput
                  style={[styles.textInput, styles.textInputMultiline]}
                  value={categoryDescription}
                  onChangeText={setCategoryDescription}
                  placeholder={tr('providerSetup.categoryModal.descriptionPlaceholder')}
                  placeholderTextColor={chrome.fg(0.4)}
                  multiline
                  numberOfLines={3}
                  textAlignVertical="top"
                />
              </View>

              {showSubcategories ? (
                <View style={styles.categoryTypeGrid}>
                  {subcategories.map(sub => {
                    const used = isDuplicate(sub.name);
                    return (
                      <TouchableOpacity
                        key={sub.name}
                        style={[styles.categoryTypeCard, used && styles.categoryTypeCardUsed]}
                        onPress={() => { tapSelect(); !used && pickSuggestion(sub.name, sub.description); }}
                        activeOpacity={used ? 1 : 0.85}
                        disabled={used}
                      >
                        <Text style={styles.categoryTypeLabel}>{sub.name}</Text>
                        <Text style={styles.categoryTypeBlurb} numberOfLines={2}>{used ? tr('providerSetup.categoryModal.added') : sub.description}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ) : (
                <View style={styles.categoryTypeGrid}>
                  {CATEGORY_KINDS.map(kind => {
                    const meta = CATEGORY_META[kind];
                    const used = isDuplicate(meta.label);
                    return (
                      <TouchableOpacity
                        key={kind}
                        style={[styles.categoryTypeCard, used && styles.categoryTypeCardUsed]}
                        onPress={() => { tapSelect(); !used && pickSuggestion(meta.label, meta.description); }}
                        activeOpacity={used ? 1 : 0.85}
                        disabled={used}
                      >
                        <Text style={styles.categoryTypeLabel}>{meta.label}</Text>
                        <Text style={styles.categoryTypeBlurb}>{used ? tr('providerSetup.categoryModal.added') : meta.blurb}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </ScrollView>
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
};

// Transfer Data Modal
interface TransferDataModalProps {
  visible: boolean;
  onClose: () => void;
  onTransfer: (url: string) => Promise<void>;
  onSkip: () => void;
}

const TransferDataModalInner: React.FC<TransferDataModalProps> = ({
  visible,
  onClose,
  onTransfer,
  onSkip,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const styles = useScreenStyles();
  const chrome = useChrome();
  const [acuityUrl, setAcuityUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');

  const handleTransferPress = async () => {
    const trimmed = acuityUrl.trim();
    if (!trimmed) {
      setErrorMsg('Please paste your Acuity Scheduling link first.');
      return;
    }
    if (!trimmed.startsWith('http')) {
      setErrorMsg('Please paste the full URL starting with https://');
      return;
    }
    setErrorMsg('');
    setIsLoading(true);
    setStatusMsg('Fetching your Acuity page…');
    try {
      setStatusMsg('Reading your services…');
      await onTransfer(trimmed);
    } catch (e: any) {
      setErrorMsg(toUserMessage(e, "We couldn't read that page. Check the link and try again.", 'InfoRegScreen.acuityTransfer'));
      setIsLoading(false);
      setStatusMsg('');
    }
  };

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.transferModal}>
          <LinearGradient
            colors={[chrome.surf(0.9), chrome.surf(0.7)]}
            style={styles.transferGradient}
          />
          <Text style={styles.transferTitle}>{tr('providerSetup.acuity.title')}</Text>
          <Text style={styles.transferSubtitle}>
            {tr('providerSetup.acuity.sub')}
          </Text>

          <View style={styles.inputBlur}>
            <TextInput
              style={styles.textInput}
              value={acuityUrl}
              onChangeText={(text) => { setAcuityUrl(text); setErrorMsg(''); }}
              placeholder="https://acuityscheduling.com/schedule.php?owner=…"
              placeholderTextColor={chrome.fg(0.4)}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="url"
              editable={!isLoading}
            />
          </View>

          {errorMsg ? (
            <Text style={styles.transferError}>{errorMsg}</Text>
          ) : null}

          {isLoading ? (
            <View style={styles.transferLoadingRow}>
              <ActivityIndicator size="small" color="#AF9197" />
              <Text style={styles.transferLoadingText}>{statusMsg}</Text>
            </View>
          ) : null}

          <View style={styles.transferButtons}>
            <TouchableOpacity
              style={[styles.transferButton, isLoading && { opacity: 0.5 }]}
              onPress={() => { tapSelect(); handleTransferPress(); }}
              disabled={isLoading}
            >
              <Text style={styles.transferButtonText}>
                {isLoading ? tr('providerSetup.acuity.importing') : tr('providerSetup.acuity.import')}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.skipButton} onPress={() => { tapLight(); onSkip(); }} disabled={isLoading}>
              <Text style={styles.skipButtonText}>{tr('providerSetup.acuity.startFresh')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

// Edit Category Modal
interface EditCategoryModalProps {
  visible: boolean;
  onClose: () => void;
  onSave: (oldName: string, newName: string, description: string) => void;
  categoryName: string;
  categoryDescription: string;
}

const EditCategoryModalInner: React.FC<EditCategoryModalProps> = ({
  visible,
  onClose,
  onSave,
  categoryName,
  categoryDescription,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const styles = useScreenStyles();
  const chrome = useChrome();
  const [newName, setNewName] = useState(categoryName);
  const [description, setDescription] = useState(categoryDescription);

  React.useEffect(() => {
    setNewName(categoryName);
    setDescription(categoryDescription);
  }, [categoryName, categoryDescription]);

  const handleSave = () => {
    if (!newName.trim()) {
      Alert.alert(tr('providerSetup.categoryModal.missingNameTitle'), tr('providerSetup.categoryModal.missingNameBody'));
      return;
    }
    onSave(categoryName, newName.trim(), description.trim());
  };

  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      <KeyboardDismissView style={styles.modalOverlay} dismissOnTap>
        <View style={styles.smallModal}>
          <Text style={styles.smallModalTitle}>{tr('providerSetup.editCategory.title')}</Text>
          <Text style={styles.inputLabel}>{tr('providerProfile.ui.name')}</Text>
          <View style={styles.inputBlur}>
            <TextInput
              style={styles.textInput}
              value={newName}
              onChangeText={setNewName}
              placeholder={tr('providerSetup.editCategory.namePlaceholder')}
              placeholderTextColor={chrome.fg(0.4)}
              autoFocus
            />
          </View>
          <Text style={[styles.inputLabel, { marginTop: 14 }]}>{tr('providerSetup.editCategory.description')}</Text>
          <View style={[styles.inputBlur, styles.inputBlurMultiline]}>
            <TextInput
              style={[styles.textInput, styles.textInputMultiline]}
              value={description}
              onChangeText={setDescription}
              placeholder={tr('providerSetup.editCategory.descriptionPlaceholder')}
              placeholderTextColor={chrome.fg(0.4)}
              multiline
              numberOfLines={3}
              textAlignVertical="top"
            />
          </View>
          <View style={styles.smallModalButtons}>
            <TouchableOpacity style={styles.cancelButton} onPress={() => { tapLight(); onClose(); }}>
              <Text style={styles.cancelButtonText}>{tr('common.cancel')}</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.saveButton} onPress={() => { tapMedium(); handleSave(); }}>
              <Text style={styles.saveButtonText}>{tr('common.save')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardDismissView>
    </Modal>
  );
};

// Preview Modal — mirrors the live ProviderProfileScreen: same theme resolution,
// typography, and section set (including Portfolio), so what a provider sees
// here is what a client actually sees. Rebuilt whenever that screen changes.
//
// `portfolio` is the WORK gallery only. Venue shots arrive separately and
// render in their own block below it, because that is where a client meets
// them on the real profile (inside Additional Information) — feeding the
// masonry the raw portfolio_items list would show the provider a Portfolio
// grid no client ever sees.
interface PreviewModalProps {
  visible: boolean;
  onClose: () => void;
  providerData: ProviderRegistrationData;
  accentColor: string;
  portfolio: DbPortfolioItem[];
  /** Photos added for the top of their page only, which the top shows when picked. */
  topOnlyPhotos: DbPortfolioItem[];
  venuePhotos: DbPortfolioItem[];
  /** A link-only provider's clients see a different profile — Book on their
   *  own page, specialities instead of a price list, no ratings or reviews —
   *  so the preview shows that one. */
  isLinkOnly: boolean;
  specialities: readonly string[];
}

const PreviewModalInner: React.FC<PreviewModalProps> = ({
  visible,
  onClose,
  providerData,
  accentColor,
  portfolio,
  topOnlyPhotos,
  venuePhotos,
  isLinkOnly,
  specialities,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const styles = useScreenStyles();
  const chrome = useChrome();
  const insets = useSafeAreaInsets();
  const { width: previewScreenWidth } = useWindowDimensions();
  // SafeAreaView top inset is unreliable inside an RN Modal, so pad the header
  // by the real window inset directly to keep the PREVIEW badge clear of the
  // translucent status bar rather than riding up into it.
  const previewTopPad = insets.top > 0 ? insets.top : Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 44;
  const categoryNames = Object.keys(providerData.categories);
  const [selectedPreviewCategory, setSelectedPreviewCategory] = useState<string>(
    categoryNames[0] || ''
  );
  // Collapsing a long About from its bottom brings the card back into view
  // rather than leaving the provider below it — same as the live profile.
  const previewScrollRef = useRef<ScrollViewInstance>(null);
  const previewAboutCardRef = useRef<ViewInstance>(null);
  const previewScrollYRef = useRef(0);
  const handlePreviewScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    previewScrollYRef.current = e.nativeEvent.contentOffset.y;
  }, []);
  const handlePreviewAboutCollapse = useCallback(() => {
    revealIfScrolledPast({
      scroll: previewScrollRef.current,
      target: previewAboutCardRef.current,
      scrollY: previewScrollYRef.current,
      // The PREVIEW header sits above this ScrollView, not over it, so only a
      // little breathing room is needed.
      topInset: 12,
    });
  }, []);

  // Update selected category when categories change
  React.useEffect(() => {
    if (categoryNames.length > 0 && !categoryNames.includes(selectedPreviewCategory)) {
      setSelectedPreviewCategory(categoryNames[0] || '');
    }
  }, [categoryNames, selectedPreviewCategory]);

  // Their real rating (providers.rating), exactly as the profile prints it —
  // a made-up 5.0 here showed a new provider stars they don't have yet. The
  // Reviews card below still always renders (matching ProviderProfileScreen)
  // but shows no review data.
  const previewRating = Number(providerData.rating) || 0;
  const PP = resolveProviderTheme(providerData.profileTheme);
  const cardBg = withAlpha(PP.card, PP.isDark ? 0.5 : 0.9);
  const cardBlurTint = PP.isDark ? ('dark' as const) : ('light' as const);
  const cardBlurIntensity = PP.isDark ? 35 : 25;
  const cardHighlightColors = (
    PP.isDark
      ? ['rgba(255,255,255,0.08)', 'transparent']
      : ['rgba(255,255,255,0.3)', 'transparent']
  ) as [string, string];
  // Mirror ProviderProfileScreen's hero logic EXACTLY for visual parity — see
  // ProviderMyProfileScreen.tsx for the same derivation with more detail.
  const heroBgColor = providerData.hasCustomGradient ? providerData.gradient[0] : PP.hero;
  const heroIsDark = !!providerData.backgroundImage || isDarkColor(heroBgColor ?? PP.hero);
  const heroText = heroIsDark ? '#fff' : '#26201E';
  const heroSub = heroIsDark ? 'rgba(255,255,255,0.96)' : 'rgba(38,32,30,0.78)';

  // Pinterest-style two-column masonry — same "deal into whichever column is
  // shorter" layout as ProviderProfileScreen's portfolio grid.
  const PREVIEW_PORTFOLIO_COL_W = (previewScreenWidth - 40 - 12) / 2;
  const portfolioColumns = useMemo(() => {
    const cols: (DbPortfolioItem & { tileHeight: number })[][] = [[], []];
    const colHeights = [0, 0];
    portfolio.forEach(item => {
      const ratio = item.aspect_ratio && item.aspect_ratio > 0 ? item.aspect_ratio : 1;
      const tileHeight = Math.min(Math.max(PREVIEW_PORTFOLIO_COL_W / ratio, 140), 300);
      const target = colHeights[0]! <= colHeights[1]! ? 0 : 1;
      cols[target]!.push({ ...item, tileHeight });
      colHeights[target]! += tileHeight + 12;
    });
    return cols;
  }, [portfolio, PREVIEW_PORTFOLIO_COL_W]);

  // Contact, Portfolio and Venue. The link-only preview draws all three; the
  // styled preview draws its portfolio itself, in the page style's own photo
  // layout, so it takes Contact before it and Venue after.
  const contactSection = (
    <>
              {/* Contact Section */}
              <BlurView
                intensity={cardBlurIntensity}
                tint={cardBlurTint}
                style={[styles.previewCard, { backgroundColor: cardBg, borderColor: PP.border }]}
              >
                <LinearGradient
                  colors={cardHighlightColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.previewCardHighlight}
                />
                <Text style={[styles.previewSectionTitle, { color: PP.text }]}>{tr('providerSetup.section.contact.title')}</Text>
                {/* Mirrors get_public_provider_address: a salon/studio on
                    "Always visible" shows its full address to anyone signed in, so the
                    preview does too. Everyone else shows the area. */}
                {(() => {
                  const publicAddress =
                    providerData.addressReleasePolicy === 'always'
                    && (providerData.businessType === 'salon' || providerData.businessType === 'studio')
                      ? providerData.fullAddress.trim()
                      : '';
                  const shown = publicAddress || providerData.location;
                  return shown ? (
                    <View style={[styles.previewContactRow, { borderBottomColor: PP.sep }]}>
                      <Text style={[styles.previewContactLabel, { color: PP.sub }]}>{tr('providerSetup.preview.location')}</Text>
                      <Text style={[styles.previewContactValue, { color: PP.text }]} numberOfLines={publicAddress ? 2 : 1}>{publicAddress ? `${shown} ›` : shown}</Text>
                    </View>
                  ) : null;
                })()}
                {providerData.phone ? (
                  <View style={[styles.previewContactRow, { borderBottomColor: PP.sep }]}>
                    <Text style={[styles.previewContactLabel, { color: PP.sub }]}>{tr('providerSetup.preview.phone')}</Text>
                    <Text style={[styles.previewContactAction, { color: PP.text }]}>{tr('providerSetup.preview.message')}</Text>
                  </View>
                ) : null}
                {providerData.whatsapp ? (
                  <View style={[styles.previewContactRow, { borderBottomColor: PP.sep }]}>
                    <Text style={[styles.previewContactLabel, { color: PP.sub }]}>WhatsApp</Text>
                    <Text style={[styles.previewContactAction, { color: PP.text }]}>{tr('providerSetup.preview.open')}</Text>
                  </View>
                ) : null}
                {providerData.email ? (
                  <View style={[styles.previewContactRow, { borderBottomColor: PP.sep }]}>
                    <Text style={[styles.previewContactLabel, { color: PP.sub }]}>{tr('providerSetup.preview.email')}</Text>
                    <Text style={[styles.previewContactAction, { color: PP.text }]}>{tr('providerSetup.preview.send')}</Text>
                  </View>
                ) : null}
                {providerData.instagram ? (
                  <View style={[styles.previewContactRow, { borderBottomColor: PP.sep }]}>
                    <Text style={[styles.previewContactLabel, { color: PP.sub }]}>{tr('providerProfile.dashboard.strength.instagram.done')}</Text>
                    <Text style={[styles.previewContactValue, { color: PP.text }]} numberOfLines={1}>@{providerData.instagram} ›</Text>
                  </View>
                ) : null}
                {providerData.website ? (
                  <View style={[styles.previewContactRow, { borderBottomColor: PP.sep }]}>
                    <Text style={[styles.previewContactLabel, { color: PP.sub }]}>{tr('providerProfile.info.website')}</Text>
                    <Text style={[styles.previewContactAction, { color: PP.text }]}>{tr('providerSetup.preview.visit')}</Text>
                  </View>
                ) : null}
                {providerData.tiktok ? (
                  <View style={[styles.previewContactRow, { borderBottomColor: PP.sep }]}>
                    <Text style={[styles.previewContactLabel, { color: PP.sub }]}>TikTok</Text>
                    <Text style={[styles.previewContactValue, { color: PP.text }]} numberOfLines={1}>@{providerData.tiktok} ›</Text>
                  </View>
                ) : null}
                {providerData.externalBookingUrl ? (
                  <View style={styles.previewContactRow}>
                    <Text style={[styles.previewContactLabel, { color: PP.sub }]}>{tr('providerProfile.info.link.label')}</Text>
                    <Text style={[styles.previewContactValue, { color: PP.text }]} numberOfLines={1}>{providerData.externalBookingUrl}</Text>
                  </View>
                ) : null}
                <TouchableOpacity
                  style={[styles.previewContactButton, { backgroundColor: accentColor }]}
                  activeOpacity={0.8}
                >
                  <Text style={styles.previewContactButtonText}>{tr('providerSetup.preview.getInTouch')}</Text>
                </TouchableOpacity>
              </BlurView>
    </>
  );
  const portfolioMasonry = (
    <>
              {/* Portfolio Section — Pinterest-style two-column masonry, matching ProviderProfileScreen */}
              {portfolio.length > 0 && (
                <View style={styles.previewPortfolioSection}>
                  <Text style={[styles.previewSectionTitleNoCard, { color: PP.text, paddingHorizontal: 0 }]}>{tr('providerProfile.portfolio.title')}</Text>
                  <View style={styles.previewPortfolioColumns}>
                    {portfolioColumns.map((column, colIdx) => (
                      <View key={`preview-pcol-${colIdx}`} style={styles.previewPortfolioColumn}>
                        {column.map(item => (
                          <View key={item.id} style={styles.previewPortfolioTile}>
                            <Image
                              source={{ uri: item.image_url }}
                              style={{ width: '100%', height: item.tileHeight }}
                              resizeMode="cover"
                              fadeDuration={0}
                            />
                            {item.caption ? (
                              <View style={styles.previewPortfolioCaptionWrap}>
                                <Text style={styles.previewPortfolioCaption} numberOfLines={1}>{item.caption}</Text>
                              </View>
                            ) : null}
                          </View>
                        ))}
                      </View>
                    ))}
                  </View>
                </View>
              )}
    </>
  );
  const venueSection = (
    <>
              {/* Venue — a horizontal strip under its own label, matching
                  ProviderAdditionalInfoSection's "Venue" block on the real
                  profile. Kept out of the masonry above so the preview shows
                  the provider where these photos actually land. */}
              {venuePhotos.length > 0 && (
                <View style={styles.previewPortfolioSection}>
                  <Text style={[styles.previewSectionTitleNoCard, { color: PP.text, paddingHorizontal: 0 }]}>{tr('providerSetup.preview.venue')}</Text>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.previewVenueStrip}
                  >
                    {venuePhotos.map(item => (
                      <View key={item.id} style={styles.previewVenueTile}>
                        <Image
                          source={{ uri: item.image_url }}
                          style={styles.previewVenueImage}
                          resizeMode="cover"
                          fadeDuration={0}
                        />
                      </View>
                    ))}
                  </ScrollView>
                </View>
              )}
    </>
  );

  // Everyone but a link-only provider (whose page is different) sees their
  // profile in the page style Branding picked, with everything they've filled
  // in — the same pieces the profile itself is drawn from.
  if (!isLinkOnly) {
    const pageStyleKey = parseThemeKey(providerData.profileTheme).pageStyle;
    const pickLimit = heroPhotoPickLimit(getPageStyle(pageStyleKey));
    const heroItems = heroPhotosForPage([...topOnlyPhotos, ...portfolio], pickLimit);
    const heroUris = heroItems.map(item => item.image_url);
    // A full-screen preview drawn once per open, so not memoized (this sits below an early return).
    const heroFrames = heroPhotoFramesOf(heroItems);
    const labels = heroLabelsFrom(providerData);
    return (
      <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
        <SafeAreaProvider>
        <WindowControlsInsetProvider>
        <FocusAwareStatusBar barStyle={heroIsDark ? 'light-content' : 'dark-content'} />
        <View style={{ flex: 1, backgroundColor: PP.bg }}>
          <ProfileStylePreview
            full
            themeKey={providerData.profileTheme}
            gradient={providerData.hasCustomGradient ? providerData.gradient : [PP.hero, PP.bg]}
            accent={accentColor}
            backgroundImage={providerData.backgroundImage}
            brandFont={providerData.brandFont ?? DEFAULT_PROVIDER_FONT}
            name={providerData.providerName || 'Your business'}
            logoUri={providerData.logo || null}
            logoFraming={providerData.logoFraming ?? null}
            portraitUri={providerData.portraitUrl ?? null}
            cutoutUri={providerData.cutoutUrl ?? null}
            metaLabels={labels.metaLabels}
            pillLabels={labels.pillLabels}
            kicker={labels.kicker}
            location={labels.location}
            photoUris={heroUris}
            photoFrames={heroFrames}
            content={previewContentFrom(providerData)}
            policyPages={policyImageUrls(providerData.bookingPolicies)}
            policyEdges={policyImageEdges(providerData.bookingPolicies)}
            rating={String(previewRating)}
            details={previewDetailsFrom(providerData, { linkOnly: providerData.bookingMode === 'external' && !!providerData.externalBookingUrl?.trim() })}
            portfolio={portfolio}
            photoPicks={providerData.pagePhotoPicks ?? null}
            afterPortfolio={venueSection}
          >
            {contactSection}
          </ProfileStylePreview>
          <View style={[styles.previewHeader, styles.previewHeaderFloating, { paddingTop: previewTopPad + 8 }]} pointerEvents="box-none">
            <TouchableOpacity style={styles.previewBackButton} onPress={() => { tapLight(); onClose(); }}>
              <Text style={styles.previewBackText}>←</Text>
            </TouchableOpacity>
            <View style={styles.previewBadge}>
              <Text style={styles.previewBadgeText}>{tr('providerSetup.preview.badge')}</Text>
            </View>
          </View>
        </View>
        </WindowControlsInsetProvider>
        </SafeAreaProvider>
      </Modal>
    );
  }

  return (
    <Modal visible={visible} animationType="slide" transparent={false} onRequestClose={onClose}>
      {/* Own provider: a Modal is its own native surface, so the app root's provider can't measure it and SafeAreaView in here would get zero insets. */}
      <SafeAreaProvider>
      <WindowControlsInsetProvider>
      {/* The clock sits on the hero, which is pale for light presets with no
          cover photo — white there was unreadable. */}
      <FocusAwareStatusBar barStyle={heroIsDark ? 'light-content' : 'dark-content'} />
      <View style={[styles.previewContainer, { backgroundColor: PP.bg }]}>
        {/* Hero photo/gradient backdrop — mirror ProviderProfileScreen: a real
            cover photo (with a dark gradient overlay for legible text) when
            set via Branding, else the full custom gradient or the resolved
            theme's [hero → bg] for preset themes. */}
        {providerData.backgroundImage ? (
          <>
            <Image
              source={{ uri: providerData.backgroundImage }}
              style={[styles.previewHeroImage, { opacity: 0.88 }]}
              resizeMode="cover"
              fadeDuration={0}
            />
            <LinearGradient
              colors={['rgba(0,0,0,0.38)', 'rgba(0,0,0,0.18)', 'transparent']}
              locations={[0, 0.35, 0.62]}
              style={styles.previewHeroImage}
            />
          </>
        ) : (
          <ProfileHeroBackdrop
            colors={providerData.hasCustomGradient ? providerData.gradient : [PP.hero, PP.bg]}
            finish={parseThemeKey(providerData.profileTheme).finish}
            motion={parseThemeKey(providerData.profileTheme).motion}
            contentArea={PP.bg}
            style={styles.previewHeroImage}
          />
        )}
        <SafeAreaView style={styles.previewSafeArea} edges={['bottom']}>
          {/* Preview Header with back button */}
          <View style={[styles.previewHeader, { paddingTop: previewTopPad + 8 }]}>
            <TouchableOpacity style={styles.previewBackButton} onPress={() => { tapLight(); onClose(); }}>
              <Text style={styles.previewBackText}>←</Text>
            </TouchableOpacity>
            <View style={styles.previewBadge}>
              <Text style={styles.previewBadgeText}>{tr('providerSetup.preview.badge')}</Text>
            </View>
          </View>

          <ScrollView
            ref={previewScrollRef}
            style={styles.previewScrollContent}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={styles.previewScrollContentContainer}
            onScroll={handlePreviewScroll}
            scrollEventThrottle={32}
          >
            {/* Logo + profile info — floats directly over the hero photo/gradient */}
            <View style={styles.previewLogoContainer}>
              <View style={styles.previewLogoWrapper}>
                {providerData.logo ? (
                  <LogoCircle uri={providerData.logo} framing={providerData.logoFraming} style={styles.previewProviderLogo} />
                ) : (
                  <View style={[styles.previewProviderLogo, { backgroundColor: accentColor, alignItems: 'center', justifyContent: 'center' }]}>
                    <Text style={{ color: '#fff', fontSize: 28, fontWeight: '800' }}>
                      {(providerData.providerName || 'Y B')
                        .split(' ')
                        .map(w => w[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </Text>
                  </View>
                )}
                <LinearGradient
                  colors={[chrome.surf(0.3), 'transparent']}
                  style={styles.previewLogoGloss}
                />
              </View>
            </View>

            {/* Provider Info - Centered like ProviderProfileScreen */}
            <View style={styles.previewProviderInfoCenter}>
              <View style={styles.previewProviderNameRow}>
                <Text style={[styles.previewProviderNameLarge, { color: heroText }, heroIsDark && styles.previewHeroTextShadow]}>
                  {providerData.providerName || 'Your Business Name'}
                </Text>
                {providerData.isVerified && (
                  <Ionicons name="checkmark-circle" size={18} color={heroIsDark ? '#FFFFFF' : '#007AFF'} />
                )}
              </View>

              <Text style={[styles.previewMetaText, { color: heroSub }, heroIsDark && styles.previewHeroTextShadow]}>
                {(providerData.providerService === 'OTHER'
                  ? providerData.customServiceType || 'SERVICE'
                  : providerData.providerService
                ).toUpperCase()}
                {providerData.location ? ` · ${providerData.location.toUpperCase()}` : ''}
              </Text>

              {/* Rating — not for link-only: clients book them elsewhere, so
                  there are no CERVICED reviews to rate them from. */}
              {!isLinkOnly && (
              <View style={styles.previewRatingContainer}>
                <View style={styles.previewStars}>
                  {[1, 2, 3, 4, 5].map((star) => (
                    <Text key={star} style={styles.previewStar}>★</Text>
                  ))}
                </View>
                <Text style={[styles.previewRatingText, { color: heroText }, heroIsDark && styles.previewHeroTextShadow]}>{previewRating}</Text>
              </View>
              )}

              {providerData.yearsExperience ? (
                <Text style={[styles.previewYearsText, { color: heroSub }, heroIsDark && styles.previewHeroTextShadow]}>{providerData.yearsExperience} {tr('providerSetup.ui.yearsExperience')}</Text>
              ) : null}

              {/* Link-only: Book (their own page) with socials and messaging
                  beside it, exactly as clients see it in place of the
                  availability pill. Decorative here. */}
              {isLinkOnly ? (
                <View style={styles.previewLinkOnlyBookBlock}>
                  <View style={styles.previewLinkOnlyBookRow}>
                    <View style={[styles.previewLinkOnlyBookButton, { backgroundColor: PP.card, borderColor: PP.border }]}>
                      <Text style={[styles.previewLinkOnlyBookText, { color: PP.text }]}>BOOK</Text>
                      <Ionicons name="open-outline" size={15} color={PP.text} />
                    </View>
                    {providerData.instagram ? (
                      <View style={[styles.previewLinkOnlySocialButton, { backgroundColor: accentColor }]}>
                        <Ionicons name="logo-instagram" size={20} color={isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740'} />
                      </View>
                    ) : null}
                    {providerData.tiktok ? (
                      <View style={[styles.previewLinkOnlySocialButton, { backgroundColor: accentColor }]}>
                        <Ionicons name="logo-tiktok" size={20} color={isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740'} />
                      </View>
                    ) : null}
                    <View style={[styles.previewLinkOnlySocialButton, { backgroundColor: accentColor }]}>
                      <Ionicons name="chatbubble-outline" size={20} color={isDarkColor(accentColor) ? '#FFFFFF' : '#1B2740'} />
                    </View>
                  </View>
                  <Text style={[styles.previewLinkOnlyCaption, { color: heroSub }, heroIsDark && styles.previewHeroTextShadow]}>
                    {tr('providerSetup.ui.booksOnTheirOwnPageOpens')}
                  </Text>
                </View>
              ) : (
              <BlurView
                intensity={cardBlurIntensity}
                tint={cardBlurTint}
                style={[styles.previewSlotsPill, { backgroundColor: cardBg, borderColor: PP.border }]}
              >
                <LinearGradient
                  colors={cardHighlightColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.previewSlotsCardHighlight}
                />
                {/* Mirrors the pill on the real client-facing profile: same
                    helper, same scheduleReleaseDay source, so the preview
                    never shows text the live screen wouldn't. The day itself
                    is set in Scheduling & Availability. */}
                <Text style={[styles.previewSlotsText, { color: PP.sub }]}>
                  {slotsPillText(providerData.scheduleReleaseDay, providerData.scheduleReleaseTime)}
                </Text>
                <View style={styles.previewBellButtonInline}>
                  <BellIcon size={16} color={PP.sub} />
                </View>
              </BlurView>
              )}
            </View>

            {/* The content sheet rises over the hero photo with its own large
                top corners — same floating-card-over-photo composition as
                ProviderProfileScreen. */}
            <View style={[styles.previewContentSheet, { backgroundColor: PP.bg }]}>
            <View style={[styles.previewContentSheetClip, { backgroundColor: PP.bg }]}>
              {/* About card — the Policy tab that used to live here moved out
                  to Business Profile → Policies along with editing, so this
                  preview no longer shows or depends on any policy state.
                  The unstyled wrapper is only there to be measured — see
                  handlePreviewAboutCollapse. */}
              <View ref={previewAboutCardRef}>
                <BlurView
                  intensity={cardBlurIntensity}
                  tint={cardBlurTint}
                  style={[styles.previewCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                >
                  <LinearGradient
                    colors={cardHighlightColors}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={styles.previewCardHighlight}
                  />
                  <Text style={[styles.previewSectionTitle, { color: PP.text }]}>{tr('providerProfile.dashboard.strength.about.done')}</Text>
                  <ExpandableAboutText
                    text={providerData.aboutText || 'A short summary of your business will appear here.'}
                    textStyle={[styles.previewAboutText, { color: PP.sub }]}
                    linkStyle={styles.previewMoreButton}
                    linkTextStyle={[styles.previewMoreButtonText, { color: PP.text }]}
                    onCollapse={handlePreviewAboutCollapse}
                  />
                </BlurView>
              </View>

              {/* Link-only clients see specialities where the price list
                  would be; their prices live on their own booking page. */}
              {isLinkOnly && (
                <ProviderSpecialitiesSection specialities={specialities} textColor={PP.text} accent={accentColor} />
              )}

              {/* Services Section */}
              {!isLinkOnly && categoryNames.length > 0 && (
                <View style={styles.previewServicesSection}>
                  <Text style={[styles.previewSectionTitleNoCard, { color: PP.text }]}>{tr('providerSetup.section.services.title')}</Text>

                  {/* Category Tabs — shared frosted-glass pill, same as clients see */}
                  <FlatList
                    data={categoryNames}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={styles.previewCategoryTabs}
                    keyExtractor={(item, index) => `preview-cat-${item}-${index}`}
                    renderItem={({ item }) => (
                      <CategoryTabPill
                        category={item}
                        isSelected={selectedPreviewCategory === item}
                        onPress={() => { tapSelect(); setSelectedPreviewCategory(item); }}
                        cardBg={selectedPreviewCategory === item ? accentColor : cardBg}
                        blurIntensity={cardBlurIntensity}
                        blurTint={cardBlurTint}
                        borderColor={selectedPreviewCategory === item ? 'transparent' : PP.border}
                        textColor={selectedPreviewCategory === item ? '#fff' : PP.text}
                      />
                    )}
                    contentContainerStyle={styles.previewCategoryTabsContent}
                  />

                  {/* Selected category's client-facing description */}
                  {providerData.categoryDescriptions?.[selectedPreviewCategory] ? (
                    <Text style={[styles.previewSelectedCategoryDescription, { color: PP.sub }]}>
                      {providerData.categoryDescriptions[selectedPreviewCategory]}
                    </Text>
                  ) : null}

                  {/* Services List */}
                  <View style={styles.previewCategoryServicesContainer}>
                    {providerData.categories[selectedPreviewCategory]?.map((service) => (
                      <BlurView
                        key={service.id}
                        intensity={cardBlurIntensity}
                        tint={cardBlurTint}
                        style={[styles.previewServiceItemCard, { backgroundColor: cardBg, borderColor: PP.border }]}
                      >
                        <LinearGradient
                          colors={cardHighlightColors}
                          start={{ x: 0, y: 0 }}
                          end={{ x: 0, y: 1 }}
                          style={styles.previewCardHighlight}
                        />
                        <View style={styles.previewServiceItemRow}>
                          {/* Service Image — accent-tinted initial when no photo, so
                              description text starts at the same x on every card */}
                          {service.images && service.images.length > 0 ? (
                            <Image
                              source={{ uri: service.images[0]?.uri }}
                              style={styles.previewServiceImage}
                              resizeMode="cover"
                              fadeDuration={0}
                            />
                          ) : (
                            <View style={[styles.previewServiceImagePlaceholder, { backgroundColor: accentColor + '1C' }]}>
                              <Text style={[styles.previewServiceImagePlaceholderText, { color: accentColor }]}>
                                {(service.name || '?').charAt(0).toUpperCase()}
                              </Text>
                            </View>
                          )}

                          <View style={styles.previewServiceItemInfo}>
                            <Text style={[styles.previewServiceItemName, { color: PP.text }]}>{service.name}</Text>
                            <Text style={[styles.previewServiceItemDesc, { color: PP.sub }]} numberOfLines={2}>
                              {service.description}
                            </Text>
                            <View style={styles.previewServiceItemDetails}>
                              <Text style={[styles.previewServiceItemDuration, { color: PP.sub }]}>{service.duration}</Text>
                              <Text style={[styles.previewServiceItemPrice, { color: PP.text }]}>
                                £{service.price}
                              </Text>
                            </View>
                          </View>

                          {/* Book Button — decorative here (this is a preview of
                              the client view, not an editable live control) */}
                          <View style={[styles.previewBookButton, { backgroundColor: accentColor }]}>
                            <Text style={styles.previewBookButtonText}>{tr('beautyProfile.hello.book')}</Text>
                          </View>
                        </View>

                      </BlurView>
                    ))}
                  </View>
                </View>
              )}

              {/* Reviews — this is a template/showcase view, not a live reflection
                  of real reviews, so the card always shows (matching
                  ProviderProfileScreen) but deliberately stays empty. Never
                  for link-only, whose clients see no reviews section. */}
              {!isLinkOnly && (
              <BlurView
                intensity={cardBlurIntensity}
                tint={cardBlurTint}
                style={[styles.previewCard, { backgroundColor: cardBg, borderColor: PP.border }]}
              >
                <LinearGradient
                  colors={cardHighlightColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 0, y: 1 }}
                  style={styles.previewCardHighlight}
                />
                <Text style={[styles.previewSectionTitle, { color: PP.text }]}>{tr('providerSetup.preview.reviews')}</Text>
              </BlurView>
              )}

              {contactSection}
              {portfolioMasonry}
              {venueSection}
            </View>
            </View>
          </ScrollView>
        </SafeAreaView>
      </View>
      </WindowControlsInsetProvider>
      </SafeAreaProvider>
    </Modal>
  );
};

// Main Component
// The editors and the page preview stay mounted (their Modal animates in and
// out), so without this every keystroke in the form redrew all of them.
// Hidden before and after, they skip; what each one's effects react to while
// hidden is named, so a form still resets from its prop exactly as before.
const ServiceTemplatePicker = memoWhileHidden(ServiceTemplatePickerInner);
const ServiceModal = memoWhileHidden(
  ServiceModalInner,
  // Its form resets from service and catKey (categoryName, fallbackKind).
  (prev, next) =>
    prev.service === next.service
    && prev.categoryName === next.categoryName
    && prev.fallbackKind === next.fallbackKind,
);
const AddCategoryModal = memoWhileHidden(AddCategoryModalInner);
const TransferDataModal = memoWhileHidden(TransferDataModalInner);
const EditCategoryModal = memoWhileHidden(
  EditCategoryModalInner,
  (prev, next) => prev.categoryName === next.categoryName && prev.categoryDescription === next.categoryDescription,
);
const PreviewModal = memoWhileHidden(
  PreviewModalInner,
  (prev, next) => prev.providerData.categories === next.providerData.categories,
);

const InfoRegScreen: React.FC<InfoRegScreenProps> = ({ navigation }) => {
  const editRoute = useRoute<RouteProp<ProviderServicesStackParamList, 'EditProfile'>>();
  const setupTarget = editRoute.params?.setupTarget;
  const initialPage = setupTarget === 'contact' ? infoRegSectionIndex('contact') : setupTarget === 'terms' ? infoRegSectionIndex('policies') : 0;
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // This screen never follows the app's dark mode setting (nothing here
  // reads useTheme().isDarkMode or branches on device/app appearance) — but
  // its chrome DOES follow the provider's own chosen branding once they're
  // editing an existing profile (see chromeTheme below, computed once
  // isEditMode/providerData are known). The status bar follows that too: see
  // statusBarStyle next to chromeTheme.
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const { user, myBookingMode } = useAuth();
  // Link-only providers (own booking page) only fill in Identity, About &
  // Portfolio and Contact here. Mode comes from the providers row once it
  // exists and from the sign-up answer before that — see AuthContext.
  const isLinkOnly = myBookingMode === 'external';
  // Themed (not native Alert) specifically for the "this will pause your
  // account" warning on deleting the last service — everything else on this
  // screen still uses Alert.alert, left as-is.
  const { showConfirm, DialogHost } = useAppDialog();

  // Read from the ROOT provider (App.tsx), deliberately not the nested
  // <SafeAreaProvider> this screen renders further down: this hook call sits
  // *above* that provider in the tree, so it still sees real window insets.
  //
  // Why the nested provider can't be trusted for the top inset here: it mounts
  // a native RNCSafeAreaProvider view and reports *that view's* own
  // safeAreaInsets, not the window's. Under `presentation: 'fullScreenModal'`
  // the modal's UIViewController can have the status-bar area already consumed
  // by the presentation container, so the nested view measures top ≈ 0 and
  // SafeAreaView edges={['top']} adds no padding at all — which is exactly why
  // the header's back/eye buttons rode up under the status bar. Same reason
  // DevSettingsScreen (another fullScreenModal) pads manually.
  const insets = useSafeAreaInsets();
  const topInset =
    insets.top > 0 ? insets.top : Platform.OS === 'android' ? StatusBar.currentHeight ?? 24 : 44;
  // Bottom padding for both pinned bars. Only the home-indicator inset is
  // needed (with a small floor on devices that report none) — NOT the pill's
  // FLOATING_TAB_BAR_CLEARANCE, because the effect below hides the pill
  // outright while this editor is open. Padding the bars for a pill that isn't
  // there would just strand them above a band of empty space.
  const pinnedBarBottomPad = Math.max(insets.bottom, 12);

  // Hide the floating pill for as long as this editor is open. This is the
  // real fix for the pinned bars being covered, not a zIndex bump: the pill is
  // the Tab.Navigator's `tabBar`, rendered as a SIBLING of the tab screens and
  // painted after them. `EditProfile` is registered inside ProviderHomeNavigator,
  // a stack *nested within* one of those tab screens — so everything this screen
  // renders, fullScreenModal included, is a descendant of the very view the pill
  // is layered on top of. No zIndex/elevation set from in here can lift a child
  // above its own ancestor's later-painted sibling, which is why the pinned bars
  // stayed covered however high they were raised.
  useHideTabBar();

  // Load the provider's own Terms & Conditions once. Deliberately NOT keyed on
  // focus: this is an editable field now, not a status label, so refetching on
  // every return to the screen would throw away whatever they had typed and
  // not yet saved. A failure leaves ownTermsLoaded false, which makes the save
  // skip the terms write rather than blanking them.
  useEffect(() => {
    let cancelled = false;
    getMyProviderTermsText()
      .then(text => {
        if (cancelled) return;
        setOwnTerms(text);
        setOwnTermsLoaded(true);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  // Ref for the horizontal pager that moves between the 5 sections — replaces
  // the single vertical ScrollView this screen used to have.
  const pagerRef = useRef<ScrollViewInstance>(null);

  // Each section now has its own independent vertical scroll space, so a
  // single shared ref no longer makes sense — these are ref maps keyed by
  // EditorSectionKey (the same key EDITOR_SECTIONS is already indexed by)
  // instead of 5 separate useRef calls, so the mapping stays symmetric with
  // the data-driven section list.
  const sectionScrollRefs = useRef<Partial<Record<EditorSectionKey, ScrollViewInstance | null>>>({});
  const sectionContentRefs = useRef<Partial<Record<EditorSectionKey, ViewInstance | null>>>({});
  const registerSectionScroll = useCallback(
    (key: EditorSectionKey) => (node: ScrollViewInstance | null) => { sectionScrollRefs.current[key] = node; },
    [],
  );
  const registerSectionContent = useCallback(
    (key: EditorSectionKey) => (node: ViewInstance | null) => { sectionContentRefs.current[key] = node; },
    [],
  );

  // ── Auto-scroll to the focused field ──────────────────────────────────
  // Each registered field keeps a handle to its own wrapper View, and the
  // position is MEASURED at focus time via measureLayout against the
  // owning section's own scroll content node. That yields the field's true
  // offset within that section's content regardless of how deeply it's
  // nested.
  //
  // This deliberately replaces the previous scheme, which stored a local
  // `e.nativeEvent.layout.y` from onLayout plus a per-field hardcoded fudge
  // constant (+150/+200/+500/+700/+750/+800/+850/+875/+900 …). Those
  // constants existed only to hand-compensate for nested local coordinates.
  // With five independent page scrollers, those guesses would be wrong
  // silently. Measuring removes the guesswork entirely: there is no
  // magic number left to keep in sync when the layout changes.
  const fieldNodes = useRef<Record<string, ViewInstance | null>>({});
  const initialTermsScrolled = useRef(false);

  const registerField = useCallback(
    (name: string) => (node: ViewInstance | null) => { fieldNodes.current[name] = node; },
    [],
  );

  // Keeps the focused field clear of the keyboard without slamming it to the
  // very top of the viewport.
  const FOCUS_SCROLL_MARGIN = 120;

  const handleInputFocus = useCallback((inputName: string, sectionKey: EditorSectionKey) => {
    const node = fieldNodes.current[inputName];
    const content = sectionContentRefs.current[sectionKey];
    const scroller = sectionScrollRefs.current[sectionKey];
    if (!node || !content || !scroller) return;
    // Deferred a beat so the measurement happens after the keyboard-driven
    // layout settles, same reason the previous implementation waited.
    setTimeout(() => {
      // RN 0.81's measureLayout takes a HostInstance directly as the
      // relativeTo target (the numeric node handle form is the deprecated
      // one), so the content View's ref can be passed straight through.
      node.measureLayout(
        content,
        (_x, y) => {
          scroller.scrollTo({ y: Math.max(0, y - FOCUS_SCROLL_MARGIN), animated: true });
        },
        () => { /* node unmounted mid-measure — nothing to scroll to */ },
      );
    }, 300);
  }, []);

  // Form state
  const [providerData, setProviderData] = useState<ProviderRegistrationData>({
    providerName: '',
    // Nothing is selected until the provider chose it at sign-up or chooses
    // it themselves here. This matters for link-only providers too: their
    // own booking page must not cause CERVICED to invent business details.
    providerService: '',
    serviceCategories: [],
    categoryServiceTypes: {},
    customServiceType: '',
    location: '',
    aboutText: '',
    scheduleReleaseDay: null,
    scheduleReleaseTime: DEFAULT_RELEASE_TIME,
    // The default theme's own colours, which is what this signup saves, so a
    // new provider's profile matches Branding until they choose something.
    // (Was a coral/teal/blue placeholder gradient, saved for real and shown
    // to clients behind the profile top.)
    ...themeBrandingColours(DEFAULT_PROVIDER_THEME),
    hasCustomGradient: false,
    profileTheme: 'app',
    logo: null,
    logoFraming: null,
    categories: {},
    // A brand-new sign-up has no saved add-ons to protect, so it starts with
    // an empty list it can add to. An existing profile replaces this with
    // what loaded (or undefined if that failed).
    addOnLibrary: [],
    categoryDescriptions: {},
    phone: '',
    email: '',
    instagram: '',
    website: '',
    tiktok: '',
    whatsapp: '',
    preferredContactMethods: [],
    externalBookingUrl: '',
    yearsExperience: '',
    businessType: '',
    teamSize: '',
    accessibilityNotes: '',
    termsAcceptedAt: null,
    languagesSpoken: [],
    priceRange: '',
    priceBands: [],
    serviceLocations: [],
    preferredPaymentMethods: [],
    fullAddress: '',
    howToGetThere: '',
    publicDirections: '',
    fullAddressCoordinates: null,
    addressReleasePolicy: null,
    backgroundImage: null,
    isVerified: false,
    rating: 0,
    bookingPolicies: null,
    cancellationNoticeHours: 0,
  });

  const [isEditMode, setIsEditMode] = useState(false);
  // The latest form, for callbacks that must not be re-made on every
  // keystroke (the service editor's Save).
  const providerDataRef = useRef(providerData);
  providerDataRef.current = providerData;
  // Every saved service id this editor has held. Publish may delete only
  // these by leaving them out (replace_provider_services p_loaded_ids), so a
  // service saved since on another screen or phone is never deleted by it.
  const knownServiceIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    for (const list of Object.values(providerData.categories)) {
      for (const svc of list) if (svc?.dbId) knownServiceIdsRef.current.add(svc.dbId);
    }
  }, [providerData.categories]);
  // Services that exist only on this screen: a service's own Save writes it
  // straight away once the profile is published, so these are the ones from
  // first-time setup, or a publish that failed partway.
  const unsavedServiceCount = useMemo(
    () => Object.values(providerData.categories).reduce(
      (n, list) => n + list.filter(svc => svc && !svc.dbId).length, 0),
    [providerData.categories],
  );
  // Those services are kept on this phone as they change, so leaving setup or
  // the phone closing the app doesn't lose them. Starts once the load has
  // read the last copy (before that, an empty form would wipe it) and stops
  // when a publish has saved them all.
  const [keepingServicesFor, setKeepingServicesFor] = useState<string | null>(null);
  const servicesKeptRef = useRef(false);
  const { categories, categoryDescriptions, categoryServiceTypes, addOnLibrary } = providerData;
  useEffect(() => {
    if (!keepingServicesFor) return;
    const unpublished = unpublishedServicesOf({
      categories, categoryDescriptions, categoryServiceTypes, ...(addOnLibrary ? { addOnLibrary } : {}),
    });
    void keepUnpublishedServices(keepingServicesFor, unpublished)
      .then(kept => { servicesKeptRef.current = kept; });
  }, [keepingServicesFor, categories, categoryDescriptions, categoryServiceTypes, addOnLibrary]);
  // Services put back for the provider that still need a price and time.
  const attentionCategories = useMemo(
    () => Object.entries(providerData.categories)
      .filter(([, list]) => list.some(svc => svc?.needsAttention))
      .map(([name]) => name),
    [providerData.categories],
  );
  // Set once a publish succeeds, so leaving afterwards doesn't warn.
  const leavingAfterPublishRef = useRef(false);
  // Which section-page is active — drives the pill row and is the only
  // thing goToSection/handlePagerScrollEnd write to. The initial render only
  // mounts Identity; each subsequent page mounts the first time it is opened
  // and remains mounted afterwards, so edits are never lost by swiping.
  const [activePage, setActivePage] = useState(initialPage);
  // True from a section jump until the pager settles; see goToSection.
  const [pagerJumping, setPagerJumping] = useState(false);
  const [mountedPages, setMountedPages] = useState<ReadonlySet<number>>(
    () => new Set([0, initialPage]),
  );
  // Loaded/round-tripped, never edited here — Cancellation, Reschedule,
  // Deposit, No-show, Refund, Booking Instructions and the Policy Image all
  // moved to Business Profile → Policies. handleSubmit still writes this
  // blob back unchanged on every save so publishing never clobbers whatever
  // is currently saved in booking_policies. policiesLoaded gates that
  // write — see the load effect below for why.
  const [policies, setPolicies] = useState<ProviderPolicies>(DEFAULT_POLICIES);
  const [policiesLoaded, setPoliciesLoaded] = useState(false);
  // Whether booking_policies already held anything for this provider. A
  // link-only provider's policies are optional and theirs to write, so a first
  // save must not file CERVICED's defaults on their behalf.
  const [policiesOnFile, setPoliciesOnFile] = useState(false);
  // Specialities picked at sign-up (users.specialties). Written to
  // provider_specialties on the first save, which is the first moment a
  // providers row exists for them to belong to.
  const [signupSpecialties, setSignupSpecialties] = useState<string[]>([]);

  // True until the existing-provider fetch settles — without this the form
  // renders with empty defaults ('Provider Registration', blank fields, the
  // 'app' theme) for a beat before the real saved data pops in, which reads
  // as a glitch. Gated in the render below, same as the other profile screens.
  const [isLoadingProvider, setIsLoadingProvider] = useState(true);
  // The cached profile can be edited while its live refresh is still in
  // flight. Preserve service changes if that refresh completes afterwards.
  const editedServiceCategoriesRef = useRef<Record<string, ServiceData[]>>({});
  // A live profile read can finish after a local rename. Keep the old keys
  // out of that read so it cannot bring the renamed category back.
  const renamedCategoryKeysRef = useRef<Set<string>>(new Set());
  // The release day is also edited in Scheduling & Availability. True once
  // it's changed here; until then the save leaves it alone and focus
  // re-reads it, so this screen never writes back an older day.
  const releaseDayEditedRef = useRef(false);
  const releaseTimeEditedRef = useRef(false);
  const [releaseDayPickerVisible, setReleaseDayPickerVisible] = useState(false);
  // True when loadProviderFromSupabase couldn't determine whether this
  // provider already has a published profile (network/DB error, no local
  // cache to fall back to) — gated in the render below, ahead of the normal
  // form, so an existing provider never sees their locked fields render as
  // editable just because this one fetch had a bad moment.
  const [loadError, setLoadError] = useState(false);
  const [loadRetryCount, setLoadRetryCount] = useState(0);
  const retryLoadProvider = useCallback(() => {
    setLoadError(false);
    setIsLoadingProvider(true);
    setLoadRetryCount(c => c + 1);
  }, []);

  // The editor's own chrome (inputs, modals, tabs, category pills — the
  // useScreenStyles/useChrome system below) stays the flat app-default while
  // a provider is filling this out for the first time (isEditMode false —
  // no saved profile to have a theme yet), then switches to their own chosen
  // branding once they're editing an existing published profile. Computed
  // here (not inside useScreenStyles/useChrome directly) because those are
  // called from sub-components declared earlier in this file that read it
  // via InfoRegChromeContext instead — this is the value that gets provided.
  const chromeTheme = useMemo(
    () => resolveChromeTheme(isEditMode, providerData.profileTheme, providerData.accentColor),
    [isEditMode, providerData.profileTheme, providerData.accentColor],
  );
  // The clock and battery sit straight on chromeTheme.bg (nothing frosted
  // behind them), so they flip with it. Pinning 'dark-content' left them
  // black-on-black for a provider with a dark theme (Black, Charcoal…).
  const statusBarStyle = chromeTheme.isDark ? 'light-content' : 'dark-content';
  const styles = useMemo(
    () => makeStyles(chromeTheme, screenWidth, screenHeight),
    [chromeTheme, screenWidth, screenHeight],
  );
  const chrome = useMemo(() => ({
    fg: fgForTheme(chromeTheme),
    surf: surfForTheme(chromeTheme),
    onAccent: chromeTheme.onAccent,
  }), [chromeTheme]);
  // Same frosted-glass treatment ProviderProfileScreen's category pills use
  // (CategoryTabPill) — matched here so the category tab strip looks like the
  // same control on both screens, not a flatter reimplementation.
  const categoryTabBlurTint = chromeTheme.isDark ? ('dark' as const) : ('light' as const);
  const categoryTabBlurIntensity = chromeTheme.isDark ? 35 : 25;
  // Header/inline icons can't read a StyleSheet colour, so they take the same
  // palette token the sheet above is built from.
  const chromeText = chromeTheme.text;

  // The account's claim on an imported listing (from ClaimProviderScreen):
  // while open, the banner below carries the code to put in the listing's
  // Instagram bio; once decided, it says how it went for a week. claimError
  // is set when the claim couldn't be opened at all.
  const [claim, setClaim] = useState<ProviderClaim | null>(null);
  const [claimDismissed, setClaimDismissed] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);

  // Render an existing provider's last saved profile as soon as AsyncStorage
  // responds, then reconcile it with Supabase in the background. The cache is
  // only a fast starting point: the live read still owns the final state and
  // failures only surface when neither source can provide a profile.
  // Coming back to this screen picks up a release day changed in Scheduling
  // & Availability meanwhile, unless it was already changed here.
  useEffect(() => {
    if (!user?.id) return;
    const userId = user.id;
    return navigation.addListener('focus', () => {
      if (releaseDayEditedRef.current || releaseTimeEditedRef.current) return;
      getMyProviderRelease(userId)
        .then(({ day, time }) => {
          if (releaseDayEditedRef.current || releaseTimeEditedRef.current) return;
          setProviderData(prev => (prev.scheduleReleaseDay === day && prev.scheduleReleaseTime === time
            ? prev
            : { ...prev, scheduleReleaseDay: day, scheduleReleaseTime: time }));
        })
        .catch(err => logger.warn('InfoReg: release day refresh failed:', err?.message ?? err));
    });
  }, [navigation, user?.id]);

  useEffect(() => {
    if (!user?.id) { setIsLoadingProvider(false); return; }
    const userId = user.id;
    let cancelled = false;
    const cachedProfile = getCachedProviderData(userId).catch(() => null);

    cachedProfile.then(data => {
      if (!data || cancelled) return;
      setProviderData(data);
      setIsEditMode(true);
      setTermsAccepted(true);
      const firstCat = Object.keys(data.categories)[0];
      if (firstCat) setSelectedCategory(firstCat);
      // This only removes the blocking spinner. Supabase continues below and
      // replaces this snapshot with the authoritative profile when it returns.
      setLoadError(false);
      setIsLoadingProvider(false);
    });

    // "Claim your business" (ClaimProviderScreen): open the claim now the
    // account exists, or show the one already open. The listing is only
    // linked once someone at CERVICED has seen the code in its Instagram bio
    // and approved it server-side; once that has happened, the profile load
    // below already returns the listing's row.
    // Set when the listing was approved onto this account in the last week
    // (loadListingClaim drops older decisions) — see the claimed-row prefill.
    let claimedListing = false;
    loadListingClaim(userId)
      .then(found => {
        if (cancelled) return;
        setClaim(found);
        claimedListing = found?.status === 'approved';
      })
      .catch(err => {
        logger.warn('Opening the listing claim failed:', err?.message ?? err);
        if (cancelled) return;
        setClaimError(
          isClaimGuardError(err)
            ? err.message
            : tr('providerSetup.ui.weCouldnTOpenYourClaim'),
        );
      })
      .finally(() => {
        Promise.all([loadProviderFromSupabase(userId), readUnpublishedServices(userId)])
          .then(([data, kept]) => {
            if (cancelled) return;
            if (data) {
              // Left over from a publish that created the profile but failed
              // before its services. The edited lists win at Publish, so any
              // already touched needs its missing services too.
              const edited = editedServiceCategoriesRef.current;
              const withKept = withUnpublishedServices({ ...data, categories: { ...data.categories, ...edited } }, kept);
              for (const name of Object.keys(edited)) edited[name] = withKept.categories[name] ?? [];
              setProviderData(prev => {
                const categories = { ...data.categories };
                const categoryDescriptions = { ...data.categoryDescriptions };
                const categoryServiceTypes = { ...data.categoryServiceTypes };
                for (const oldName of renamedCategoryKeysRef.current) {
                  delete categories[oldName];
                  delete categoryDescriptions[oldName];
                  delete categoryServiceTypes[oldName];
                }
                for (const newName of Object.keys(editedServiceCategoriesRef.current)) {
                  categoryDescriptions[newName] = prev.categoryDescriptions[newName] ?? '';
                  categoryServiceTypes[newName] = prev.categoryServiceTypes[newName] ?? data.providerService;
                }
                return withUnpublishedServices({
                  ...data,
                  categories: { ...categories, ...editedServiceCategoriesRef.current },
                  categoryDescriptions,
                  categoryServiceTypes,
                  addOnLibrary: renamedCategoryKeysRef.current.size
                    ? prev.addOnLibrary ?? data.addOnLibrary ?? []
                    : data.addOnLibrary ?? [],
                }, kept);
              });
              setKeepingServicesFor(userId);
              setIsEditMode(true);
              // Being in edit mode means this profile was published, which
              // required agreeing. Seed the real state rather than faking a
              // tick in the render — a box that draws checked but holds false
              // does nothing on the first tap and looks broken.
              setTermsAccepted(true);
              setSelectedCategory(current => {
                if (current && !renamedCategoryKeysRef.current.has(current)) return current;
                return Object.keys(editedServiceCategoriesRef.current)[0]
                  ?? Object.keys(data.categories).find(name => !renamedCategoryKeysRef.current.has(name))
                  ?? '';
              });
              // A contact field that exists elsewhere should already be in the
              // box, not blank with a note telling you where to go and type it.
              // The signup prefill below only runs on the very first save, so
              // an existing provider who never set an enquiry address saw an
              // empty field even though their business email was on file.
              // A just-claimed listing already has a providers row, so the
              // first-save prefill below never runs for it — and everything
              // the owner answered at sign-up (price ranges, years, where
              // they work, payment methods) would stay stranded on `users`.
              // Fill the listing's blanks from it instead; it lands on the
              // next save, which a claimed listing needs before going live.
              if (claimedListing) {
                getUserSignupPrefillInfo(userId)
                  .then(prefill => {
                    if (!prefill || cancelled) return;
                    setProviderData(prev => fillProfileFromSignup(prev, prefill));
                  })
                  .catch(err => logger.warn('InfoReg: sign-up answers for claimed listing failed to load:', err?.message ?? err));
              }
              if (!data.email) {
                getUserBusinessInfo(userId)
                  .then(info => {
                    const businessEmail = info?.business_email;
                    if (!businessEmail) return;
                    setProviderData(prev => (prev.email ? prev : { ...prev, email: businessEmail }));
                  })
                  .catch(() => {});
              }
              return;
            }
            // Services typed on an earlier visit to setup, never published.
            if (kept) {
              setProviderData(prev => withUnpublishedServices(prev, kept));
              setSelectedCategory(current => current || (Object.keys(kept.categories)[0] ?? ''));
            }
            setKeepingServicesFor(userId);
            // No providers row yet — this is the first save. Prefill from
            // what the 5-step signup already collected (users table) instead
            // of starting blank, so the provider isn't retyping their own
            // business name/contact details from scratch.
            return getUserSignupPrefillInfo(userId)
              .then(prefill => {
                if (!prefill) return;
                // "Services you offer" on SignUpStep4 is already a
                // multi-select, and its answer already lands in
                // users.service_interests — it just never reached the
                // provider profile, so every provider was made to narrow it
                // back down to one type here. Carry it through instead.
                // Filtered to the real vocabulary: service_interests is also
                // written by the CLIENT signup path, where it holds interests
                // rather than a business's own service types.
                const prefilledServiceTypes = (prefill.service_interests ?? []).filter(
                  (interest): interest is string =>
                    typeof interest === 'string' && SERVICE_CATEGORIES.includes(interest),
                );
                setSignupSpecialties(
                  (prefill.specialties ?? []).filter(
                    (specialty): specialty is string => typeof specialty === 'string' && specialty.trim() !== '',
                  ),
                );
                setProviderData(prev => ({
                  ...fillProfileFromSignup(prev, prefill),
                  ...(prefilledServiceTypes.length
                    ? {
                        serviceCategories: prefilledServiceTypes,
                        // The headline is the first of the set — the same
                        // relationship the DB trigger enforces server-side.
                        providerService: prefilledServiceTypes[0] as string,
                      }
                    : {}),
                }));
              })
              .catch(() => {});
          })
          // A genuine load failure (loadProviderFromSupabase now throws
          // rather than resolving null when it can't tell "no provider yet"
          // from "couldn't check") must NOT fall through to the .then()
          // above's "no providers row yet" prefill path — treating an
          // unknown state as "confirmed new" is exactly what let an
          // existing provider's locked Business Name/Service Type render
          // as editable after a transient network blip. Show a retry state
          // instead of silently guessing.
          .catch(async (error) => {
            // A cache read can finish a little after a failed network call.
            // Wait for it before deciding the editor has no usable profile.
            if (await cachedProfile) return;
            if (cancelled) return;
            logger.error('InfoReg: failed to load existing provider data', error);
            setLoadError(true);
          })
          .finally(() => {
            if (!cancelled) setIsLoadingProvider(false);
          });
      });
    // Load saved policies from Supabase, the only source of truth — the
    // device-local cache this used to fall back to was removed, because a
    // stale copy round-tripped back through a save could revert settings
    // changed on another device. Merge over defaults so fields added later
    // (e.g. bookingInstructions) are never undefined.
    loadProviderPolicies(userId)
      .then(saved => {
        if (!saved) { setPoliciesLoaded(true); return; }
        // Verbatim round-trip — this screen edits no policy field, so every
        // key (the deposit ones PaymentsScreen owns included) is carried back
        // exactly as loaded. The old `depositOnly: merged.depositRequired`
        // collapse that used to sit here would now silently rewrite a
        // provider's "deposit optional" choice into "deposit required" on any
        // profile save, since depositOnly is no longer a mirror of
        // depositRequired.
        setPolicies({ ...DEFAULT_POLICIES, ...(saved as Partial<ProviderPolicies>) });
        setPoliciesOnFile(true);
        setPoliciesLoaded(true);
      })
      // Deliberately leaves policiesLoaded false on failure — this screen no
      // longer edits any policy field (moved to PoliciesScreen), but
      // handleSubmit still round-trips this blob back to booking_policies on
      // every save. Writing it back while still at DEFAULT_POLICIES (never
      // successfully loaded) would silently overwrite a provider's real
      // cancellation/deposit/refund/no-show settings with defaults —
      // handleSubmit skips that write until this flag is true.
      .catch(() => {});
    return () => { cancelled = true; };
  }, [user?.id, loadRetryCount]);

  // ── Portfolio (client work gallery shown on the public profile) ───────────
  const [providerDbId, setProviderDbId] = useState<string | null>(null);
  const [portfolioItems, setPortfolioItems] = useState<DbPortfolioItem[]>([]);
  // Added in Branding for the top only: the preview's top shows them when picked.
  const [topOnlyPhotos, setTopOnlyPhotos] = useState<DbPortfolioItem[]>([]);
  const [portfolioLoading, setPortfolioLoading] = useState(true);
  const [portfolioUploading, setPortfolioUploading] = useState(false);
  const [venuePhotoUploading, setVenuePhotoUploading] = useState(false);
  // Address/venue photos live in the same portfolio_items table and list as
  // gallery photos, distinguished only by their category — a filtered view
  // over portfolioItems, not a separate data source. They are NOT portfolio
  // photos anywhere they're rendered, though: on the client's profile they
  // sit inside Additional Information, and Explore excludes them entirely,
  // so the two grids below (and every count taken off them) are fed by the
  // two halves of this split rather than by the raw list.
  const { work: workPhotos, venue: venuePhotos } = useMemo(
    () => splitPortfolioByKind(portfolioItems),
    [portfolioItems]
  );

  useEffect(() => {
    if (!user?.id) { setPortfolioLoading(false); return; }
    getProviderIdForUserId(user.id)
      .then(id => {
        if (id) setProviderDbId(id);
        else setPortfolioLoading(false); // no provider row yet — nothing to fetch
      })
      .catch((error: unknown) => {
        // getProviderIdForUserId throws now (it used to discard the error into
        // a null), so this catch is live. Log it: a real failure otherwise
        // looks identical on screen to "no provider row yet" — an empty
        // Portfolio card with the spinner stopped.
        logger.warn('[InfoRegScreen] Could not resolve provider id for portfolio:', error);
        setPortfolioLoading(false);
      });
  }, [user?.id, isEditMode]);

  useEffect(() => {
    if (!providerDbId) return;
    // getProviderPortfolio depends on providerDbId resolving first (a second
    // async hop after the main provider-data load), so it can still lag a
    // moment behind the loading gate above — track it separately so the
    // Portfolio card shows a spinner instead of a bare "no photos yet" flash.
    setPortfolioLoading(true);
    // includeVenue: the Address step's grid is where venue shots are managed,
    // so this screen is the other caller that needs both halves.
    getProviderPortfolio(providerDbId, { includeVenue: true })
      .then(({ work, venue, topOnly }) => {
        setPortfolioItems([...work, ...venue]);
        setTopOnlyPhotos(topOnly);
      })
      .catch(() => {})
      .finally(() => setPortfolioLoading(false));
  }, [providerDbId]);

  // category is optional and only stamped when passed — omitting it keeps
  // the default gallery-upload behavior of addPortfolioItem (falls back to
  // the provider's own service_category). Passing VENUE_PORTFOLIO_CATEGORY is
  // how the Address Confirmation step's photos land in the same
  // portfolio_items table/list while staying out of the work gallery, out of
  // Explore, and inside Additional Information on the client's profile.
  const handleAddPortfolioImages = useCallback(async (category?: string) => {
    if (!user?.id || !providerDbId) return;
    // No permission request first: picking from the library needs none on
    // iOS or Android, and asking added a round trip before every picker.
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: 10,
      quality: 0.8,
    });
    if (result.canceled || !result.assets?.length) return;

    // Show each picked photo immediately using its local URI — upload happens
    // in the background, so selection never looks like it did nothing even on
    // a slow connection. Each temp entry is swapped for the real DB row (or
    // removed with an error) independently, so one failure in a multi-select
    // batch no longer silently drops the rest.
    const pending = result.assets.map((asset, i) => ({
      tempId: `temp-${Date.now()}-${i}`,
      asset,
    }));
    setPortfolioItems(prev => [
      ...pending.map(({ tempId, asset }): DbPortfolioItem => ({
        id: tempId,
        provider_id: providerDbId,
        service_id: null,
        image_url: asset.uri,
        caption: null,
        category: category ?? null,
        tags: null,
        price: null,
        aspect_ratio: asset.width && asset.height ? asset.width / asset.height : 1,
        is_featured: false,
        hero_frame: null,
        created_at: new Date().toISOString(),
        vibe_tags: null,
        occasion_tags: null,
        trend_names: null,
        hair_type_shown: null,
        skin_tone_shown: null,
      })),
      ...prev,
    ]);

    setPortfolioUploading(true);
    await Promise.all(pending.map(async ({ tempId, asset }) => {
      try {
        const ext = asset.uri.split('.').pop()?.toLowerCase() ?? 'jpg';
        const path = `${user.id}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
        // fetch(localUri).blob() is unreliable for file:// URIs in React
        // Native ("Network request failed") — read via expo-file-system and
        // upload as bytes instead, same as the provider logo upload.
        const publicUrl = await uploadToStorage('portfolio', path, asset.uri);
        const ratio = asset.width && asset.height ? asset.width / asset.height : 1;
        const item = await addPortfolioItem(providerDbId, publicUrl, ratio, category);
        setPortfolioItems(prev => prev.map(p => (p.id === tempId ? item : p)));
      } catch (e: any) {
        setPortfolioItems(prev => prev.filter(p => p.id !== tempId));
        Alert.alert(tr('providerProfile.portfolio.uploadFailedTitle'), toUserMessage(e, 'Could not upload one of those images. Please try again.', 'InfoRegScreen.uploadPortfolio'));
      }
    }));
    setPortfolioUploading(false);
  }, [user?.id, providerDbId]);

  const handleRemovePortfolioItem = useCallback(async (item: DbPortfolioItem) => {
    // Still-uploading optimistic entries have a local id and were never
    // persisted — just drop them locally, no DB/storage row exists yet.
    if (item.id.startsWith('temp-')) {
      setPortfolioItems(prev => prev.filter(p => p.id !== item.id));
      return;
    }
    try {
      await deletePortfolioItem(item.id);
      setPortfolioItems(prev => prev.filter(p => p.id !== item.id));
      // Best-effort storage cleanup — the row is the source of truth
      const marker = '/portfolio/';
      const idx = item.image_url.indexOf(marker);
      if (idx !== -1) {
        const path = decodeURIComponent(item.image_url.slice(idx + marker.length));
        try { await removePortfolioStorageObject(path); } catch { /* ignore */ }
      }
    } catch {
      Alert.alert(tr('common.error'), tr('providerSetup.removePhotoFailed'));
    }
  }, []);

  // Modal states
  const [isSubmitting, setIsSubmitting] = useState(false);
  // Required-field flags (inline red labels, footer roll-up) stay hidden
  // until the provider actually tries to save — a blank, never-touched
  // profile shouldn't read as already broken. The static "required" asterisk
  // markers are unaffected; only the "you're missing this" highlighted state
  // is gated on this. Flips true the moment Save & Publish is tapped (start
  // of handleSubmit), regardless of which check ends up failing.
  const [hasAttemptedSave, setHasAttemptedSave] = useState(false);
  // Only required on first publish — an already-live provider has already
  // accepted once (providers.terms_accepted_at), so re-showing this on every
  // edit-save would be re-consent theatre, not a real gate.
  const [termsAccepted, setTermsAccepted] = useState(false);
  // The provider's OWN client-facing Terms & Conditions — separate from the
  // CERVICED platform terms `termsAccepted` above. Typed here as prose; it is
  // stored as the policy body of their is_terms provider_form_library row,
  // which is exactly what get_provider_terms serves to the booking sheet. It
  // used to be authored in the ProviderIntakeForm builder, which turned a
  // plain document into a questionnaire — that builder now only handles forms
  // sent to clients, including any ADDITIONAL terms alongside these.
  const [ownTerms, setOwnTerms] = useState('');
  // Guards the save exactly the way policiesLoaded guards booking_policies:
  // until the existing terms have actually come back, writing '' would wipe
  // whatever the provider already had.
  const [ownTermsLoaded, setOwnTermsLoaded] = useState(false);
  const [showServiceModal, setShowServiceModal] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [showCategoryModal, setShowCategoryModal] = useState(false);
  const [showEditCategoryModal, setShowEditCategoryModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  // A link-only preview shows specialities, which this screen doesn't hold
  // once the provider exists, so they're read when the preview opens. Before
  // the first save they're still the ones picked at sign-up.
  const [previewSpecialities, setPreviewSpecialities] = useState<string[]>([]);
  useEffect(() => {
    if (!showPreviewModal || !isLinkOnly) return;
    if (!providerDbId) {
      setPreviewSpecialities(signupSpecialties);
      return;
    }
    let cancelled = false;
    getProviderSpecialties(providerDbId)
      .then(list => { if (!cancelled) setPreviewSpecialities(list); })
      .catch(error => logger.error('InfoReg: loading specialities for the preview failed', error));
    return () => { cancelled = true; };
  }, [showPreviewModal, isLinkOnly, providerDbId, signupSpecialties]);
  const [currentCategory, setCurrentCategory] = useState('');
  const [editingCategory, setEditingCategory] = useState<string>('');
  const [editingService, setEditingService] = useState<ServiceData | null>(null);
  // Distinguishes editing an existing service from adding a new (possibly
  // template pre-filled) one, so the modal title & save copy stay correct.
  const [isEditingService, setIsEditingService] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('');
  // Which of the provider's macro types the menu below is showing. Providers
  // with one type never see the switch, so this simply stays on it.
  const [selectedServiceType, setSelectedServiceType] = useState<string>('');
  // Keeps the selected category tab in view — panning back to the start of
  // the strip every time you pick a category (especially one further along
  // the list) was disorienting.
  const categoryScrollRef = useRef<ScrollViewInstance>(null);
  // Category pill order. Dragging uses the handle and commits the new order
  // when the finger is released; there are no hold, lift or reflow effects.
  const [categoryOrder, setCategoryOrder] = useState<string[]>([]);
  const categoryOrderRef = useRef<string[]>([]);
  const dragOrderBaselineRef = useRef<string[]>([]);
  const [draggingCategory, setDraggingCategory] = useState<string | null>(null);
  const dragX = useRef(new Animated.Value(0)).current;
  const categoryDragRespondersRef = useRef<Record<string, ReturnType<typeof PanResponder.create>>>({});
  const pillLayoutRef = useRef<Record<string, { x: number; y: number; width: number }>>({});
  const dragBaselineRef = useRef<Record<string, { x: number; y: number; width: number }>>({});
  const dragGrantXRef = useRef(0);
  const dragTargetRef = useRef(0);
  const dragLatestDxRef = useRef(0);

  // The logo picker swipes from the profile circle to the two Home card
  // sizes. Pages are as wide as the picker's own row, measured on layout.
  const [logoPagerWidth, setLogoPagerWidth] = useState(0);
  const [logoPage, setLogoPage] = useState(0);
  // The swipe unmounts without a logo and comes back on page one, so the
  // dots and caption have to come back to page one with it.
  useEffect(() => {
    if (!providerData.logo) setLogoPage(0);
  }, [providerData.logo]);

  // The circle and the two Home cards are each framed in their own shape, by
  // pinch and drag. Only a zoom and an offset are stored per shape; the logo
  // image itself stays as picked.
  const [framingSlot, setFramingSlot] = useState<LogoCardSlot | null>(null);
  const [logoImageRatio, setLogoImageRatio] = useState(1);

  // No iOS crop step (user, 2026-11-03). With allowsEditing, expo-image-picker
  // falls back to iOS's older UIImagePickerController, which was slow to
  // appear; without it the system photo picker opens straight away. The new
  // photo goes straight into the circle framer instead, so it can be adjusted
  // (user, 2026-11-06: "circle logo doesn't allow adjustment").
  const handleSelectLogo = async () => {
    // No permission request first: picking from the library needs none on
    // iOS or Android, and asking added a round trip before every picker.

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.8,
    });

    const asset = result.assets?.[0];
    if (!result.canceled && asset) {
      // A new image makes the old framing meaningless, so it resets.
      setProviderData(prev => ({ ...prev, logo: asset.uri, logoFraming: null }));
      setLogoImageRatio(asset.width > 0 && asset.height > 0 ? asset.width / asset.height : 1);
      setFramingSlot('circle');
    }
  };

  const handleFrameLogo = (slot: LogoCardSlot) => {
    const logo = providerData.logo;
    if (!logo) return;
    Image.getSize(
      logo,
      (width, height) => {
        setLogoImageRatio(width > 0 && height > 0 ? width / height : 1);
        setFramingSlot(slot);
      },
      () => {
        // Unmeasurable: frame it as square, the most common logo shape.
        setLogoImageRatio(1);
        setFramingSlot(slot);
      },
    );
  };

  const handleLogoFramed = (slot: LogoCardSlot, frame: LogoCardFrame) => {
    setFramingSlot(null);
    setProviderData(prev => ({
      ...prev,
      logoFraming: { ...(prev.logoFraming ?? {}), imageRatio: logoImageRatio, [slot]: frame },
    }));
  };

  // Handle data transfer from Acuity Scheduling URL
  const handleTransferData = useCallback(async (url: string) => {
    const extracted = await transferFromAcuity(url);
    // Preserve any existing contact fields not covered by Acuity import.
    // Imported services start with whichever add-ons already cover their
    // category, the same as a service added by hand.
    setProviderData(prev => ({
      ...prev,
      ...extracted,
      categories: prev.addOnLibrary
        ? Object.fromEntries(Object.entries(extracted.categories).map(([categoryName, services]) => [
            categoryName,
            services.map(service => ({
              ...service,
              addOnKeys: defaultAddOnKeysForCategory(prev.addOnLibrary ?? [], categoryName),
            })),
          ]))
        : extracted.categories,
    }));
    const firstCat = Object.keys(extracted.categories)[0];
    if (firstCat) setSelectedCategory(firstCat);
    setShowTransferModal(false);
    Alert.alert(
      tr('providerSetup.acuity.completeTitle'),
      `We found ${Object.values(extracted.categories).flat().length} services from your Acuity profile. Review and save when ready.`
    );
  }, []);

  // Add service category
  const handleAddCategory = useCallback((name: string, description: string) => {
    renamedCategoryKeysRef.current.delete(name);
    setProviderData(prev => ({
      ...prev,
      categories: { ...prev.categories, [name]: [] },
      categoryDescriptions: { ...prev.categoryDescriptions, [name]: description },
      // Stamped with the type whose tab it was created under, so it lands in
      // the right place instead of defaulting to the headline type.
      categoryServiceTypes: {
        ...prev.categoryServiceTypes,
        [name]: selectedServiceType || prev.providerService,
      },
    }));
    setSelectedCategory(name);
  }, [selectedServiceType]);


  // Delete category
  const handleDeleteCategory = useCallback((name: string) => {
    Alert.alert(
      tr('providerSetup.deleteCategory.title'),
      tr('providerSetup.deleteCategory.body', { name: name }),
      [
        { text: tr('common.cancel'), style: 'cancel' },
        {
          text: tr('common.delete'),
          style: 'destructive',
          onPress: () => {
            delete editedServiceCategoriesRef.current[name];
            renamedCategoryKeysRef.current.add(name);
            setProviderData(prev => {
              const newCategories = { ...prev.categories };
              delete newCategories[name];
              const newDescriptions = { ...prev.categoryDescriptions };
              delete newDescriptions[name];
              const newServiceTypes = { ...prev.categoryServiceTypes };
              delete newServiceTypes[name];
              return {
                ...prev,
                categories: newCategories,
                categoryDescriptions: newDescriptions,
                categoryServiceTypes: newServiceTypes,
                ...(prev.addOnLibrary ? { addOnLibrary: removeCategoryFromLibrary(prev.addOnLibrary, name) } : {}),
              };
            });
            if (selectedCategory === name) {
              const remaining = Object.keys(providerData.categories).filter(c => c !== name);
              setSelectedCategory(remaining[0] || '');
            }
          },
        },
      ]
    );
  }, [providerData.categories, selectedCategory]);

  // Rename category (and/or update its description)
  const handleRenameCategory = useCallback((oldName: string, newName: string, description: string) => {
    if (!newName.trim()) return;
    const trimmedNew = newName.trim();
    if (Object.keys(providerData.categories).some(name =>
      name !== oldName && name.toLocaleLowerCase() === trimmedNew.toLocaleLowerCase())) {
      Alert.alert(tr('providerSetup.ui.categoryAlreadyExists'), tr('providerSetup.ui.chooseADifferentCategoryName'));
      return;
    }

    if (oldName !== trimmedNew) {
      const services = editedServiceCategoriesRef.current[oldName] ?? providerData.categories[oldName] ?? [];
      delete editedServiceCategoriesRef.current[oldName];
      editedServiceCategoriesRef.current[trimmedNew] = services;
      renamedCategoryKeysRef.current.add(oldName);
      renamedCategoryKeysRef.current.delete(trimmedNew);
    }

    setProviderData(prev => {
      const newCategories: Record<string, ServiceData[]> = {};
      const newDescriptions: Record<string, string> = {};
      const newServiceTypes: Record<string, string> = {};
      Object.keys(prev.categories).forEach(key => {
        const targetKey = key === oldName ? trimmedNew : key;
        newCategories[targetKey] = prev.categories[key] || [];
        newDescriptions[targetKey] = key === oldName ? description : (prev.categoryDescriptions?.[key] ?? '');
        newServiceTypes[targetKey] = prev.categoryServiceTypes?.[key] ?? prev.providerService;
      });
      return {
        ...prev,
        categories: newCategories,
        categoryDescriptions: newDescriptions,
        categoryServiceTypes: newServiceTypes,
        // An add-on set to "All <category>" follows the category's new name.
        ...(prev.addOnLibrary && oldName !== trimmedNew
          ? { addOnLibrary: renameCategoryInLibrary(prev.addOnLibrary, oldName, trimmedNew) }
          : {}),
      };
    });

    if (selectedCategory === oldName) {
      setSelectedCategory(trimmedNew);
    }
    setShowEditCategoryModal(false);
    setEditingCategory('');
  }, [providerData.categories, selectedCategory]);

  // Add/Edit service
  const handleSaveService = useCallback(async (service: ServiceData, newAddOns: AddOnLibraryItem[]) => {
    // Save the provider's accepted wording before touching the larger profile
    // draft. A later refresh or failed publish cannot erase this copy.
    const ownerId = providerDbId ?? (user?.id ? await getProviderIdForUserId(user.id) : null);
    if (ownerId) {
      await saveServiceDescriptionDraft(
        ownerId, service.dbId, service.dbId ?? String(service.id), service.name, service.description,
      );
    } else if (isEditMode) {
      throw new Error('Could not resolve provider for description backup');
    }
    // Saving it is the provider looking at it, so it no longer needs
    // attention and shows to clients.
    let saved: ServiceData = { ...service, needsAttention: false };
    // Once the profile is published, a service saves the moment its Save is
    // tapped. It used to wait for the page's Publish, and leaving the page
    // (or the phone closing the app) lost every service added since. A
    // failure throws back into the editor, which stays open and says so.
    if (ownerId && isEditMode && user?.id) {
      const current = providerDataRef.current;
      const result = await saveOneServiceToSupabase(
        user.id, ownerId, current, currentCategory, saved,
      );
      saved = { ...saved, dbId: result.dbId, images: result.images };
      knownServiceIdsRef.current.add(result.dbId);
    }
    setProviderData(prev => {
      // Matches on the saved row's id too, so an editor opened before the
      // live refresh landed replaces the service instead of adding a copy.
      const updatedServices = upsertServiceInList(prev.categories[currentCategory] || [], saved);

      let categories: Record<string, ServiceData[]> = {
        ...prev.categories,
        [currentCategory]: updatedServices,
      };
      // An add-on made inside the service editor for "All <category>" or
      // "Every service" goes on those other services now too. "Just this
      // service" is already ticked on this one.
      for (const addOn of newAddOns) {
        if (addOn.appliesTo !== 'services') categories = applyRuleToServices(categories, addOn);
      }
      for (const [name, services] of Object.entries(categories)) {
        if (services !== prev.categories[name]) editedServiceCategoriesRef.current[name] = services;
      }
      return {
        ...prev,
        categories,
        ...(newAddOns.length && prev.addOnLibrary
          ? { addOnLibrary: mergeAddOns(prev.addOnLibrary, newAddOns) }
          : {}),
      };
    });
    setEditingService(null);
  }, [currentCategory, providerDbId, user?.id, isEditMode]);

  // ── Universal add-ons: the provider's own list ─────────────────────────
  const [editingAddOn, setEditingAddOn] = useState<AddOnLibraryItem | null>(null);
  // The Services page's Add-ons tab. It only exists once there's an add-on;
  // with none, the empty list and its guide sit under the services instead.
  const [showingAddOns, setShowingAddOns] = useState(false);
  const hasAddOns = (providerData.addOnLibrary?.length ?? 0) > 0;
  const addOnsView = showingAddOns && hasAddOns;
  const [showAddOnEditor, setShowAddOnEditor] = useState(false);
  const openAddOnEditor = useCallback((item: AddOnLibraryItem | null) => {
    setEditingAddOn(item);
    setShowAddOnEditor(true);
  }, []);
  const closeAddOnEditor = useCallback(() => {
    setShowAddOnEditor(false);
    setEditingAddOn(null);
  }, []);
  const handleSaveAddOn = useCallback((result: AddOnEditorResult) => {
    setProviderData(prev => {
      const library = prev.addOnLibrary ?? [];
      const exists = library.some(item => item.key === result.item.key);
      return {
        ...prev,
        addOnLibrary: exists
          ? library.map(item => (item.key === result.item.key ? result.item : item))
          : [...library, result.item],
        // Only a change to WHERE it goes re-places it. A price or name edit
        // keeps any service it was ticked off (or on) by hand.
        categories: result.placementChanged
          ? applyRuleToServices(prev.categories, result.item, result.pickedServiceIds)
          : prev.categories,
      };
    });
    // Land on the list the add-on just joined.
    setShowingAddOns(true);
    closeAddOnEditor();
  }, [closeAddOnEditor]);
  const handleDeleteAddOn = useCallback((key: string) => {
    setProviderData(prev => ({
      ...prev,
      addOnLibrary: (prev.addOnLibrary ?? []).filter(item => item.key !== key),
      categories: removeAddOnFromServices(prev.categories, key),
    }));
    closeAddOnEditor();
  }, [closeAddOnEditor]);

  // Delete service
  const handleDeleteService = useCallback((categoryName: string, serviceId: number) => {
    const remove = () => {
      setProviderData(prev => ({
        ...prev,
        categories: {
          ...prev.categories,
          [categoryName]: prev.categories[categoryName]?.filter(s => s.id !== serviceId) || [],
        },
      }));
    };

    const totalServices = Object.values(providerData.categories).reduce(
      (total, services) => total + services.length, 0,
    );
    // This is a local draft edit — the real services row isn't deleted until
    // the whole catalogue is saved (replace_provider_services_upsert_by_id),
    // which is what actually un-publishes the provider (services previously
    // had only an AFTER INSERT trigger; deleting the last row now re-checks
    // has_gone_live too, as of 2026-09-03). Warn here anyway since Save is
    // one tap away and easy to not connect back to this deletion.
    if (totalServices <= 1) {
      showConfirm(
        tr('providerSetup.deleteLastService.title'),
        tr('providerSetup.deleteLastService.body'),
        [
          { text: tr('common.cancel'), style: 'cancel' },
          { text: tr('providerSetup.deleteLastService.confirm'), style: 'destructive', onPress: remove },
        ],
      );
      return;
    }

    Alert.alert(
      tr('providerSetup.deleteService.title'),
      tr('providerSetup.deleteService.body'),
      [
        { text: tr('common.cancel'), style: 'cancel' },
        { text: tr('common.delete'), style: 'destructive', onPress: remove },
      ]
    );
  }, [providerData.categories, showConfirm]);

  // Submit registration
  const handleSubmit = useCallback(async () => {
    setHasAttemptedSave(true);
    if (!providerData.providerName.trim()) {
      Alert.alert(tr('providerSetup.missingInfo'), tr('providerSetup.missingInfo.businessName'));
      return;
    }
    if (!providerData.providerService) {
      Alert.alert(tr('providerSetup.missingInfo'), tr('providerSetup.ui.pleaseChooseYourServiceType'));
      return;
    }
    if (!providerData.location.trim()) {
      Alert.alert(tr('providerSetup.missingInfo'), tr('providerSetup.missingInfo.location'));
      return;
    }
    // Business type and the private address drive CERVICED's own booking
    // flow (who travels, when the address is released). A link-only
    // provider's bookings happen on their own page, so neither is asked —
    // but their booking link is, since it's the only way clients book them.
    if (isLinkOnly) {
      if (!normalizeExternalBookingUrl(providerData.externalBookingUrl)) {
        Alert.alert(tr('providerSetup.missingInfo'), tr('providerSetup.missingInfo.bookingLink'));
        return;
      }
    } else {
      if (!providerData.businessType) {
        Alert.alert(tr('providerSetup.missingInfo'), tr('providerSetup.missingInfo.businessType'));
        return;
      }
      if (!providerData.fullAddress.trim()) {
        Alert.alert(tr('providerSetup.missingInfo'), tr('providerSetup.missingInfo.fullAddress'));
        return;
      }
    }
    if (!user?.id) {
      Alert.alert(tr('providerSetup.notLoggedIn'), tr('providerSetup.notLoggedInBody'));
      return;
    }
    // Gates in edit mode too. It's a live checkbox either way, and a tick a
    // provider can clear without consequence isn't a control, it's decoration.
    if (!termsAccepted) {
      Alert.alert('Terms & Conditions', 'Please agree to the Terms & Conditions before saving your profile.');
      return;
    }

    setIsSubmitting(true);
    try {
      await saveProviderToSupabase(
        user.id,
        {
          ...providerData,
          // The live profile refresh and the modal can both update the form.
          // Publish the service drafts retained from the modal save.
          categories: { ...providerData.categories, ...editedServiceCategoriesRef.current },
          externalBookingUrl: isLinkOnly
            ? normalizeExternalBookingUrl(providerData.externalBookingUrl) ?? ''
            : providerData.externalBookingUrl,
          bookingMode: isLinkOnly ? 'external' : 'cerviced',
          scheduleReleaseDayEdited: releaseDayEditedRef.current,
          scheduleReleaseTimeEdited: releaseTimeEditedRef.current,
        },
        !isEditMode && termsAccepted,
        Array.from(knownServiceIdsRef.current),
      );
      leavingAfterPublishRef.current = true;
      // Only a copy this screen has put back is safe to clear: one it never
      // read may hold services that weren't in this publish.
      if (keepingServicesFor) {
        setKeepingServicesFor(null);
        void keepUnpublishedServices(keepingServicesFor, null);
      }
      releaseDayEditedRef.current = false;
      releaseTimeEditedRef.current = false;
      // First save only: the providers row now exists, so the specialities
      // answered at sign-up can finally be attached to it. Without this they
      // never reached the profile hero or Search's Speciality filter.
      // Best-effort — the profile itself is saved, and they can be set again
      // in Services & Pricing (or the Portfolio tab for link-only).
      if (!isEditMode && signupSpecialties.length) {
        try {
          await replaceMyProviderSpecialties(signupSpecialties);
        } catch (error) {
          logger.error('InfoReg: carrying sign-up specialities over failed', error);
        }
      }
      // Only round-trip booking_policies if it actually loaded successfully —
      // writing the in-memory `policies` back while it's still stuck at
      // DEFAULT_POLICIES (a failed load) would silently wipe out whatever a
      // provider had already saved via Business Profile → Policies.
      if (policiesLoaded && (policiesOnFile || !isLinkOnly)) {
        await saveProviderPolicies(user.id, policies as unknown as Record<string, unknown>);
      }
      // Same guard, same reason: only write the terms back once we know what
      // was already there, so a failed load can't blank a provider's existing
      // ones on their next ordinary save.
      if (ownTermsLoaded) {
        await saveMyProviderTermsText(ownTerms);
      }
      Alert.alert(
        tr('providerSetup.saved.title'),
        tr('providerSetup.saved.body'),
        [{ text: tr('common.ok'), onPress: () => navigation.goBack() }]
      );
    } catch (e: any) {
      if (e instanceof ServiceDescriptionVerificationError) {
        logger.error('[InfoRegScreen] service descriptions could not be verified:', e);
        Alert.alert(
          tr('providerSetup.ui.descriptionsNotConfirmed'),
          tr('providerSetup.ui.weCouldNotConfirmThatYour'),
        );
        return;
      }
      // saveProviderToSupabase prefixes its error with the failing step, which
      // is what makes these diagnosable — but that belongs in the log, not in
      // front of a provider. toUserMessage reports it and returns safe copy.
      Alert.alert(tr('providerSetup.saveFailedTitle'), toUserMessage(e, 'Please try again.', 'InfoRegScreen.saveProfile'));
    } finally {
      setIsSubmitting(false);
    }
  }, [providerData, user, policies, policiesLoaded, policiesOnFile, signupSpecialties, ownTerms, ownTermsLoaded, navigation, isEditMode, termsAccepted, isLinkOnly, keepingServicesFor]);

  // The pager owns swipe tracking; this callback is the single imperative
  // entry point used by timeline tabs, Next buttons and validation shortcuts.
  const goToSection = useCallback((key: EditorSectionKey) => {
    const idx = infoRegSectionIndex(key);
    if (idx < 0) return;
    // Update immediately instead of waiting for momentum-end: button and
    // accessibility state must agree with the destination during the motion.
    setActivePage(idx);
    // Every page the slide passes is on screen for a moment, so none is held
    // frozen (FreezeWhenFar) until the pager settles.
    setPagerJumping(true);
    setMountedPages(previous =>
      previous.has(idx) ? previous : new Set([...previous, idx]),
    );
    pagerRef.current?.scrollTo({ x: idx * screenWidth, animated: true });
  }, [screenWidth]);

  // Services put back for the provider: say so once, as soon as the saved
  // profile has loaded, and offer to take them straight there.
  const recoveredNoticeShownRef = useRef(false);
  useEffect(() => {
    if (isLoadingProvider || recoveredNoticeShownRef.current) return;
    const firstCategory = attentionCategories[0];
    if (!firstCategory) return;
    recoveredNoticeShownRef.current = true;
    showConfirm(
      tr('providerSetup.recovered.title'),
      tr('providerSetup.recovered.body'),
      [
        { text: tr('providerSetup.recovered.later'), style: 'cancel' },
        {
          text: tr('providerSetup.recovered.showMe'),
          onPress: () => {
            setSelectedCategory(firstCategory);
            goToSection('services');
          },
        },
      ],
    );
  }, [isLoadingProvider, attentionCategories, showConfirm, goToSection]);

  // Leaving with services that exist only on this screen would lose them.
  // That's when the copy on the phone couldn't be made: with one, they're
  // back next time, so there's nothing to warn about. Covers the ← button,
  // the swipe back and Android's back alike.
  useEffect(() => {
    return navigation.addListener('beforeRemove', event => {
      if (leavingAfterPublishRef.current || unsavedServiceCount === 0 || servicesKeptRef.current) return;
      event.preventDefault();
      showConfirm(
        tr('providerSetup.unsavedServices.title'),
        tr('providerSetup.unsavedServices.body'),
        [
          { text: tr('providerSetup.unsavedServices.stay'), style: 'cancel' },
          {
            text: tr('providerSetup.unsavedServices.leave'),
            style: 'destructive',
            onPress: () => navigation.dispatch(event.data.action),
          },
        ],
      );
    });
  }, [navigation, unsavedServiceCount, showConfirm]);

  const handleActivePageChange = useCallback((index: number) => {
    setActivePage(index);
    setPagerJumping(false);
    setMountedPages(previous =>
      previous.has(index) ? previous : new Set([...previous, index]),
    );
  }, []);

  // Keep the current page aligned after rotation or split-view resizing.
  useEffect(() => {
    pagerRef.current?.scrollTo({ x: activePage * screenWidth, animated: false });
    // activePage changes already move through goToSection or a native swipe;
    // this effect exists specifically for a page-width change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenWidth]);

  // Roll-up chip tap: page to the missing field's section, then — if it has
  // a registered field to measure (see MISSING_FIELD_KEY) — scroll to it too,
  // once the page transition has had time to settle.
  const jumpToMissingField = useCallback((entry: { label: string; section: EditorSectionKey }) => {
    goToSection(entry.section);
    const fieldKey = MISSING_FIELD_KEY[entry.label];
    if (!fieldKey) return;
    setTimeout(() => handleInputFocus(fieldKey, entry.section), 450);
  }, [goToSection, handleInputFocus]);

  // Get adaptive accent color - now uses user-selected accent color
  // Once they're editing, the accent is their own made readable on the
  // editor's page and cards (chromeTheme): a black accent on a black page
  // (triple black) left Save and the picked pills invisible.
  const adaptiveAccentColor = isEditMode ? chromeTheme.accent : providerData.accentColor;
  // Recomputed only when categories actually change, not on every keystroke
  // elsewhere in this screen's single providerData state blob.
  // Which macro type a category sits under. A category with nothing recorded
  // belongs to the headline type — what every category meant before a
  // provider could declare more than one.
  const typeOfCategory = useCallback(
    (categoryName: string): string =>
      providerData.categoryServiceTypes?.[categoryName] || providerData.providerService,
    [providerData.categoryServiceTypes, providerData.providerService],
  );

  const serviceTypes = useMemo(
    () =>
      providerData.serviceCategories?.length
        ? providerData.serviceCategories
        : [providerData.providerService],
    [providerData.serviceCategories, providerData.providerService],
  );

  // Pick the business's one service type at sign-up. serviceCategories is kept
  // as a one-entry array (the column is a set) with `providerService` as its
  // only member, matching what sync_provider_service_categories enforces
  // between service_category and service_categories[1].
  const selectServiceType = useCallback((category: string) => {
    setProviderData(prev => ({ ...prev, serviceCategories: [category], providerService: category }));
  }, []);

  const selectBusinessType = useCallback((businessType: BusinessType) => {
    setProviderData(prev => ({
      ...prev,
      businessType,
      addressReleasePolicy: reconcileAddressReleasePolicy(businessType, prev.addressReleasePolicy),
    }));
  }, []);

  // Only the categories under the type currently selected in the switch —
  // this is what the pill strip renders and what drag-reorder operates on.
  const categoryNames = useMemo(
    () =>
      Object.keys(providerData.categories).filter(
        name => typeOfCategory(name) === selectedServiceType,
      ),
    [providerData.categories, typeOfCategory, selectedServiceType],
  );
  // Every category name across every type, regardless of which tab is
  // active. `categories` is one flat object keyed by name with no per-type
  // namespacing, so two types can never share a name — AddCategoryModal's
  // duplicate check has to see this, not the type-filtered categoryNames
  // above. Scoping it to categoryNames let a same-named category created
  // under a different type silently overwrite the original's services and
  // steal its type, since `{ ...prev.categories, [name]: [] }` in
  // handleAddCategory just replaces whatever already lived at that key.
  const allCategoryNames = useMemo(
    () => Object.keys(providerData.categories),
    [providerData.categories],
  );
  const serviceCount = useMemo(
    () => Object.values(providerData.categories).reduce((total, services) => total + services.length, 0),
    [providerData.categories],
  );
  // The hub's content: one entry per section, each summarising what's filled
  // in so the provider can see the whole profile at a glance and drill into
  // whichever part needs work. `required` mirrors exactly what handleSubmit
  // already refuses to save without — nothing here introduces a new validation
  // rule, it just surfaces the existing ones before Publish rather than as an
  // alert afterwards.
  const sectionSummaries = useMemo(
    (): {
      section: EditorSectionKey;
      title: string;
      rows: { label: string; value: string; required?: boolean }[];
    }[] => {
      const filled = (v: string | null | undefined) => (v ?? '').trim();
      const serviceTypeLabel =
        providerData.providerService === 'OTHER'
          ? filled(providerData.customServiceType)
          : filled(providerData.providerService);
      const summaries: {
        section: EditorSectionKey;
        title: string;
        rows: { label: string; value: string; required?: boolean }[];
      }[] = [
        {
          section: 'identity',
          title: tr('providerSetup.ui.businessIdentity'),
          rows: [
            { label: tr('providerSetup.missing.businessName'), value: filled(providerData.providerName), required: true },
            { label: tr('providerSetup.ui.serviceType'), value: serviceTypeLabel, required: true },
            { label: tr('providerSetup.missing.location'), value: filled(providerData.location), required: true },
            { label: tr('providerProfile.dashboard.strength.logo.done'), value: providerData.logo ? 'Added' : '' },
          ],
        },
        {
          section: 'about',
          title: tr('providerSetup.ui.aboutPortfolio'),
          rows: [
            { label: tr('providerSetup.ui.introduction'), value: filled(providerData.aboutText) ? 'Written' : '' },
            {
              label: tr('providerProfile.portfolio.title'),
              value: workPhotos.length > 0 ? `${workPhotos.length} photo${workPhotos.length === 1 ? '' : 's'}` : '',
            },
          ],
        },
        {
          section: 'contact',
          title: tr('providerSetup.ui.contactDetails'),
          rows: [
            { label: tr('providerSetup.preview.phone'), value: filled(providerData.phone) },
            { label: tr('providerSetup.preview.email'), value: filled(providerData.email) },
            { label: tr('providerProfile.dashboard.strength.instagram.done'), value: filled(providerData.instagram) },
            { label: tr('providerProfile.info.website'), value: filled(providerData.website) },
            { label: 'TikTok', value: filled(providerData.tiktok) },
            ...(isLinkOnly
              ? [{ label: tr('providerSetup.missing.bookingLink'), value: filled(providerData.externalBookingUrl), required: true }]
              : []),
          ],
        },
        {
          section: 'services',
          title: tr('providerSetup.ui.servicesPrices'),
          rows: [
            {
              label: tr('providerSetup.section.services.title'),
              value: serviceCount > 0 ? `${serviceCount} across ${categoryNames.length} categor${categoryNames.length === 1 ? 'y' : 'ies'}` : '',
              // Already required to go live (schedule + service + address —
              // see goLiveStatus.ts) — this just brings InfoReg's own
              // required-field flagging in line with that instead of only
              // checking business name/type/address/location.
              required: true,
            },
          ],
        },
        {
          section: 'policies',
          title: tr('providerSetup.ui.businessSetup'),
          rows: [
            // Required to publish: business_type decides which address-release
            // timings exist and, more importantly, WHO TRAVELS TO WHOM — a
            // mobile provider goes to the client, everyone else is a venue the
            // client travels to. Left unset, a provider silently inherits the
            // column's 'on_confirmation' default and starts releasing an
            // address under a type nobody chose. It was already required at
            // signup (Step 4); the claim/transfer paths bypassed that, which
            // is how live rows ended up NULL.
            { label: tr('providerSetup.missing.businessType'), value: filled(providerData.businessType) ? businessTypeLabel(providerData.businessType) : '', required: true },
            { label: tr('providerSetup.missing.fullAddress'), value: filled(providerData.fullAddress) ? 'Added (stays private)' : '', required: true },
          ],
        },
      ];
      // Services and Address Confirmation aren't pages for a link-only
      // provider, so nothing on them can be "still needed".
      return isLinkOnly
        ? summaries.filter(g => g.section !== 'services' && g.section !== 'policies')
        : summaries;
    },
    [providerData, workPhotos.length, serviceCount, categoryNames.length, isLinkOnly],
  );

  // Only genuinely-required, genuinely-empty fields — this is what the roll-up
  // above Publish warns about and what Publish would otherwise fail on. Each
  // entry keeps its owning section (straight from sectionSummaries' own
  // grouping, not a separately-maintained label→section map that could drift)
  // so the roll-up below can page to the right section before scrolling to
  // the field itself.
  const missingRequiredEntries = useMemo(
    () => sectionSummaries.flatMap(g =>
      g.rows.filter(r => r.required && !r.value).map(r => ({ label: r.label, section: g.section }))
    ),
    [sectionSummaries],
  );
  const missingRequired = useMemo(
    () => missingRequiredEntries.map(e => e.label),
    [missingRequiredEntries],
  );

  // Set membership of the above, so an individual field can flag itself inline
  // without each call site re-deriving "is this one empty" and drifting from
  // what Publish actually enforces. Keys are the row labels in
  // sectionSummaries — the same strings the roll-up prints.
  const missingRequiredSet = useMemo(() => new Set(missingRequired), [missingRequired]);

  // Display-only gating on hasAttemptedSave (see its declaration) — every
  // render site below reads these, never the raw missingRequired* above, so
  // the "still needed" highlighting can't show before a save was tried while
  // the underlying computation itself stays always-accurate.
  const visibleMissingRequired = hasAttemptedSave ? missingRequired : EMPTY_STRING_ARRAY;
  const visibleMissingRequiredEntries = hasAttemptedSave ? missingRequiredEntries : EMPTY_MISSING_ENTRIES;
  const visibleMissingRequiredSet = hasAttemptedSave ? missingRequiredSet : EMPTY_STRING_SET;

  // Settle on a real service type once the form has loaded, and keep the
  // selected category inside it — a category name valid under one type may
  // not exist under another.
  useEffect(() => {
    setSelectedServiceType(prev =>
      prev && serviceTypes.includes(prev) ? prev : serviceTypes[0] ?? '',
    );
  }, [serviceTypes]);

  useEffect(() => {
    setSelectedCategory(prev =>
      prev && categoryNames.includes(prev) ? prev : categoryNames[0] ?? '',
    );
  }, [categoryNames]);

  // Keep the draggable order in sync with the currently selected service
  // type — switching type changes categoryNames even though the underlying
  // categories object has not changed.
  useEffect(() => {
    if (draggingCategory) return;
    categoryOrderRef.current = categoryNames;
    setCategoryOrder(categoryNames);
  }, [categoryNames, draggingCategory]);

  useEffect(() => {
    if (!selectedCategory) return;
    const t = setTimeout(() => {
      const L = pillLayoutRef.current[selectedCategory];
      if (L) categoryScrollRef.current?.scrollTo({ x: Math.max(0, L.x - 20), animated: true });
    }, 50);
    return () => clearTimeout(t);
  }, [selectedCategory]);

  // Array order IS the stored order: saveProviderToSupabase writes each
  // service's place in the whole menu as its sort_order (category order
  // first, see menuPositions), and that's what drives the order
  // clients see. Rebuilt from the dragged key list rather than spliced, so the
  // result matches exactly what the drag showed.
  const handleSetServiceOrder = useCallback((categoryName: string, orderedIds: string[]) => {
    setProviderData(prev => {
      const current = prev.categories[categoryName];
      if (!current) return prev;
      const byId = new Map(current.map(svc => [String(svc.id), svc]));
      const next = orderedIds
        .map(id => byId.get(id))
        .filter((svc): svc is ServiceData => svc !== undefined);
      // Anything the drag didn't know about (added mid-gesture) keeps its
      // place at the end rather than being dropped.
      for (const svc of current) {
        if (!orderedIds.includes(String(svc.id))) next.push(svc);
      }
      return {
        ...prev,
        categories: { ...prev.categories, [categoryName]: next },
      };
    });
  }, []);

  const handleSetCategoryOrder = useCallback((order: string[]) => {
    // The visible order covers one service type only. Preserve categories
    // belonging to every other type instead of replacing the whole record.
    setProviderData(prev => ({
      ...prev,
      categories: reorderCategoriesWithinType(prev.categories, order),
    }));
  }, []);

  // Drag-to-reorder for the services inside the selected category. Keyed by
  // service id as a string, since that's what survives a reorder — an index
  // key would follow the slot rather than the service.
  const selectedCategoryServices = providerData.categories[selectedCategory];
  const serviceDragKeys = useMemo(
    () => (selectedCategoryServices ?? []).map(svc => String(svc.id)),
    [selectedCategoryServices],
  );
  const serviceDragOnReorder = useCallback(
    (orderedIds: string[]) => handleSetServiceOrder(selectedCategory, orderedIds),
    [handleSetServiceOrder, selectedCategory],
  );
  const serviceDrag = useVerticalDragReorder({
    keys: serviceDragKeys,
    onReorder: serviceDragOnReorder,
  });

  // Follow the finger and open a slot as its centre crosses another pill.
  const applyDragPosition = useCallback((name: string, dx: number) => {
    dragLatestDxRef.current = dx;
    const currentSlotX = pillLayoutRef.current[name]?.x ?? dragGrantXRef.current;
    dragX.setValue(dragGrantXRef.current - currentSlotX + dx);
    const draggedWidth = dragBaselineRef.current[name]?.width ?? 80;
    const draggedLeft = dragGrantXRef.current + dx;
    const referenceX = draggedLeft + draggedWidth / 2;
    const others = dragOrderBaselineRef.current.filter(n => n !== name);
    let target = others.length;
    for (let i = 0; i < others.length; i++) {
      const otherName = others[i];
      const L = otherName ? dragBaselineRef.current[otherName] : undefined;
      if (!L) continue;
      if (referenceX < L.x + L.width / 2) { target = i; break; }
    }
    if (target !== dragTargetRef.current) {
      const next = [...others];
      next.splice(target, 0, name);
      dragTargetRef.current = target;
      categoryOrderRef.current = next;
      setCategoryOrder(next);
      Haptics.selectionAsync().catch(() => {});
    }
  }, [dragX]);

  // Immediate handle drag: no press delay, auto-scroll, scale, dimming or
  // animated slot choreography. Release commits the remembered target slot.
  const getCategoryDragResponder = useCallback((name: string) => {
    const cached = categoryDragRespondersRef.current[name];
    if (cached) return cached;

    const responder = PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        dragBaselineRef.current = { ...pillLayoutRef.current };
        dragOrderBaselineRef.current = [...categoryOrderRef.current];
        dragGrantXRef.current = dragBaselineRef.current[name]?.x ?? 0;
        dragTargetRef.current = Math.max(0, categoryOrderRef.current.indexOf(name));
        dragLatestDxRef.current = 0;
        dragX.setValue(0);
        setDraggingCategory(name);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
      },
      onPanResponderMove: (_evt, gesture) => {
        applyDragPosition(name, gesture.dx);
      },
      onPanResponderRelease: () => {
        const finalOrder = dragOrderBaselineRef.current.filter(item => item !== name);
        finalOrder.splice(dragTargetRef.current, 0, name);
        categoryOrderRef.current = finalOrder;
        setCategoryOrder(finalOrder);
        handleSetCategoryOrder(finalOrder);
        setDraggingCategory(null);
        dragX.setValue(0);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      },
      onPanResponderTerminate: () => {
        categoryOrderRef.current = [...dragOrderBaselineRef.current];
        setCategoryOrder([...dragOrderBaselineRef.current]);
        setDraggingCategory(null);
        dragX.setValue(0);
      },
    });
    categoryDragRespondersRef.current[name] = responder;
    return responder;
  }, [dragX, handleSetCategoryOrder, applyDragPosition]);


  if (isLoadingProvider) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color={chromeTheme.accent} />
      </View>
    );
  }

  // Couldn't determine whether this account already has a published profile
  // (network/DB error, no local cache to fall back to) — must not fall
  // through to the normal form, which would render an existing provider's
  // locked Business Name/Service Type fields as freely editable.
  if (loadError) {
    return (
      <View style={styles.loading}>
        <Ionicons name="cloud-offline-outline" size={32} color={chromeTheme.sub} style={{ marginBottom: 12 }} />
        <Text style={{ fontFamily: 'BakbakOne-Regular', fontSize: 16, color: chromeTheme.text, textAlign: 'center', marginBottom: 8 }}>
          {tr('providerProfile.home.loadFailed')}
        </Text>
        <Text style={{ fontSize: 13, color: chromeTheme.sub, textAlign: 'center', marginBottom: 20, maxWidth: 260 }}>
          {tr('providerSetup.loadFailedBody')}
        </Text>
        <TouchableOpacity
          onPress={() => { tapSelect(); retryLoadProvider(); }}
          style={{ backgroundColor: chromeTheme.accent, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 22 }}
          activeOpacity={0.8}
        >
          <Text style={{ fontFamily: 'BakbakOne-Regular', fontSize: 14, color: chromeTheme.onAccent }}>{tr('common.retry')}</Text>
        </TouchableOpacity>
      </View>
    );
  }

  // The closing note and the CERVICED terms row — the last thing before
  // Publish. It ends whichever page is last: Address for a CERVICED provider,
  // Contact for a link-only one (who has no Services or Address pages).
  const documentEnd = (
    <View style={styles.docEnd}>
      <Text style={styles.docEndMark}>{tr('providerSetup.docEnd')}</Text>
      <Text style={styles.reviewFootnote}>
        {tr('providerSetup.docEndNote')}
      </Text>

      {/* alignSelf:'stretch' is load-bearing. docEnd is
          alignItems:'center', so without it this box sizes to its
          content — and termsRowText's flex:1 inside an
          unconstrained row collapses the label to zero width. The
          checkbox rendered, the words didn't. */}
      <View style={[styles.termsBox, { marginTop: 16, alignSelf: 'stretch' }]}>
        <TouchableOpacity
          style={styles.termsRow}
          activeOpacity={0.75}
          onPress={() => { tapSelect(); setTermsAccepted(prev => !prev); }}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: termsAccepted }}
        >
          <View
            style={[
              styles.termsCheckbox,
              termsAccepted && { backgroundColor: adaptiveAccentColor, borderColor: adaptiveAccentColor },
            ]}
          >
            {termsAccepted && <Ionicons name="checkmark" size={13} color={isDarkColor(adaptiveAccentColor) ? '#FFFFFF' : '#1B2740'} />}
          </View>
          <Text style={styles.termsRowText}>
            I agree to the{' '}
            {/* Its own onPress so tapping the words opens the terms
                instead of toggling the box underneath. */}
            <Text
              style={[styles.termsRowLink, { color: adaptiveAccentColor }]}
              onPress={() => { tapSelect(); openLegalPage('provider-terms'); }}
            >
              CERVICED Terms & Conditions
            </Text>
            {providerData.termsAcceptedAt
              ? ` — agreed ${formatLongDate(providerData.termsAcceptedAt)}`
              : ''}
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <InfoRegChromeContext.Provider value={chromeTheme}>
    <SafeAreaProvider>
    <WindowControlsInsetProvider>
      {/* Plain painted View instead of <ThemedBackground> — that component
          reads the app's shared ThemeContext directly, so it would follow
          the APP's dark/light mode, not this screen's own chrome theme
          (app-default during signup, the provider's chosen theme once
          they're editing an existing profile — see chromeTheme above). */}
      <View style={{ flex: 1, backgroundColor: chromeTheme.bg }}>
        {/* No hero-gradient wash here, unlike the Preview modal and the real
            ProviderProfileScreen. `hasCustomGradient` is true for almost
            every provider — BrandingScreen writes a `gradient` column for
            every preset, not just ones with a genuine two-tone blend (see
            BrandingScreen.tsx ~161) — so this used to paint the provider's
            hero colour full-screen at 0.85 opacity behind the whole form.
            For dark hero colours (the Black preset's `#000000`, Burgundy &
            Blue's `#6B2737`) that read as the entire registration form
            having turned solid black/burgundy. The form's content sheet is
            documented to ALWAYS stay the flat beige regardless of theme
            (providerThemes.ts SHEET_BG comment) — chromeTheme.bg above
            already provides that; the branding preview lives only in the
            Preview modal. */}

        <FocusAwareStatusBar barStyle={statusBarStyle} />

        {/* Transfer Data Modal */}
        <TransferDataModal
          visible={showTransferModal}
          onClose={() => setShowTransferModal(false)}
          onTransfer={handleTransferData}
          onSkip={() => setShowTransferModal(false)}
        />

        {/* Add Category Modal */}
        <AddCategoryModal
          visible={showCategoryModal}
          onClose={() => setShowCategoryModal(false)}
          onAdd={handleAddCategory}
          existing={allCategoryNames}
          // Catered to whichever type tab is actually open, not always the
          // headline — a provider on their Hair tab adding a category should
          // see Hair subcategory suggestions, not Makeup ones just because
          // Makeup happens to be first/headline. Falls back to the headline
          // only for the moment before selectedServiceType has settled.
          businessKind={selectedServiceType || providerData.providerService}
          accentColor={adaptiveAccentColor}
        />

        {/* Service Template Picker — shown first when adding a service */}
        <ServiceTemplatePicker
          visible={showTemplatePicker}
          categoryName={currentCategory}
          fallbackKind={selectedServiceType || providerData.providerService}
          accentColor={adaptiveAccentColor}
          onClose={() => setShowTemplatePicker(false)}
          onPick={(template) => {
            setShowTemplatePicker(false);
            setIsEditingService(false);
            // A new service starts with every add-on whose rule already
            // covers its category ("All Lashes", "Every service").
            setEditingService({
              ...createServiceDraft(template),
              addOnKeys: defaultAddOnKeysForCategory(providerData.addOnLibrary ?? [], currentCategory),
            });
            setShowServiceModal(true);
          }}
        />

        {/* Add/Edit Service Modal */}
        <ServiceModal
          visible={showServiceModal}
          providerId={providerDbId}
          onClose={() => {
            setShowServiceModal(false);
            setEditingService(null);
          }}
          onSave={handleSaveService}
          addOnLibrary={providerData.addOnLibrary}
          service={editingService}
          categoryName={currentCategory}
          isEditing={isEditingService}
          fallbackKind={selectedServiceType || providerData.providerService}
          accentColor={adaptiveAccentColor}
          // Same tip as My Profile's service editor. Edit mode only: during
          // first registration there are no bookings to send packs with yet,
          // and link-only providers don't take CERVICED bookings at all.
          // Pushed on top, so this screen and its unpublished edits stay put.
          // Edit mode runs as EditProfile on the provider stacks, which all
          // register InfoPacks and ProviderIntakeForm; this screen's props are
          // typed by the client Profile stack, hence the narrow cast.
          {...(isEditMode && !isLinkOnly
            ? {
                onOpenPackOrForm: (kind: PackFormKind) =>
                  (navigation as unknown as NativeStackNavigationProp<ProviderServicesStackParamList>)
                    .navigate(kind === 'packs' ? 'InfoPacks' : 'ProviderIntakeForm'),
              }
            : {})}
        />

        {/* Add-on editor — opened from "Your add-ons" on the services page */}
        <AddOnEditorModal
          visible={showAddOnEditor}
          item={editingAddOn}
          categories={providerData.categories}
          palette={chromeTheme}
          onClose={closeAddOnEditor}
          onSave={handleSaveAddOn}
          onDelete={handleDeleteAddOn}
        />

        {/* Edit Category Modal */}
        <EditCategoryModal
          visible={showEditCategoryModal}
          onClose={() => {
            setShowEditCategoryModal(false);
            setEditingCategory('');
          }}
          onSave={handleRenameCategory}
          categoryName={editingCategory}
          categoryDescription={providerData.categoryDescriptions?.[editingCategory] ?? ''}
        />

        {/* Preview Modal */}
        <PreviewModal
          visible={showPreviewModal}
          onClose={() => setShowPreviewModal(false)}
          providerData={providerData}
          accentColor={adaptiveAccentColor}
          portfolio={workPhotos}
          topOnlyPhotos={topOnlyPhotos}
          venuePhotos={venuePhotos}
          isLinkOnly={isLinkOnly}
          specialities={previewSpecialities}
        />

        {/* No `edges` prop: under fullScreenModal the nested provider this sits
            inside under-reports both insets (see topInset above), so relying on
            edges={['top','bottom']} silently produced no padding at all. Top is
            applied manually from the root provider's inset; bottom is handled
            by each pinned bar's own paddingBottom. */}
        <SafeAreaView style={styles.safeArea} edges={[]}>
          {/* Header. One static title and one Back that always leaves the
              screen — with the hub/editor split gone there is no intermediate
              view left to back out to. Preview stays available throughout.
              Saving lives only on the pinned Publish button, so there's still
              exactly one save path. */}
          <View style={[styles.header, { paddingTop: topInset + 6 }]}>
            <TouchableOpacity
              style={styles.backButton}
              activeOpacity={0.5}
              onPress={() => {
                tapLight();
                navigation.goBack();
              }}
            >
              <Text style={styles.backButtonText}>←</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {isEditMode ? tr('providerSetup.header.edit') : tr('providerProfile.myProfile.empty.title')}
            </Text>
            <View style={styles.headerActions}>
              <TouchableOpacity
                style={styles.headerIconButton}
                onPress={() => { tapSelect(); setShowPreviewModal(true); }}
              >
                <Ionicons name="eye-outline" size={20} color={chromeText} />
              </TouchableOpacity>
            </View>
          </View>

          {claimError && (
            <View style={styles.claimBanner}>
              <Text style={[styles.claimBannerText, { flex: 1 }]}>{claimError}</Text>
              <TouchableOpacity onPress={() => { tapSelect(); setClaimError(null); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={16} color="#7A4B00" />
              </TouchableOpacity>
            </View>
          )}

          {claim && !claimDismissed && (
            <View style={styles.claimBanner}>
              <View style={{ flex: 1 }}>
                {claim.status === 'pending' ? (
                  <>
                    <Text style={styles.claimBannerTitle}>{tr('providerSetup.ui.claimConfirm', { handle: displayHandle(claim.instagramHandle) })}</Text>
                    <Text style={styles.claimBannerText}>{tr('providerSetup.ui.addThisCodeToYourInstagram')}</Text>
                    <Text style={styles.claimBannerCode} selectable>{claim.bioCode}</Text>
                    <Text style={styles.claimBannerText}>
                      {tr('providerSetup.ui.weLlCheckItAndLink')}
                    </Text>
                  </>
                ) : claim.status === 'approved' ? (
                  <>
                    <Text style={styles.claimBannerTitle}>{tr('providerSetup.ui.claimApproved', { handle: displayHandle(claim.instagramHandle) })}</Text>
                    <Text style={styles.claimBannerText}>
                      {tr('providerSetup.ui.claimApprovedBody', { code: claim.bioCode })}
                    </Text>
                  </>
                ) : (
                  <>
                    <Text style={styles.claimBannerTitle}>{tr('providerSetup.ui.claimRejected', { handle: displayHandle(claim.instagramHandle) })}</Text>
                    <Text style={styles.claimBannerText}>
                      {tr('providerSetup.ui.soTheListingHasnTBeen')}
                    </Text>
                  </>
                )}
              </View>
              <TouchableOpacity onPress={() => { tapSelect(); setClaimDismissed(true); }} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={16} color="#7A4B00" />
              </TouchableOpacity>
            </View>
          )}

          <InfoRegPager
            ref={pagerRef}
            sections={isLinkOnly ? LINK_ONLY_EDITOR_SECTIONS : EDITOR_SECTIONS}
            activeIndex={activePage}
            initialIndex={initialPage}
            pageWidth={screenWidth}
            scrollEnabled={!draggingCategory && !serviceDrag.draggingKey}
            colors={{
              background: chromeTheme.bg,
              border: chromeTheme.border,
              accent: adaptiveAccentColor,
              mutedText: chromeTheme.sub,
              onAccent: chrome.onAccent,
            }}
            onActiveIndexChange={handleActivePageChange}
            attentionKeys={attentionCategories.length ? ATTENTION_SERVICES : NO_ATTENTION}
            onSectionPress={(key) => {
              tapSelect();
              goToSection(key);
            }}
          >
            {/* ── 01 · Identity ── First page of the pager. Oversized
                numeral + typographic break carries the section's own
                structure; the pill row above is the only navigation chrome
                around it. Required-field warnings live inline at the
                offending field, with a roll-up next to Publish. */}
            <View style={{ width: screenWidth }}>
              <FreezeWhenFar frozen={!pagerJumping && Math.abs(activePage - 0) > 1}>
              {mountedPages.has(0) && (
              <ScrollView
                ref={registerSectionScroll('identity')}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets={true}
              >
              <View ref={registerSectionContent('identity')} collapsable={false}>
            <View
              style={styles.docSection}
            >
              <Text style={[styles.docNum, { color: adaptiveAccentColor }]}>01</Text>
              <Text style={styles.docHeading}>{tr('providerSetup.section.identity.title')}</Text>
              <Text style={styles.docSub}>{tr('providerSetup.section.identity.sub')}</Text>

            {/* Plain circular avatar picker — no card chrome around it. The
                standard avatar treatment (circle + corner camera badge) reads
                as tappable on its own. Once there's a logo, the circle is the
                first page of a swipe: the next two pages are the same logo in
                the small and large Home cards, at their real sizes, so the
                provider sees each crop in place rather than in a list below.
                Tapping any page opens the framer for that shape; the circle's
                framer can also swap the photo. */}
              <View style={styles.logoSection}>
                {providerData.logo ? (
                  <>
                    <View
                      style={styles.logoPager}
                      onLayout={e => setLogoPagerWidth(e.nativeEvent.layout.width)}
                    >
                      {logoPagerWidth > 0 && (
                        <ScrollView
                          horizontal
                          pagingEnabled
                          showsHorizontalScrollIndicator={false}
                          onMomentumScrollEnd={e =>
                            setLogoPage(Math.round(e.nativeEvent.contentOffset.x / logoPagerWidth))
                          }
                        >
                          <View style={[styles.logoPage, { width: logoPagerWidth }]}>
                            <TouchableOpacity
                              style={styles.logoContainer}
                              onPress={() => { tapSelect(); handleFrameLogo('circle'); }}
                              activeOpacity={0.8}
                              accessibilityRole="button"
                              accessibilityLabel={tr('providerSetup.logo.adjustA11y')}
                              accessibilityHint={tr('providerSetup.logo.swipeHint')}
                            >
                              <LogoCircle uri={providerData.logo} framing={providerData.logoFraming} style={styles.providerLogo} />
                              {/* Badge sits on the 45° diagonal of the circle rather than a
                                  square's corner, so it hugs the edge instead of floating
                                  off it — offset = r - (r/√2) - badgeR, rounded. */}
                              <View style={styles.logoEditBadge}>
                                <Ionicons name="camera" size={14} color={chrome.onAccent} />
                              </View>
                            </TouchableOpacity>
                          </View>
                          <View style={[styles.logoPage, { width: logoPagerWidth }]}>
                            <TouchableOpacity
                              style={styles.logoHomeSmallCard}
                              onPress={() => { tapSelect(); handleFrameLogo('small'); }}
                              activeOpacity={0.8}
                              accessibilityRole="button"
                              accessibilityLabel={tr('providerSetup.ui.yourLogoOnASmallHome')}
                            >
                              <FramedLogo uri={providerData.logo} framing={providerData.logoFraming} slot="small" style={{ borderRadius: LOGO_CARD_SIZES.small.radius }} />
                            </TouchableOpacity>
                          </View>
                          <View style={[styles.logoPage, { width: logoPagerWidth }]}>
                            <TouchableOpacity
                              style={styles.logoHomeLargeCard}
                              onPress={() => { tapSelect(); handleFrameLogo('large'); }}
                              activeOpacity={0.8}
                              accessibilityRole="button"
                              accessibilityLabel={tr('providerSetup.ui.yourLogoOnALargeHome')}
                            >
                              <FramedLogo uri={providerData.logo} framing={providerData.logoFraming} slot="large" style={{ borderRadius: LOGO_CARD_SIZES.large.radius }} />
                            </TouchableOpacity>
                          </View>
                        </ScrollView>
                      )}
                    </View>
                    <View style={styles.logoDots} importantForAccessibility="no-hide-descendants">
                      {LOGO_PAGE_CAPTIONS.map((caption, i) => (
                        <View key={caption} style={[styles.logoDot, i === logoPage && styles.logoDotActive]} />
                      ))}
                    </View>
                    <Text style={styles.logoCaption}>{LOGO_PAGE_CAPTIONS[logoPage]}</Text>
                  </>
                ) : (
                  <>
                    <TouchableOpacity
                      style={styles.logoContainer}
                      onPress={() => { tapSelect(); handleSelectLogo(); }}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={tr('providerSetup.logo.addA11y')}
                    >
                      <View style={styles.logoPlaceholder}>
                        <Ionicons name="camera-outline" size={30} color={adaptiveAccentColor} />
                      </View>
                      <View style={styles.logoEditBadge}>
                        <Ionicons name="camera" size={14} color={chrome.onAccent} />
                      </View>
                    </TouchableOpacity>
                    <Text style={styles.logoCaption}>{tr('providerSetup.logo.add')}</Text>
                  </>
                )}
              </View>
              <LogoCardFramer
                slot={framingSlot}
                uri={providerData.logo}
                imageRatio={logoImageRatio}
                initial={framingSlot ? providerData.logoFraming?.[framingSlot] : undefined}
                onDone={handleLogoFramed}
                onCancel={() => setFramingSlot(null)}
                onReplace={framingSlot === 'circle' ? () => { tapSelect(); handleSelectLogo(); } : undefined}
                palette={{
                  bg: chrome.surf(0.98),
                  card: chrome.surf(0.35),
                  text: chrome.fg(0.92),
                  sub: chrome.fg(0.55),
                  accent: adaptiveAccentColor,
                  onAccent: chrome.onAccent,
                }}
              />

            {/* Business Name */}
              <View
                style={styles.inputGroup}
                ref={registerField('businessName')}
              >
                <RequiredLabel required missing={visibleMissingRequiredSet.has('Business name')} styles={styles}>{tr('providerProfile.account.businessName')}</RequiredLabel>
                {isEditMode ? (
                  <>
                    <View style={[styles.serviceCategoryChip, styles.serviceCategoryChipSelected, { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }]}>
                      <Ionicons name="lock-closed" size={11} color={chrome.fg(0.5)} />
                      <Text style={[styles.serviceCategoryText, styles.serviceCategoryTextSelected]}>
                        {providerData.providerName || 'Not set'}
                      </Text>
                    </View>
                    <Text style={styles.inputHint}>
                      {tr('providerSetup.identity.businessNameHint')}
                    </Text>
                  </>
                ) : (
                  <View style={[styles.inputBlur, styles.profileInputBox]}>
                    <TextInput
                      style={styles.textInput}
                      value={providerData.providerName}
                      onChangeText={providerName => setProviderData(prev => ({ ...prev, providerName }))}
                      placeholder={tr('providerSetup.missing.businessName')}
                      placeholderTextColor={chrome.fg(0.45)}
                    />
                  </View>
                )}
              </View>

              {/* Service Category — free to pick at sign-up, and locked here
                  once the profile exists, for the same reason display_name is:
                  everything else (subcategory suggestions, tag pools,
                  templates) is scoped off this choice. It is no longer
                  unchangeable, though — Business Profile → Business Details →
                  Business Info is its one ongoing editor, under a 90-day
                  cooldown and an explicit warning about the cascade. Keep this
                  read-only: saveProviderToSupabase's UPDATE path deliberately
                  no longer sends the column, so a pick made here would not
                  save. */}
              <View style={styles.inputGroup}>
                <RequiredLabel required missing={visibleMissingRequiredSet.has('Service type')} styles={styles}>{tr('providerProfile.info.serviceType.title')}</RequiredLabel>
                {isEditMode ? (
                  <>
                    {/* Every type they ticked at sign-up, each locked. One
                        chip for a single-type provider — identical to how
                        this has always looked for them. */}
                    <View style={styles.lockedServiceTypeRow}>
                      {serviceTypes.map(serviceType => (
                        <View
                          key={serviceType}
                          style={[styles.serviceCategoryChip, styles.serviceCategoryChipSelected, { flexDirection: 'row', alignItems: 'center', gap: 6 }]}
                        >
                          <Ionicons name="lock-closed" size={11} color={chrome.fg(0.5)} />
                          <Text style={[styles.serviceCategoryText, styles.serviceCategoryTextSelected]}>
                            {serviceTypeLabelFor(serviceType)}
                          </Text>
                        </View>
                      ))}
                    </View>
                    <Text style={styles.inputHint}>
                      {serviceTypes.length > 1
                        ? tr('providerSetup.ui.changeYourServiceTypesInBusiness')
                        : tr('providerSetup.ui.changeYourServiceTypeInBusiness')}
                    </Text>
                  </>
                ) : (
                  <View style={styles.serviceCategoryGrid}>
                    {SERVICE_TYPE_OPTS.map(({ value, label }) => {
                      const selected = providerData.providerService === value;
                      return (
                        <TouchableOpacity
                          key={value}
                          activeOpacity={0.75}
                          style={[
                            styles.serviceCategoryChip,
                            selected && styles.serviceCategoryChipSelected,
                          ]}
                          onPress={() => { tapSelect(); selectServiceType(value); }}
                        >
                          <Text
                            style={[
                              styles.serviceCategoryText,
                              selected && styles.serviceCategoryTextSelected,
                            ]}
                          >
                            {label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* Link-only providers have no Address Confirmation page, so
                  first-time setup chooses business type here. */}
              {isLinkOnly && (
                <View style={styles.inputGroup}>
                  <RequiredLabel styles={styles}>{tr('providerProfile.info.businessType.title')}</RequiredLabel>
                  {isEditMode ? (
                    <View style={[styles.serviceCategoryChip, styles.serviceCategoryChipSelected, { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }]}>
                      <Ionicons name="lock-closed" size={11} color={chrome.fg(0.5)} />
                      <Text style={[styles.serviceCategoryText, styles.serviceCategoryTextSelected]}>
                        {providerData.businessType ? businessTypeLabel(providerData.businessType) : tr('providerProfile.opt.notSet')}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.serviceCategoryGrid}>
                      {BUSINESS_TYPE_OPTS.map(({ value, label }) => (
                        <TouchableOpacity
                          key={value}
                          activeOpacity={0.75}
                          style={[styles.serviceCategoryChip, providerData.businessType === value && styles.serviceCategoryChipSelected]}
                          onPress={() => { tapSelect(); selectBusinessType(value); }}
                        >
                          <Text style={[styles.serviceCategoryText, providerData.businessType === value && styles.serviceCategoryTextSelected]}>{label}</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                  <Text style={styles.inputHint}>
                    {isEditMode
                      ? tr('providerSetup.identity.businessTypeHint')
                      : tr('providerProfile.info.businessType.subLinkOnly')}
                  </Text>
                </View>
              )}

              {/* Location */}
              <View
                style={styles.inputGroup}
                ref={registerField('location')}
              >
                <RequiredLabel required missing={visibleMissingRequiredSet.has("Where you're based")} styles={styles}>{tr('providerSetup.missing.location')}</RequiredLabel>
                {/* providerData.location → geocoded and saved as location_text:
                    the single place the business is based. Drives the Distance
                    filter/sort, free-text search matching, and the location
                    line on provider cards.

                    It is also what the client Search "City" filter goes by:
                    src/utils/providerCity.ts reads "Shoreditch, London" (or a
                    bare "Shoreditch") up to London. A mobile provider's other
                    places live in "Areas you cover", which is edited in
                    Business Details → About You (providers.service_locations),
                    not here.

                    Same stepped city → region → area picker the client uses for
                    "Your area" (AreaPicker) — "Other city…" / "Other…" fall back
                    to free text for anywhere we lack area data. Either way it
                    writes the same plain string to `providerData.location`. */}
                <AreaPicker
                  value={providerData.location}
                  onChange={(location) =>
                    setProviderData(prev => ({ ...prev, location }))
                  }
                  accentColor={adaptiveAccentColor}
                  subtitle={tr('providerSetup.identity.locationHint')}
                />
              </View>

              {/* Jump-to-next affordance at the foot of the section, once
                  there's nothing left to fill in above it — not a "confirm
                  this section" gate, just a shortcut past the horizontal
                  swipe for a reader who'd rather tap. */}
              <TouchableOpacity
                style={styles.docNextButton}
                onPress={() => {
                  tapSelect();
                  goToSection('about');
                }}
                activeOpacity={0.55}
              >
                <Text style={[styles.docNextButtonText, { color: chromeText }]}>{tr('providerSetup.next.about')}</Text>
                <Ionicons name="arrow-forward" size={13} color={adaptiveAccentColor} />
              </TouchableOpacity>

            </View>
              </View>
              </ScrollView>
              )}
              </FreezeWhenFar>
            </View>

            {/* ── 02 · About & Portfolio ── */}
            <View style={{ width: screenWidth }}>
              <FreezeWhenFar frozen={!pagerJumping && Math.abs(activePage - 1) > 1}>
              {mountedPages.has(1) && (
              <ScrollView
                ref={registerSectionScroll('about')}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets={true}
              >
              <View ref={registerSectionContent('about')} collapsable={false}>
            <View
              style={styles.docSection}
            >
              <Text style={[styles.docNum, { color: adaptiveAccentColor }]}>02</Text>
              <Text style={styles.docHeading}>{tr('providerSetup.section.about.title')}</Text>
              <Text style={styles.docSub}>{tr('providerSetup.section.about.sub')}</Text>

              {/* The only editor of years of experience once a profile exists.
                  Sign-up asks too and stages its answer on the user row, which
                  prefills this. */}
              <View
                style={styles.inputGroup}
                ref={registerField('yearsExperience')}
              >
                <Text style={styles.inputLabel}>{tr('providerSetup.ui.yearsOfExperience')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.yearsExperience}
                    onChangeText={(text) =>
                      setProviderData(prev => ({ ...prev, yearsExperience: text.replace(/[^0-9]/g, '') }))
                    }
                    placeholder="e.g. 5"
                    placeholderTextColor={chrome.fg(0.4)}
                    keyboardType="number-pad"
                    onFocus={() => handleInputFocus('yearsExperience', 'about')}
                  />
                </View>
                <Text style={styles.inputHint}>{tr('providerSetup.ui.shownOnYourPublicProfileOptional')}</Text>
              </View>

            {/* About Section */}
              <View
                style={styles.inputGroup}
                ref={registerField('about')}
              >
                <Text style={styles.inputLabel}>{tr('providerSetup.ui.aboutYourBusiness')}</Text>
                <Text style={styles.inputHint}>{tr('providerSetup.ui.aShortSummaryClientsReadFirst')}</Text>
                <View style={[styles.inputBlurMultiline, styles.profileInputBox]}>
                  {/* Opens the keyboard on a real tap only, not when a scroll
                      down the page happens to start on top of it. */}
                  <TapToEditTextInput
                    style={[styles.textInput, styles.textInputMultiline]}
                    value={providerData.aboutText}
                    onChangeText={(text) =>
                      setProviderData({ ...providerData, aboutText: text })
                    }
                    placeholder={tr('providerSetup.ui.whoYouAreWhatYouRe')}
                    placeholderTextColor={chrome.fg(0.4)}
                    multiline
                    numberOfLines={6}
                    textAlignVertical="top"
                    onFocus={() => handleInputFocus('about', 'about')}
                  />
                </View>
              </View>

              {/* The release day. Edited here AND in Scheduling &
                  Availability: both write automation_settings.scheduleReleaseDay
                  (merged in on save), which drives the booking limit
                  (utils/bookingHorizon, provider_last_bookable_date), the
                  profile pill and the release message. The save only writes
                  it when it was changed here (releaseDayEditedRef), and the
                  value is re-read on focus, so the two screens stay in step.
                  The row IS the picker: tap, choose a day, or "No release
                  day" there. */}
              <View
                style={styles.inputGroup}
                ref={registerField('scheduleReleaseDay')}
              >
                <View style={styles.toggleInfo}>
                  <Text style={styles.toggleLabel}>{tr('providerSetup.ui.monthlyReleaseDay')}</Text>
                  <Text style={styles.toggleHint}>{RELEASE_DAY_EXPLAINER} {tr('providerSetup.ui.leaveItUnsetToLetClients')}</Text>
                </View>
                <TouchableOpacity
                  style={styles.releaseDayBtn}
                  onPress={() => { tapSelect(); setReleaseDayPickerVisible(true); }}
                  activeOpacity={0.7}
                >
                  <Text style={styles.releaseDayBtnText}>
                    {providerData.scheduleReleaseDay != null
                      ? `Day ${providerData.scheduleReleaseDay} of every month at ${releaseTimeLabel(providerData.scheduleReleaseTime)}`
                      : tr('providerSetup.about.chooseDay')}
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color={chrome.fg(0.5)} />
                </TouchableOpacity>
              </View>

            {/* Portfolio — client work gallery shown on your public profile */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>{tr('providerProfile.portfolio.title')}</Text>
                <Text style={styles.sectionSubtitle}>
                  {tr('providerSetup.about.portfolioHint')}
                </Text>

                {portfolioLoading ? (
                  <View style={styles.portfolioLoadingRow}>
                    <ActivityIndicator color="#AF9197" />
                  </View>
                ) : (
                  <View style={styles.portfolioGrid}>
                    {workPhotos.map(item => (
                      <View key={item.id} style={styles.portfolioThumbWrap}>
                        <Image source={{ uri: item.image_url }} style={styles.portfolioThumb} fadeDuration={0} />
                        <TouchableOpacity
                          style={styles.portfolioRemoveBtn}
                          onPress={() => { tapWarn(); handleRemovePortfolioItem(item); }}
                          activeOpacity={0.8}
                        >
                          <Text style={styles.portfolioRemoveText}>✕</Text>
                        </TouchableOpacity>
                      </View>
                    ))}

                    <TouchableOpacity
                      style={styles.portfolioAddTile}
                      onPress={() => { tapMedium(); handleAddPortfolioImages(); }}
                      activeOpacity={0.8}
                      disabled={portfolioUploading || !providerDbId}
                    >
                      {portfolioUploading ? (
                        <ActivityIndicator color="#000" />
                      ) : (
                        <>
                          <Text style={styles.portfolioAddPlus}>+</Text>
                          <Text style={styles.portfolioAddText}>{tr('providerSetup.about.addPhotos')}</Text>
                        </>
                      )}
                    </TouchableOpacity>
                  </View>
                )}

                {!providerDbId && !portfolioLoading && (
                  <Text style={styles.inputHint}>{tr('providerSetup.about.saveFirst')}</Text>
                )}
              </View>

              <TouchableOpacity
                style={styles.docNextButton}
                onPress={() => {
                  tapSelect();
                  goToSection('contact');
                }}
                activeOpacity={0.55}
              >
                <Text style={[styles.docNextButtonText, { color: chromeText }]}>{tr('providerSetup.next.contact')}</Text>
                <Ionicons name="arrow-forward" size={13} color={adaptiveAccentColor} />
              </TouchableOpacity>

            </View>
              </View>
              </ScrollView>
              )}
              </FreezeWhenFar>
            </View>

            {/* ── 03 · Contact ── */}
            <View style={{ width: screenWidth }}>
              <FreezeWhenFar frozen={!pagerJumping && Math.abs(activePage - 2) > 1}>
              {mountedPages.has(2) && (
              <ScrollView
                ref={registerSectionScroll('contact')}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets={true}
              >
              <View ref={registerSectionContent('contact')} collapsable={false}>
            <View
              style={styles.docSection}
            >
              <Text style={[styles.docNum, { color: adaptiveAccentColor }]}>03</Text>
              <Text style={styles.docHeading}>{tr('providerSetup.section.contact.title')}</Text>
              <Text style={styles.docSub}>{tr('providerSetup.section.contact.sub')}</Text>

            {/* Contact Information — the PUBLIC audience. Anything filled in
                here is published: it's what the Get In Touch button on your
                profile offers to anyone browsing, booked or not. The separate
                Business Profile → Communications toggles govern the other
                audience (clients who already hold an appointment, via Booking
                Details → Contact) and do not hide anything from this list. */}
              <Text style={styles.sectionSubtitle}>
                {tr('providerSetup.contact.publicNote')}
              </Text>

              <View
                style={styles.inputGroup}
                ref={registerField('phone')}
              >
                <Text style={styles.inputLabel}>{tr('providerSetup.contact.phone')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.phone}
                    onChangeText={(text) => setProviderData({ ...providerData, phone: text })}
                    placeholder="+44 7XXX XXXXXX"
                    placeholderTextColor={chrome.fg(0.4)}
                    keyboardType="phone-pad"
                    onFocus={() => handleInputFocus('phone', 'contact')}
                  />
                </View>
              </View>

              {/* providers.whatsapp_number — the PUBLIC number. Communications
                  has its own booked-client values (provider_booked_contact);
                  a blank one there falls back to this, so filling it here
                  also reaches booked clients until they're given a separate
                  number. */}
              <View
                style={styles.inputGroup}
                ref={registerField('whatsapp')}
              >
                <Text style={styles.inputLabel}>{tr('providerSetup.contact.whatsapp')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.whatsapp}
                    onChangeText={(text) => setProviderData({ ...providerData, whatsapp: text })}
                    placeholder="+44 7XXX XXXXXX"
                    placeholderTextColor={chrome.fg(0.4)}
                    keyboardType="phone-pad"
                    onFocus={() => handleInputFocus('whatsapp', 'contact')}
                  />
                </View>
              </View>

              <View
                style={styles.inputGroup}
                ref={registerField('contactEmail')}
              >
                <Text style={styles.inputLabel}>{tr('providerProfile.info.enquiryEmail')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.email}
                    onChangeText={(text) => setProviderData({ ...providerData, email: text })}
                    placeholder="bookings@yourbusiness.com"
                    placeholderTextColor={chrome.fg(0.4)}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => handleInputFocus('contactEmail', 'contact')}
                  />
                </View>
              </View>

              <View
                style={styles.inputGroup}
                ref={registerField('instagram')}
              >
                <Text style={styles.inputLabel}>{tr('providerProfile.info.instagram')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.instagram}
                    onChangeText={(text) =>
                      setProviderData({ ...providerData, instagram: text.replace(/^@/, '') })
                    }
                    placeholder="yourbusiness"
                    placeholderTextColor={chrome.fg(0.4)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => handleInputFocus('instagram', 'contact')}
                  />
                </View>
              </View>

              <View
                style={styles.inputGroup}
                ref={registerField('tiktok')}
              >
                <Text style={styles.inputLabel}>{tr('providerSetup.contact.tiktok')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.tiktok}
                    onChangeText={(text) =>
                      setProviderData({ ...providerData, tiktok: text.replace(/^@/, '') })
                    }
                    placeholder="yourbusiness"
                    placeholderTextColor={chrome.fg(0.4)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => handleInputFocus('tiktok', 'contact')}
                  />
                </View>
              </View>

              <View
                style={styles.inputGroup}
                ref={registerField('website')}
              >
                <Text style={styles.inputLabel}>{tr('providerProfile.info.website')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.website}
                    onChangeText={(text) => setProviderData({ ...providerData, website: text })}
                    placeholder="https://yourbusiness.com"
                    placeholderTextColor={chrome.fg(0.4)}
                    keyboardType="url"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => handleInputFocus('website', 'contact')}
                  />
                </View>
              </View>

              {/* Only a link-only provider books through a link. A CERVICED
                  provider takes bookings in-app, so a link here would be a
                  setting nothing reads. */}
              {isLinkOnly && (
              <View
                style={styles.inputGroup}
                ref={registerField('externalBookingUrl')}
              >
                <Text style={styles.inputLabel}>{tr('providerSetup.contact.bookingLink')}</Text>
                <View style={[styles.inputBlur, styles.profileInputBox]}>
                  <TextInput
                    style={styles.textInput}
                    value={providerData.externalBookingUrl}
                    onChangeText={(text) => setProviderData({ ...providerData, externalBookingUrl: text })}
                    placeholder={tr('providerProfile.info.link.placeholder')}
                    placeholderTextColor={chrome.fg(0.4)}
                    keyboardType="url"
                    autoCapitalize="none"
                    autoCorrect={false}
                    onFocus={() => handleInputFocus('externalBookingUrl', 'contact')}
                  />
                </View>
                <Text style={styles.inputHint}>
                  {tr('providerSetup.contact.bookingLinkHint')}
                </Text>
              </View>
              )}

              {isLinkOnly ? documentEnd : (
                <TouchableOpacity
                  style={styles.docNextButton}
                  onPress={() => {
                    tapSelect();
                    goToSection('services');
                  }}
                  activeOpacity={0.55}
                >
                  <Text style={[styles.docNextButtonText, { color: chromeText }]}>{tr('providerSetup.next.services')}</Text>
                  <Ionicons name="arrow-forward" size={13} color={adaptiveAccentColor} />
                </TouchableOpacity>
              )}

            </View>
              </View>
              </ScrollView>
              )}
              </FreezeWhenFar>
            </View>

            {/* ── 04 · Services ── and ── 05 · Policies ── CERVICED-booking
                setup only; a link-only provider takes bookings on their own
                page, so neither page exists for them. */}
            {!isLinkOnly && (<>
            {/* ── 04 · Services ── */}
            <View style={{ width: screenWidth }}>
              <FreezeWhenFar frozen={!pagerJumping && Math.abs(activePage - 3) > 1}>
              {mountedPages.has(3) && (
              <ScrollView
                ref={registerSectionScroll('services')}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets={true}
                // The category-pill drag handle refuses to give up its
                // responder to the horizontal strip it lives in, but this
                // page's own vertical ScrollView is a separate native scroll
                // recognizer one level up — without gating it too, it kept
                // fighting the drag for ownership of the touch (the whole
                // page would scroll instead of, or as well as, the pill
                // dragging), and would occasionally win outright and cut the
                // drag gesture short, which is also why reordering could look
                // like the other pills weren't reacting to the drag at all.
                //
                // The service-card drag needs this even more than the pills
                // do: that one is VERTICAL inside this vertical scroller, so
                // the two gestures are the same gesture and the native
                // recognizer wins every time it's left enabled. (The image
                // strip never hit this — a horizontal drag inside a
                // horizontal strip isn't competing with the page's vertical
                // scroll at all.) Refusing termination once armed is
                // necessary but not sufficient on iOS, where a pan already in
                // flight isn't always stopped by this flag alone.
                scrollEnabled={!draggingCategory && !serviceDrag.draggingKey}
              >
              <View ref={registerSectionContent('services')} collapsable={false}>
            <View
              style={styles.docSection}
            >
              <Text style={[styles.docNum, styles.docNumLead, { color: adaptiveAccentColor }]}>04</Text>
              <Text style={styles.docHeading}>{tr('providerSetup.section.services.title')}</Text>
              <Text style={styles.docSub}>{tr('providerSetup.section.services.sub')}</Text>

              <View style={styles.servicesSection}>
                <View style={styles.servicesSectionHeader}>
                  <Text style={styles.sectionTitleNoCard}>{tr('providerSetup.ui.yourCategories')}</Text>
                  <View style={styles.servicesHeaderButtons}>
                    {/* New add-ons start here, beside + Add Category. Hidden
                        when the add-on list didn't load (a save mustn't
                        replace it with nothing) or is already full. */}
                    {providerData.addOnLibrary && providerData.addOnLibrary.length < MAX_ADD_ONS ? (
                      <TouchableOpacity
                        style={[styles.addAddOnHeaderButton, { borderColor: adaptiveAccentColor }]}
                        onPress={() => { tapLight(); openAddOnEditor(null); }}
                        accessibilityRole="button"
                      >
                        <Text style={[styles.addCategoryText, { color: adaptiveAccentColor }]}>{tr('providerSetup.ui.addOn')}</Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      style={[styles.addCategoryButton, { backgroundColor: adaptiveAccentColor }]}
                      onPress={() => { tapLight(); setShowingAddOns(false); setShowCategoryModal(true); }}
                    >
                      <Text style={[styles.addCategoryText, { color: isDarkColor(adaptiveAccentColor) ? '#FFFFFF' : '#1B2740' }]}>{tr('providerSetup.services.addCategory')}</Text>
                    </TouchableOpacity>
                  </View>
                </View>

                  {/* Service-type switch — plain underline, the same
                      treatment as the History / To Do row on
                      ProviderBookingHistoryScreen, and deliberately not a
                      filled pill: the category pills directly below are
                      already filled, and two filled controls stacked read
                      as one level rather than two. A single-type provider
                      only gets it once they have an add-on: then it reads
                      Services / Add-ons, and the Add-ons tab shows their
                      add-on list in place of the services. */}
                  {serviceTypes.length > 1 || hasAddOns ? (
                    <View style={[styles.serviceTypeSwitch, { borderBottomColor: chrome.fg(0.15) }]}>
                      {serviceTypes.map(serviceType => {
                        const active = !addOnsView && serviceType === selectedServiceType;
                        // One type: the tab is the categories you add, so it
                        // says Categories and counts them. Several types: each
                        // tab counts the services under it, as before.
                        const ofType = Object.entries(providerData.categories)
                          .filter(([name]) => typeOfCategory(name) === serviceType);
                        const count = serviceTypes.length > 1
                          ? ofType.reduce((total, [, list]) => total + list.length, 0)
                          : ofType.length;
                        return (
                          <TouchableOpacity
                            key={serviceType}
                            style={[
                              styles.serviceTypeTab,
                              active && { borderBottomColor: adaptiveAccentColor },
                            ]}
                            onPress={() => { tapSelect(); setShowingAddOns(false); setSelectedServiceType(serviceType); }}
                            activeOpacity={0.7}
                          >
                            <Text
                              style={[
                                styles.serviceTypeTabText,
                                {
                                  color: active ? chrome.fg(0.95) : chrome.fg(0.5),
                                  fontWeight: active ? '700' : '600',
                                },
                              ]}
                            >
                              {serviceTypes.length > 1 ? serviceType : tr('providerSetup.ui.categories')}
                              {count > 0 ? `  ${count}` : ''}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                      {hasAddOns ? (
                        <TouchableOpacity
                          style={[
                            styles.serviceTypeTab,
                            addOnsView && { borderBottomColor: adaptiveAccentColor },
                          ]}
                          onPress={() => { tapSelect(); setShowingAddOns(true); }}
                          activeOpacity={0.7}
                          accessibilityRole="tab"
                          accessibilityState={{ selected: addOnsView }}
                        >
                          <Text
                            style={[
                              styles.serviceTypeTabText,
                              {
                                color: addOnsView ? chrome.fg(0.95) : chrome.fg(0.5),
                                fontWeight: addOnsView ? '700' : '600',
                              },
                            ]}
                          >
                            {`Add-ons  ${providerData.addOnLibrary?.length ?? 0}`}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                  ) : null}

                {addOnsView ? (
                  <AddOnLibrarySection
                    library={providerData.addOnLibrary}
                    categories={providerData.categories}
                    palette={chromeTheme}
                    onEdit={openAddOnEditor}
                    onNew={() => openAddOnEditor(null)}
                    inTab
                  />
                ) : categoryNames.length === 0 ? (
                  <View style={styles.emptyServicesCard}>
                    <Ionicons name="folder-open-outline" size={36} color={chrome.fg(0.35)} style={styles.emptyServicesEmoji} />
                    <Text style={styles.emptyServicesText}>
                      {serviceTypes.length > 1 ? (
                        <>
                          {tr('providerSetup.ui.nothingUnder', { type: selectedServiceType })}
                        </>
                      ) : (
                        <>
                          {tr('providerSetup.ui.tapToPick', { action: tr('providerSetup.services.addCategory') })}
                        </>
                      )}
                    </Text>
                  </View>
                ) : (
                  <>
                    <Text style={styles.categoryHint}>
                      {tr('providerSetup.services.categoryHint')}
                    </Text>
                    {/* Category Tabs */}
                    <ScrollView
                      ref={categoryScrollRef}
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      style={styles.categoryTabs}
                      contentContainerStyle={styles.categoryTabsContent}
                      scrollEnabled={!draggingCategory}
                    >
                      {categoryOrder.map((item) => {
                        const isSel = selectedCategory === item;
                        const isDragging = draggingCategory === item;
                        const panResponder = getCategoryDragResponder(item);
                        return (
                          <ReAnimated.View
                            key={item}
                            {...(!isDragging ? { layout: LinearTransition.duration(140) } : {})}
                            onLayout={(e) => {
                              const { x, y, width } = e.nativeEvent.layout;
                              pillLayoutRef.current[item] = { x, y, width };
                              if (isDragging) {
                                dragX.setValue(dragGrantXRef.current - x + dragLatestDxRef.current);
                              }
                            }}
                            style={isDragging ? { zIndex: 10 } : undefined}
                          >
                            <Animated.View style={{ transform: [{ translateX: isDragging ? dragX : 0 }] }}>
                            <TouchableOpacity
                              style={[
                                styles.categoryTab,
                                isSel && styles.selectedCategoryTab,
                              ]}
                              activeOpacity={0.8}
                              // Tapping the already-selected tab is otherwise
                              // a no-op re-select, so it's repurposed to open
                              // the edit modal directly instead — an
                              // unselected tab still just selects on tap,
                              // unchanged. Long-press below no longer offers
                              // Edit for the same reason: a plain tap already
                              // gets you there once selected.
                              onPress={() => {
                                tapSelect();
                                if (isSel) {
                                  setEditingCategory(item);
                                  setShowEditCategoryModal(true);
                                } else {
                                  setSelectedCategory(item);
                                }
                              }}
                              onLongPress={() => {
                                tapMedium();
                                Alert.alert(
                                  `“${item}”`,
                                  tr('providerSetup.services.categoryActions'),
                                  [
                                    { text: tr('common.cancel'), style: 'cancel' },
                                    {
                                      text: tr('common.edit'),
                                      onPress: () => {
                                        setEditingCategory(item);
                                        setShowEditCategoryModal(true);
                                      },
                                    },
                                    { text: tr('common.delete'), style: 'destructive' as const, onPress: () => handleDeleteCategory(item) },
                                  ]
                                );
                              }}
                            >
                              <BlurView
                                intensity={categoryTabBlurIntensity}
                                tint={categoryTabBlurTint}
                                style={[
                                  styles.categoryTabBlur,
                                  isSel && styles.selectedCategoryTabBlur,
                                ]}
                              >
                                <Text
                                  style={[
                                    styles.categoryTabText,
                                    isSel && styles.selectedCategoryTabText,
                                  ]}
                                >
                                  {item}
                                </Text>
                                {/* The handle starts a plain, immediate drag.
                                    Selected tab is now a solid accent fill
                                    (matching CategoryTabPill), so the handle
                                    switches to an onAccent tint there instead
                                    of the neutral fg tone that would sit low-
                                    contrast on it. */}
                                <View {...panResponder.panHandlers} style={styles.categoryDragHandle} hitSlop={{ top: 16, bottom: 16, left: 12, right: 14 }}>
                                  <Ionicons
                                    name="reorder-three-outline"
                                    size={20}
                                    color={isSel ? withAlpha(chromeTheme.onAccent, 0.75) : chrome.fg(0.4)}
                                  />
                                </View>
                              </BlurView>
                            </TouchableOpacity>
                            </Animated.View>
                          </ReAnimated.View>
                        );
                      })}
                    </ScrollView>

                    {/* Selected category's client-facing description — same text
                        shown under the tab on the public profile. */}
                    {selectedCategory && providerData.categoryDescriptions?.[selectedCategory] ? (
                      <Text style={styles.selectedCategoryDescription}>
                        {providerData.categoryDescriptions[selectedCategory]}
                      </Text>
                    ) : null}

                    {/* Services in Selected Category */}
                    {selectedCategory && (
                      <View style={styles.categoryServicesContainer}>
                        {serviceDrag.orderedKeys.map((serviceKey) => {
                          const service = providerData.categories[selectedCategory]
                            ?.find(svc => String(svc.id) === serviceKey);
                          if (!service) return null;
                          return (
                          <Animated.View
                            key={service.id}
                            onLayout={serviceDrag.onItemLayout(serviceKey)}
                            // Hold anywhere on the card, exactly like the image
                            // thumbnails — not a small dedicated handle. Edit and
                            // Delete sit deeper in the tree and claim their own
                            // taps first, so they still work; the handle glyph
                            // below stays purely as the affordance that says the
                            // card can be moved.
                            {...(serviceDrag.orderedKeys.length > 1
                              ? serviceDrag.getHandlers(serviceKey)
                              : {})}
                            style={[styles.serviceItemCard, serviceDrag.getItemStyle(serviceKey)]}
                          >
                            <View style={styles.serviceCardBlur}>
                              <LinearGradient
                                colors={[chrome.surf(0.3), 'transparent']}
                                start={{ x: 0, y: 0 }}
                                end={{ x: 0, y: 1 }}
                                style={styles.cardHighlight}
                              />
                              <View style={styles.serviceItem}>
                                {/* Service Image Carousel */}
                                <View style={styles.serviceImageContainer}>
                                  {service.images.length > 0 ? (
                                    <FlatList
                                      data={service.images}
                                      horizontal
                                      pagingEnabled
                                      showsHorizontalScrollIndicator={false}
                                      keyExtractor={(item) => item.uri}
                                      renderItem={({ item }) => (
                                        <Image
                                          source={{ uri: item.uri }}
                                          style={styles.serviceImage}
                                          // The provider's own framing choice, so
                                          // this row shows what clients will see
                                          // rather than always cropping.
                                          resizeMode={item.fit}
                                          fadeDuration={0}
                                        />
                                      )}
                                    />
                                  ) : (
                                    <View style={styles.serviceImagePlaceholder}>
                                      <Ionicons name="camera-outline" size={24} color={chrome.fg(0.3)} />
                                    </View>
                                  )}
                                  {service.images.length > 1 && (
                                    <View style={styles.imageCountBadge}>
                                      <Text style={styles.imageCountText}>
                                        {service.images.length}
                                      </Text>
                                    </View>
                                  )}
                                </View>

                                <View style={styles.serviceInfo}>
                                  <View style={styles.serviceNameRow}>
                                    {service.needsAttention && (
                                      <View style={styles.attentionDot}>
                                        <Text style={styles.attentionDotText}>!</Text>
                                      </View>
                                    )}
                                    <Text style={styles.serviceName}>{service.name}</Text>
                                  </View>
                                  <Text style={styles.serviceDescription} numberOfLines={2}>
                                    {service.description}
                                  </Text>
                                  {service.needsAttention ? (
                                    // A recovered service has no real price or
                                    // time yet, so it says what it needs instead.
                                    <Text style={styles.attentionNote}>
                                      {tr('providerSetup.recovered.cardNote')}
                                    </Text>
                                  ) : (
                                    <View style={styles.serviceDetails}>
                                      <Text style={styles.serviceDuration}>{service.duration}</Text>
                                      <Text
                                        style={[
                                          styles.servicePrice,
                                          { color: adaptiveAccentColor },
                                        ]}
                                      >
                                        £{service.price}
                                      </Text>
                                    </View>
                                  )}
                                </View>

                                <View style={styles.serviceActions}>
                                  <TouchableOpacity
                                    style={styles.editServiceButton}
                                    onPress={() => { tapSelect();
                                      setCurrentCategory(selectedCategory);
                                      setEditingService(service);
                                      setIsEditingService(true);
                                      setShowServiceModal(true);
                                    }}
                                  >
                                    <Text style={styles.editServiceText}>✎</Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    style={styles.deleteServiceButton}
                                    onPress={() =>
                                      { tapWarn(); handleDeleteService(selectedCategory, service.id); }}
                                  >
                                    <Text style={styles.deleteServiceText}>×</Text>
                                  </TouchableOpacity>
                                  {/* Dedicated drag handle, same as the category
                                      pills' — the only part of the card that starts
                                      a reorder, so tapping Edit/Delete and scrolling
                                      the page are never mistaken for a drag. */}
                                  {serviceDrag.orderedKeys.length > 1 && (
                                    <View style={styles.serviceDragHandle} pointerEvents="none">
                                      <Ionicons name="reorder-three-outline" size={20} color={chrome.fg(0.4)} />
                                    </View>
                                  )}
                                </View>
                              </View>
                            </View>
                          </Animated.View>
                          );
                        })}

                        {/* Add Service Button — opens the template picker first */}
                        <TouchableOpacity
                          style={styles.addServiceButton}
                          onPress={() => { tapSelect();
                            setCurrentCategory(selectedCategory);
                            setShowTemplatePicker(true);
                          }}
                          activeOpacity={0.85}
                        >
                          <View style={styles.addServiceBlur}>
                            <Text style={[styles.addServiceText, { color: adaptiveAccentColor }]}>
                              {tr('providerSetup.ui.addServiceTo', { category: selectedCategory })}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      </View>
                    )}
                  </>
                )}
              </View>

              {/* No add-ons yet (or the list didn't load): the empty list and
                  its guide sit here. Once there's one, it moves to the
                  Add-ons tab above. */}
              {!hasAddOns && (
                <AddOnLibrarySection
                  library={providerData.addOnLibrary}
                  categories={providerData.categories}
                  palette={chromeTheme}
                  onEdit={openAddOnEditor}
                  onNew={() => openAddOnEditor(null)}
                />
              )}

              <TouchableOpacity
                style={styles.docNextButton}
                onPress={() => {
                  tapSelect();
                  goToSection('policies');
                }}
                activeOpacity={0.55}
              >
                <Text style={[styles.docNextButtonText, { color: chromeText }]}>{tr('providerSetup.next.address')}</Text>
                <Ionicons name="arrow-forward" size={13} color={adaptiveAccentColor} />
              </TouchableOpacity>

            </View>
              </View>
              </ScrollView>
              )}
              </FreezeWhenFar>
            </View>

            {/* ── 05 · Policies ── Full-bleed: no card wrapper, the
                typographic break is the only separator. */}
            <View style={{ width: screenWidth }}>
              <FreezeWhenFar frozen={!pagerJumping && Math.abs(activePage - 4) > 1}>
              {mountedPages.has(4) && (
              <ScrollView
                ref={registerSectionScroll('policies')}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                automaticallyAdjustKeyboardInsets={true}
              >
              <View ref={registerSectionContent('policies')} collapsable={false}>
            <View
              style={[styles.docSection, styles.docSectionLast]}
            >
              <Text style={[styles.docNum, { color: adaptiveAccentColor }]}>05</Text>
              <Text style={styles.docHeading}>{tr('providerSetup.section.policies.title')}</Text>
              <Text style={styles.docSub}>{tr('providerSetup.section.policies.sub')}</Text>

              {/* Cancellations, reschedules, deposits, no-shows, refund policy,
                  booking instructions and the detailed policy image all moved to
                  Business Profile → Business Details → Policies — they're
                  ongoing business policy, not first-publish setup, and now live
                  alongside the rest of the app's reschedule/cancellation logic
                  instead of inside this one-shot registration document. What
                  stays here (business type, address, address release,
                  accessibility) is required or required-adjacent for first
                  publish, so a new provider is still asked for it during
                  signup. */}
              <Text style={styles.policySectionTitle}>{tr('providerSetup.setup.title')}</Text>
              <View style={styles.docFieldRow}>
                <Text style={styles.policyLabel}>
                  {tr('providerSetup.setup.businessType')} <Text style={styles.requiredStar}>*</Text>
                </Text>
                {visibleMissingRequiredSet.has('Business type') && (
                  <Text style={styles.docFieldFlag}>{tr('common.required')}</Text>
                )}
              </View>
                {/* Admin-created accounts have no sign-up answer to prefill.
                    Choose the type before the provider row is first saved;
                    existing profiles keep Business Info as their editor. */}
                {isEditMode ? (
                  <>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start' }}>
                      <View style={[styles.policyPill, { backgroundColor: adaptiveAccentColor, flexDirection: 'row', alignItems: 'center', gap: 6 }]}>
                        <Ionicons name="lock-closed" size={11} color={isDarkColor(adaptiveAccentColor) ? '#FFFFFF' : '#1B2740'} />
                        <Text style={[styles.policyPillText, { color: isDarkColor(adaptiveAccentColor) ? '#FFFFFF' : '#1B2740' }]}>
                          {providerData.businessType ? businessTypeLabel(providerData.businessType) : tr('providerProfile.opt.notSet')}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.inputHint}>
                      {tr('providerSetup.setup.businessTypeHint')}
                    </Text>
                  </>
                ) : (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    {BUSINESS_TYPE_OPTS.map(({ value, label }) => (
                      <TouchableOpacity
                        key={value}
                        activeOpacity={0.75}
                        style={[styles.policyPill, providerData.businessType === value && { backgroundColor: adaptiveAccentColor }]}
                        onPress={() => { tapSelect(); selectBusinessType(value); }}
                      >
                        <Text style={[styles.policyPillText, providerData.businessType === value && { color: isDarkColor(adaptiveAccentColor) ? '#FFFFFF' : '#1B2740' }]}>{label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

              <View style={[styles.docFieldRow, { marginTop: 14 }]}>
                <Text style={styles.policyLabel}>
                  {tr('providerSetup.setup.fullAddress')} <Text style={styles.requiredStar}>*</Text>
                </Text>
                {visibleMissingRequiredSet.has('Full address') && (
                  <Text style={styles.docFieldFlag}>{tr('common.required')}</Text>
                )}
              </View>
              <Text style={styles.addressHint}>
                {providerData.businessType === 'mobile'
                  ? tr('providerSetup.setup.addressMobile')
                  : providerData.businessType === 'home_based'
                  ? 'Shared with clients only when you release it — never shown publicly. Include your postcode.'
                  : 'Your business address. Shown to clients once booking is confirmed. Include your postcode.'}
              </Text>
              {/* Stays editable here, unlike the business type above it. This
                  screen is the only editor of the private address — moving it
                  behind a lock would leave nowhere to correct a typo in the
                  one field Publish hard-requires. */}
              <AddressPicker
                value={providerData.fullAddress}
                onChange={({ address, coordinates }) => setProviderData(prev => ({
                  ...prev,
                  fullAddress: address,
                  fullAddressCoordinates: coordinates,
                }))}
                accentColor={adaptiveAccentColor}
              />

              {/* Two fields, split by who may see them. How to get there is
                  on `providers` (public profile); Arrival details is in
                  provider_private_details and reaches a client only with the
                  released address. A mobile provider travels to the client,
                  so neither applies. */}
              {providerData.businessType !== 'mobile' && (
                <>
                  <Text style={[styles.policyLabel, { marginTop: 14 }]}>HOW TO GET THERE</Text>
                  <Text style={styles.addressHint}>
                    {tr('providerSetup.ui.optionalShownOnYourProfileNearest')}
                  </Text>
                  <View style={[styles.inputBlurMultiline, styles.profileInputBox, { marginTop: 8 }]}>
                    <TextInput
                      style={[styles.textInput, styles.textInputMultiline]}
                      value={providerData.publicDirections}
                      onChangeText={(publicDirections) => setProviderData(prev => ({ ...prev, publicDirections }))}
                      placeholder="e.g. 2 minutes from Hackney Central. Free parking on Mare Street after 6pm."
                      placeholderTextColor={chrome.fg(0.4)}
                      multiline
                      maxLength={300}
                      numberOfLines={3}
                      textAlignVertical="top"
                      accessibilityLabel={tr('providerSetup.ui.howToGetThere')}
                    />
                  </View>

                  <Text style={[styles.policyLabel, { marginTop: 14 }]}>ARRIVAL DETAILS</Text>
                  <Text style={styles.addressHint}>
                    {tr('providerSetup.ui.optionalPrivateDoorOrBuzzerCodes')}
                  </Text>
                  <View style={[styles.inputBlurMultiline, styles.profileInputBox, { marginTop: 8 }]}>
                    <TextInput
                      style={[styles.textInput, styles.textInputMultiline]}
                      value={providerData.howToGetThere}
                      onChangeText={(howToGetThere) => setProviderData(prev => ({ ...prev, howToGetThere }))}
                      placeholder="e.g. Flat 3, buzzer 3B. Use the side entrance beside the blue gate."
                      placeholderTextColor={chrome.fg(0.4)}
                      multiline
                      maxLength={500}
                      numberOfLines={3}
                      textAlignVertical="top"
                      accessibilityLabel={tr('providerSetup.ui.arrivalDetails')}
                    />
                  </View>
                </>
              )}

              {/* Which timings each business type may offer is
                  ADDRESS_RELEASE_BY_BUSINESS_TYPE's job, not this screen's.
                  This used to be a hand-maintained `show:` flag per row —
                  a second copy of the same table that had to be edited in
                  lockstep with the real one, and wasn't. One source now.
                  Mobile is no longer excluded — it's offered exactly
                  'manual' plus the "Never share" pill below, because a
                  mobile provider's address should only ever leave by
                  hand, per booking. */}
              {providerData.businessType && (
                <>
                  <Text style={[styles.policyLabel, { marginTop: 14 }]}>{tr('providerSetup.setup.addressRelease')}</Text>
                  <View style={styles.pillRow}>
                    {[
                      ...ADDRESS_RELEASE_OPTS
                        .filter(o => isAddressReleaseAllowed(providerData.businessType as BusinessType, o.value))
                        .map(o => ({ value: o.value as string, label: o.label })),
                      // Mobile only — see BusinessInfoScreen. '' is stored
                      // as NULL, i.e. never released.
                      ...(providerData.businessType === 'mobile'
                        ? [{ value: '', label: tr('providerProfile.info.release.never') }]
                        : []),
                    ].map(({ value: v, label: l }) => (
                      <TouchableOpacity
                        key={v}
                        style={[styles.policyPill, (providerData.addressReleasePolicy ?? '') === v && { backgroundColor: adaptiveAccentColor }]}
                        onPress={() => { tapSelect(); setProviderData(prev => ({
                          ...prev,
                          // '' is the "Never share" pill — stored as null,
                          // which is what the column means by it.
                          addressReleasePolicy: v === '' ? null : (v as AddressReleasePolicy),
                        })); }}
                      >
                        <Text style={[styles.policyPillText, (providerData.addressReleasePolicy ?? '') === v && { color: isDarkColor(adaptiveAccentColor) ? '#FFFFFF' : '#1B2740' }]}>{l}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {/* One lookup, from the same ADDRESS_RELEASE_OPTS the
                      pills above are built from. This was two copies of
                      the same object literal — an outer one used as a
                      presence check and an inner one rendered — and they
                      had already drifted: the inner copy was missing
                      five_days_before, so picking "5 days before" passed
                      the guard and then rendered an empty line. */}
                  {(() => {
                    if (providerData.addressReleasePolicy == null) {
                      return (
                        <Text style={styles.addressHint}>
                          {tr('providerProfile.info.release.neverSub')}
                        </Text>
                      );
                    }
                    const sub = ADDRESS_RELEASE_OPTS
                      .find(o => o.value === providerData.addressReleasePolicy)?.sub;
                    return sub ? <Text style={styles.addressHint}>{sub}</Text> : null;
                  })()}
                </>
              )}

              {/* Address/venue photos — stored as portfolio_items tagged
                  VENUE_PORTFOLIO_CATEGORY, so they share the table without
                  joining the work gallery: on the client's profile they render
                  inside Additional Information, and Explore's feed excludes
                  them. This grid is the only place they're managed.
                  Unlike the address text above, these are always public on
                  the profile regardless of business type or address-release
                  policy — the hint says so explicitly rather than implying
                  the same privacy the address field gets. */}
              <Text style={[styles.policyLabel, { marginTop: 14 }]}>{tr('providerSetup.setup.addressPhotos')}</Text>
              <Text style={styles.addressHint}>
                {tr('providerSetup.setup.addressPhotosHint')}
              </Text>
              <View style={[styles.portfolioGrid, styles.addressPhotoGrid]}>
                {venuePhotos.map(item => (
                  <View key={item.id} style={styles.portfolioThumbWrap}>
                    <Image source={{ uri: item.image_url }} style={styles.portfolioThumb} fadeDuration={0} />
                    <TouchableOpacity
                      style={styles.portfolioRemoveBtn}
                      onPress={() => { tapWarn(); handleRemovePortfolioItem(item); }}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.portfolioRemoveText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                <TouchableOpacity
                  style={styles.portfolioAddTile}
                  onPress={async () => { tapMedium();
                    setVenuePhotoUploading(true);
                    try {
                      await handleAddPortfolioImages(VENUE_PORTFOLIO_CATEGORY);
                    } finally {
                      setVenuePhotoUploading(false);
                    }
                  }}
                  activeOpacity={0.8}
                  disabled={venuePhotoUploading || portfolioUploading || !providerDbId}
                >
                  {venuePhotoUploading ? (
                    <ActivityIndicator color="#000" />
                  ) : (
                    <>
                      <Text style={styles.portfolioAddPlus}>+</Text>
                      <Text style={styles.portfolioAddText}>{tr('providerSetup.about.addPhotos')}</Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
              {!providerDbId && (
                <Text style={styles.inputHint}>{tr('providerSetup.setup.addressPhotosSaveFirst')}</Text>
              )}



              {/* PRICE RANGE moved out to Services & Pricing (ServicesPricingScreen) —
                  same field, same providers.price_tier column, alongside the
                  rest of the "how you actually work" questions rather than
                  the first-publish document. `priceRange` remains on
                  providerData purely so an existing value round-trips
                  untouched through this screen's save. */}

              {/* ACCESSIBILITY moved out to Business Details → About You,
                  which is the only editor of the '|'-delimited
                  accessibility_notes column now. Asking the same chips in two
                  places is what let this screen write unparseable prose into
                  that column in the first place. `accessibilityNotes` stays on
                  providerData purely so an existing value round-trips
                  untouched through this screen's save. */}

              {/* What replaces it here is the plain-prose question that
                  actually belongs at first publish — the free-text box this
                  was before it got turned into a chip picker. It writes
                  booking_policies.bookingInstructions, the field already shown
                  to clients on every booking, rather than a second column
                  saying the same thing. Business Details → Policies is the
                  ongoing editor of that same field; this is the signup-time
                  ask, same key, same format. */}
              <Text style={[styles.policyLabel, { marginTop: 14 }]}>YOUR INSTRUCTIONS</Text>
              <Text style={styles.addressHint}>
                Shown to clients as your instructions in their booking details and in the reminder the day before, on every new booking (optional), like arriving early or what to bring. Directions go in How to get there and door codes in Arrival details, so there's no need to repeat them here. Changing it later won't update bookings already made.
              </Text>
              <View style={[styles.inputBlurMultiline, styles.profileInputBox, { marginTop: 8 }]}>
                <TextInput
                  style={[styles.textInput, styles.textInputMultiline]}
                  value={policies.bookingInstructions}
                  onChangeText={(text) => setPolicies(prev => ({ ...prev, bookingInstructions: text }))}
                  placeholder={tr('providerProfile.ui.instructionsPlaceholder')}
                  placeholderTextColor={chrome.fg(0.4)}
                  multiline
                  numberOfLines={4}
                  textAlignVertical="top"
                />
              </View>
              <ChipSelect
                options={BOOKING_INSTRUCTION_SUGGESTIONS}
                selected={selectedBookingInstructions(policies.bookingInstructions)}
                onToggle={(line) => setPolicies(prev => ({ ...prev, bookingInstructions: toggleBookingInstruction(prev.bookingInstructions, line) }))}
                accentColor={adaptiveAccentColor}
                styles={styles}
              />

              {/* The provider's OWN client-facing Terms & Conditions — the
                  prose a client must agree to before adding this provider to
                  their basket. Distinct from the CERVICED platform terms
                  checkbox at the end of this document. Optional: a booking
                  proceeds fine without any.

                  Written here as plain text. It used to send the provider off
                  to the ProviderIntakeForm builder, which made a document a
                  client only ever reads into a questionnaire with questions
                  and a signature toggle. That builder is still the right place
                  for forms sent TO clients — including any additional terms
                  the provider wants beside these — it just no longer owns this
                  one. Storage is unchanged: this is the policy body of their
                  is_terms row, exactly what get_provider_terms serves. */}
              <Text style={[styles.policyLabel, { marginTop: 18 }]}>YOUR TERMS & CONDITIONS</Text>
              <Text style={styles.addressHint}>
                Clients read and agree to these before they can add you to their basket (optional).
              </Text>
              <View
                ref={registerField('ownTerms')}
                onLayout={() => {
                  if (setupTarget === 'terms' && !initialTermsScrolled.current) {
                    initialTermsScrolled.current = true;
                    handleInputFocus('ownTerms', 'policies');
                  }
                }}
                style={[styles.inputBlurMultiline, styles.profileInputBox, { marginTop: 8 }]}
              >
                <TextInput
                  style={[styles.textInput, styles.textInputMultiline]}
                  value={ownTerms}
                  onChangeText={setOwnTerms}
                  placeholder={'e.g. A 50% deposit secures your appointment and is non-refundable.\n\nPlease arrive with clean, dry hair.'}
                  placeholderTextColor={chrome.fg(0.4)}
                  multiline
                  numberOfLines={8}
                  textAlignVertical="top"
                />
              </View>

              {/* PREFERRED PAYMENT TYPE, WHO YOU WORK WITH and LANGUAGES SPOKEN
                  moved out of registration to Business Details — payment/
                  clientele now live on ServicesPricingScreen and languages on
                  AboutYouScreen. They're standing business facts, not
                  things to decide while first publishing a profile.
                  `preferredPaymentMethods`, `teamSize` and `languagesSpoken`
                  remain on providerData so existing values round-trip
                  untouched; registration just no longer edits them. */}

              {/* ── End of document ── The CERVICED terms row and closing
                  note live at the natural end of the scroll, immediately
                  before the reader reaches Publish.

                  ONE row, not two. This used to be a checkbox shown only on
                  first publish plus a separate bare link further down that
                  showed always — so an existing provider got a link with no
                  checkbox, and a new one got a checkbox and then a second,
                  redundant link.

                  The box is a live control in BOTH modes and gates saving in
                  both. An existing provider starts ticked (they agreed to get
                  published) with the stored providers.terms_accepted_at date
                  beside it, but the tick is real state they can clear — at
                  which point Save refuses, same as first publish. It was
                  briefly drawn checked-but-disabled off isEditMode, which
                  meant the underlying value was still false and the first tap
                  did nothing visible. */}
              {documentEnd}
            </View>

              </View>
              </ScrollView>
              )}
              </FreezeWhenFar>
            </View>
            </>)}
          </InfoRegPager>

          {/* Publish — the document's single commit action, and the only
              thing on this screen that writes to the server. Now permanently
              visible: with no hub/section split there is no state in which
              saving would be ambiguous. The missing-required roll-up sits
              directly above it (each offending field also flags itself
              inline), so the reader sees what blocks publishing at the moment
              they reach the button. */}
          <View style={[styles.pinnedBar, { paddingBottom: pinnedBarBottomPad }]}>
            {visibleMissingRequired.length > 0 && (
              <>
                <View style={styles.publishWarningRow}>
                  <Ionicons name="alert-circle-outline" size={15} color={REVIEW_WARN_COLOR} />
                  <Text style={styles.publishWarningText} numberOfLines={1}>
                    {visibleMissingRequired.length === 1
                      ? tr('providerSetup.missing.single')
                      : tr('providerSetup.missing.several', { count: visibleMissingRequired.length })}
                  </Text>
                </View>
                {/* Each chip pages straight to the offending field's section
                    (see jumpToMissingField) instead of the old plain sentence,
                    which had no way to be tapped per-item. */}
                <View style={styles.missingFieldChips}>
                  {visibleMissingRequiredEntries.map(entry => (
                    <TouchableOpacity
                      key={entry.label}
                      style={styles.missingFieldChip}
                      onPress={() => { tapSelect(); jumpToMissingField(entry); }}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.missingFieldChipText}>{entry.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </>
            )}
            <TouchableOpacity
              style={[
                styles.pinnedBarButton,
                { backgroundColor: adaptiveAccentColor },
                isSubmitting && styles.pinnedBarButtonDisabled,
              ]}
              onPress={() => { tapMedium(); handleSubmit(); }}
              activeOpacity={0.85}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator size="small" color={chrome.onAccent} />
              ) : (
                <>
                  <Ionicons name="checkmark" size={18} color={chrome.onAccent} />
                  <Text style={[styles.pinnedBarButtonText, { color: chrome.onAccent }]}>
                    {tr('providerSetup.ui.saveAmpPublish')}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>


          <ReleaseDayPicker
            visible={releaseDayPickerVisible}
            value={providerData.scheduleReleaseDay ?? null}
            time={providerData.scheduleReleaseTime}
            onSelectTime={(time) => { releaseTimeEditedRef.current = true; setProviderData(prev => ({ ...prev, scheduleReleaseTime: time })); }}
            accentColor={adaptiveAccentColor}
            cardColor={chromeTheme.card}
            textColor={chromeTheme.text}
            subColor={chromeTheme.sub}
            borderColor={chromeTheme.border}
            allowClear
            onClear={() => { releaseDayEditedRef.current = true; setProviderData(prev => ({ ...prev, scheduleReleaseDay: null })); }}
            onSelect={(day) => { releaseDayEditedRef.current = true; setProviderData(prev => ({ ...prev, scheduleReleaseDay: day })); }}
            onClose={() => setReleaseDayPickerVisible(false)}
          />

          <DialogHost />
        </SafeAreaView>
      </View>
    </WindowControlsInsetProvider>
    </SafeAreaProvider>
    </InfoRegChromeContext.Provider>
  );
};

// ── Theme-aware styles ───────────────────────────────────────────────────────
// This screen's chrome (header, section titles, field labels, cards, inputs,
// modals, category-tab pills) follows the provider's OWN chosen branding
// once they're editing an existing published profile — the same
// resolveProviderTheme() tokens the client-facing preview and public profile
// use — and falls back to the app's flat default palette while they're
// filling this out for the first time (no theme choice to reflect yet).
// InfoRegScreen computes that resolved palette once as `chromeTheme` (see
// resolveChromeTheme in features/provider-registration/infoRegChromeTheme)
// and provides it via InfoRegChromeContext; the 13
// sub-components declared earlier in this file (AddCategoryModal,
// TransferDataModal, ServiceModal, etc.) read it through useScreenStyles()/
// useChrome() below rather than taking it as a prop each. Every layout value
// in the sheet stays exactly as it was — only the colour source branches.
//
// This screen never follows the APP's dark/light mode — nothing here reads
// useTheme().isDarkMode. `isDark` below instead reflects whether the ACTIVE
// chrome theme (app-default, or the provider's chosen one) happens to be a
// dark one — a provider can genuinely pick a dark preset (e.g. Charcoal),
// and the branches throughout this sheet exist for exactly that case.
/** Read by the sub-components declared earlier in this file via
 *  useScreenStyles()/useChrome() — InfoRegScreen provides the real value
 *  (see chromeTheme) around its returned JSX; the app-default here is only
 *  ever seen if a component somehow rendered outside that provider. */
const InfoRegChromeContext = createContext<InfoRegChromeTheme>(APP_DEFAULT_CHROME_THEME);

// Foreground ramp — used to read as a continuous rgba(0,0,0,α) text-emphasis
// scale (dozens of distinct alpha steps for primary/secondary/hint text).
// Now resolves to whichever chrome theme is active's flat two-tier text:
// α≥0.6 (the calls that read as primary/emphasized text) resolves to
// `text`, everything lower (secondary/hint/icon-tint calls) to `sub`. This
// is a real simplification of the old scale, not a 1:1 recolor — every
// theme (app-default and every provider preset) only ever defines these two
// flat text tones, never a continuous ramp.
const fgForTheme = (P: Pick<InfoRegChromeTheme, 'text' | 'sub'>) => (alpha: number) =>
  alpha >= 0.6 ? P.text : P.sub;
// Surface ramp — used to read as a continuous rgba(253,251,248,α)
// frosted-fill scale. Now resolves to the active theme's flat opaque fills:
// α≥0.7 (near-solid calls, meant to read as a raised card/input) resolves
// to `card`; everything lower (subtle/recessed fills) resolves to `surface`
// — the two alpha bands the original scale actually clustered into.
const surfForTheme = (P: Pick<InfoRegChromeTheme, 'card' | 'surface'>) => (alpha: number) =>
  alpha >= 0.7 ? P.card : P.surface;

/** Hairline edge for input/pill surfaces. Used to be a continuous
 *  rgba(138,115,97,α) ramp (always called in the 0.13–0.16 band in this
 *  file); now resolves to the active theme's flat `border` token — the
 *  alpha argument no longer varies the result, since no theme defines more
 *  than the one border tone. */
const edgeForTheme = (P: Pick<InfoRegChromeTheme, 'border'>) => (_alpha: number) =>
  P.border;

/** The rose tint-shadow used across the provider surfaces (confirmed in
 *  ProviderMyProfileScreen). A flat black shadow greys the warm palette;
 *  this keeps depth in the same colour family as everything else. */
const CARD_SHADOW_COLOR = '#B87E92';

/** One radius scale for the whole screen, so the header buttons, cards and
 *  footer buttons read as one set rather than three separately-chosen values. */
const RADIUS = { headerButton: 17, card: 16, footerButton: 14 } as const;

/** Logo avatar picker geometry. The badge offset puts it on the circle's 45°
 *  diagonal — for a circle of radius r, the edge point there is r/√2 in from
 *  the bounding box on each axis, so centring a badge of radius br on it means
 *  insetting by r − r/√2 − br. Negative would push it off the edge; this lands
 *  it straddling the stroke, which is the standard avatar-picker look. */
const LOGO_SIZE = 104;
const LOGO_BADGE_SIZE = 32;
const LOGO_BADGE_OFFSET = Math.round(
  LOGO_SIZE / 2 - LOGO_SIZE / 2 / Math.SQRT2 - LOGO_BADGE_SIZE / 2,
);
/** One caption per page of the logo swipe, in page order. */
const LOGO_PAGE_CAPTIONS = [
  'Profile logo · tap to adjust',
  'Small Home card · tap to adjust',
  'Large Home card · tap to adjust',
] as const;

const makeStyles = (P: InfoRegChromeTheme, screenWidth: number, screenHeight: number) => {
  const isDark = P.isDark;
  const fg = fgForTheme(P);
  const surf = surfForTheme(P);
  const edge = edgeForTheme(P);
  // Header/footer buttons and cards get a slightly stronger accent-tinted
  // border than the plain neutral hairline (`edge`/`P.border`) — a subtle
  // extra bit of "this belongs to this theme" on the chrome's own furniture,
  // not just its content. Follows whichever theme is active (app-default or
  // the provider's own), same as everything else in this sheet.
  const accentBorder = isDark ? withAlpha(P.accent, 0.22) : withAlpha(P.accent, 0.16);
  return StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    // Was a hardcoded lavender ('#F5E6FA') — the one bit of chrome that
    // rendered before chromeTheme could apply, so it never followed
    // app-default vs. provider theme like everything else on this screen.
    backgroundColor: P.bg,
    padding: 24,
  },
  safeArea: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    // paddingTop is supplied inline from the root provider's top inset —
    // deliberately NOT paddingVertical here, which would sit at the same
    // specificity as the inline override and make which one wins ambiguous.
    paddingBottom: 15,
  },
  // Header buttons, cards and footer buttons share one radius scale and the
  // same accent-tinted border, so they read as one intentional set.
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: surf(0.45),
    borderRadius: RADIUS.headerButton,
    borderWidth: 1,
    borderColor: accentBorder,
  },
  backButtonText: {
    fontSize: 24,
    fontFamily: 'BakbakOne-Regular',
    color: P.text,
  },
  headerActions: {
    flexDirection: 'row',
    gap: 8,
  },
  headerIconButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: surf(0.45),
    borderRadius: RADIUS.headerButton,
    borderWidth: 1,
    borderColor: accentBorder,
  },
  headerTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 20,
    color: P.text,
  },
  claimBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginHorizontal: 20,
    marginBottom: 12,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 193, 7, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(255, 193, 7, 0.4)',
  },
  claimBannerTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    color: '#7A4B00',
    marginBottom: 4,
    marginRight: 8,
  },
  claimBannerText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 18,
    color: '#7A4B00',
    marginRight: 8,
  },
  claimBannerCode: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 20,
    letterSpacing: 1,
    color: '#7A4B00',
    marginVertical: 6,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },

  // ── Logo Section ──────────────────────────────────────────────────────
  // A plain circular avatar picker, centred, with no card wrapper. Everything
  // here is derived from LOGO_SIZE so the circle stays a true circle (and the
  // badge stays on its edge) if the size is ever changed.
  logoSection: {
    alignItems: 'center',
    marginBottom: 22,
  },
  logoContainer: {
    position: 'relative',
  },
  providerLogo: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    borderWidth: 3,
    borderColor: surf(0.8),
  },
  logoPlaceholder: {
    width: LOGO_SIZE,
    height: LOGO_SIZE,
    borderRadius: LOGO_SIZE / 2,
    backgroundColor: surf(0.3),
    borderWidth: 2,
    borderColor: accentBorder,
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoEditBadge: {
    position: 'absolute',
    // Placed on the circle's 45° diagonal, not a bounding-box corner, so it
    // sits ON the edge rather than drifting away from it.
    bottom: LOGO_BADGE_OFFSET,
    right: LOGO_BADGE_OFFSET,
    width: LOGO_BADGE_SIZE,
    height: LOGO_BADGE_SIZE,
    borderRadius: LOGO_BADGE_SIZE / 2,
    backgroundColor: P.accent,
    justifyContent: 'center',
    alignItems: 'center',
    // Ring in the page background so the badge reads as lifted off the circle.
    borderWidth: 2,
    borderColor: isDark ? P.card : P.bg,
    shadowColor: CARD_SHADOW_COLOR,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: isDark ? 0.3 : 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
  logoCaption: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    color: fg(0.6),
    marginTop: 10,
  },
  // Full width of the section so each page can be exactly one swipe wide.
  logoPager: {
    alignSelf: 'stretch',
  },
  // Every page is as tall as the tallest thing on any page (the large card),
  // so the dots and caption below don't jump as the provider swipes.
  logoPage: {
    height: Math.max(LOGO_SIZE, LOGO_CARD_SIZES.large.height),
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoHomeSmallCard: {
    width: LOGO_CARD_SIZES.small.width,
    height: LOGO_CARD_SIZES.small.height,
    borderRadius: LOGO_CARD_SIZES.small.radius,
    overflow: 'hidden',
    backgroundColor: P.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: fg(0.12),
  },
  logoHomeLargeCard: {
    width: LOGO_CARD_SIZES.large.width,
    height: LOGO_CARD_SIZES.large.height,
    borderRadius: LOGO_CARD_SIZES.large.radius,
    overflow: 'hidden',
    backgroundColor: P.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: fg(0.12),
  },
  logoDots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 12,
  },
  logoDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: fg(0.2),
  },
  logoDotActive: {
    backgroundColor: P.accent,
  },

  // Full-bleed section: a hairline rule and generous space do the separating.
  docSection: {
    marginBottom: 40,
    paddingBottom: 32,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: fg(0.12),
  },
  docSectionLast: {
    marginBottom: 0,
    paddingBottom: 0,
    borderBottomWidth: 0,
  },
  // The oversized numeral. Low opacity so it reads as a structural watermark
  // rather than competing with the heading; colour is applied at the call site
  // from the provider's accent.
  // 0.18 was faint enough that the numerals read as texture rather than as the
  // structure they're meant to carry; 0.32 keeps them clearly secondary to the
  // heading while actually being legible.
  docNum: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 46,
    lineHeight: 50,
    opacity: 0.42,
    marginBottom: -6,
  },

  /** Services (04) carries the most work of any section — the service list,
   *  categories and the whole ServiceModal — so its numeral steps up over its
   *  siblings. The heading itself stays at the shared 24: DESIGN_SYSTEM.md caps
   *  section headings at 20–24, so emphasis comes from the numeral alone rather
   *  than an out-of-scale heading. */
  docNumLead: {
    fontSize: 60,
    lineHeight: 64,
    opacity: 0.6,
  },
  docHeading: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 24,
    letterSpacing: 0.2,
    color: P.text,
    marginBottom: 4,
  },
  docSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 13,
    lineHeight: 18,
    color: fg(0.85),
    marginBottom: 20,
  },
  // Jump-to-next affordance at the foot of each section — the timeline is
  // also tappable, while this gives a natural forward action after completing
  // a page. Deliberately a small,
  // right-aligned outlined pill — NOT full-width/filled/shadowed like a
  // primary CTA, since Publish (pinnedBarButton) is the only real primary
  // action on this screen and this shouldn't visually compete with it.
  // Surface fill + accent-tinted border matches the header icon buttons
  // (backButton) rather than any filled-accent treatment.
  docNextButton: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-end',
    gap: 6,
    marginTop: 20,
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: RADIUS.footerButton,
    backgroundColor: surf(isDark ? 0.4 : 0.6),
    borderWidth: 1,
    borderColor: accentBorder,
  },
  docNextButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    letterSpacing: 0.3,
  },
  // Closing typographic marker — signals the scroll has genuinely ended,
  // which matters more without a hub to return to.
  docEnd: {
    alignItems: 'center',
    marginTop: 30,
    paddingTop: 22,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: fg(0.12),
  },
  docEndMark: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    letterSpacing: 1,
    color: fg(0.6),
    marginBottom: 12,
  },
  // ── Inline required-field flag ────────────────────────────────────────
  // Sits on the field's own label row, so "this blocks publishing" is visible
  // where the problem is and not only in a roll-up. Amber, not the provider
  // accent — see REVIEW_WARN_COLOR.
  // Label and flag share one baseline-aligned row, so the flag reads as
  // belonging to that field rather than floating between fields.
  docFieldRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 10,
  },
  // Was 10px, which made the one flag explaining why Publish is blocked the
  // faintest thing on the row. 11.5 with tighter tracking stays compact but is
  // actually readable; the amber was already full-strength.
  docFieldFlag: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: REVIEW_WARN_COLOR,
  },
  // Roll-up above Publish. The counterpart to the inline flags — same amber,
  // same source (missingRequired), so the two can never disagree.
  publishWarningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  publishWarningText: {
    flex: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 11,
    lineHeight: 15,
    color: REVIEW_WARN_COLOR,
  },
  missingFieldChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  missingFieldChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,149,0,0.35)',
    backgroundColor: 'rgba(255,149,0,0.1)',
  },
  missingFieldChipText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 11,
    color: REVIEW_WARN_COLOR,
  },
  // ── Pinned bottom bar ─────────────────────────────────────────────────
  // Permanent bottom chrome sitting BELOW the ScrollView (not floating over
  // it), so the primary action is always reachable without scrolling to the
  // end. Same position in the tree the old step-wizard footer occupied.
  pinnedBar: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: fg(0.12),
    // Matches the screen background (ThemedBackground paints palette.bg) so
    // the pinned bar reads as part of the page rather than a separate white
    // slab. Was isDark ? P.card : '#FDFBF8' — an off-white that didn't
    // correspond to any background token and visibly banded against #F5F1EC.
    backgroundColor: P.bg,
  },
  // Full-width, flat accent fill — the standard primary-action treatment.
  pinnedBarButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    paddingVertical: 15,
    borderRadius: RADIUS.footerButton,
    shadowColor: CARD_SHADOW_COLOR,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: isDark ? 0.30 : 0.22,
    shadowRadius: 8,
    elevation: 2,
  },
  pinnedBarButtonDisabled: {
    opacity: 0.6,
  },
  pinnedBarButtonText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 15,
    fontWeight: "bold",
  },

  // ── Section editor footer ─────────────────────────────────────────────
  // flex-end, not space-between: on the first section Back is hidden, and
  // space-between would leave Next stranded on the left. This keeps Next
  // pinned right in both cases, with Back sitting to its left when present.
  // Plainer secondary treatment — a surface fill with the shared accent-tinted
  // border, matching the header icon buttons rather than the primary action.


  // ── Review & publish step ─────────────────────────────────────────────
  // The header row already carries its own bottom margin; this just lets the
  // title take the free space so "Edit" stays pinned right.
  // Only for a required field that's actually empty — an optional blank
  // stays neutral, so the warn colour always means "this blocks publishing".
  reviewFootnote: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 16,
    color: fg(0.66),
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 8,
  },
  // A dedicated card rather than a bare row floating in the section flow —
  // the terms gate gets the same boxed treatment as an input field, so it
  // reads as its own distinct, important checkpoint before Publish.
  termsBox: {
    borderRadius: 12,
    backgroundColor: surf(isDark ? 0.3 : 0.96),
    borderWidth: 1,
    borderColor: edge(isDark ? 0.15 : 0.13),
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginTop: 18,
  },
  termsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  termsCheckbox: {
    width: 20,
    height: 20,
    borderRadius: 5,
    borderWidth: 1.5,
    borderColor: edge(0.3),
    alignItems: 'center',
    justifyContent: 'center',
  },
  termsRowText: {
    flex: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '600',
    color: P.text,
  },
  termsRowLink: {
    fontWeight: '800',
    textDecorationLine: 'underline',
  },

  // Zero-height: the 40px white gradient that sat on top of every card is
  // gone. Kept as a style (rather than deleting the <LinearGradient> from
  // the remaining service-card render site) so the markup stays untouched and
  // the sheen is one line away if it's ever wanted back.
  cardHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 0,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },

  // Portfolio manager
  portfolioLoadingRow: {
    paddingVertical: 20,
    alignItems: 'center',
  },
  portfolioGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  // Address photos sit directly under their hint text with no card or divider
  // between them, so the grid needs its own breathing room — the Portfolio
  // grid gets that from the section heading above it instead.
  addressPhotoGrid: {
    marginTop: 10,
  },
  portfolioThumbWrap: {
    position: 'relative',
    width: 84,
    height: 84,
  },
  portfolioThumb: {
    width: 84,
    height: 84,
    borderRadius: 14,
  },
  portfolioThumbUploading: {
    ...StyleSheet.absoluteFill,
    borderRadius: 14,
    backgroundColor: 'rgba(0,0,0,0.4)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portfolioRemoveBtn: {
    position: 'absolute',
    top: -6,
    right: -6,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  portfolioRemoveText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  portfolioAddTile: {
    width: 84,
    height: 84,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: edge(0.25),
    alignItems: 'center',
    justifyContent: 'center',
  },
  portfolioAddPlus: {
    fontSize: 22,
    color: fg(0.7),
    fontWeight: '300',
    lineHeight: 24,
  },
  portfolioAddText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 9,
    color: fg(0.72),
    marginTop: 2,
  },

  // ── Elevated section header: numbered accent chip + stronger title ──
  sectionSubtitle: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 19,
    color: fg(0.7),
    marginBottom: 18,
  },
  sectionTitleNoCard: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 20,
    color: P.text,
  },

  // Input Groups
  inputGroup: {
    marginBottom: 14,
  },
  // Field labels carry the form's structure, so they were the worst thing to
  // have sitting at 0.55 — uppercase at 11px is already low-contrast before
  // any alpha is applied. Lifted to 0.78 and up a half-point in size.
  inputLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 12,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: fg(0.78),
    marginBottom: 7,
  },
  inputHint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '700',
    color: fg(0.86),
    marginTop: 6,
  },
  // Bright, well-defined text-box card — was a near-invisible 0.2-alpha
  // white fill that washed out against the modal's own light background.
  // elevation: 0 (Android only, both below) — overflow:'hidden' +
  // borderRadius + a non-zero elevation clips Android's shadow to the
  // rounded outline instead of letting it fade outward, showing as a dark
  // ring. iOS keeps its shadow via shadow* above.
  inputBlur: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: P.surfaceRaised,
    borderWidth: 1.5,
    borderColor: edge(0.08),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 0,
  },
  inputBlurMultiline: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: P.surfaceRaised,
    borderWidth: 1.5,
    borderColor: edge(0.08),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 6,
    elevation: 0,
  },
  // Reverts the main provider profile form's fields back to their original
  // translucent look (only the Add Service modal's boxes got the brighter
  // card treatment) — merged over inputBlur/inputBlurMultiline to cancel
  // out the border/shadow/solid-fill additions.
  //
  // Quieter still now: a soft tonal fill with no border and no shadow, so the
  // field sits INSIDE its card instead of reading as a second raised surface
  // stacked on the first. The card carries the weight; the input just holds
  // the value.
  // Fill brightened 0.16 → 0.28 so the fields read clearly against their card
  // rather than nearly disappearing into it. Deliberately still short of the
  // full inputBlur treatment: the border/shadow stay off, so this is a
  // brighter quiet field, not a second raised surface on top of the card.
  // Brighter fill + a hairline edge instead of the old borderless surf(0.28),
  // which read flat against the backdrop. Shadow stays off — depth here comes
  // from the edge, not a drop shadow, so fields stay crisp rather than puffy.
  profileInputBox: {
    borderRadius: 12,
    backgroundColor: surf(isDark ? 0.3 : 0.96),
    borderWidth: 1,
    borderColor: edge(isDark ? 0.15 : 0.13),
    shadowOpacity: 0,
    elevation: 0,
  },
  textInput: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 15,
    color: P.text,
    paddingHorizontal: 15,
    paddingVertical: 12,
  },
  textInputMultiline: {
    minHeight: 100,
    paddingTop: 12,
  },

  // ── Location picker ──
  // The city trigger deliberately matches profileInputBox's quiet tonal fill
  // rather than a bordered pill, so it reads as the Location field itself
  // (which it replaces) and not as a button sitting beside one.
  locationSelectRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    backgroundColor: surf(0.28),
    paddingHorizontal: 15,
    paddingVertical: 13,
  },
  locationSelectText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 15,
    color: P.text,
  },
  locationStepLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 11,
    letterSpacing: 0.5,
    textTransform: 'uppercase',
    color: fg(0.72),
    marginTop: 14,
  },

  // Service Categories
  serviceCategoryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  serviceCategoryChip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    backgroundColor: surf(0.2),
    marginRight: 10,
    borderWidth: 1,
    borderColor: surf(0.3),
  },
  serviceCategoryChipSelected: {
    backgroundColor: surf(0.15),
    borderColor: edge(0.3),
  },
  serviceCategoryText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    color: fg(0.7),
  },
  serviceCategoryTextSelected: {
    color: P.text,
  },

  // Gradient Selector
  gradientSelector: {
    alignItems: 'center',
  },
  gradientPreviewLarge: {
    width: '100%',
    height: 60,
    borderRadius: 15,
    marginBottom: 10,
  },
  gradientSelectorText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 12,
    color: fg(0.6),
  },

  // Services Section
  servicesSection: {
    marginBottom: 20,
  },
  servicesSectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    paddingHorizontal: 5,
  },
  servicesHeaderButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  addCategoryButton: {
    paddingHorizontal: 15,
    paddingVertical: 8,
    borderRadius: 20,
  },
  // Outlined, so it reads as the smaller of the two next to + Add Category.
  // 1.5px border, 1.5px less padding: same height as the filled button.
  addAddOnHeaderButton: {
    paddingHorizontal: 13.5,
    paddingVertical: 6.5,
    borderRadius: 20,
    borderWidth: 1.5,
  },
  addCategoryText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    color: '#fff',
  },
  emptyServicesCard: {
    padding: 25,
    borderRadius: 20,
    alignItems: 'center',
    backgroundColor: surf(0.15),
  },
  emptyServicesEmoji: {
    fontSize: 30,
    marginBottom: 10,
  },
  emptyServicesText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 14,
    color: fg(0.6),
    textAlign: 'center',
    lineHeight: 20,
  },

  // Category Tabs
  // Locked service-type chips wrap rather than scroll — a provider with
  // three or four types should see all of them at once, not have to swipe a
  // read-only row.
  lockedServiceTypeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  // Service-type switch — plain underline indicator, mirroring the
  // History / To Do row on ProviderBookingHistoryScreen.
  serviceTypeSwitch: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  serviceTypeTab: {
    paddingTop: 4,
    paddingBottom: 12,
    marginRight: 24,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  serviceTypeTabText: {
    fontSize: 15,
    letterSpacing: -0.1,
  },
  categoryHint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '600',
    color: fg(0.6),
    marginBottom: 10,
  },
  selectedCategoryDescription: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 18,
    color: fg(0.65),
    marginBottom: 14,
  },
  categoryTabs: {
    marginBottom: 15,
    maxHeight: 52,
  },
  categoryTabsContent: {
    paddingRight: 20,
    gap: 10,
  },
  // Matches CategoryTabPill (ProviderProfileScreen's category strip) exactly
  // — frosted-glass capsule, neutral hairline border, solid accent fill with
  // a transparent border on selection — so this screen's own category tabs
  // (which also carry drag-to-reorder/edit, so can't just BE that shared
  // component) still read as the same control as the client-facing one.
  categoryTab: {
    borderRadius: 22,
    overflow: 'hidden',
    minWidth: 80,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: P.border,
  },
  categoryTabBlur: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 18,
    paddingVertical: 11,
    backgroundColor: surf(0.08),
  },
  selectedCategoryTab: {
    borderColor: 'transparent',
  },
  selectedCategoryTabBlur: {
    backgroundColor: P.accent,
  },
  selectedCategoryTabText: {
    color: P.onAccent,
    fontWeight: 'bold',
  },
  categoryTabText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    fontWeight: '600',
    color: fg(0.7),
  },
  categoryDragHandle: {
    marginLeft: 6,
    paddingHorizontal: 6,
    paddingVertical: 4,
  },
  serviceDragHandle: {
    marginLeft: 4,
    paddingHorizontal: 2,
    justifyContent: 'center',
  },
  // Matches the section cards: same radius scale, same accent-tinted border,
  // same rose tint-shadow, so a service card reads as the same material.
  // elevation: 0 (Android only) — doubly at risk: surf(0.1) is a
  // translucent fill that lets Android's elevation shadow bleed straight
  // through as a dark ring, AND overflow:'hidden' + borderRadius clips
  // whatever shadow remains to the rounded outline instead of letting it
  // fade outward. iOS keeps its shadow via shadow* above.
  serviceItemCard: {
    borderRadius: RADIUS.card,
    overflow: 'hidden',
    backgroundColor: surf(0.1),
    borderWidth: 1,
    borderColor: accentBorder,
    shadowColor: CARD_SHADOW_COLOR,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: isDark ? 0.18 : 0.12,
    shadowRadius: 8,
    elevation: 0,
  },
  serviceCardBlur: {
    flex: 1,
  },
  serviceItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  serviceImageContainer: {
    position: 'relative',
    width: 60,
    height: 60,
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 12,
  },
  serviceImage: {
    width: 60,
    height: 60,
  },
  serviceImagePlaceholder: {
    width: 60,
    height: 60,
    backgroundColor: surf(0.3),
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 12,
  },
  imageCountBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    backgroundColor: 'rgba(0,0,0,0.6)',
    borderRadius: 10,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  imageCountText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10,
    color: '#fff',
  },
  serviceInfo: {
    flex: 1,
    marginRight: 10,
  },
  serviceName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    color: P.text,
    marginBottom: 4,
  },
  serviceNameRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  // Red on every theme, like a notification badge: it marks a service put
  // back for the provider that still needs a price and time.
  attentionDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#D93025',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  attentionDotText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 13,
  },
  attentionNote: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '700',
    color: '#D93025',
    marginTop: 6,
  },
  serviceDescription: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    color: fg(0.6),
    marginBottom: 6,
  },
  serviceDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  serviceDuration: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    color: fg(0.68),
  },
  servicePrice: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    fontWeight: 'bold',
  },
  serviceActions: {
    gap: 8,
  },
  editServiceButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: surf(0.4),
    justifyContent: 'center',
    alignItems: 'center',
  },
  editServiceText: {
    fontSize: 14,
    // Unset, it fell back to black: unseen on a dark theme's dark circle.
    color: P.text,
  },
  deleteServiceButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,100,100,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  deleteServiceText: {
    fontSize: 18,
    color: '#c00',
    fontWeight: 'bold',
  },
  addServiceButton: {
    borderRadius: 15,
    overflow: 'hidden',
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: edge(0.2),
  },
  addServiceBlur: {
    paddingVertical: 15,
    alignItems: 'center',
    backgroundColor: surf(0.1),
  },
  addServiceText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
  },
  // Service Cards
  categoryServicesContainer: {
    gap: 12,
  },


  // Required-field asterisk
  requiredStar: {
    // Scaled with inputLabel (14 → 11): at the old 13 it outweighed the label
    // it was marking. Softened too — it's a marker, not a warning.
    color: 'rgba(229,57,53,0.85)',
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 11,
  },

  // Duration quick-picker chips
  durationChip: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: edge(0.14),
    backgroundColor: surf(0.45),
  },
  durationChipText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    color: fg(0.7),
  },
  durationChipTextActive: {
    color: '#fff',
  },

  // Bottom-sheet modals (template picker, add category)
  templateSheet: { ...readableSheet,
    height: '82%',
    marginTop: 'auto',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
    // Below templateCard/categoryTypeCard's surf(0.55): a sheet backdrop
    // brighter than the cards sitting on it (0.75 in dark mode washes out
    // to a near-white panel over BlurView's tint="dark") inverts the surface
    // hierarchy — the container should read dimmer than its contents.
    backgroundColor: surf(0.4),
  },
  sheetHandle: {
    alignSelf: 'center',
    width: 42,
    height: 5,
    borderRadius: 3,
    backgroundColor: surf(0.18),
    marginTop: 10,
    marginBottom: 2,
  },
  templateSheetSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 12,
    color: fg(0.66),
    marginTop: 3,
  },
  templateGroupLabel: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    color: fg(0.6),
    marginTop: 22,
    marginBottom: 4,
  },
  templateScratchCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 18,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    backgroundColor: surf(0.4),
  },
  templateScratchIcon: {
    fontSize: 22,
  },
  templateScratchTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    color: P.text,
  },
  templateScratchSub: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 12,
    color: fg(0.5),
    marginTop: 2,
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 15,
    borderRadius: 16,
    marginTop: 10,
    backgroundColor: surf(0.55),
    borderWidth: 1,
    borderColor: edge(0.06),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  templateName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    color: P.text,
  },
  templateDuration: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 12,
    color: fg(0.5),
    marginTop: 3,
  },
  templateAdd: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
  },
  templateCarouselLabel: {
    marginTop: 20,
    marginBottom: 0,
    paddingHorizontal: 20,
  },
  templateCarousel: {
    flex: 1,
  },
  // Each page is one full screen width (so native pagingEnabled snapping
  // lands cleanly); this padding is what used to be modalContent's
  // horizontal inset, moved inside the page instead of the scroll
  // container.
  templatePageBase: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 24,
  },
  templateVariantBadge: {
    position: 'absolute',
    top: -8,
    left: 12,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: edge(0.14),
    backgroundColor: surf(0.75),
  },
  templateVariantBadgeText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10,
    color: fg(0.7),
  },
  templateDots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    paddingBottom: 12,
  },
  templateDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: surf(0.2),
  },
  templateDotActive: {
    width: 16,
  },

  // Category type picker cards
  categoryTypeGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginTop: 18,
  },
  categoryTypeCard: {
    // Math.floor avoids a sub-pixel rounding overflow that can push the 3rd
    // column onto its own row (3 fractional widths + 2 gaps summing to just
    // over the available width).
    width: Math.floor((screenWidth - 40 - 24) / 3),
    paddingVertical: 16,
    paddingHorizontal: 8,
    borderRadius: 18,
    alignItems: 'center',
    backgroundColor: surf(0.55),
    borderWidth: 1,
    borderColor: edge(0.06),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 2,
  },
  categoryTypeCardUsed: {
    opacity: 0.45,
  },
  categoryTypeLabel: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    color: P.text,
  },
  categoryTypeBlurb: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 10,
    color: fg(0.5),
    textAlign: 'center',
    marginTop: 3,
    lineHeight: 13,
  },


  // Modals
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalSafeArea: {
    flex: 1,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: fg(0.1),
  },
  modalTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 20,
    color: P.text,
  },
  modalCloseButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: surf(0.15),
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseText: {
    color: P.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  modalContent: { ...readableDialog,
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 20,
  },

  // Gradient Picker Modal
  gradientPickerModal: {
    flex: 1,
    marginTop: 100,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    overflow: 'hidden',
  },
  gradientGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
    paddingBottom: 40,
  },
  gradientOption: {
    width: (screenWidth - 75) / 3,
    alignItems: 'center',
    padding: 10,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  gradientOptionSelected: {
    borderColor: P.text,
    backgroundColor: surf(0.3),
  },
  gradientPreview: {
    width: '100%',
    height: 50,
    borderRadius: 10,
    marginBottom: 8,
  },
  gradientName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    color: P.text,
    textAlign: 'center',
  },

  // Service Modal
  // A sheet that sits at the bottom rather than a near-fullscreen panel, so
  // it reads the same as the quick editor on the My Services dashboard. Only
  // ServiceModal uses this rule — the other modals keep modalHeader/
  // modalFooter, which are shared and deliberately untouched.
  serviceModal: {
    marginTop: 'auto',
    height: '92%',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    overflow: 'hidden',
  },
  serviceSheetGrabber: {
    alignSelf: 'center',
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: surf(0.25),
    marginTop: 10,
    marginBottom: 14,
  },
  serviceSheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingBottom: 14,
  },
  serviceSheetEyebrow: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 10,
    letterSpacing: 1.1,
    color: fg(0.6),
    marginBottom: 3,
  },
  serviceSheetTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 21,
    color: P.text,
  },
  // Fields inside the service sheet only. They mirror the quick editor on the
  // My Services dashboard: a small uppercase label over a plain bordered box,
  // no blur and no drop shadow, so the field sits inside the sheet rather than
  // reading as a second raised surface on top of it. The screen-wide
  // inputLabel/inputBlur pair is deliberately left alone — every other step of
  // registration still uses it.
  serviceSheetLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: fg(0.68),
    marginBottom: 6,
  },
  // Group headings — Photos, Scheduling, How clients find this, Safety &
  // aftercare, Extras — plus the heading that opens each tag block inside
  // them. Deliberately a step up from serviceSheetLabel in size, weight and
  // contrast: with 17 blocks in one scroll, a sheet whose headings all render
  // at field-label weight reads as one undifferentiated flow.
  serviceSheetSection: {
    // BakbakOne, per DESIGN_SYSTEM's one rule: uppercase/display type is
    // BakbakOne, sentences are Jura. It's a single-weight face, so there's no
    // fontWeight to set — the letterSpacing carries the caps instead.
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: P.text,
    marginBottom: 8,
  },
  // Hairline above each group heading. The separation is what makes the
  // sections read as sections — the heavier type alone doesn't do it once the
  // form is this long.
  serviceSheetSectionRule: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: surf(0.14),
    marginTop: 12,
    marginBottom: 18,
  },
  serviceSheetHint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 11,
    lineHeight: 17,
    color: fg(0.5),
    marginBottom: 8,
  },
  // "Use: '…'" under the description — a chip, dashed so it reads as an
  // offer rather than a value already chosen.
  serviceSheetSuggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'stretch',
    borderStyle: 'dashed',
    marginTop: 8,
    marginBottom: 6,
  },
  serviceSheetSuggestionText: {
    flex: 1,
  },
  serviceSheetInput: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 15,
    color: P.text,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  serviceSheetInputMultiline: {
    minHeight: 84,
    paddingTop: 12,
    textAlignVertical: 'top',
  },
  // A field that opens a picker rather than the keyboard — same box as
  // serviceSheetInput, with the value and its chevron on one line.
  serviceSheetSelect: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  serviceSheetSelectText: {
    flex: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 15,
    lineHeight: 18,
    color: P.text,
  },
  serviceSheetPairRow: {
    flexDirection: 'row',
    gap: 12,
  },
  serviceSheetPairItem: {
    flex: 1,
  },
  // Shown in the sheet instead of the Alert.alert the footer used to raise, so
  // the reason a save didn't go through stays next to the button that refused.
  serviceSheetError: {
    color: '#FF453A',
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    marginBottom: 10,
  },
  serviceSheetFooter: {
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 8,
  },
  serviceSheetSave: {
    borderRadius: 16,
    paddingVertical: 15,
    alignItems: 'center',
  },
  serviceSheetSaveText: {
    fontFamily: 'BakbakOne-Regular',
    color: '#FFFFFF',
    fontSize: 15,
  },

  // Small Modal (Add Category Modal)
  smallModal: {
    marginHorizontal: 30,
    marginTop: 'auto',
    marginBottom: 'auto',
    padding: 25,
    borderRadius: 30,
    backgroundColor: surf(0.95),
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  smallModalTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
    color: P.text,
    marginBottom: 20,
    textAlign: 'center',
  },
  smallModalButtons: {
    flexDirection: 'row',
    gap: 15,
    marginTop: 20,
  },

  // Transfer Modal
  transferModal: {
    marginHorizontal: 25,
    marginTop: 'auto',
    marginBottom: 'auto',
    padding: 30,
    borderRadius: 25,
    overflow: 'hidden',
  },
  transferGradient: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  transferTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 22,
    color: P.text,
    textAlign: 'center',
    marginBottom: 10,
  },
  transferSubtitle: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 14,
    color: fg(0.7),
    textAlign: 'center',
    marginBottom: 25,
    lineHeight: 20,
  },
  transferButtons: {
    gap: 12,
    marginTop: 20,
  },
  transferButton: {
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: '#AF9197',
    alignItems: 'center',
  },
  transferButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    color: '#1A1815',
  },
  skipButton: {
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: edge(0.2),
    alignItems: 'center',
    backgroundColor: surf(0.3),
  },
  skipButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    color: P.text,
  },
  transferError: {
    fontSize: 13,
    color: '#D32F2F',
    textAlign: 'center',
    marginTop: 8,
    paddingHorizontal: 4,
  },
  transferLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  transferLoadingText: {
    fontSize: 13,
    color: '#AF9197',
    fontStyle: 'italic',
  },

  // Buttons
  cancelButton: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 20,
    borderWidth: 2,
    borderColor: edge(0.2),
    alignItems: 'center',
    backgroundColor: surf(0.2),
  },
  cancelButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    color: P.text,
  },
  saveButton: {
    flex: 2,
    paddingVertical: 14,
    borderRadius: 20,
    backgroundColor: '#AF9197',
    alignItems: 'center',
  },
  saveButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    color: '#1A1815',
  },

  // Carousel
  carouselContainer: {
    alignItems: 'center',
  },
  carouselContent: {
    gap: 10,
  },
  carouselImageContainer: {
    position: 'relative',
    borderRadius: 12,
    overflow: 'hidden',
    marginRight: 10,
  },
  carouselImage: {
    borderRadius: 12,
  },
  removeImageButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: 'rgba(255,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  removeImageIcon: {
    color: '#fff',
    fontSize: 14,
    fontWeight: 'bold',
  },
  addImageButton: {
    borderRadius: 12,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: edge(0.3),
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: surf(0.2),
  },
  addImageIcon: {
    fontSize: 24,
    color: fg(0.5),
  },
  addImageText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 10,
    color: fg(0.5),
  },
  carouselDots: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 10,
  },
  // Sits on the first thumbnail so "the first one leads your service" is
  // visible on the strip itself, not only in the hint below it.
  coverBadge: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    backgroundColor: 'rgba(0,0,0,0.6)',
  },
  coverBadgeText: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  // Bottom-right so it never sits under the remove button (top-right) or the
  // Cover badge (bottom-left).
  carouselHint: {
    marginTop: 8,
    fontSize: 11,
    color: fg(0.45),
    textAlign: 'center',
  },
  carouselDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: surf(0.2),
  },
  carouselDotActive: {
    backgroundColor: P.accent,
  },

  // Accent Color Picker Modal
  accentPickerModal: {
    flex: 1,
    marginTop: 150,
    borderTopLeftRadius: 25,
    borderTopRightRadius: 25,
    overflow: 'hidden',
  },
  accentPickerSubtitle: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 14,
    color: fg(0.6),
    textAlign: 'center',
    marginBottom: 20,
  },
  accentColorGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
    justifyContent: 'center',
    paddingBottom: 40,
  },
  accentColorOption: {
    width: (screenWidth - 90) / 4,
    alignItems: 'center',
    padding: 10,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: 'transparent',
  },
  accentColorOptionSelected: {
    borderColor: P.text,
    backgroundColor: surf(0.3),
  },
  accentColorSwatch: {
    width: 50,
    height: 50,
    borderRadius: 25,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 3,
  },
  accentColorName: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 10,
    color: P.text,
    textAlign: 'center',
  },

  // Preview Modal - Matches ProviderProfileScreen exactly
  previewContainer: {
    flex: 1,
  },
  previewSafeArea: {
    flex: 1,
  },
  // Full-bleed, exactly like ProviderProfileScreen/ProviderMyProfileScreen's
  // heroImage. A fixed height (this was 340) cut the backdrop off partway
  // through the hero block — the logo, name, rating and years-experience
  // stack runs past 340pt once the status inset and header are counted — so
  // the bare PP.bg showed through behind the lower hero text while the
  // content sheet still floated over it. The sheet below is opaque, so
  // extending to the bottom changes nothing except covering that gap.
  previewHeroImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  previewHeaderFloating: { position: 'absolute', top: 0, left: 0, right: 0 },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  previewBackButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: surf(0.25),
    borderRadius: 20,
  },
  previewBackText: {
    fontSize: 24,
    fontFamily: 'BakbakOne-Regular',
    color: '#fff',
  },
  previewBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    backgroundColor: 'rgba(0,0,0,0.3)',
    borderRadius: 15,
  },
  previewBadgeText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    color: '#fff',
    letterSpacing: 1,
  },
  previewScrollContent: {
    flex: 1,
  },
  previewScrollContentContainer: {
    paddingBottom: 40,
  },
  previewHeroTextShadow: {
    textShadowColor: fg(0.55),
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 8,
  },
  // The content sheet rises over the hero photo with its own large top
  // corners — same floating-card-over-photo composition as
  // ProviderProfileScreen's contentSheet.
  previewContentSheet: {
    borderTopLeftRadius: PREVIEW_SHEET_LIP_RADIUS,
    borderTopRightRadius: PREVIEW_SHEET_LIP_RADIUS,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 6,
  },
  // Radius + overflow live on this INNER view, separate from
  // previewContentSheet's shadow — iOS silently drops a view's shadow when
  // overflow:'hidden' is set on that same view, so clip and shadow must be on
  // different layers. Without the clip the opaque PP.bg painted as a hard
  // square over the hero backdrop (the rounded top corners never actually cut),
  // which read as the sheet chopping the hero off. Mirrors
  // ProviderMyProfileScreen's contentSheet/contentSheetClip pair exactly.
  previewContentSheetClip: {
    minHeight: screenHeight,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 60,
    borderTopLeftRadius: PREVIEW_SHEET_LIP_RADIUS,
    borderTopRightRadius: PREVIEW_SHEET_LIP_RADIUS,
    overflow: 'hidden',
  },
  // Logo — same 148x148 dimensions as ProviderProfileScreen
  previewLogoContainer: {
    alignItems: 'center',
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  previewLogoWrapper: {
    position: 'relative',
    width: 148,
    height: 148,
  },
  previewProviderLogo: {
    width: 148,
    height: 148,
    borderRadius: 74,
    borderWidth: 4,
    borderColor: 'rgba(255, 253, 251, 0.9)',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 14,
    elevation: 10,
  },
  previewLogoGloss: {
    position: 'absolute',
    top: 0,
    left: 0,
    width: 148,
    height: 148,
    borderRadius: 74,
  },
  // Provider Info - Centered
  previewProviderInfoCenter: {
    alignItems: 'center',
    marginBottom: 30,
    paddingHorizontal: 20,
  },
  previewProviderNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 4,
  },
  previewProviderNameLarge: {
    fontFamily: 'Prata-Regular',
    fontSize: 30,
    lineHeight: 40,
    textAlign: 'center',
  },
  previewMetaText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    letterSpacing: 1.2,
    textAlign: 'center',
    marginBottom: 10,
  },
  // Rating
  previewRatingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    marginBottom: 8,
  },
  previewStars: {
    flexDirection: 'row',
    gap: 3,
  },
  previewStar: {
    fontSize: 12,
    color: '#FFD700',
  },
  previewRatingText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 13,
    marginLeft: 4,
  },
  previewYearsText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '800',
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 10,
    opacity: 0.9,
    letterSpacing: 0.4,
  },
  // Slots with Bell
  // Mirrors ProviderProfileScreen's linkOnlyBook* styles.
  previewLinkOnlyBookBlock: {
    alignItems: 'center',
    gap: 10,
    marginBottom: 4,
  },
  previewLinkOnlyBookRow: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  previewLinkOnlyBookButton: {
    height: 46,
    flex: 1,
    borderRadius: 23,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  previewLinkOnlyBookText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 15,
    letterSpacing: 1,
  },
  previewLinkOnlySocialButton: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewLinkOnlyCaption: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '600',
  },
  previewSlotsPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    paddingHorizontal: 16,
    paddingVertical: 10,
    marginBottom: 4,
  },
  previewSlotsCardHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 20,
  },
  previewSlotsText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    zIndex: 2,
  },
  previewBellButtonInline: {
    padding: 4,
    borderRadius: 12,
    backgroundColor: surf(0.3),
    zIndex: 2,
  },
  // Generic frosted card — About / Reviews / Contact
  previewCard: {
    padding: 22,
    borderRadius: 26,
    marginBottom: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    shadowColor: '#B87E92',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  previewCardHighlight: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 40,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
  },
  previewSectionTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
    marginBottom: 15,
  },
  previewSectionTitleNoCard: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 18,
    marginBottom: 15,
  },
  previewAboutText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 10,
  },
  previewMoreButton: {
    alignSelf: 'flex-start',
  },
  previewMoreButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    fontWeight: 'bold',
  },

  // Services Section
  previewServicesSection: {
    marginBottom: 20,
  },
  previewCategoryTabs: {
    marginBottom: 15,
    maxHeight: 60,
  },
  previewCategoryTabsContent: {
    gap: 12,
    paddingVertical: 8,
  },
  previewSelectedCategoryDescription: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 14,
    marginTop: -6,
  },
  previewCategoryServicesContainer: {
    gap: 12,
  },
  previewServiceItemCard: {
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    padding: 15,
    marginBottom: 12,
    shadowColor: '#B87E92',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  previewServiceItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  previewServiceImage: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginRight: 12,
  },
  previewServiceImagePlaceholder: {
    width: 60,
    height: 60,
    borderRadius: 30,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  previewServiceImagePlaceholderText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 22,
  },
  previewServiceItemInfo: {
    flex: 1,
    marginRight: 10,
  },
  previewServiceItemName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    marginBottom: 4,
  },
  previewServiceItemDesc: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 12,
    marginBottom: 6,
  },
  previewServiceItemDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  previewServiceItemDuration: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
    fontSize: 11,
  },
  previewServiceItemPrice: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    fontWeight: 'bold',
  },
  // Book Button
  previewBookButton: {
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  previewBookButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    fontWeight: 'bold',
    color: '#fff',
  },
  // Contact rows — matches ProviderProfileScreen's contactRow layout
  previewContactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  previewContactLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '800',
  },
  previewContactValue: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '700',
    flex: 1,
    textAlign: 'right',
    paddingLeft: 16,
  },
  previewContactAction: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '800',
  },
  previewContactButton: {
    paddingVertical: 16,
    borderRadius: 28,
    alignItems: 'center',
    marginTop: 16,
    shadowColor: '#B87E92',
    shadowOffset: { width: 0, height: 5 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 5,
  },
  previewContactButtonText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 13,
    letterSpacing: 0.6,
    color: '#fff',
  },
  // Portfolio — Pinterest-style two-column masonry, matching ProviderProfileScreen
  previewPortfolioSection: {
    marginTop: 20,
    marginBottom: 20,
  },
  previewPortfolioColumns: {
    flexDirection: 'row',
    gap: 12,
  },
  previewPortfolioColumn: {
    flex: 1,
    gap: 12,
  },
  previewPortfolioTile: {
    borderRadius: 18,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    // elevation: 0 (Android only) — overflow:'hidden' + borderRadius + a
    // non-zero elevation clips Android's shadow to the rounded outline
    // instead of letting it fade outward, showing as a dark ring. iOS keeps
    // its shadow via shadow* above.
    elevation: 0,
  },
  // Venue strip — same tile size as the client profile's Venue block in
  // ProviderAdditionalInfoSection (150x105), not a masonry tile.
  previewVenueStrip: {
    gap: 10,
    paddingRight: 8,
  },
  previewVenueTile: {
    width: 150,
    height: 105,
    borderRadius: 14,
    overflow: 'hidden',
  },
  previewVenueImage: {
    width: '100%',
    height: '100%',
  },
  previewPortfolioCaptionWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 10,
    paddingTop: 14,
    paddingBottom: 8,
    backgroundColor: 'rgba(0,0,0,0.32)',
  },
  previewPortfolioCaption: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 11,
    color: '#fff',
  },

  // Accent Color Preview
  accentColorPreview: {
    width: '100%',
    height: 60,
    borderRadius: 15,
    marginBottom: 10,
  },

  // Category Edit Hint
  categoryEditHint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 10,
    fontWeight: '600',
    color: fg(0.55),
    marginTop: 2,
  },

  // Add-Ons Styles
  addAddOnRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 10,
  },
  addAddOnButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#AF9197',
    justifyContent: 'center',
    alignItems: 'center',
  },
  addAddOnButtonText: {
    fontSize: 24,
    color: '#1A1815',
    fontWeight: 'bold',
  },

  // ── Chip select — styled like the service template cards (templateCard)
  // so tag options read as small pickable cards, not flat pills. ──
  chipGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    backgroundColor: surf(0.55),
    borderWidth: 1,
    borderColor: edge(0.06),
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 1,
  },
  chipWarning: {
    backgroundColor: '#FF6868',
    borderColor: '#FF6868',
  },
  chipText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    color: P.text,
  },
  chipTextActive: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    color: '#fff',
  },

  // ── Safety card (Aesthetics) ──
  safetyCard: {
    backgroundColor: 'rgba(156,39,176,0.07)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(156,39,176,0.18)',
    padding: 16,
    gap: 12,
  },
  // The Treatment Safety card's heading is the same class of subheading as
  // serviceSheetSection and sits in the same sheet, so it takes the same face —
  // only the colour differs, since the safety card is deliberately its own.
  safetySectionTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    color: '#6A1B9A',
    marginBottom: 2,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  toggleInfo: {
    flex: 1,
    marginRight: 12,
  },
  toggleLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 13,
    fontWeight: '800',
    color: fg(0.85),
  },
  toggleHint: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 12,
    fontWeight: '600',
    color: fg(0.6),
    marginTop: 1,
  },


  releaseDayBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: edge(0.12),
    backgroundColor: surf(0.04),
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginTop: 10,
  },
  releaseDayBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: fg(0.75),
  },

  // ── Tab switcher ──
  // ── Policies step ──
  // Matched to the Profile tab's hierarchy. These were the only headings on
  // the screen with no fontFamily at all, so they rendered in the OS default
  // while everything around them used the app's two fonts.
  policySectionTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 17,
    color: fg(0.82),
    marginBottom: 12,
  },
  // 10px uppercase at 0.42 alpha with 1.3 tracking was the faintest text on the
  // screen — these are section labels, not fine print. Bigger, less spaced out,
  // and much closer to full strength.
  policyLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: fg(0.72),
    marginBottom: 8,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
    marginBottom: 4,
  },
  // Unselected pills sit on the surface ramp with a hairline edge rather than a
  // flat fg() wash — fg() is the *text* ramp, so using it as a fill read muddy.
  policyPill: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: surf(isDark ? 0.16 : 0.9),
    borderWidth: 1,
    borderColor: edge(isDark ? 0.14 : 0.13),
  },
  policyPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: fg(0.55),
  },
  policyNote: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: edge(isDark ? 0.16 : 0.14),
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: P.text,
    backgroundColor: surf(isDark ? 0.16 : 0.92),
  },
  addressHint: {
    fontSize: 13,
    fontWeight: '600',
    color: fg(0.72),
    marginTop: 6,
    marginBottom: 4,
    lineHeight: 18,
  },

  });
};

// This screen never follows the APP's dark mode setting — nothing here reads
// useTheme().isDarkMode. It DOES follow the provider's own chosen theme
// (which can itself be a dark preset) once they're past first-time signup;
// see InfoRegChromeContext/resolveChromeTheme above for how that's decided
// and provided.

/** The themed style sheet for the 13 sub-components declared earlier in this
 *  file — reads the chrome theme InfoRegScreen provides via
 *  InfoRegChromeContext rather than taking it as a prop each. */
// Styles are rebuilt when the window changes rather than frozen at module
// load, so the tile grids below still divide the real screen width after a
// rotation or in split-screen.
const useScreenStyles = () => {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const theme = useContext(InfoRegChromeContext);
  return useMemo(() => makeStyles(theme, screenWidth, screenHeight), [theme, screenWidth, screenHeight]);
};

/** Colours for inline props that a StyleSheet can't carry —
 *  `placeholderTextColor`, `<Ionicons color>`, `trackColor`, etc. Same
 *  context-provided theme the sheet above is built from. */
const useChrome = () => {
  const theme = useContext(InfoRegChromeContext);
  return useMemo(() => ({
    fg: fgForTheme(theme),
    surf: surfForTheme(theme),
    onAccent: theme.onAccent,
  }), [theme]);
};

export default InfoRegScreen;
