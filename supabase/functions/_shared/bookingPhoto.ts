// supabase/functions/_shared/bookingPhoto.ts
// Which photo a booking email shows in its oval. Kept apart from the edge
// functions so it can be tested.

export interface ServicePhoto {
  url: string | null;
  sort_order: number | null;
}

/**
 * A photo the provider put on the booked service itself (service_images),
 * in the order they set, or none. Never a photo from elsewhere on their
 * page: that can be a different treatment, and a Cornrows confirmation
 * opened on a closure install (user, 2026-12-24: "use correct image").
 * Only https links: an email can't show anything else, and a bad value must
 * mean no photo, not a broken one.
 */
export function pickBookingPhoto(photos: ServicePhoto[]): string | null {
  const usable = photos
    .filter((p) => typeof p.url === 'string' && p.url.startsWith('https://'))
    .sort((a, b) => (a.sort_order ?? Number.MAX_SAFE_INTEGER) - (b.sort_order ?? Number.MAX_SAFE_INTEGER));
  return usable[0]?.url ?? null;
}
