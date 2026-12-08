// Database access: Loyalty cards (an artist's own stamp card, kept by her
// clients). Part of the database layer. Screens and other code import from
// ../databaseService, never from this file directly.
// Tables and functions: supabase/migrations/20261208200000_loyalty_cards.sql.
import { supabase } from "../../lib/supabase";
import type { Database } from "../../types/supabase";
import type {
  LoyaltyCardLook,
  LoyaltyCardProgress,
  LoyaltyCardSettings,
  LoyaltyRewardType,
} from "../../types/loyalty";
import { getSessionUser } from "./account";

type CardRow = Database["public"]["Tables"]["loyalty_cards"]["Row"];
type ProgressRow = Database["public"]["Functions"]["get_loyalty_cards"]["Returns"][number];

const CARD_COLUMNS =
  "provider_id, look, visits_required, reward_type, reward_value, reward_cap, service_ids, is_active";

function toSettings(row: Pick<CardRow, "provider_id" | "look" | "visits_required" | "reward_type" | "reward_value" | "reward_cap" | "service_ids" | "is_active">): LoyaltyCardSettings {
  return {
    providerId: row.provider_id,
    look: row.look as LoyaltyCardLook,
    visitsRequired: row.visits_required,
    rewardType: row.reward_type as LoyaltyRewardType,
    rewardValue: Number(row.reward_value),
    rewardCap: row.reward_cap === null ? null : Number(row.reward_cap),
    serviceIds: row.service_ids ?? [],
    isActive: row.is_active,
  };
}

function toProgress(row: ProgressRow): LoyaltyCardProgress {
  return {
    membershipId: row.membership_id,
    providerId: row.provider_id,
    providerName: row.provider_name,
    providerSlug: row.provider_slug,
    providerLogoUrl: row.provider_logo_url,
    profileTheme: row.profile_theme,
    accentColor: row.accent_color,
    look: row.look as LoyaltyCardLook,
    cardActive: row.card_active,
    visitsRequired: row.visits_required,
    rewardType: row.reward_type as LoyaltyRewardType,
    rewardValue: Number(row.reward_value),
    rewardCap: row.reward_cap === null ? null : Number(row.reward_cap),
    serviceIds: row.service_ids ?? [],
    stamps: row.stamps,
    lastStampedOn: row.last_stamped_on,
    lastStampSource: row.last_stamp_source as LoyaltyCardProgress["lastStampSource"],
    readyRewardIds: row.ready_reward_ids ?? [],
    nextReward:
      row.next_reward_type && row.next_reward_value !== null
        ? {
            type: row.next_reward_type as LoyaltyRewardType,
            value: Number(row.next_reward_value),
            cap: row.next_reward_cap === null ? null : Number(row.next_reward_cap),
            serviceIds: row.next_reward_service_ids ?? [],
          }
        : null,
  };
}

/** The signed-in artist's own provider id, or null if they have none. */
async function myProviderId(): Promise<string | null> {
  const {
    data: { user },
  } = await getSessionUser();
  if (!user) throw new Error("Not authenticated");
  const { data, error } = await supabase
    .from("providers")
    .select("id")
    .eq("user_id", user.id)
    .order("is_active", { ascending: false })
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  return data?.id ?? null;
}

// ── The artist's side ────────────────────────────────────────────────────────

/** The signed-in artist's card, or null if she hasn't set one up. */
export async function getMyLoyaltyCard(): Promise<LoyaltyCardSettings | null> {
  const providerId = await myProviderId();
  if (!providerId) return null;
  // Her own record, so no has_gone_live filter: she sets the card up before
  // going live (RLS: loyalty_cards_read_own).
  const { data, error } = await supabase
    .from("loyalty_cards")
    .select(CARD_COLUMNS)
    .eq("provider_id", providerId)
    .maybeSingle();
  if (error) throw error;
  return data ? toSettings(data) : null;
}

export interface SaveLoyaltyCardInput {
  look: LoyaltyCardLook;
  visitsRequired: number;
  rewardType: LoyaltyRewardType;
  rewardValue: number;
  rewardCap: number | null;
  serviceIds: string[];
  isActive: boolean;
}

/** Create or change the signed-in artist's card. Clients mid-round keep the
 *  terms they started on; the change applies from their next round. */
export async function saveMyLoyaltyCard(input: SaveLoyaltyCardInput): Promise<LoyaltyCardSettings> {
  const providerId = await myProviderId();
  if (!providerId) throw new Error("Only an artist can have a loyalty card");
  const { data, error } = await supabase
    .from("loyalty_cards")
    .upsert(
      {
        provider_id: providerId,
        look: input.look,
        visits_required: input.visitsRequired,
        reward_type: input.rewardType,
        reward_value: input.rewardValue,
        reward_cap: input.rewardType === "percent" ? input.rewardCap : null,
        service_ids: input.serviceIds,
        is_active: input.isActive,
      },
      { onConflict: "provider_id" },
    )
    .select(CARD_COLUMNS)
    .single();
  if (error) throw error;
  return toSettings(data);
}

/** The signed-in artist's card with one of her clients, or null if they
 *  have no stamps or card with her yet. */
export async function getClientLoyaltyCard(clientId: string): Promise<LoyaltyCardProgress | null> {
  const { data, error } = await supabase.rpc("get_loyalty_cards", { p_client_id: clientId });
  if (error) throw error;
  const row = (data ?? [])[0];
  return row ? toProgress(row) : null;
}

/** Add today's stamp for one of her clients, for a visit the app didn't see.
 *  Refused (with a message safe to show) if they already have one today. */
export async function addLoyaltyStampByHand(clientId: string): Promise<void> {
  const { error } = await supabase.rpc("add_loyalty_stamp_by_hand", { p_client_id: clientId });
  if (error) throw error;
}

/** The artist gave a full card's reward in person; the client's next round starts. */
export async function markLoyaltyRewardGiven(rewardId: string): Promise<void> {
  const { error } = await supabase.rpc("mark_loyalty_reward_given", { p_reward_id: rewardId });
  if (error) throw error;
}

// ── The client's side ────────────────────────────────────────────────────────

/** A live artist's card, for her page. Null when she has none or it's off. */
export async function getProviderLoyaltyCard(providerId: string): Promise<LoyaltyCardSettings | null> {
  // Client-facing, so the live gate is in the query as well as in RLS
  // (loyalty_cards_read_live): RLS alone would also hand the artist her own
  // card on a page that isn't live yet.
  const { data, error } = await supabase
    .from("loyalty_cards")
    .select(`${CARD_COLUMNS}, providers!inner(has_gone_live, is_active)`)
    .eq("provider_id", providerId)
    .eq("is_active", true)
    .eq("providers.has_gone_live", true)
    .eq("providers.is_active", true)
    .maybeSingle();
  if (error) throw error;
  return data ? toSettings(data) : null;
}

/** Every card the signed-in client has, most recently stamped first. */
export async function getMyLoyaltyCards(): Promise<LoyaltyCardProgress[]> {
  const { data, error } = await supabase.rpc("get_loyalty_cards", {});
  if (error) throw error;
  return (data ?? []).map(toProgress);
}

/** The signed-in client's card with one artist, or null. */
export async function getMyLoyaltyCardWith(providerId: string): Promise<LoyaltyCardProgress | null> {
  const { data, error } = await supabase.rpc("get_loyalty_cards", { p_provider_id: providerId });
  if (error) throw error;
  const row = (data ?? [])[0];
  return row ? toProgress(row) : null;
}

/** Keep an artist's card in Rewards before the first visit. Safe to repeat. */
export async function keepLoyaltyCard(providerId: string): Promise<void> {
  const { error } = await supabase.rpc("keep_loyalty_card", { p_provider_id: providerId });
  if (error) throw error;
}
