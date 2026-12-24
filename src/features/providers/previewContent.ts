// The provider's own words and menu, shaped for ProfileStylePreview — shared by
// Branding's outline preview and Info Reg's full one, so both read a provider's
// categories and services the same way.

import { serviceDurationToMinutes } from '../../services/providerRegistrationService';
import type { BusinessType } from '../../types/database';
import { buildPolicyDisplayRows, type PolicyDisplayData } from '../../utils/policyDisplay';
import { slotsPillText } from '../../utils/slotsRowText';
import type { PreviewContent, PreviewDetails, PreviewService } from './ProfileStylePreview';
import { BUSINESS_TYPE_LABEL } from './profilePresentation';

interface DraftService {
  name: string;
  price: number;
  duration: string;
  images?: readonly { uri?: string | null }[] | null;
  /** The add-ons ticked on this service (keys into addOnLibrary). */
  addOnKeys?: readonly string[] | null;
}

interface DraftAddOn {
  key: string;
  name: string;
  price: number;
  extraMinutes: number;
  /** false = paused, so clients can't pick it. */
  isActive: boolean;
}

export interface DraftMenu {
  aboutText?: string | null;
  categories?: Readonly<Record<string, readonly DraftService[]>> | null;
  categoryDescriptions?: Readonly<Record<string, string>> | null;
  addOnLibrary?: readonly DraftAddOn[] | null;
  /** Every type they offer, in their order (LASHES, BROWS…). */
  serviceCategories?: readonly string[] | null;
  /** Their headline type: the type of a category categoryServiceTypes leaves out. */
  providerService?: string | null;
  /** Which type each category sits under. */
  categoryServiceTypes?: Readonly<Record<string, string>> | null;
}

/** Categories with at least one named service (an empty one isn't shown on
 *  the profile), each with its services in order. */
export function previewContentFrom(menu: DraftMenu): PreviewContent {
  const activeAddOns = (menu.addOnLibrary ?? []).filter(addOn => addOn.isActive);
  const servicesByCategory: Record<string, PreviewService[]> = {};
  for (const [category, list] of Object.entries(menu.categories ?? {})) {
    const services = (list ?? [])
      .filter(service => service.name.trim())
      .map(service => ({
        name: service.name.trim(),
        minutes: serviceDurationToMinutes(service.duration),
        price: service.price,
        imageUri: service.images?.find(image => !!image?.uri)?.uri ?? null,
        // The add-ons ticked on it that clients can pick (paused ones hidden).
        addOns: activeAddOns
          .filter(addOn => service.addOnKeys?.includes(addOn.key))
          .map(addOn => ({ key: addOn.key, name: addOn.name, price: addOn.price, extraMinutes: addOn.extraMinutes })),
      }));
    if (services.length > 0) servicesByCategory[category] = services;
  }
  const categories = Object.keys(servicesByCategory);
  // As the profile groups them: the types they declared, in their order,
  // leaving out a type with nothing under it (profileMapper's serviceTypes).
  const headline = menu.providerService || menu.serviceCategories?.[0] || '';
  const categoryTypes: Record<string, string> = {};
  for (const category of categories) categoryTypes[category] = menu.categoryServiceTypes?.[category] || headline;
  const used = new Set(Object.values(categoryTypes));
  const declared = (menu.serviceCategories?.length ? menu.serviceCategories : [headline]).filter(type => used.has(type));
  const serviceTypes = [...new Set([...declared, ...[...used].filter(type => type && !declared.includes(type))])];
  return {
    about: menu.aboutText ?? '',
    categories,
    services: categories[0] ? servicesByCategory[categories[0]]!.slice(0, 2) : [],
    servicesByCategory,
    categoryDescriptions: { ...(menu.categoryDescriptions ?? {}) },
    serviceTypes,
    categoryTypes,
  };
}

export interface PreviewDetailSource {
  instagram?: string | null;
  yearsExperience?: string | null;
  businessType?: BusinessType | '' | null;
  scheduleReleaseDay?: number | null;
  scheduleReleaseTime?: string | null;
  bookingPolicies?: PolicyDisplayData | null;
  cancellationNoticeHours?: number | null;
  location?: string | null;
  phone?: string | null;
  whatsapp?: string | null;
  email?: string | null;
  website?: string | null;
  tiktok?: string | null;
}

/** What the top of the profile shows besides the name (their years, the
 *  slots pill's words, Instagram, the business-type glyph) and their own
 *  policy lines, read the way the profile reads them. */
export function previewDetailsFrom(data: PreviewDetailSource, options?: { linkOnly?: boolean }): PreviewDetails {
  return {
    instagram: data.instagram?.trim() || null,
    yearsExperience: data.yearsExperience?.trim() || null,
    businessType: data.businessType || null,
    slotsText: slotsPillText(data.scheduleReleaseDay ?? null, data.scheduleReleaseTime ?? null),
    policyRows: buildPolicyDisplayRows(data.bookingPolicies ?? null, data.cancellationNoticeHours ?? undefined, { linkOnly: options?.linkOnly ?? false }),
    // The ways in, as the page's Contact lists them. The area only: the
    // address the page may show is released by the database, not here.
    contact: {
      location: data.location?.trim() ?? '',
      locationMapUrl: null,
      phone: data.phone?.trim() ?? '',
      whatsapp: data.whatsapp?.trim() ?? '',
      email: data.email?.trim() ?? '',
      instagram: data.instagram?.trim() ?? '',
      website: data.website?.trim() ?? '',
      tiktok: data.tiktok?.trim() ?? '',
    },
  };
}

export interface HeroLabelSource {
  serviceCategories?: readonly string[] | null;
  providerService?: string | null;
  customServiceType?: string | null;
  location?: string | null;
  businessType?: keyof typeof BUSINESS_TYPE_LABEL | '' | null;
}

/** The line the profile prints under the name, Cover's pills, and the
 *  "LASHES · BROWS" kicker, from what the provider has filled in. */
export function heroLabelsFrom(data: HeroLabelSource): { metaLabels: string[]; pillLabels: string[]; kicker: string; location: string } {
  const types = (data.serviceCategories?.length ? data.serviceCategories : [data.providerService ?? ''])
    .filter(Boolean)
    .map(type => (type === 'OTHER' ? data.customServiceType || 'SERVICE' : type).toUpperCase());
  const where = data.location ? [data.location.toUpperCase()] : [];
  const how = data.businessType ? [BUSINESS_TYPE_LABEL[data.businessType].toUpperCase()] : [];
  return {
    metaLabels: [...new Set([...types, ...where])],
    // Cover's pills leave out what they do, as the profile does.
    pillLabels: [...new Set([...where, ...how])],
    kicker: [...new Set(types)].join(' · '),
    location: data.location ?? '',
  };
}
