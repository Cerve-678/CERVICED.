// A copy, on this phone, of the services a provider has typed but the
// database doesn't have yet.
//
// Once a profile is published each service saves on its own Save. Before that
// first publish there is no providers row to save one to, so leaving setup or
// the phone closing the app lost everything typed. Edit Profile writes this
// copy whenever those services change, puts it back when it opens, and it
// goes once nothing is left unsaved.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Image } from 'react-native';
import type { ProviderRegistrationData, ServiceData } from '../../services/providerRegistrationService';
import { normalizeServiceImages, type ServiceImageDraft } from '../../utils/serviceImageDraft';
import { logger } from '../../utils/logger';
import type { AddOnLibraryItem } from './addOnLibrary';

/** Prefix: one copy per account, at `<this><userId>`. */
export const UNPUBLISHED_SERVICES_KEY_PREFIX = '@provider_unpublished_services_';

type ServicesPart = Pick<ProviderRegistrationData,
  'categories' | 'categoryDescriptions' | 'categoryServiceTypes' | 'addOnLibrary'>;

export interface UnpublishedServices {
  categories: Record<string, ServiceData[]>;
  categoryDescriptions: Record<string, string>;
  categoryServiceTypes: Record<string, string>;
  addOns: AddOnLibraryItem[];
}

const nameKey = (name: string): string => name.trim().toLowerCase();

/** What would be lost if the screen closed now, or null when nothing would. */
export function unpublishedServicesOf(data: ServicesPart): UnpublishedServices | null {
  const categories: Record<string, ServiceData[]> = {};
  const categoryDescriptions: Record<string, string> = {};
  const categoryServiceTypes: Record<string, string> = {};
  for (const [category, services] of Object.entries(data.categories)) {
    const unsaved = services.filter(service => service && !service.dbId);
    if (unsaved.length === 0) continue;
    categories[category] = unsaved;
    categoryDescriptions[category] = data.categoryDescriptions?.[category] ?? '';
    const type = data.categoryServiceTypes?.[category];
    if (type) categoryServiceTypes[category] = type;
  }
  if (Object.keys(categories).length === 0) return null;
  return {
    categories,
    categoryDescriptions,
    categoryServiceTypes,
    addOns: (data.addOnLibrary ?? []).filter(item => !item.dbId),
  };
}

/** Puts the kept services back into `data`. One whose name is already there
 *  is skipped: a publish that got as far as saving it isn't doubled. */
export function withUnpublishedServices<T extends ServicesPart>(
  data: T,
  kept: UnpublishedServices | null,
): T {
  if (!kept) return data;
  const library = data.addOnLibrary ?? [];
  // An add-on saved since under its real id keeps its ticks.
  const savedKeyByName = new Map(library.map(item => [nameKey(item.name), item.key]));
  const newAddOns = kept.addOns.filter(item => !savedKeyByName.has(nameKey(item.name)));
  const keptKey = new Map(kept.addOns.map(item => [item.key, savedKeyByName.get(nameKey(item.name)) ?? item.key]));
  const knownKeys = new Set([...library, ...newAddOns].map(item => item.key));

  const names = new Set(Object.values(data.categories).flat().map(service => nameKey(service.name)));
  const categories = { ...data.categories };
  const categoryDescriptions = { ...data.categoryDescriptions };
  const categoryServiceTypes = { ...data.categoryServiceTypes };
  for (const [category, services] of Object.entries(kept.categories)) {
    const missing = services
      .filter(service => !names.has(nameKey(service.name)))
      .map(service => ({
        ...service,
        addOnKeys: service.addOnKeys.map(key => keptKey.get(key) ?? key).filter(key => knownKeys.has(key)),
      }));
    if (missing.length === 0) continue;
    categories[category] = [...(categories[category] ?? []), ...missing];
    categoryDescriptions[category] ||= kept.categoryDescriptions[category] ?? '';
    const type = kept.categoryServiceTypes[category];
    if (type) categoryServiceTypes[category] ||= type;
  }
  return {
    ...data,
    categories,
    categoryDescriptions,
    categoryServiceTypes,
    ...(newAddOns.length ? { addOnLibrary: [...library, ...newAddOns] } : {}),
  };
}

// One at a time and in order, so a slow earlier write never lands on top of a
// later one, or brings the copy back after it was cleared.
let queue: Promise<unknown> = Promise.resolve();

/** Keeps `kept`, or clears the copy when it's null. Resolves to whether the
 *  phone now holds exactly that, so leaving can warn when it doesn't. */
export function keepUnpublishedServices(userId: string, kept: UnpublishedServices | null): Promise<boolean> {
  const key = `${UNPUBLISHED_SERVICES_KEY_PREFIX}${userId}`;
  const write = queue.then(async () => {
    try {
      if (kept) await AsyncStorage.setItem(key, JSON.stringify(kept));
      else await AsyncStorage.removeItem(key);
      return true;
    } catch (error) {
      logger.error('[unpublishedServices] could not keep services on this phone:', error);
      return false;
    }
  });
  queue = write;
  return write;
}

/** A picked photo is a file the phone may have cleared since. One that has
 *  gone would fail the whole publish, so it's left off. */
async function photosStillHere(images: ServiceImageDraft[]): Promise<ServiceImageDraft[]> {
  const found = await Promise.all(images.map(image =>
    /^https?:/i.test(image.uri)
      ? true
      : new Promise<boolean>(resolve => {
          Image.getSize(image.uri, () => resolve(true), () => resolve(false));
        }),
  ));
  return images.filter((_, index) => found[index]);
}

/** The kept services, or null. Never rejects: a copy that can't be read must
 *  not stop the profile from opening. */
export async function readUnpublishedServices(userId: string): Promise<UnpublishedServices | null> {
  try {
    await queue;
    const stored = await AsyncStorage.getItem(`${UNPUBLISHED_SERVICES_KEY_PREFIX}${userId}`);
    if (!stored) return null;
    const parsed = JSON.parse(stored) as Partial<UnpublishedServices> | null;
    const categories: Record<string, ServiceData[]> = {};
    for (const [category, services] of Object.entries(parsed?.categories ?? {})) {
      categories[category] = await Promise.all(services.map(async service => ({
        ...service,
        addOnKeys: service.addOnKeys ?? [],
        images: await photosStillHere(normalizeServiceImages(service.images)),
      })));
    }
    if (Object.keys(categories).length === 0) return null;
    return {
      categories,
      categoryDescriptions: parsed?.categoryDescriptions ?? {},
      categoryServiceTypes: parsed?.categoryServiceTypes ?? {},
      addOns: parsed?.addOns ?? [],
    };
  } catch (error) {
    logger.error('[unpublishedServices] could not read kept services:', error);
    return null;
  }
}
