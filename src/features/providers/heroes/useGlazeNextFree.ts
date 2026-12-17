// src/features/providers/heroes/useGlazeNextFree.ts
//
// Glaze's "Next free": the first open time for the page's featured service,
// as the booking sheet would find it (AvailabilityService.
// resolveNextAvailableSlot, which never picks a by-request time). The top's
// floating pill and the band lower down both show it, so one look-up per
// provider and service is shared between them for a few minutes.

import { useEffect, useState } from "react";
import { AvailabilityService } from "../../../services/AvailabilityService";
import { formatShortDayDate, formatTime12Safe, relativeDayLabel } from "../../../utils/dateUtils";
import type { ProviderProfileService } from "../profileTypes";

export interface GlazeSlot {
  /** 'YYYY-MM-DD'. */
  date: string;
  /** As the availability service gives it ("14:30:00"). */
  time: string;
}

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KEEP_MS = 5 * 60 * 1000;
const found = new Map<string, { at: number; slot: Promise<GlazeSlot | null> }>();

/** The open time, looked up once per provider and service and kept a few minutes. */
export function glazeNextFree(providerId: string, serviceId: string, duration: string): Promise<GlazeSlot | null> {
  const key = `${providerId}|${serviceId}|${duration}`;
  const kept = found.get(key);
  if (kept && Date.now() - kept.at < KEEP_MS) return kept.slot;
  // Clear out what's gone stale, so a long session browsing many pages keeps only fresh ones.
  for (const [old, entry] of found) {
    if (Date.now() - entry.at >= KEEP_MS) found.delete(old);
  }
  const slot = AvailabilityService.resolveNextAvailableSlot(providerId, duration, UUID_RE.test(serviceId) ? serviceId : undefined)
    .catch(() => null);
  found.set(key, { at: Date.now(), slot });
  return slot;
}

/** For tests: forget every look-up. */
export function forgetGlazeNextFree(): void {
  found.clear();
}

/**
 * The next free time for one service, or null while it loads, when nothing
 * is open, or when `enabled` is false (a page that can't be booked from).
 */
export function useGlazeNextFree(
  providerId: string | null | undefined,
  service: { dbId: string; duration: string } | null | undefined,
  enabled: boolean,
): GlazeSlot | null {
  const [slot, setSlot] = useState<GlazeSlot | null>(null);
  const serviceId = service?.dbId ?? "";
  const duration = service?.duration ?? "";
  useEffect(() => {
    if (!enabled || !providerId || !serviceId) {
      setSlot(null);
      return;
    }
    let live = true;
    glazeNextFree(providerId, serviceId, duration).then(next => {
      if (live) setSlot(next);
    });
    return () => {
      live = false;
    };
  }, [enabled, providerId, serviceId, duration]);
  return slot;
}

/** "Tomorrow, 2:30pm" / "Thu 18 Dec, 2:30pm"; the day alone if the time won't read. */
export function glazeWhen(slot: GlazeSlot): string {
  const day = relativeDayLabel(slot.date) ?? formatShortDayDate(slot.date);
  const time = formatTime12Safe(slot.time);
  return time ? `${day}, ${time}` : day;
}

/** The service Glaze puts forward (the top's pill, the price tile, the band):
 *  the first one on their menu, as the menu lists it. */
export function glazeFeatured(categories: Record<string, readonly ProviderProfileService[]>): ProviderProfileService | null {
  for (const services of Object.values(categories)) {
    if (services[0]) return services[0];
  }
  return null;
}

/** A photo's web address from a service's image ({ uri }), or null. */
export function glazeImageUri(image: unknown): string | null {
  if (image && typeof image === "object" && "uri" in image) {
    const uri = (image as { uri: unknown }).uri;
    return typeof uri === "string" && uri ? uri : null;
  }
  return null;
}
