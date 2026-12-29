// Info & Reg's Preview draws the provider's real page (features/providers/page)
// from what's on the form right now, saved or not. This turns the form's data
// into the page's own model, read the way profileMapper reads the saved row,
// so the Preview can't show a menu or a top the page wouldn't.

import type { ProviderRegistrationData } from '../../services/providerRegistrationService';
import { serviceDurationToMinutes } from '../../services/providerRegistrationService';
import { formatServiceDuration } from '../providers/profilePresentation';
import type { ProviderProfileData, ProviderProfileService } from '../providers/profileTypes';
import { toReleaseTime } from '../../utils/bookingHorizon';
import { normalizeSectionOrder } from '../providers/page/sectionOrder';
import { normalizeSectionTitles } from '../providers/page/sectionTitles';
import { normalizePagePhotoPicks } from '../providers/page/pagePhotoPicks';

export interface DraftPageExtras {
  /** A link-only provider (booking_mode 'external' with a link). */
  isLinkOnly: boolean;
  /** Their specialities, read when the Preview opens. */
  specialities: readonly string[];
}

/** The services a client would see in one category: named ones only, and
 *  none put back after being lost (hidden until the provider saves it). */
function shownServices(
  draft: ProviderRegistrationData,
  list: ProviderRegistrationData['categories'][string],
  nextId: () => number,
): ProviderProfileService[] {
  const activeAddOns = (draft.addOnLibrary ?? []).filter(addOn => addOn.isActive);
  return list
    .filter(service => service.name.trim() && !service.needsAttention)
    .map(service => {
      const id = nextId();
      return {
        id,
        dbId: service.dbId ?? `draft-${service.id}`,
        name: service.name.trim(),
        price: Number(service.price) || 0,
        duration: formatServiceDuration(serviceDurationToMinutes(service.duration)),
        description: service.description ?? '',
        image: null,
        images: service.images
          .filter(image => !!image.uri)
          .map(image => ({ uri: image.uri })),
        addOns: activeAddOns
          .filter(addOn => service.addOnKeys.includes(addOn.key))
          .map(addOn => ({
            id: addOn.key,
            name: addOn.name,
            price: addOn.price,
            description: addOn.description,
            extraMinutes: addOn.extraMinutes,
          })),
        isPregnancySafe: service.isPregnancySafe,
        patchTestRequired: service.patchTestRequired,
        minAge: service.minAge,
        contraindications: service.contraindications,
        aftercareNotes: service.aftercareNotes,
        serviceType: service.serviceType || null,
      };
    });
}

/** The page's model of this provider, from the form. Parts the form doesn't
 *  hold (their own sections, qualifications and the like, edited elsewhere)
 *  are left empty, so the page leaves those sections out. */
export function profileDataFromDraft(
  draft: ProviderRegistrationData,
  extras: DraftPageExtras,
): ProviderProfileData {
  const headline = draft.providerService || draft.serviceCategories[0] || '';
  let serviceIndex = 0;
  const nextId = () => serviceIndex++;

  const categories: Record<string, ProviderProfileService[]> = {};
  const categoryDescriptions: Record<string, string> = {};
  const categoriesByType: Record<string, Record<string, ProviderProfileService[]>> = {};
  for (const [category, list] of Object.entries(draft.categories)) {
    const services = shownServices(draft, list ?? [], nextId);
    // An empty category isn't on the page.
    if (services.length === 0) continue;
    const type = draft.categoryServiceTypes[category] || headline;
    categories[category] = services;
    const typeBucket = categoriesByType[type] ?? (categoriesByType[type] = {});
    typeBucket[category] = services;
    const description = draft.categoryDescriptions[category]?.trim();
    if (description) categoryDescriptions[category] = description;
  }
  // As profileMapper orders them: the types they declared, empty ones kept,
  // then any a category sits under that isn't declared.
  const declared = draft.serviceCategories.length ? draft.serviceCategories : [headline];
  for (const type of declared) if (!categoriesByType[type]) categoriesByType[type] = {};
  const serviceTypes = [...new Set([
    ...declared,
    ...Object.keys(categoriesByType).filter(type => !declared.includes(type)),
  ])];

  const name = draft.providerName.trim() || 'Your business';
  return {
    id: 'info-reg-preview',
    displayName: name,
    providerName: name.toUpperCase(),
    providerService: headline,
    providerLogo: draft.logo ? { uri: draft.logo } : null,
    providerLogoFraming: draft.logoFraming ?? null,
    portraitUrl: draft.portraitUrl ?? null,
    cutoutUrl: draft.cutoutUrl ?? null,
    location: draft.location.trim(),
    publicDirections: draft.publicDirections.trim(),
    ownSections: {},
    businessType: draft.businessType || null,
    rating: Number(draft.rating) || 0,
    scheduleReleaseDay: draft.scheduleReleaseDay,
    scheduleReleaseTime: toReleaseTime(draft.scheduleReleaseTime),
    aboutText: draft.aboutText,
    categories,
    categoryDescriptions,
    serviceTypes,
    categoriesByType,
    gradient: draft.gradient,
    hasCustomGradient: draft.hasCustomGradient,
    accentColor: draft.accentColor || null,
    backgroundImage: draft.backgroundImage,
    profileTheme: draft.profileTheme || 'app',
    sectionOrder: normalizeSectionOrder(draft.sectionOrder ?? null),
    sectionTitles: normalizeSectionTitles(draft.sectionTitles ?? null),
    pagePhotoPicks: normalizePagePhotoPicks(draft.pagePhotoPicks ?? null),
    brandFont: draft.brandFont ?? null,
    phone: draft.phone.trim(),
    email: draft.email.trim(),
    instagram: draft.instagram.trim(),
    website: draft.website.trim(),
    tiktok: draft.tiktok.trim(),
    externalBookingUrl: draft.externalBookingUrl.trim() || null,
    isLinkOnly: extras.isLinkOnly,
    // The owner's preview shows Book as clients will see it; nothing can be
    // booked from it.
    takesOnlinePayment: true,
    yearsExperience: draft.yearsExperience.trim(),
    specialties: [...extras.specialities],
    customServiceType: draft.customServiceType,
    whatsapp: draft.whatsapp.trim(),
    isVerified: draft.isVerified,
    preferredContactMethods: draft.preferredContactMethods,
    onlineConsultationsAvailable: false,
    accessibilityTags: draft.accessibilityNotes.split('|').filter(Boolean),
    paymentMethods: draft.preferredPaymentMethods,
    languagesSpoken: draft.languagesSpoken,
    qualifications: '',
    isInsuredSelfDeclared: false,
    dbsCheckedSelfDeclared: false,
    teamSize: draft.teamSize || null,
    walkInsWelcome: false,
    groupBookingsAvailable: false,
    veganCrueltyFree: false,
    productsUsed: '',
    clientele: [],
    skinTonesCatered: [],
    hairTypesCatered: [],
    bookingPolicies: draft.bookingPolicies,
    cancellationNoticeHours: draft.cancellationNoticeHours,
    waitlistEnabled: true,
  };
}
