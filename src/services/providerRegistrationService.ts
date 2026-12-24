// src/services/providerRegistrationService.ts
// Phase 2: Provider registration — save to and load from Supabase
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as FileSystem from 'expo-file-system/legacy';
import * as Location from 'expo-location';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
// Only for getSize (reading an image's true pixel dimensions) — this service
// renders nothing.
import { Image as RNImage } from 'react-native';
import { logger } from '../utils/logger';
import { geocodeUkPlace, isInUk } from './ukGeocode';
import { themeBrandingColours } from '../constants/providerThemes';
import { toReleaseTime } from '../utils/bookingHorizon';
import type { ServiceImageDraft, ServiceImageFit } from '../utils/serviceImageDraft';
import type { ServiceTypeKey } from '../constants/serviceTypes';
import { audiencesOfRow, type ServiceAudienceKey } from '../features/providers/serviceTags';
import { normalizeServiceImages } from '../utils/serviceImageDraft';
export type { ServiceImageDraft, ServiceImageFit } from '../utils/serviceImageDraft';
import {
  getMyProviderAddOns,
  getProviderBookingPolicies,
  getProviderLogoUrlByUserId,
  getProviderServicePositions,
  getProviderServiceDescriptionSnapshots,
  getProviderRegistrationCore,
  getProviderRegistrationDetails,
  getProviderRegistrationRecord,
  insertProviderRegistrationRow,
  mergeProviderAutomationSettings,
  promoteUserToProvider,
  providerSlugExists,
  removeStorageObjects,
  listUserStorageObjectPaths,
  replaceProviderAddOns,
  replaceProviderServiceCatalog,
  saveProviderBookingPolicies,
  saveProviderServiceRow,
  setMyProviderFullAddress,
  updateProviderRegistrationRow,
  uploadPublicStorageObject,
} from './databaseService';
import { collapseDuplicateSavedServices } from '../features/provider-registration/serviceDraft';
import { serviceDescriptionsMatch, type ExpectedServiceDescription } from '../features/provider-registration/serviceDescriptionVerification';
import { normalizeSectionOrder, type PageBlockKey } from '../features/providers/page/sectionOrder';
import { normalizeSectionTitles, type SectionTitles } from '../features/providers/page/sectionTitles';
import { normalizePagePhotoPicks, type PagePhotoPicks } from '../features/providers/page/pagePhotoPicks';
import type { DbProvider, BusinessType, LogoFraming, ProviderBookingMode } from '../types/database';
import { menuPositions } from '../features/provider-registration/menuPositions';
import {
  reconcileAddressReleasePolicy,
  type AddressReleasePolicy,
} from '../features/business-details/options';
import {
  addOnKeysForSavedService,
  buildAddOnSaveItems,
  libraryItemFromRow,
  type AddOnLibraryItem,
} from '../features/provider-registration/addOnLibrary';

// ── Shared types (mirror InfoRegScreen / ProviderMyProfileScreen) ───────────

export interface ServiceData {
  id: number;
  // The real services.id when this service already exists in the DB — null
  // for one created in this editing session. Threaded through to
  // replace_provider_services so it can update the row in place instead of
  // deleting and recreating it under a new id, which used to silently break
  // any cart item or booking pointing at the old one (bookings.service_id is
  // ON DELETE SET NULL — 96% of live bookings had already lost this link).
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
   *  features/provider-registration/addOnLibrary). Add-ons are the
   *  provider's own list now, not this service's. */
  addOnKeys: string[];
  tags: string[];
  techniqueTags: string[];
  outcomeTags: string[];
  occasionTags: string[];
  trendNames: string[];
  isPregnancySafe: boolean;
  patchTestRequired: boolean;
  minAge: number | null;
  contraindications: string[];
  aftercareNotes: string;
  serviceType: ServiceTypeKey | '';
  // Hair types this service suits (HAIR_TYPES vocabulary). Empty = suits all.
  hairTypesSuitable: string[];
  skinTonesSuitable?: string[];
  // Who this specific service is for: any mix of women, men and kids, or
  // everyone alone. Empty = not stated, read as "everyone".
  audiences: ServiceAudienceKey[];
  /** Put back for the provider after it was lost, and still needs a price
   *  and time. Hidden from clients until the provider saves it. */
  needsAttention?: boolean;
}

export interface ProviderRegistrationData {
  providerName: string;
  providerService: string;
  customServiceType: string;
  location: string;
  aboutText: string;
  /** Monthly release day (1-31): next month opens for booking on this day
   *  (utils/bookingHorizon) and bell followers are told. null = rolling
   *  window instead. Edited here (Edit Profile) AND in Scheduling &
   *  Availability; both write the same automation_settings key, so a change
   *  on one shows on the other. */
  scheduleReleaseDay: number | null;
  /** True only when the provider changed the release day on this screen
   *  since it loaded. The save writes the day only then, so saving Edit
   *  Profile never puts back an older day over one just set in Scheduling. */
  scheduleReleaseDayEdited?: boolean;
  /** 'HH:MM', UK time, the release day opens. Same edited-here rule. */
  scheduleReleaseTime: string;
  scheduleReleaseTimeEdited?: boolean;
  gradient: [string, string, ...string[]];
  // True only when `providers.gradient` was genuinely non-null in the DB —
  // computed BEFORE the `gradient` field above gets its hardcoded fallback
  // applied, so it still distinguishes "no gradient saved yet" (fall back to
  // the resolved theme's own hero colour) from "gradient saved" the same way
  // ProviderProfileScreen's raw-DB read does. Checking `gradient.length >= 2`
  // downstream doesn't work for that, since `gradient` above is never empty
  // by the time callers see it.
  hasCustomGradient: boolean;
  accentColor: string;
  profileTheme: string; // encoded colour-theme key (see src/constants/providerThemes.ts)
  /** Branding → Layout: the provider's own section order; null follows the page style. */
  sectionOrder?: PageBlockKey[] | null;
  /** Branding → Layout: the provider's own section names; null keeps the style's headings. */
  sectionTitles?: SectionTitles | null;
  /** Branding → Business Name Font (providers.brand_font), read only so
   *  previews letter the name as the profile does. Branding saves it. */
  brandFont?: string | null;
  /** Branding → A photo of you and A cut-out of you (providers.portrait_url,
   *  cutout_url), and the photos picked in Preview → Options for the spots
   *  further down the page (page_photo_picks): read only, so Info Reg's
   *  preview shows them as the page does. Branding saves them. */
  portraitUrl?: string | null;
  cutoutUrl?: string | null;
  pagePhotoPicks?: PagePhotoPicks | null;
  logo: string | null;
  /** How the logo sits in each Home card. Null = fill and centre. Cleared
   *  whenever a new logo is picked, since it describes the old image. */
  logoFraming: LogoFraming | null;
  categories: Record<string, ServiceData[]>;
  /** The provider's add-ons (universal add-ons). undefined = not loaded (a
   *  failed read, or a form built without its catalogue): a save then
   *  leaves add-ons exactly as they are rather than replacing them with
   *  nothing. [] = loaded, and there are none. */
  addOnLibrary?: AddOnLibraryItem[];
  // Shown to clients under the category tab once selected — keyed the same
  // as `categories`, but optional per key since older/imported categories
  // may not have one yet.
  categoryDescriptions: Record<string, string>;
  /** Every macro service type this provider offers, locked from what they
   *  ticked at sign-up. `providerService` above stays the headline/primary
   *  and is always the first entry. */
  serviceCategories: string[];
  /** categoryName -> which macro service type that category sits under, so
   *  the Business Profile can group the menu by type. Keyed the same as
   *  `categories`. A key missing here belongs to the headline type, which is
   *  what every category meant before types were plural. */
  categoryServiceTypes: Record<string, string>;
  // Contact info displayed to clients
  phone: string;
  email: string;
  instagram: string;
  website: string;
  tiktok: string;
  // Set via the separate Communications settings screen, not this form —
  // but the client-facing Contact card gates which rows show by these, so a
  // faithful preview of that card needs them too.
  whatsapp: string;
  preferredContactMethods: string[];
  // When set, clients booking this provider are sent to this URL (Fresha,
  // Treatwell, Acuity, etc.) instead of Cerviced's in-app booking flow.
  externalBookingUrl: string;
  /** Written only when the providers row is first created — from the
   *  sign-up answer. Switching mode later is its own action, not a side
   *  effect of an ordinary profile save. Omitted = 'cerviced'. */
  bookingMode?: ProviderBookingMode;
  yearsExperience: string;
  // Address privacy
  // '' is this form's "not answered yet"; the four real values are the
  // canonical BusinessType union.
  businessType: BusinessType | '';
  // Edited in Services & Pricing. No longer asked at sign-up (removed in #67);
  // only accounts that signed up before then have one staged on `users`.
  teamSize: 'solo' | 'small_team' | 'large_team' | '';
  accessibilityNotes: string;
  /** providers.terms_accepted_at — stamped once, on first publish. Read-only
   *  from the app's side: nothing ever clears or re-stamps it, so its presence
   *  is the answer to "has this provider accepted CERVICED's terms". */
  termsAcceptedAt: string | null;
  languagesSpoken: string[];
  preferredPaymentMethods: string[];
  // Drives providers.price_tier — the client-facing price filter/badge
  // (SearchScreen/HomeScreen) already reads this column, this form is its
  // first writer.
  priceRange: 'budget' | 'mid' | 'premium' | 'luxury' | '';
  priceBands: string[];
  // providers.service_locations — "Areas you cover", edited in About You
  // (mobile providers only): towns ("London") and areas ("Shoreditch,
  // London") as AreaPicker writes them, matched by the client Search "City"
  // filter alongside `location` (see src/utils/providerCity.ts). Only the
  // first insert writes it from here; updates leave it to About You.
  serviceLocations: string[];
  fullAddress: string;
  /** Private arrival/access instructions, released to a booked client only
   * when their appointment location has been released. */
  howToGetThere: string;
  /** Public "How to get there" on the profile (providers.public_directions)
   * — stations, parking, landmarks. Never door codes; those are howToGetThere. */
  publicDirections: string;
  /** Coordinates returned by the address picker for this exact address.
   *  Kept in form state only and written atomically with fullAddress. */
  fullAddressCoordinates: { latitude: number; longitude: number } | null;
  /** null is a real value, not a missing one: it means this provider shares
   *  no address at all. That's the default (and the only default) for mobile,
   *  so this must stay nullable — coercing it to 'on_confirmation' on write
   *  is how a mobile provider's home address would start auto-releasing to
   *  every confirmed client. Always run it through
   *  reconcileAddressReleasePolicy() with the business type. */
  addressReleasePolicy: AddressReleasePolicy | null;
  // Cover photo set via Branding & Style (providers.background_image_url) —
  // not editable from this form, but the client-facing hero uses it as the
  // backdrop instead of the gradient when set, so any faithful preview of
  // that hero needs it too.
  backgroundImage: string | null;
  isVerified: boolean;
  // Denormalised average (providers.rating) — same value clients see.
  rating: number;
  // Descriptive policy text set via this form's own Policies tab
  // (providers.booking_policies, JSONB) — read-only mirror here.
  bookingPolicies: {
    cancelNotice?: string;
    cancelPenalty?: string;
    cancelCustomFee?: string;
    cancelNote?: string;
    rescheduleNotice?: string;
    maxReschedules?: string;
    rescheduleWithin?: string;
    depositRequired?: boolean;
    depositOnly?: boolean;
    depositType?: string;
    depositAmount?: string;
    noShowAction?: string;
    policyImageUrl?: string;
    policyImageUrls?: string[];
  } | null;
  // Enforced cancellation window (providers.cancellation_notice_hours) — set
  // from Policies, not this form. The database keeps bookingPolicies.cancelNotice
  // saying the same thing (keep_cancel_notice_in_step), and wins if they differ.
  cancellationNoticeHours: number;
}

// ── Internal helpers ─────────────────────────────────────────────────────────

function isLocalUri(uri: string): boolean {
  return (
    uri.startsWith('file://') ||
    uri.startsWith('content://') ||
    uri.startsWith('ph://')
  );
}

/**
 * What a file actually IS, read from its own first bytes.
 *
 * The extension is not evidence. Callers invent the storage path — the
 * service-image uploader hardcodes `.jpg` for every photo regardless of the
 * asset — and this function used to derive Content-Type from that invented
 * name, so a HEIC picked straight out of the photo library was stored as
 * `.jpg` and served as `image/jpeg`. iOS decodes it anyway, which is exactly
 * why it went unnoticed; Android and web can't, and show a broken image.
 *
 * Returns null for bytes we don't recognise, which the caller treats as
 * "trust nothing and fall back", rather than guessing JPEG.
 */
function sniffImageType(
  bytes: Uint8Array,
): { mime: string; ext: string } | null {
  const at = (i: number): number => bytes[i] ?? -1;
  const ascii = (start: number, length: number): string =>
    String.fromCharCode(...Array.from(bytes.slice(start, start + length)));

  if (at(0) === 0xff && at(1) === 0xd8 && at(2) === 0xff)
    return { mime: 'image/jpeg', ext: 'jpg' };
  if (at(0) === 0x89 && ascii(1, 3) === 'PNG')
    return { mime: 'image/png', ext: 'png' };
  if (ascii(0, 3) === 'GIF') return { mime: 'image/gif', ext: 'gif' };
  if (ascii(0, 4) === 'RIFF' && ascii(8, 4) === 'WEBP')
    return { mime: 'image/webp', ext: 'webp' };
  // ISO-BMFF container: the brand at offset 8 says whether it's HEIC/HEIF or
  // AVIF. Labelling these honestly doesn't make Android able to DECODE them —
  // that needs transcoding to JPEG at pick time — but a correct Content-Type
  // means the failure is visible and diagnosable instead of silent.
  if (ascii(4, 4) === 'ftyp') {
    const brand = ascii(8, 4);
    if (brand === 'avif' || brand === 'avis')
      return { mime: 'image/avif', ext: 'avif' };
    if (
      ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'hevm', 'hevs', 'mif1', 'msf1'].includes(
        brand,
      )
    )
      return { mime: 'image/heic', ext: 'heic' };
  }
  return null;
}

/** Longest side, in pixels, of any photo this app uploads. The largest a
 *  photo is ever shown is full screen width, 1,290 px on the biggest iPhone,
 *  and an Explore card is a few hundred. At 2,048 a portrait photo is still
 *  1,536 px wide, so nothing looks softer anywhere, while a 4,000-8,000 px
 *  original's 3-7 MB drops to roughly 400-700 KB. */
export const MAX_UPLOAD_IMAGE_EDGE_PX = 2048;

/** Tallest a 'document' upload is kept. High enough that a long policy sheet
 *  keeps its full width, low enough that a very long screenshot can't make a
 *  bitmap too big for the phone to hold (2,048 x 8,192 is about 64 MB). */
export const MAX_DOCUMENT_IMAGE_HEIGHT_PX = 8192;

/** The most bytes one upload may be: every image bucket's file_size_limit
 *  (migration 20260904084643_bound_image_bucket_uploads). Storage refuses
 *  anything bigger with "The object exceeded the maximum allowed size". */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/** JPEG qualities tried, in order, on an upload that is still over
 *  MAX_UPLOAD_BYTES after shrinking. */
const OVER_LIMIT_JPEG_QUALITIES = [0.8, 0.6] as const;

/** What an upload is for, which sets its size and its format.
 *  A 'photo' fits its longest side in MAX_UPLOAD_IMAGE_EDGE_PX and is always
 *  uploaded as a JPEG: a photo kept as a PNG is several times the size (6-12
 *  MB at 2,048 px, over the buckets' limit) and every client who sees it
 *  downloads all of it (owner, 2026-12-10).
 *  A 'logo' fits the same edge but keeps a PNG, for its transparency.
 *  A 'document' (the detailed policy image) keeps a PNG, so its text stays
 *  sharp. It is read top to bottom at full screen width, and can be
 *  pinch-zoomed, so its width is what has to stay sharp: capping a long sheet
 *  by its height left a 1,179 x 6,000 screenshot about 400 px wide, which
 *  reads blurry at full width.
 *  A 'cutout' (a photo of someone with the background taken away, as
 *  iPhone's press-and-hold makes, saved by Photos as a HEIC or a PNG) is
 *  uploaded as a see-through PNG, at most MAX_CUTOUT_EDGE_PX, when it has
 *  see-through parts; any other picture uploads as a photo. */
export type UploadImageShape = 'photo' | 'logo' | 'document' | 'cutout';

/** Whether PNG bytes carry an alpha channel: the IHDR colour type at byte 25
 *  is 4 (grey + alpha) or 6 (colour + alpha). A cut-out saved from iPhone's
 *  press-and-hold is colour + alpha; a screenshot or an ordinary photo isn't. */
export function pngHasAlpha(bytes: Uint8Array): boolean {
  const png = bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  const colourType = bytes[25];
  return png && (colourType === 4 || colourType === 6);
}

/** The names a HEIF file gives an alpha (see-through) layer. iPhone saves a
 *  lifted-out subject from Photos as a HEIC with one; a camera photo's extra
 *  layers (depth, portrait matte, HDR gain map) are named otherwise. */
const HEIF_ALPHA_MARKERS = ['auxiliary:alpha', 'auxid:1'] as const;

/** How far into a HEIF file to look: its meta box, which names its layers,
 *  sits at the start. */
const HEIF_META_SCAN_BYTES = 256 * 1024;

/** Whether HEIF/HEIC bytes carry an alpha layer (see HEIF_ALPHA_MARKERS). */
export function heifHasAlpha(bytes: Uint8Array): boolean {
  const ascii = (start: number, length: number): string =>
    String.fromCharCode(...Array.from(bytes.slice(start, start + length)));
  if (ascii(4, 4) !== 'ftyp') return false;
  const end = Math.min(bytes.length, HEIF_META_SCAN_BYTES);
  let text = '';
  for (let i = 0; i < end; i += 1) {
    const code = bytes[i]!;
    // Printable ASCII only, so the markers read as text and nothing else does.
    text += code >= 0x20 && code < 0x7f ? String.fromCharCode(code) : ' ';
  }
  return HEIF_ALPHA_MARKERS.some(marker => text.includes(marker));
}

/** Whether a picked image has see-through parts: a PNG with an alpha
 *  channel, or a HEIC with an alpha layer. */
export function imageHasAlpha(bytes: Uint8Array): boolean {
  return pngHasAlpha(bytes) || heifHasAlpha(bytes);
}

/** A cut-out's longest side. Smaller than a photo's: a see-through PNG of a
 *  photo is several times a JPEG's size, and the bucket refuses over 5 MB. */
export const MAX_CUTOUT_EDGE_PX = 1600;
/** Smaller sides to try when a cut-out PNG is still over the limit, before
 *  giving up its see-through parts. */
const CUTOUT_FALLBACK_EDGES_PX = [1200, 900] as const;

async function readLocalFileBytes(localUri: string): Promise<Uint8Array> {
  // Use expo-file-system to read the local file reliably on both iOS and Android.
  // fetch(localUri) can fail with "Network request failed" for file:// URIs in RN.
  const base64 = await FileSystem.readAsStringAsync(localUri, {
    encoding: FileSystem.EncodingType.Base64,
  });

  // Decode base64 → Uint8Array (no extra packages needed)
  const binaryStr = atob(base64);
  const bytes = new Uint8Array(binaryStr.length);
  for (let i = 0; i < binaryStr.length; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes;
}

/**
 * A copy of the image at its upload size and format, or null to upload the
 * original. Only shrinks, never enlarges. A JPEG photo, or a logo or
 * document, already within its size is left byte-for-byte alone, so it isn't
 * recompressed for no gain; a photo in any other format (a PNG screenshot or
 * crop) becomes a JPEG even when it's small enough. A logo or document PNG
 * stays PNG; everything else becomes JPEG. Any failure falls back to the
 * original, the same as before this existed: a slow upload is better than a
 * lost photo.
 *
 * Not a privacy control: re-encoding drops photo metadata (including GPS)
 * from the images it re-saves, but an image left alone, or that falls back
 * to the original, keeps whatever metadata it had.
 */
async function shrinkImageForUpload(
  localUri: string,
  sniffedMime: string | undefined,
  requested: UploadImageShape,
  seeThrough = false,
): Promise<string | null> {
  // A cut-out with see-through parts keeps its PNG like a logo; anything
  // else picked as one is an ordinary photo.
  const shape: UploadImageShape = requested === 'cutout' ? (seeThrough ? 'logo' : 'photo') : requested;
  const cutout = requested === 'cutout' && seeThrough;
  try {
    // Rendered once to read the upright (EXIF-applied) size, then reused as
    // the resize source so the file is only decoded once.
    const original = await ImageManipulator.manipulate(localUri).renderAsync();
    const { width, height } = original;
    let target: { width: number } | { height: number } | null = null;
    if (shape === 'document') {
      const scale = Math.min(MAX_UPLOAD_IMAGE_EDGE_PX / width, MAX_DOCUMENT_IMAGE_HEIGHT_PX / height);
      if (scale < 1) target = { width: Math.round(width * scale) };
    } else {
      const edge = cutout ? MAX_CUTOUT_EDGE_PX : MAX_UPLOAD_IMAGE_EDGE_PX;
      if (Math.max(width, height) > edge) target = width >= height ? { width: edge } : { height: edge };
    }
    // A see-through cut-out is always uploaded as a PNG, whatever it was
    // picked as (iPhone saves a lifted-out subject as HEIC).
    const keepsPng = cutout || (shape !== 'photo' && sniffedMime === 'image/png');
    const needsPng = cutout && sniffedMime !== 'image/png';
    const needsJpeg = shape === 'photo' && sniffedMime !== 'image/jpeg';
    if (!target && !needsJpeg && !needsPng) return null;
    const sized = target
      ? await ImageManipulator.manipulate(original).resize(target).renderAsync()
      : original;
    const saved = await sized.saveAsync(
      keepsPng ? { format: SaveFormat.PNG } : { format: SaveFormat.JPEG, compress: 0.8 },
    );
    return saved.uri;
  } catch (error) {
    logger.warn('[uploadToStorage] could not resize or re-save image, uploading original:', error);
    return null;
  }
}

/**
 * The image saved as a JPEG, smaller each time, until it fits under
 * MAX_UPLOAD_BYTES; null if it can't be re-encoded. A backstop: photos are
 * JPEG already, so in practice only a logo or document PNG that is still
 * over the limit after shrinking comes here. The bucket would refuse it
 * outright, so losing its transparency is the lesser cost. One under the
 * limit never comes here.
 */
async function fitUnderUploadLimit(localUri: string): Promise<Uint8Array | null> {
  try {
    const image = await ImageManipulator.manipulate(localUri).renderAsync();
    let bytes: Uint8Array | null = null;
    for (const compress of OVER_LIMIT_JPEG_QUALITIES) {
      const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress });
      bytes = await readLocalFileBytes(saved.uri);
      if (bytes.length <= MAX_UPLOAD_BYTES) break;
    }
    return bytes;
  } catch (error) {
    logger.warn('[uploadToStorage] could not re-encode an over-limit image:', error);
    return null;
  }
}

/** A cut-out PNG at the fallback sides in turn, until one fits under the
 *  limit; null if none does or it can't be re-saved. */
async function fitCutoutUnderLimit(localUri: string): Promise<Uint8Array | null> {
  try {
    const image = await ImageManipulator.manipulate(localUri).renderAsync();
    const longest = Math.max(image.width, image.height);
    for (const edge of CUTOUT_FALLBACK_EDGES_PX) {
      if (edge >= longest) continue;
      const target = image.width >= image.height ? { width: edge } : { height: edge };
      const sized = await ImageManipulator.manipulate(image).resize(target).renderAsync();
      const saved = await sized.saveAsync({ format: SaveFormat.PNG });
      const bytes = await readLocalFileBytes(saved.uri);
      if (bytes.length <= MAX_UPLOAD_BYTES) return bytes;
    }
    return null;
  } catch (error) {
    logger.warn('[uploadToStorage] could not shrink an over-limit cut-out:', error);
    return null;
  }
}

export async function uploadToStorage(
  bucket: string,
  storagePath: string,
  localUri: string,
  shape: UploadImageShape = 'photo',
): Promise<string> {
  let bytes = await readLocalFileBytes(localUri);

  // Oversized photos are shrunk before upload, so every screen that shows
  // them later downloads a few hundred KB rather than several MB.
  const seeThrough = shape === 'cutout' && imageHasAlpha(bytes);
  const shrunkUri = await shrinkImageForUpload(localUri, sniffImageType(bytes)?.mime, shape, seeThrough);
  if (shrunkUri) bytes = await readLocalFileBytes(shrunkUri);

  // A cut-out still over the limit: smaller, still see-through, before the
  // JPEG backstop below would flatten it.
  if (seeThrough && bytes.length > MAX_UPLOAD_BYTES) {
    const smaller = await fitCutoutUnderLimit(shrunkUri ?? localUri);
    if (smaller) bytes = smaller;
  }

  // Still over the buckets' limit (a huge logo or document PNG): send a JPEG
  // of it rather than a file Storage will refuse.
  if (bytes.length > MAX_UPLOAD_BYTES) {
    const fitted = await fitUnderUploadLimit(shrunkUri ?? localUri);
    if (fitted) bytes = fitted;
  }

  // Content type comes from the bytes, never from the name. Only if the bytes
  // are unrecognisable do we fall back to reading the local URI's extension.
  const sniffed = sniffImageType(bytes);
  const uriExt =
    localUri.split('.').pop()?.split('?')[0]?.toLowerCase() || 'jpg';
  const contentType =
    sniffed?.mime ?? (uriExt === 'png' ? 'image/png' : 'image/jpeg');

  // Correct the stored object's extension to match what it really is, so the
  // name stops contradicting the bytes. Only the final extension is touched —
  // the caller still owns the whole path, including its uniqueness.
  const resolvedPath = sniffed
    ? storagePath.replace(/\.[^./]+$/, `.${sniffed.ext}`)
    : storagePath;

  try {
    return await uploadPublicStorageObject(bucket, resolvedPath, bytes, contentType);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown storage error';
    throw new Error(`Upload failed (${bucket}/${resolvedPath}): ${message}`);
  }
}

/**
 * A service's duration label (the sign-up picker's "1 hr 30", or older
 * "1 hr 30 mins" / "1.5 hours" / "90") to minutes. A number after the hours is
 * minutes whether or not it says so: reading "1 hr 30" as 1 hr saved every
 * half-hour preset half an hour short.
 */
export function serviceDurationToMinutes(duration: string): number {
  if (!duration) return 60;
  const lower = duration.toLowerCase().trim();
  // "1 hr 30" / "1 hr 30 mins" / "2 hours 15 min" / "1h30"
  const hrMin = lower.match(/(\d+)\s*h[a-z]*\s*(\d+)/);
  if (hrMin) return parseInt(hrMin[1] ?? '0') * 60 + parseInt(hrMin[2] ?? '0');
  // "1.5 hours" / "2hrs"
  const decHr = lower.match(/^(\d+\.?\d*)\s*h/);
  if (decHr) return Math.round(parseFloat(decHr[1] ?? '0') * 60);
  // "90 mins" / "45"
  const mins = lower.match(/(\d+)/);
  if (mins) return parseInt(mins[1] ?? '0');
  return 60;
}

/** Minutes back to a label in the picker's own format, so a saved preset reloads selected. */
export function minutesToServiceDuration(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins === 0 ? `${hrs} hr` : `${hrs} hr ${mins}`;
}

function generateSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, '')
      .trim()
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .substring(0, 50) || 'provider'
  );
}

// Coarse UK bounding box — enough to catch a wildly wrong geocode (a real
// production row's public location_text is literally "New York"; nothing
// today stops the same mistake for the real address either).
// Loose UK postcode shape, checked as a substring of a freeform address line
// (not an anchored full-string match) — a cheap pre-check to reject obvious
// garbage before spending a geocode call.
const UK_POSTCODE_PATTERN = /[A-Za-z]{1,2}\d[A-Za-z\d]?\s*\d[A-Za-z]{2}/;

/**
 * Validates a provider's real business address is a genuine, geocodable UK
 * location before it's ever saved. No third-party address-lookup API — just
 * a format pre-check plus the same on-device geocoding already used for the
 * public location text (Location.geocodeAsync), plus a coarse UK bounds
 * check on the result. Required for every business_type now, including
 * 'mobile' (a private base address, never shown to clients — see
 * require_provider_address.sql).
 *
 * Throws a specific, user-facing message on any failure. Callers should let
 * it propagate rather than catch-and-swallow.
 */
export async function geocodeAndValidateUkAddress(
  address: string,
  selectedCoordinates?: { latitude: number; longitude: number } | null,
): Promise<{ latitude: number; longitude: number }> {
  const trimmed = address.trim();
  if (!trimmed) {
    throw new Error('Please enter your business address.');
  }
  if (!UK_POSTCODE_PATTERN.test(trimmed)) {
    throw new Error('Please include a valid UK postcode in your address.');
  }

  // A picker selection gives us the exact coordinates that produced the
  // formatted address. Re-use them instead of geocoding the text again — a
  // second lookup can yield a vague area or fail despite a valid selection.
  let latitude = selectedCoordinates?.latitude;
  let longitude = selectedCoordinates?.longitude;
  if (latitude == null || longitude == null) {
    let match: Location.LocationGeocodedLocation | undefined;
    try {
      [match] = await Location.geocodeAsync(trimmed);
    } catch {
      match = undefined;
    }
    if (!match) {
      throw new Error("We couldn't find that address — please check it and try again.");
    }
    latitude = match.latitude;
    longitude = match.longitude;
  }
  if (!isInUk({ latitude, longitude })) {
    throw new Error("That address doesn't look like it's in the UK — please check it and try again.");
  }

  return { latitude, longitude };
}

// ── saveProviderToSupabase ───────────────────────────────────────────────────
// Upserts the provider row, uploads images, replaces services/images/add-ons.
// Also updates the user's role to 'provider' and refreshes the AsyncStorage cache.

export class ServiceDescriptionVerificationError extends Error {
  constructor() {
    super('Service descriptions did not pass the post-save check');
    this.name = 'ServiceDescriptionVerificationError';
  }
}

/**
 * A local or remote image's width/height ratio, or null if it can't be read.
 *
 * Never throws: a failed measurement must not be able to fail a provider's
 * whole service save. Null means "not measured" and is stored as SQL NULL,
 * which the client treats as "fall back to measuring this myself" rather
 * than as a real ratio.
 */
function measureAspectRatio(uri: string): Promise<number | null> {
  return new Promise(resolve => {
    try {
      RNImage.getSize(
        uri,
        (w, h) => resolve(w > 0 && h > 0 ? w / h : null),
        () => resolve(null),
      );
    } catch {
      resolve(null);
    }
  });
}

/** One service as replace_provider_services and save_provider_service take
 *  it. Uploads any photo still on the phone first: storage isn't
 *  transactional, so the row write only ever names files already stored. */
async function buildServicePayload(
  userId: string,
  data: Pick<ProviderRegistrationData, 'categoryServiceTypes' | 'categoryDescriptions' | 'providerService'>,
  categoryName: string,
  sortOrder: number,
  svc: ServiceData,
): Promise<Record<string, unknown> & ExpectedServiceDescription> {
  const safeCat = categoryName.replace(/[^a-zA-Z0-9]/g, '_');
  const images: {
    url: string;
    sort_order: number;
    aspect_ratio: number | null;
    fit: ServiceImageFit;
  }[] = [];
  for (let i = 0; i < svc.images.length; i++) {
    const image = svc.images[i];
    const imgUri = image?.uri;
    if (!imgUri) continue;
    let imgUrl = imgUri;
    if (isLocalUri(imgUri)) {
      // Versioned with Date.now() for the same reason as the logo path —
      // a fixed per-slot path would make a replaced photo's URL identical
      // to the old one and never bust the image cache.
      imgUrl = await uploadToStorage('service-images', `${userId}/${safeCat}-${sortOrder}-${i}-${Date.now()}.jpg`, imgUri);
    }
    // Measured off the LOCAL uri where there is one (no network round-trip),
    // falling back to the stored URL for a photo uploaded on an earlier save.
    // Stored so Explore's grid can size the photo's box to its real shape
    // without measuring it on every load. Null on failure rather than a
    // guessed default, so "unknown" stays distinguishable from a real square.
    const aspect_ratio =
      (await measureAspectRatio(imgUri)) ?? (await measureAspectRatio(imgUrl));
    images.push({
      url: imgUrl,
      sort_order: i,
      aspect_ratio,
      fit: image?.fit === 'contain' ? 'contain' : 'cover',
    });
  }

  const needsAttention = svc.needsAttention === true;
  return {
    id: svc.dbId ?? null,
    category_name: categoryName,
    // Falls back to the headline type, which is what every service meant
    // before a provider could have more than one.
    service_category:
      data.categoryServiceTypes?.[categoryName] || data.providerService,
    category_description: data.categoryDescriptions?.[categoryName] || null,
    name: svc.name,
    description: svc.description || null,
    price: svc.price,
    duration_minutes: serviceDurationToMinutes(svc.duration),
    buffer_before_mins: svc.bufferBeforeMins ?? null,
    buffer_after_mins: svc.bufferAfterMins ?? null,
    sort_order: sortOrder,
    // A service put back for the provider stays hidden from clients until
    // they've saved it with a price and time.
    is_active: !needsAttention,
    needs_attention: needsAttention,
    tags: svc.tags?.length ? svc.tags : null,
    technique_tags: svc.techniqueTags?.length ? svc.techniqueTags : null,
    outcome_tags: svc.outcomeTags?.length ? svc.outcomeTags : null,
    occasion_tags: svc.occasionTags?.length ? svc.occasionTags : null,
    trend_names: svc.trendNames?.length ? svc.trendNames : null,
    is_pregnancy_safe: svc.isPregnancySafe ?? true,
    patch_test_required: svc.patchTestRequired ?? false,
    min_age: svc.minAge ?? null,
    contraindications: svc.contraindications?.length ? svc.contraindications : null,
    aftercare_notes: svc.aftercareNotes || null,
    service_type: svc.serviceType || null,
    hair_types_suitable: svc.hairTypesSuitable?.length ? svc.hairTypesSuitable : null,
    skin_tones_suitable: svc.skinTonesSuitable ?? null,
    audiences: svc.audiences?.length ? svc.audiences : null,
    images,
    // No 'add_ons' key: add-ons are saved as the provider's own list (on
    // publish), and the service RPCs leave them alone without it.
  };
}

/** Saves one service the moment the provider taps its Save in Edit Profile,
 *  and returns its id. Before this, a service only reached the database when
 *  the whole page was published, so leaving the page (or the phone closing
 *  the app) lost every service added since — TKB Beauty lost 11 that way on
 *  15 Dec 2026. Add-on ticks still save with the page's Publish. */
export async function saveOneServiceToSupabase(
  userId: string,
  providerId: string,
  data: Pick<ProviderRegistrationData, 'categoryServiceTypes' | 'categoryDescriptions' | 'providerService'>,
  categoryName: string,
  svc: ServiceData,
): Promise<{ dbId: string; images: ServiceImageDraft[] }> {
  // Only this row is written, so it can't take a number from the editor's
  // current menu: the other rows still hold the numbers of the last Publish,
  // and a match would tie with another category's first service and shuffle
  // the categories (see menuPositions). A saved service keeps its number; a
  // new one goes after the provider's last service, which is also where it
  // sits in its category. Publish renumbers the whole menu.
  const stored = await getProviderServicePositions(providerId);
  const own = svc.dbId ? stored.find(row => row.id === svc.dbId) : undefined;
  const sortOrder = own?.sort_order
    ?? stored.reduce((max, row) => Math.max(max, row.sort_order ?? -1), -1) + 1;
  const payload = await buildServicePayload(userId, data, categoryName, sortOrder, svc);
  const dbId = await saveProviderServiceRow(providerId, payload);
  // The stored photo addresses, so the next save doesn't upload them again.
  const images = (payload['images'] as { url: string; fit: ServiceImageFit }[])
    .map(image => ({ uri: image.url, fit: image.fit }));
  return { dbId, images };
}

export async function saveProviderToSupabase(
  userId: string,
  data: ProviderRegistrationData,
  // True only on first publish (InfoRegScreen's !isEditMode submit, gated on
  // its own terms checkbox) — stamps terms_accepted_at once on insert. Later
  // edit-saves never pass this, so an existing acceptance timestamp is never
  // overwritten or cleared.
  acceptedTerms?: boolean,
  // Every saved service id the editor has held this session. Only these can
  // be deleted by leaving them out of the publish (see
  // replace_provider_services), so a service saved since from another screen
  // or device, or one this editor never loaded, is never deleted by it.
  knownServiceIds: string[] = [],
): Promise<void> {
  // An editor that already holds two copies of one saved service (see
  // upsertServiceInList) would send both. The RPC writes that row twice and
  // the description check after it then fails. Keep the latest copy.
  data = {
    ...data,
    categories: Object.fromEntries(
      Object.entries(data.categories).map(([name, list]) => [name, collapseDuplicateSavedServices(list)]),
    ),
  };
  // 0. Validate the real business address before anything else happens —
  // required for every business_type now, including 'mobile' (a private base
  // address, never shown to clients). Fails fast, before any upload or DB
  // write, so a bad address never leaves partial state behind.
  //
  // Except for a link-only provider (booking_mode 'external'): their bookings
  // happen on their own page, so CERVICED never releases an address to a
  // client and Edit Profile never asks for one. Requiring it here made their
  // profile impossible to save.
  const isLinkOnly = data.bookingMode === 'external';
  const addressCoords = isLinkOnly
    ? null
    : await geocodeAndValidateUkAddress(
        data.fullAddress || '',
        data.fullAddressCoordinates,
      );

  // 1. Upload logo if it's a local file. Path is versioned with Date.now()
  // (matching the pattern already used for portfolio/promotions uploads)
  // rather than a fixed `${userId}/logo.jpg` — a fixed path with upsert:true
  // overwrites the same object, so the public URL is byte-identical across
  // re-uploads and RN Image/expo-image/Supabase's CDN all keep serving the
  // old cached bytes for that URL indefinitely.
  let logoUrl: string | null = data.logo;
  let previousLogoStoragePath: string | null = null;
  if (data.logo && isLocalUri(data.logo)) {
    // Grab the current logo path before it's replaced, so the now-orphaned
    // object (versioned paths are no longer overwritten in place) can be
    // cleaned up below once the new one is safely saved.
    const previousLogoUrl = await getProviderLogoUrlByUserId(userId);
    if (previousLogoUrl) {
      try {
        previousLogoStoragePath = new URL(previousLogoUrl).pathname
          .split('/provider-logos/')[1] ?? null;
      } catch {
        previousLogoStoragePath = null;
      }
    }

    logoUrl = await uploadToStorage(
      'provider-logos',
      `${userId}/logo-${Date.now()}.jpg`,
      data.logo,
      'logo',
    );
  }

  // 1b. Best-effort geocode of the public location text into lat/lng, so
  // "Near You" has real coordinates to rank on — this column was previously
  // never written at all. Deliberately geocodes `data.location` (the public,
  // provider-chosen text — a salon might type a full address there; a
  // home-based provider might only type "North West London") rather than
  // the private, release-gated full address in provider_private_details
  // (restrict_provider_full_address.sql) — that one stays untouched by this,
  // since piping it into a publicly-readable column would leak the exact
  // address before the provider's chosen release policy allows it. A vague
  // public location just geocodes to a vague (safe) coordinate, which is the
  // correct behaviour, not a bug. Never blocks the save on failure.
  let latitude: number | undefined;
  let longitude: number | undefined;
  // Asked as a UK place: on its own, "East London" geocoded to South Africa.
  if (data.location?.trim()) {
    try {
      const coords = await geocodeUkPlace(data.location);
      if (coords) {
        latitude = coords.latitude;
        longitude = coords.longitude;
      }
    } catch {
      // Silent failure — providers row keeps whatever lat/lng it already had
    }
  }

  // 2. Upsert provider row
  let existingProvider: Awaited<ReturnType<typeof getProviderRegistrationCore>>;
  try {
    existingProvider = await getProviderRegistrationCore(userId);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown database error';
    throw new Error(`Provider lookup failed: ${message}`);
  }
  // maybeSingle() errors (rather than returning null) if more than one row
  // matches — if we ignore that, the code below falls through to inserting a
  // duplicate provider row instead of updating the existing one, and future
  // edits silently split across rows. Fail loudly instead.
  let providerId: string;

  // automation_settings: only scheduleReleaseDay is written here, merged in
  // after the row is saved (below). The other keys belong to Automations and
  // Payments, which merge their own.

  if (existingProvider) {
    try {
      await updateProviderRegistrationRow(existingProvider.id, {
        // display_name is deliberately absent from the UPDATE path. The name
        // is set once here on insert (below), then locked in InfoRegScreen —
        // Business Profile → Business Details → Business Info is its only
        // ongoing editor, and it's under a 14-day cooldown enforced by the
        // providers_display_name_cooldown trigger. Re-sending the name this
        // screen loaded would make any unrelated save race that cooldown.
        //
        // service_category and custom_service_type are absent for exactly the
        // same reason, and it bites harder: the type became editable in
        // Business Info under a 90-day cooldown
        // (providers_service_category_cooldown). This screen renders it as a
        // locked chip, so the value it holds is whatever it loaded — writing
        // that back after the provider changed it elsewhere would revert the
        // change, and, because reverting IS a change, the trigger would
        // refuse it and fail this whole unrelated profile save.
        // service_categories is the editable plural set and is guarded by the
        // same cooldown in the database. It is safe to update intentionally;
        // the sync trigger keeps its first entry as the headline scalar.
        service_categories: data.serviceCategories?.length
          ? data.serviceCategories
          : [data.providerService],
        location_text: data.location,
        public_directions: data.publicDirections?.trim() || null,
        latitude,
        longitude,
        about_text: data.aboutText,
        logo_url: logoUrl,
        logo_framing: data.logoFraming ?? null,
        gradient: data.gradient,
        accent_color: data.accentColor,
        profile_theme: data.profileTheme || 'app',
        phone: data.phone || null,
        email: data.email || null,
        instagram: data.instagram || null,
        website: data.website || null,
        tiktok: data.tiktok || null,
        // Shared with ProviderCommunicationsScreen, which writes the same
        // column. loadProviderFromSupabase has always read it back into
        // `whatsapp`, but this payload never wrote it — so a number typed in
        // InfoReg was silently dropped on save.
        whatsapp_number: data.whatsapp?.trim() || null,
        external_booking_url: data.externalBookingUrl?.trim() || null,
        years_experience: data.yearsExperience ? parseInt(data.yearsExperience) : null,
        business_type: data.businessType || null,
        team_size: data.teamSize || null,
        accessibility_notes: data.accessibilityNotes?.trim() || null,
        languages_spoken: data.languagesSpoken,
        price_tier: data.priceRange || null,
        price_bands: data.priceBands,
        preferred_contact_methods: data.preferredContactMethods,
        // No service_locations here: an existing provider edits "Areas you
        // cover" in About You only. Writing back this form's loaded copy
        // would undo a change made there since Edit Profile opened.
        preferred_payment_methods: data.preferredPaymentMethods,
        // reconcile, not `|| 'on_confirmation'`: the old fallback silently
        // turned "never share" into "share on confirmation" for any provider
        // whose policy was null — i.e. every mobile provider — on every save.
        address_release_policy: data.businessType
          ? reconcileAddressReleasePolicy(data.businessType, data.addressReleasePolicy ?? null)
          : (data.addressReleasePolicy ?? null),
        is_active: true,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown database error';
      throw new Error(`Provider update failed: ${message}`);
    }
    providerId = existingProvider.id;
  } else {
    // Generate unique slug
    let slug = generateSlug(data.providerName);
    if (await providerSlugExists(slug)) slug = `${slug}-${userId.substring(0, 8)}`;

    try {
      providerId = await insertProviderRegistrationRow({
        user_id: userId,
        slug,
        display_name: data.providerName,
        service_category: data.providerService,
        // The DB trigger keeps service_category == service_categories[0], so
        // these can never desync even if a caller writes only one of them.
        service_categories: data.serviceCategories?.length
          ? data.serviceCategories
          : [data.providerService],
        custom_service_type: data.customServiceType || null,
        location_text: data.location,
        public_directions: data.publicDirections?.trim() || null,
        latitude,
        longitude,
        about_text: data.aboutText,
        logo_url: logoUrl,
        logo_framing: data.logoFraming ?? null,
        gradient: data.gradient,
        accent_color: data.accentColor,
        profile_theme: data.profileTheme || 'app',
        phone: data.phone || null,
        email: data.email || null,
        instagram: data.instagram || null,
        website: data.website || null,
        tiktok: data.tiktok || null,
        // Shared with ProviderCommunicationsScreen, which writes the same
        // column. loadProviderFromSupabase has always read it back into
        // `whatsapp`, but this payload never wrote it — so a number typed in
        // InfoReg was silently dropped on save.
        whatsapp_number: data.whatsapp?.trim() || null,
        external_booking_url: data.externalBookingUrl?.trim() || null,
        years_experience: data.yearsExperience ? parseInt(data.yearsExperience) : null,
        business_type: data.businessType || null,
        team_size: data.teamSize || null,
        accessibility_notes: data.accessibilityNotes?.trim() || null,
        languages_spoken: data.languagesSpoken,
        price_tier: data.priceRange || null,
        price_bands: data.priceBands,
        preferred_contact_methods: data.preferredContactMethods,
        service_locations: data.serviceLocations,
        preferred_payment_methods: data.preferredPaymentMethods,
        // reconcile, not `|| 'on_confirmation'`: the old fallback silently
        // turned "never share" into "share on confirmation" for any provider
        // whose policy was null — i.e. every mobile provider — on every save.
        address_release_policy: data.businessType
          ? reconcileAddressReleasePolicy(data.businessType, data.addressReleasePolicy ?? null)
          : (data.addressReleasePolicy ?? null),
        is_active: true,
        terms_accepted_at: acceptedTerms ? new Date().toISOString() : null,
        booking_mode: data.bookingMode ?? 'cerviced',
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown database error';
      throw new Error(`Provider insert failed: ${message}`);
    }
  }

  // The release day and time, only what was changed on this screen (see
  // scheduleReleaseDayEdited). Merged server-side so no other key in
  // automation_settings is touched. Clearing the day keeps the time.
  const releaseSet: { scheduleReleaseDay?: number; scheduleReleaseTime?: string } = {};
  const releaseRemove: 'scheduleReleaseDay'[] = [];
  if (data.scheduleReleaseDayEdited) {
    if (data.scheduleReleaseDay != null) releaseSet.scheduleReleaseDay = data.scheduleReleaseDay;
    else releaseRemove.push('scheduleReleaseDay');
  }
  if (data.scheduleReleaseTimeEdited && data.scheduleReleaseDay != null) {
    releaseSet.scheduleReleaseTime = data.scheduleReleaseTime;
  }
  if (Object.keys(releaseSet).length || releaseRemove.length) {
    await mergeProviderAutomationSettings(providerId, releaseSet, releaseRemove);
  }

  // Now that the new logo_url is durably saved, remove the old versioned
  // object it replaced — best-effort, never blocks the save. Without this,
  // every logo re-upload leaves the previous object orphaned in Storage
  // forever, since versioned paths (unlike the old fixed path) are never
  // overwritten in place.
  if (previousLogoStoragePath) {
    try {
      await removeStorageObjects('provider-logos', [previousLogoStoragePath]);
    } catch {
      // Orphaned object, not a failed save — safe to ignore.
    }
  }

  // The street address lives in the owner-only provider_private_details table,
  // not on `providers` — that table is readable by every authenticated user and
  // RLS can't hide a single column, so keeping the address there leaked it to
  // clients on every browse. See restrict_provider_full_address.sql. Real
  // coordinates come from the validation at the top of this function (step 0)
  // — see require_provider_address.sql for how they're used.
  // Skipped for link-only (no address asked) — and not cleared either, so a
  // provider who switched to link-only keeps the address they had on file.
  if (addressCoords) {
    await setMyProviderFullAddress(
      providerId,
      data.fullAddress || null,
      addressCoords.latitude,
      addressCoords.longitude,
      data.howToGetThere?.trim() || null,
    );
  }

  // 3. Update user role to 'provider'
  await promoteUserToProvider(userId);

  // 4-5. Replace services ATOMICALLY. Storage isn't transactional, so upload
  // every image first (collecting resolved URLs), then hand the whole service
  // set to replace_provider_services() — a SECURITY DEFINER RPC that does the
  // delete + reinsert in one transaction. If any insert fails, it ALL rolls
  // back and the provider's existing services are untouched (previously a
  // mid-save failure wiped services — see supabase/replace_provider_services.sql).
  // sort_order is the service's place in the whole menu, not just in its
  // category: it's the only thing that remembers the category order.
  const servicesPayload: (Record<string, unknown> & ExpectedServiceDescription)[] = [];
  const positions = menuPositions(data.categories);
  for (const [categoryName, services] of Object.entries(data.categories)) {
    for (const svc of services) {
      if (!svc) continue;
      const sortOrder = positions.get(svc) ?? 0;
      servicesPayload.push(await buildServicePayload(userId, data, categoryName, sortOrder, svc));
    }
  }

  try {
    await replaceProviderServiceCatalog(providerId, servicesPayload, knownServiceIds);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown database error';
    throw new Error(`Saving services failed: ${message}`);
  }

  // A 200 from the catalogue RPC says it ran, not that the provider's latest
  // wording survived. Read it back before telling them the profile is saved.
  try {
    const stored = await getProviderServiceDescriptionSnapshots(providerId);
    if (!serviceDescriptionsMatch(servicesPayload, stored)) {
      logger.error('[providerRegistration] service descriptions differ after publish', {
        providerId,
        expectedCount: servicesPayload.length,
        storedCount: stored.length,
      });
      throw new ServiceDescriptionVerificationError();
    }
  } catch (error) {
    if (error instanceof ServiceDescriptionVerificationError) throw error;
    logger.error('[providerRegistration] service description readback failed:', error);
    throw new ServiceDescriptionVerificationError();
  }

  // 5a. Add-ons. Saved after the catalogue so services created in this save
  // already have ids, which is what an add-on ticked on (or off) a single
  // service is stored against. New services are matched back by category and
  // menu position, the same two values the payload above wrote. Skipped entirely
  // when the list never loaded, so a failed read can't wipe it.
  if (data.addOnLibrary) {
    try {
      const library = data.addOnLibrary;
      const needsLookup = Object.values(data.categories).some(list => list.some(svc => svc && !svc.dbId));
      const idAt = new Map<string, string>();
      if (needsLookup) {
        for (const row of await getProviderServicePositions(providerId)) {
          idAt.set(`${row.category_name}\u0000${row.sort_order}`, row.id);
        }
      }
      const positions = menuPositions(data.categories);
      const items = buildAddOnSaveItems(library, data.categories, (svc, categoryName) =>
        svc.dbId ?? idAt.get(`${categoryName}\u0000${positions.get(svc) ?? -1}`) ?? null,
      );
      await replaceProviderAddOns(providerId, items);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unknown database error';
      throw new Error(`Saving add-ons failed: ${message}`);
    }
  }

  // 5b. Drop service-image objects this save orphaned. replace_provider_services
  // rewrites the whole catalogue, so any photo the provider removed — or that
  // moved to a new versioned path when it was replaced — is now referenced by
  // nothing, and until now nothing ever deleted it. The logo has done this
  // since it started versioning its path (step 1) and portfolio cleans up on
  // delete; service images were the one uploader with no cleanup at all.
  //
  // Runs only AFTER the catalogue replace has committed, so a failed save can
  // never delete photos its rolled-back services still point at. Best-effort:
  // a storage error here must not fail a save that already succeeded.
  try {
    const keptPaths = new Set(
      servicesPayload
        .flatMap(svc => (svc['images'] as { url: string }[]) ?? [])
        .map(img => img.url.split(`/service-images/`)[1])
        .filter((path): path is string => Boolean(path))
        .map(path => decodeURIComponent(path)),
    );
    const existing = await listUserStorageObjectPaths('service-images', userId);
    const orphaned = existing.filter(path => !keptPaths.has(path));
    if (orphaned.length > 0) {
      await removeStorageObjects('service-images', orphaned);
    }
  } catch (error) {
    logger.error('[providerRegistration] service-image cleanup failed:', error);
  }

  // 6. Refresh AsyncStorage cache with resolved URLs
  const cached: ProviderRegistrationData = { ...data, logo: logoUrl };
  await AsyncStorage.setItem(`@provider_reg_data_${userId}`, JSON.stringify(cached));
}

interface RegistrationCatalogue {
  categories: Record<string, ServiceData[]>;
  addOnLibrary?: AddOnLibraryItem[];
  categoryDescriptions: Record<string, string>;
  categoryServiceTypes: Record<string, string>;
  fullAddress: string;
  howToGetThere: string;
}

const NO_CATALOGUE: RegistrationCatalogue = {
  categories: {},
  categoryDescriptions: {},
  categoryServiceTypes: {},
  fullAddress: '',
  howToGetThere: '',
};

/**
 * The provider row as registration data. Without `catalogue` it has no
 * services and no street address, which is what My Profile paints its hero
 * and policy tiles from while the image-heavy services read is still on its
 * way. Never save or cache that partial form: its empty `categories` would
 * read as a provider with no services.
 */
export function providerRowToRegistrationData(
  provider: DbProvider,
  cached: ProviderRegistrationData | null = null,
  catalogue: RegistrationCatalogue = NO_CATALOGUE,
): ProviderRegistrationData {
  return {
    providerName: provider.display_name,
    providerService: provider.service_category,
    serviceCategories: provider.service_categories?.length
      ? provider.service_categories
      : [provider.service_category],
    categoryServiceTypes: catalogue.categoryServiceTypes,
    customServiceType: provider.custom_service_type || '',
    location: provider.location_text || '',
    publicDirections: provider.public_directions || '',
    aboutText: provider.about_text || '',
    scheduleReleaseDay: provider.automation_settings?.scheduleReleaseDay ?? null,
    scheduleReleaseTime: toReleaseTime(provider.automation_settings?.scheduleReleaseTime),
    // Unset colours fall back to the provider's own theme, never a
    // placeholder: this object is saved back on the next profile save.
    gradient: (provider.gradient || themeBrandingColours(provider.profile_theme).gradient) as [string, string, ...string[]],
    hasCustomGradient: !!(provider.gradient && provider.gradient.length >= 2),
    accentColor: provider.accent_color || themeBrandingColours(provider.profile_theme).accentColor,
    profileTheme: provider.profile_theme || 'app',
    sectionOrder: normalizeSectionOrder(provider.section_order),
    sectionTitles: normalizeSectionTitles(provider.section_titles),
    logo: provider.logo_url || null,
    logoFraming: provider.logo_framing ?? null,
    categories: catalogue.categories,
    ...(catalogue.addOnLibrary ? { addOnLibrary: catalogue.addOnLibrary } : {}),
    categoryDescriptions: catalogue.categoryDescriptions,
    phone: provider.phone || '',
    email: provider.email || '',
    instagram: provider.instagram || cached?.instagram || '',
    website: provider.website || cached?.website || '',
    tiktok: provider.tiktok || cached?.tiktok || '',
    externalBookingUrl: provider.external_booking_url || '',
    yearsExperience: provider.years_experience ? String(provider.years_experience) : '',
    businessType: (provider.business_type as ProviderRegistrationData['businessType']) || '',
    teamSize: (provider.team_size as ProviderRegistrationData['teamSize']) || '',
    accessibilityNotes: provider.accessibility_notes || '',
    termsAcceptedAt: provider.terms_accepted_at ?? null,
    languagesSpoken: provider.languages_spoken || [],
    priceRange: (provider.price_tier as ProviderRegistrationData['priceRange']) || '',
    priceBands: provider.price_bands ?? [],
    serviceLocations: provider.service_locations || [],
    preferredPaymentMethods: provider.preferred_payment_methods || [],
    fullAddress: catalogue.fullAddress,
    howToGetThere: catalogue.howToGetThere,
    // Existing profiles may predate the picker. A later save falls back to a
    // one-time geocode, while every new picker selection supplies these.
    fullAddressCoordinates: null,
    // NULL round-trips as null — see the field's note on ProviderRegistrationData.
    addressReleasePolicy: (provider.address_release_policy as AddressReleasePolicy | null) ?? null,
    backgroundImage: provider.background_image_url ?? null,
    brandFont: provider.brand_font ?? null,
    portraitUrl: provider.portrait_url ?? null,
    cutoutUrl: provider.cutout_url ?? null,
    pagePhotoPicks: normalizePagePhotoPicks(provider.page_photo_picks),
    isVerified: provider.is_verified ?? false,
    rating: Number(provider.rating) || 0,
    whatsapp: provider.whatsapp_number ?? '',
    preferredContactMethods: provider.preferred_contact_methods ?? ['in_app'],
    bookingPolicies: (provider.booking_policies as ProviderRegistrationData['bookingPolicies']) ?? null,
    cancellationNoticeHours: provider.cancellation_notice_hours ?? 0,
  };
}

// ── loadProviderFromSupabase ─────────────────────────────────────────────────
// Fetches provider + services + images + add-ons, reconstructs ProviderRegistrationData.
// Falls back to AsyncStorage cache if Supabase returns nothing.

export async function loadProviderFromSupabase(
  userId: string,
  knownProvider?: DbProvider | null,
): Promise<ProviderRegistrationData | null> {
  let provider: DbProvider | null;
  if (knownProvider !== undefined) {
    // A caller that already resolved its own provider row can pass it in.
    // My Profile does this so its registration reconstruction and dashboard
    // share one `providers` request instead of issuing identical reads.
    provider = knownProvider;
  } else {
    try {
      provider = await getProviderRegistrationRecord(userId);
    } catch (error) {
      logger.warn('loadProviderFromSupabase error:', error);
      const cached = await getCachedProviderData(userId);
      if (cached) return cached;
      // A transient failure here is NOT the same thing as "no provider row
      // exists" — returning null in both cases is indistinguishable to every
      // caller, which is exactly what let an existing, published provider's
      // locked Business Name/Service Type fields render as editable (and, if
      // touched, silently overwrite service_category on save) after a
      // one-off network blip during load. Callers must treat this as a
      // failure to retry, never as "confirmed new signup".
      throw error;
    }
  }
  // The query itself succeeded and genuinely found no row — this really is
  // either a brand-new signup or an offline draft that never reached the
  // server, so falling back to a local cache (an unsynced draft) is safe
  // here in a way it isn't in the catch block above.
  if (!provider) {
    // No saved provider yet, so there is no saved add-on list to protect:
    // a draft without one simply starts empty.
    const draft = await getCachedProviderData(userId);
    return draft ? { ...draft, addOnLibrary: draft.addOnLibrary ?? [] } : null;
  }

  // Street address, the services list, and the AsyncStorage fallback each
  // only depend on `provider.id` / `userId` — none on each other's result —
  // so fetch them together instead of one after another.
  const [detailsResult, cached, addOnRows] = await Promise.all([
    getProviderRegistrationDetails(provider.id)
      .then(value => ({ value, error: null as unknown }))
      .catch(error => ({ value: null, error })),
    getCachedProviderData(userId).catch(() => null),
    // undefined on failure, never []: an empty list would be saved back over
    // the real one (see ProviderRegistrationData.addOnLibrary).
    getMyProviderAddOns(provider.id).catch(error => {
      logger.warn('loadProviderFromSupabase add-ons error:', error);
      return undefined;
    }),
  ]);
  if (detailsResult.error || !detailsResult.value) {
    logger.warn('loadProviderFromSupabase details error:', detailsResult.error);
    return cached;
  }
  const { fullAddress, howToGetThere } = detailsResult.value;
  const services = detailsResult.value.services as any[];

  // Reconstruct categories
  const categories: Record<string, ServiceData[]> = {};
  const categoryDescriptions: Record<string, string> = {};
  const categoryServiceTypes: Record<string, string> = {};
  let localId = 1;

  for (const svc of (services || [])) {
    if (!categories[svc.category_name]) {
      categories[svc.category_name] = [];
    }
    if (svc.category_description && !categoryDescriptions[svc.category_name]) {
      categoryDescriptions[svc.category_name] = svc.category_description;
    }
    if (svc.service_category && !categoryServiceTypes[svc.category_name]) {
      categoryServiceTypes[svc.category_name] = svc.service_category;
    }

    const images: ServiceImageDraft[] = [...(svc.service_images || [])]
      .sort((a: any, b: any) => a.sort_order - b.sort_order)
      .map((img: any) => ({
        uri: img.url,
        fit: img.fit === 'contain' ? 'contain' : 'cover',
      }));

    const addOnKeys = addOnRows && svc.id
      ? addOnKeysForSavedService(addOnRows, { id: svc.id, categoryName: svc.category_name })
      : [];

    (categories[svc.category_name] as ServiceData[]).push({
      id: localId++,
      dbId: svc.id ?? null,
      name: svc.name,
      price: Number(svc.price),
      duration: minutesToServiceDuration(svc.duration_minutes),
      bufferBeforeMins: svc.buffer_before_mins ?? null,
      bufferAfterMins: svc.buffer_after_mins ?? null,
      description: svc.description || '',
      images,
      addOnKeys,
      tags: svc.tags || [],
      techniqueTags: svc.technique_tags || [],
      outcomeTags: svc.outcome_tags || [],
      occasionTags: svc.occasion_tags || [],
      trendNames: svc.trend_names || [],
      // null (never stated) reads as safe/off — same as the toggle's default —
      // so a service isn't shown flagged unless is_pregnancy_safe is explicitly false.
      isPregnancySafe: svc.is_pregnancy_safe ?? true,
      patchTestRequired: svc.patch_test_required ?? false,
      minAge: svc.min_age ?? null,
      contraindications: svc.contraindications || [],
      aftercareNotes: svc.aftercare_notes || '',
      serviceType: svc.service_type || '',
      hairTypesSuitable: svc.hair_types_suitable || [],
      skinTonesSuitable: svc.skin_tones_suitable || [],
      audiences: audiencesOfRow(svc),
      needsAttention: svc.needs_attention === true,
    });
  }

  const loaded = providerRowToRegistrationData(provider, cached, {
    categories,
    ...(addOnRows ? { addOnLibrary: addOnRows.map(libraryItemFromRow) } : {}),
    categoryDescriptions,
    categoryServiceTypes,
    fullAddress,
    howToGetThere,
  });
  // A live read is also the best offline/startup snapshot. Persist it so the
  // profile editor opened from My Profile can paint its saved fields straight
  // away instead of showing a blank loading route and repeating this work.
  void AsyncStorage.setItem(`@provider_reg_data_${userId}`, JSON.stringify(loaded))
    .catch(error => logger.warn('Could not cache provider registration data:', error));
  return loaded;
}

// ── Booking policies — saved to Supabase booking_policies column ─────────────

export async function saveProviderPolicies(userId: string, policies: Record<string, unknown>): Promise<void> {
  const saved = await saveProviderBookingPolicies(userId, policies);
  // `false` means no providers row was visible for this user, so the update
  // matched nothing and the policies were NOT stored. Returning quietly here
  // let PoliciesScreen/PaymentsScreen fire their success haptic and navigate
  // back having saved nothing. Callers decide how to degrade — so throw.
  if (!saved) {
    throw new Error('Could not find your provider profile to save these policies to.');
  }
  // Keep local copy in sync
  await AsyncStorage.setItem(`provider_policies_${userId}`, JSON.stringify(policies));
}

/**
 * The DB is the only source of truth for policies.
 *
 * This used to fall back to a device-local AsyncStorage copy whenever the read
 * threw, which is worse than failing: both editors of this blob (PoliciesScreen
 * and PaymentsScreen) carry the keys they don't own straight back through their
 * next save, so one transient read failure meant a stale cached blob got
 * written over live data — silently reverting deposit settings saved from
 * another device. A read failure now propagates and the screen shows its
 * "could not load" state instead.
 *
 * The cache write in saveProviderPolicies is kept: it costs nothing and other
 * call sites still read it, but it is no longer a fallback for this path.
 */
export async function loadProviderPolicies(userId: string): Promise<Record<string, unknown> | null> {
  return await getProviderBookingPolicies(userId);
}

// ── AsyncStorage cache helpers ───────────────────────────────────────────────

export async function getCachedProviderData(userId: string): Promise<ProviderRegistrationData | null> {
  try {
    const stored = await AsyncStorage.getItem(`@provider_reg_data_${userId}`);
    if (stored) {
      const parsed = JSON.parse(stored) as ProviderRegistrationData;
      // The cache is whatever shape the build that last saved it wrote. A
      // build predating service_images.fit stored `images` as a bare
      // string[], and this is the offline path, so it has to cope with both
      // rather than handing undefined uris to the editor.
      return {
        ...parsed,
        categories: Object.fromEntries(
          Object.entries(parsed.categories ?? {}).map(([category, services]) => [
            category,
            (services ?? []).map(svc => ({
              ...svc,
              images: normalizeServiceImages(svc.images),
              // A build before universal add-ons cached `addOns` per
              // service instead. Those aren't keys into any list, so they
              // read as none, and with no addOnLibrary on that cache a
              // save leaves the saved add-ons untouched.
              addOnKeys: Array.isArray(svc.addOnKeys) ? svc.addOnKeys : [],
            })),
          ]),
        ),
      };
    }
  } catch (e) {
    logger.warn('getCachedProviderData error:', e);
  }
  return null;
}

// Merge just the branding fields into the cached provider record. The Branding
// screen writes these straight to the DB, but My Profile renders the cache
// first (getCachedProviderData) before the live row arrives — so without this
// the cache stays stale and the hero flashes the OLD colours/photo for a frame
// before snapping to the new ones. Keep it best-effort: a cache miss or write
// failure must never fail a save that already landed in the DB.
export async function patchCachedProviderBranding(
  userId: string,
  branding: {
    gradient: [string, string, ...string[]];
    accentColor: string;
    backgroundImage: string | null;
    profileTheme: string;
    sectionOrder: PageBlockKey[] | null;
    sectionTitles: SectionTitles | null;
  },
): Promise<void> {
  try {
    const cached = await getCachedProviderData(userId);
    // Nothing cached yet means My Profile has no stale frame to show — it will
    // simply load the live row, so there is nothing to patch.
    if (!cached) return;
    const updated: ProviderRegistrationData = {
      ...cached,
      gradient: branding.gradient,
      // Mirror the live read's rule (see loadProviderFromSupabase): a saved
      // gradient is always a real 2-tuple here, so it counts as custom.
      hasCustomGradient: branding.gradient.length >= 2,
      accentColor: branding.accentColor,
      backgroundImage: branding.backgroundImage,
      profileTheme: branding.profileTheme,
      sectionOrder: branding.sectionOrder,
      sectionTitles: branding.sectionTitles,
    };
    await AsyncStorage.setItem(`@provider_reg_data_${userId}`, JSON.stringify(updated));
  } catch (e) {
    logger.warn('patchCachedProviderBranding error:', e);
  }
}
