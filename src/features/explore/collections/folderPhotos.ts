// The photo each saved look shows on a collection folder, worked out from
// getSavedPortfolioDetails. A saved id is either a portfolio item's id or one
// photo of a service's carousel, `service-<serviceId>__<photoIndex>` (the ids
// Explore's mapDbServiceToCards gives each card), counted in sort order.

import type {
  DiscoverServiceWithProvider,
  PortfolioItemWithProvider,
} from '../../../types/database';

const SERVICE_PHOTO_ID = /^service-(.+)__(\d+)$/;

export function savedLookPhotos(
  ids: readonly string[],
  details: {
    portfolioItems: readonly Pick<PortfolioItemWithProvider, 'id' | 'image_url'>[];
    services: readonly Pick<DiscoverServiceWithProvider, 'id' | 'service_images'>[];
  },
): { id: string; uri: string }[] {
  const portfolio = new Map(details.portfolioItems.map(item => [item.id, item.image_url]));
  const services = new Map(details.services.map(service => [service.id, service]));
  const photos: { id: string; uri: string }[] = [];
  for (const id of ids) {
    const match = SERVICE_PHOTO_ID.exec(id);
    let uri: string | undefined;
    if (match) {
      const images = services.get(match[1] ?? '')?.service_images ?? [];
      uri = [...images].sort((a, b) => a.sort_order - b.sort_order)[Number(match[2])]?.url;
    } else {
      uri = portfolio.get(id);
    }
    if (uri) photos.push({ id, uri });
  }
  return photos;
}
