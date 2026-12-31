/**
 * Branding → Get ideas: the made-up artist whose page fills every template's
 * variations. One artist for every provider, a lash and brow business, to go
 * with the lash and brow close-ups (owner, 2026-12-31: "Coco Lashes & Brows
 * for all"). Not a real business; every page is labelled as an example, and it
 * should never be renamed to look like one.
 */
import type { PreviewContent, PreviewDetails, PreviewReview, PreviewService } from '../ProfileStylePreview';
import { previewDetailsFrom } from '../previewContent';
import type { WeeklyOpeningHoursDay } from '../../../services/AvailabilityService';
import type { BusinessType, DbPortfolioItem } from '../../../types/database';

export interface LookbookSample {
  name: string;
  /** The small line under the name ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  about: string;
  /** Menu categories, each with its services, in the order the page shows them. */
  menu: ReadonlyArray<{ category: string; services: readonly PreviewService[] }>;
  rating: string;
  /** Two made-up reviews, so the reviews section reads like a page's. */
  reviews: readonly PreviewReview[];
  yearsExperience: string;
  businessType: BusinessType;
  /** Always has "example" in it, so it can't be a real account. */
  instagram: string;
}

const svc = (name: string, minutes: number, price: number): PreviewService => ({ name, minutes, price });

export const LOOKBOOK_SAMPLE: LookbookSample = {
  name: 'Coco Lashes & Brows',
  kicker: 'LASHES · BROWS',
  location: 'Hackney, London',
  about: 'Soft, wispy sets that still look like you, and brows shaped to your face. I keep notes on what you had, so your infill matches.',
  menu: [
    { category: 'Lashes', services: [svc('Classic full set', 120, 55), svc('Hybrid full set', 135, 65), svc('Classic infill', 60, 35)] },
    { category: 'Brows', services: [svc('Brow lamination', 45, 40), svc('Shape & tint', 30, 22)] },
  ],
  rating: '4.9',
  reviews: [
    { name: 'Amira K.', text: "My infill matched the set exactly, even after five weeks. Soft, and still me.", stars: 5 },
    { name: 'Leah D.', text: "Shaped to my face, not to a trend. Exactly what I asked for.", stars: 5 },
  ],
  yearsExperience: '6',
  businessType: 'home_based',
  instagram: 'example.cocolashesbrows',
};

/** What the example page shows below its top: the About and the menu, each
 *  service with one of the example's photos when there are some. */
export function samplePreviewContent(sample: LookbookSample, photoUris: readonly string[] = []): PreviewContent {
  const servicesByCategory: Record<string, readonly PreviewService[]> = {};
  let at = 0;
  const withPhoto = (s: PreviewService): PreviewService =>
    photoUris.length ? { ...s, imageUri: photoUris[at++ % photoUris.length] ?? null } : s;
  const menu = sample.menu.map(m => ({ category: m.category, services: m.services.map(withPhoto) }));
  for (const m of menu) servicesByCategory[m.category] = m.services;
  return {
    about: sample.about,
    categories: sample.menu.map(m => m.category),
    services: menu[0]?.services ?? [],
    servicesByCategory,
  };
}

/** The example's photos as a page's work, for the sections that show it. */
export function samplePortfolio(photoUris: readonly string[]): DbPortfolioItem[] {
  return photoUris.map((uri, i) => ({
    id: `example-${i}`,
    provider_id: 'example',
    service_id: null,
    image_url: uri,
    caption: null,
    category: null,
    tags: null,
    price: null,
    aspect_ratio: 1,
    is_featured: i === 0,
    hero_frame: null,
    created_at: '2026-01-01T00:00:00Z',
    vibe_tags: null,
    occasion_tags: null,
    trend_names: null,
    hair_type_shown: null,
    skin_tone_shown: null,
  }));
}

/** The example's top details, policies and Contact, read the way the page
 *  reads a provider's: a deposit and 48 hours' notice, the area only. */
export function sampleDetails(sample: LookbookSample): PreviewDetails {
  return previewDetailsFrom({
    instagram: sample.instagram,
    yearsExperience: sample.yearsExperience,
    businessType: sample.businessType,
    bookingPolicies: {
      depositMode: 'deposit_required',
      depositRequired: true,
      depositType: 'fixed',
      depositAmount: '15',
      cancelPenalty: 'deposit',
      noShowAction: 'deposit',
      noShowGraceMinutes: '15',
    },
    cancellationNoticeHours: 48,
    location: sample.location,
  });
}

const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The example's week: Tuesday to Saturday, ten till six. */
export const SAMPLE_OPENING_HOURS: WeeklyOpeningHoursDay[] = DAY_NAMES.map((label, dayOfWeek) => {
  const isOpen = dayOfWeek >= 2;
  return { dayOfWeek, label, isOpen, hours: isOpen ? '10:00am - 6:00pm' : null };
});
