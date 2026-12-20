// src/services/directoryListingService.ts
// Directory listings (businesses not on CERVICED yet) as the client-facing
// listing page reads them — see src/features/providers/directoryListings.ts.
import {
  getDirectoryListingDetail as dbGetDirectoryListingDetail,
  getListingDetails as dbGetListingDetails,
  getListingMenu as dbGetListingMenu,
} from './databaseService';

/** One service on a listing's menu, as their own booking page lists it. */
export interface ListingMenuService {
  /** Its place on their page's menu; unique within one menu. */
  position: number;
  section: string | null;
  name: string;
  description: string | null;
  /** Pounds (or euros); null when the page shows none. */
  price: number | null;
  /** The page says "from". */
  priceFrom: boolean;
  /** What the page shows when the price isn't a plain number ("Varies"). */
  priceText: string | null;
  durationMin: number | null;
}

/** A listing's menu, read from its own booking page on `readAt`. */
export interface ListingMenu {
  readAt: string;
  currency: 'GBP' | 'EUR';
  /** The business's own description on their booking page. */
  about: string | null;
  /** As the page lists them ("Monday 09:00-17:00"). */
  openingHours: string[];
  /** Extras their page offers on top of a service ("Gems", +£3). */
  addOns: ListingMenuAddOn[];
  services: ListingMenuService[];
}

export interface ListingMenuAddOn {
  name: string;
  /** Null when the page shows none; 0 is free. */
  price: number | null;
}

export interface DirectoryListingDetail {
  id: string;
  displayName: string;
  serviceCategory: string;
  locationText: string | null;
  logoUrl: string | null;
  aboutText: string | null;
  instagram: string | null;
  website: string | null;
  /** What the import says they do ("Wigs"), or null. */
  customServiceType: string | null;
  /** Null when no menu was read for them (Fresha and Booksy pages aren't). */
  menu: ListingMenu | null;
  /** Their hours as their own page or bio words them ("Mon–Sat 10am–6pm").
   *  The menu's own hours, when it has some, come first on the page. */
  hoursInTheirWords: string[];
  /** When they put new slots out, in their words ("15th monthly 7pm"). */
  slotRelease: string | null;
  /** Hair types they say they work with ("Locs, Braids"). */
  hairTypes: string | null;
  /** The postcode district only ("N18"), never the full postcode. */
  postcodeDistrict: string | null;
}

/** The listing page's data for one listing, or null if there's no active
 *  listing with that id (it was claimed, taken down, or isn't one). */
export async function getDirectoryListingDetail(id: string): Promise<DirectoryListingDetail | null> {
  const [row, menu, details] = await Promise.all([
    dbGetDirectoryListingDetail(id),
    dbGetListingMenu(id),
    dbGetListingDetails(id),
  ]);
  if (!row) return null;
  return {
    id: row.id,
    displayName: row.display_name,
    serviceCategory: row.service_category,
    locationText: row.location_text,
    logoUrl: row.logo_url,
    aboutText: row.about_text,
    instagram: row.instagram,
    website: row.website,
    customServiceType: row.custom_service_type,
    menu: menu && menu.services.length > 0
      ? {
          readAt: menu.menu.read_at,
          currency: menu.menu.currency === 'EUR' ? 'EUR' : 'GBP',
          about: menu.menu.about,
          openingHours: menu.menu.opening_hours ?? [],
          addOns: (menu.menu.add_ons ?? [])
            .filter(a => !!a.name?.trim())
            .map(a => ({ name: a.name!.trim(), price: a.price == null ? null : Number(a.price) })),
          services: menu.services.map(s => ({
            position: s.position,
            section: s.section,
            name: s.name,
            description: s.description,
            price: s.price == null ? null : Number(s.price),
            priceFrom: s.price_from,
            priceText: s.price_text,
            durationMin: s.duration_min,
          })),
        }
      : null,
    hoursInTheirWords: details?.opening_hours ?? [],
    slotRelease: details?.slot_release ?? null,
    hairTypes: details?.hair_types ?? null,
    postcodeDistrict: details?.postcode_district ?? null,
  };
}
