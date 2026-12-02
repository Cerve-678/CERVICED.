// supabase/functions/_shared/bookingPhoto.ts
// Which one of a provider's portfolio photos a booking email shows in its
// oval. Kept apart from the edge function so it can be tested.

export interface PortfolioPhoto {
  image_url: string | null;
  service_id: string | null;
  hero_order: number | null;
  is_featured: boolean | null;
}

/**
 * The booked service's own work first, then the provider's hero picks in the
 * order they chose, then a featured photo, then their newest (the caller
 * passes them newest first). Only https links: an email can't show anything
 * else, and a bad value must mean no photo, not a broken one.
 */
export function pickBookingPhoto(photos: PortfolioPhoto[], serviceId: string | null): string | null {
  const usable = photos.filter((p) => typeof p.image_url === 'string' && p.image_url.startsWith('https://'));
  const forService = serviceId ? usable.find((p) => p.service_id === serviceId) : undefined;
  const hero = usable
    .filter((p) => typeof p.hero_order === 'number')
    .sort((a, b) => (a.hero_order as number) - (b.hero_order as number))[0];
  const featured = usable.find((p) => p.is_featured === true);
  return (forService ?? hero ?? featured ?? usable[0])?.image_url ?? null;
}
