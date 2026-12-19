import type { OwnSections } from './ownSections';
import type { BusinessType, LogoFraming } from '../../types/database';
import type { PageBlockKey } from './page/sectionOrder';
import type { SectionTitles } from './page/sectionTitles';
import type { PagePhotoPicks } from './page/pagePhotoPicks';

export interface ProviderProfileAddOn {
  id: string | number;
  name: string;
  price: number;
  description: string;
  /** Minutes this add-on adds to the appointment. 0 = no extra time. */
  extraMinutes: number;
}

export interface ProviderProfileService {
  id: number;
  dbId: string;
  name: string;
  price: number;
  duration: string;
  description: string;
  image: any;
  images?: any[];
  addOns?: ProviderProfileAddOn[];
  isPregnancySafe?: boolean;
  patchTestRequired?: boolean;
  minAge?: number | null;
  contraindications?: string[];
  aftercareNotes?: string;
  serviceType?: string | null;
}

export interface ProviderProfileData {
  id: string;
  displayName: string;
  providerName: string;
  providerService: string;
  providerLogo: any;
  /** How the provider framed their logo in Info Reg (the circle, here). */
  providerLogoFraming: LogoFraming | null;
  /** Branding → A photo of you, shown beside their About; null without one. */
  portraitUrl: string | null;
  /** Branding → A cut-out of you: a see-through PNG of them, standing in
   *  front of their name on Glaze; null without one. */
  cutoutUrl: string | null;
  location: string;
  /** Public "How to get there", shown in Additional Information. */
  publicDirections: string;
  /** The provider's own sections (Key Information, FAQs…), cleaned. Each
   *  shows as its own section under Additional Information. */
  ownSections: OwnSections;
  businessType: BusinessType | null;
  rating: number;
  /** providers.automation_settings.scheduleReleaseDay — day of month (1-31)
   *  new slots go out, or null if the provider hasn't set one. Drives the
   *  "Slots out every Nth of the month" pill; superseded the old hand-typed
   *  slots_text field, which could say anything regardless of the provider's
   *  actual release cadence. */
  scheduleReleaseDay: number | null;
  /** 'HH:MM' UK time the release day opens; 9am when never chosen. */
  scheduleReleaseTime: string;
  aboutText: string;
  /** Flattened across every service type — the "all services" view. Kept as
   *  the shape it has always been so callers that don't care about types
   *  (promo eligibility, the Show All sheet, Becca) need no change. Two types
   *  sharing a category name merge here; use categoriesByType when that
   *  distinction matters. */
  categories: Record<string, ProviderProfileService[]>;
  categoryDescriptions: Record<string, string>;
  /** The macro service types this provider declared, in their chosen order.
   *  Drives the client service-type switch above the category tabs. A declared
   *  type can have no published services yet; that tab explains this instead
   *  of hiding part of the provider's offering. Length <= 1 means no switch
   *  is shown. */
  serviceTypes: string[];
  /** serviceType -> categoryName -> services. The switch picks the outer key,
   *  the existing category tabs the inner one. Kept separate from
   *  `categories` because the same category name can legitimately exist under
   *  two types (a "Tint" under both LASHES and BROWS), which the flat map
   *  cannot represent. */
  categoriesByType: Record<string, Record<string, ProviderProfileService[]>>;
  gradient: [string, string, ...string[]];
  hasCustomGradient: boolean;
  accentColor: string | null;
  backgroundImage: string | null;
  profileTheme: string;
  /** Branding → Layout: the provider's own section order; null follows the page style. */
  sectionOrder: PageBlockKey[] | null;
  /** Branding → Layout: the provider's own section names; null keeps the style's headings. */
  sectionTitles: SectionTitles | null;
  /** Preview → Options: the photos picked for the spots below the top
   *  (page/pagePhotoPicks.ts); null fills each the usual way. */
  pagePhotoPicks: PagePhotoPicks | null;
  brandFont: string | null;
  phone: string;
  email: string;
  instagram: string;
  website: string;
  tiktok: string;
  externalBookingUrl: string | null;
  /** True for a link-only provider (booking_mode 'external'): Book opens
   *  externalBookingUrl, and there's no price list, rating or reviews. */
  isLinkOnly: boolean;
  /** Their Stripe setup is finished, so a booking can be paid for
   *  (create-payment-intent refuses one otherwise). Until then the page
   *  shows no Book buttons. */
  takesOnlinePayment: boolean;
  yearsExperience: string;
  specialties: string[];
  customServiceType: string;
  whatsapp: string;
  isVerified: boolean;
  preferredContactMethods: string[];
  onlineConsultationsAvailable: boolean;
  /** accessibility_notes is stored as a '|'-delimited list of fixed
   *  ACCESSIBILITY_OPTS chip values (see AboutYouScreen.tsx), not free
   *  text — split here so it renders as tags, matching how it's collected. */
  accessibilityTags: string[];
  /** preferred_payment_methods: canonical lowercase values ('card' | 'cash' |
   *  'bank_transfer'). A stated preference only — the app never collects,
   *  tracks or attests to an off-app payment. */
  paymentMethods: string[];
  languagesSpoken: string[];
  qualifications: string;
  /** Provider's own attestation — Cerviced does not verify either. Always
   *  label as self-declared wherever these render (see AboutYouScreen.tsx). */
  isInsuredSelfDeclared: boolean;
  dbsCheckedSelfDeclared: boolean;
  teamSize: 'solo' | 'small_team' | 'large_team' | null;
  walkInsWelcome: boolean;
  groupBookingsAvailable: boolean;
  veganCrueltyFree: boolean;
  /** providers.products_used, a comma-separated brand list — split with
   *  splitProductsUsed (features/business-details/productBrands.ts). */
  productsUsed: string;
  /** "I work with", shown in Additional Information. Each empty when not stated. */
  clientele: string[];
  skinTonesCatered: string[];
  hairTypesCatered: string[];
  bookingPolicies: {
    cancelNotice?: string;
    cancelPenalty?: string;
    cancelCustomFee?: string;
    cancelNote?: string;
    rescheduleNotice?: string;
    maxReschedules?: string;
    rescheduleWithin?: string;
    depositMode?: string;
    depositRequired?: boolean;
    depositOnly?: boolean;
    depositType?: string;
    depositAmount?: string;
    noShowAction?: string;
    policyImageUrl?: string;
    /** Every page, in order. policyImageUrl is the first, for older builds. */
    policyImageUrls?: string[];
    // Authored on PoliciesScreen, shown in the Policy tab. EmergencyBookingPrompt
    // also reads it while EMERGENCY_BOOKINGS_ENABLED is on.
    emergencyBookingPolicy?: string;
    travelPolicy?: string;
    depositNonRefundable?: boolean;
  } | null;
  cancellationNoticeHours: number;
  waitlistEnabled: boolean;
}
