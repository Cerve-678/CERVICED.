// Database access: The Weekly, the once-a-week client email.
// Part of the database layer. Screens and other code import from
// ../databaseService, never from this file directly.
//
// An admin picks each week's looks and new artists (admin_the_weekly /
// admin_save_the_weekly refuse anyone else), then sends themselves a preview
// through the the-weekly edge function. Sending to clients isn't built yet:
// see LEGAL-COMPLIANCE-NOTES §35.
import { supabase } from "../../lib/supabase";
import { fromJson } from "./json";

export interface TheWeeklyPhoto {
  id: string;
  imageUrl: string;
  caption: string | null;
  providerName: string;
  slug: string;
}

export interface TheWeeklyProvider {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  area: string | null;
  createdAt: string | null;
}

export interface TheWeeklyPicks {
  heroItemId: string | null;
  lookItemIds: string[];
  newProviderIds: string[];
}

export interface AdminTheWeekly {
  weekOf: string;
  picks: TheWeeklyPicks;
  savedAt: string | null;
  photos: TheWeeklyPhoto[];
  providers: TheWeeklyProvider[];
}

/** A refusal written to be shown to the admin (a 4xx from the-weekly). */
export class TheWeeklyRefused extends Error {}

type RawPhoto = { id: string; image_url: string; caption: string | null; provider_name: string; slug: string };
type RawProvider = { id: string; name: string; slug: string; logo_url: string | null; location_text: string | null; created_at: string | null };
type RawWeekly = {
  week_of: string;
  issue: { hero_item_id: string | null; look_item_ids: string[] | null; new_provider_ids: string[] | null; updated_at: string | null } | null;
  photos: RawPhoto[] | null;
  providers: RawProvider[] | null;
};

/** The week's picks and everything an admin can pick from. `weekOf` is a Monday, YYYY-MM-DD. */
export async function getAdminTheWeekly(weekOf: string): Promise<AdminTheWeekly> {
  const { data, error } = await supabase.rpc("admin_the_weekly", { p_week: weekOf });
  if (error) throw error;
  const raw = fromJson<RawWeekly>(data);
  return {
    weekOf: raw.week_of,
    picks: {
      heroItemId: raw.issue?.hero_item_id ?? null,
      lookItemIds: raw.issue?.look_item_ids ?? [],
      newProviderIds: raw.issue?.new_provider_ids ?? [],
    },
    savedAt: raw.issue?.updated_at ?? null,
    photos: (raw.photos ?? []).map((p) => ({
      id: p.id, imageUrl: p.image_url, caption: p.caption, providerName: p.provider_name, slug: p.slug,
    })),
    providers: (raw.providers ?? []).map((p) => ({
      id: p.id, name: p.name, slug: p.slug, logoUrl: p.logo_url, area: p.location_text, createdAt: p.created_at,
    })),
  };
}

export async function saveAdminTheWeekly(weekOf: string, picks: TheWeeklyPicks): Promise<void> {
  const { error } = await supabase.rpc("admin_save_the_weekly", {
    p_week: weekOf,
    p_hero_item_id: picks.heroItemId,
    p_look_item_ids: picks.lookItemIds,
    p_new_provider_ids: picks.newProviderIds,
  });
  if (error) throw error;
}

/** Emails the week's saved picks to the signed-in admin only. Returns the address it went to. */
export async function sendTheWeeklyPreview(weekOf: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke("the-weekly", {
    body: { action: "preview", week: weekOf },
  });
  if (error) {
    // 4xx bodies are written to be shown; a 5xx body never is.
    const res = (error as { context?: Response }).context;
    if (res && res.status >= 400 && res.status < 500) {
      const parsed = (await res.json().catch(() => null)) as { error?: unknown } | null;
      if (typeof parsed?.error === "string" && parsed.error) throw new TheWeeklyRefused(parsed.error);
    }
    throw error;
  }
  const to = (data as { to?: unknown } | null)?.to;
  if (typeof to !== "string") throw new Error("the-weekly returned no address.");
  return to;
}
