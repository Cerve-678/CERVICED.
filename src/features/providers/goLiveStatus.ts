/**
 * Go-live status — the single source of truth for "can clients find this
 * provider yet, and what's worth finishing before they do".
 *
 * This exists because the answer used to be written twice. ProviderHomeScreen
 * had the real one (schedule + at least one service + a *geocoded* address,
 * mirroring check_and_set_provider_live() exactly), while
 * ProviderMyProfileScreen had a softer "Profile Health 5/7" list that counted
 * a logo and an intro but had no schedule item at all. Two cards, two scores,
 * neither agreeing with the database — so a provider could be told they were
 * 5/7 "ready for clients" while the server still refused to publish them.
 *
 * As of 2026-09-03 the steps are two tiers, not one flat list:
 *  - BLOCKING (`schedule`, `services`, `address`, `policies`, `payment`,
 *    `logo`) mirror check_and_set_provider_live() exactly — until all six
 *    are true (and the DB's own `has_gone_live` agrees) clients genuinely
 *    cannot find or book this provider. `policies`/`payment`/`logo` moved
 *    into this tier the same day, at the user's explicit direction — they
 *    used to be recommended-only, falling back to sensible defaults, but
 *    the server itself was changed to require them too (see
 *    supabase/MIGRATION_OWNER.md, "go-live now requires policies + payment"
 *    / "go-live now also requires a logo"). Never add anything here that
 *    the server doesn't also gate on, or the checklist starts lying again.
 *    When STRIPE_CONNECT_PAYOUTS_ENABLED is on, the `payment` row is
 *    joined by a `stripe` row (Stripe Connect payouts / KYC complete), placed
 *    just before it. They were one combined row from 2026-11-16 and were
 *    split again on 2026-12-02 so the grouped setup checklist can say which
 *    half is missing. The stripe row is emitted ONLY when the flag is on —
 *    because its matching server gate (stripe_charges_enabled in
 *    check_and_set_provider_live, supabase/drafts/stripe_connect_gate_go_live.sql) is
 *    deliberately HELD until providers have onboarded (applying it darks
 *    every not-yet-onboarded provider). The flag is the coordination point:
 *    the checklist gains the step exactly when the flag is flipped, and the
 *    flag must be flipped in the same rollout as applying that migration, or
 *    the checklist would claim a block the DB doesn't yet enforce. While the
 *    flag is off the checklist is byte-for-byte its pre-Stripe self. See the
 *    auto-memory stripe-connect-payouts-build-handoff.
 *  - RECOMMENDED (`profile`, plus `portfolio`/`terms`/`automations` for
 *    callers that supply them) is real setup worth finishing but that the
 *    server does not require to publish — writing an About/intro text,
 *    adding portfolio photos, writing Terms & Conditions or choosing
 *    automations doesn't affect
 *    whether clients can find or book this provider (T&Cs blocks Add to
 *    Cart client-side, a different gate entirely — see
 *    provider-terms-are-a-form-not-a-column in auto-memory).
 * Copy must never claim a recommended step blocks visibility — every
 * blocking step (not just schedule/services/address any more) gets "until
 * these are completed" language now. See buildGoLiveHeadline.
 *
 * The steps deliberately carry a `key` rather than a navigation target: the
 * two screens live on different stacks and each has to push within its own
 * (a cross-tab navigate lands the destination at a bare tab root, whose back
 * button then fires an unhandled GO_BACK). Labels and done-ness are shared;
 * where each tap goes is the caller's business.
 */
import {
  countProviderPortfolioItems,
  countProviderServices,
  getMyProviderProfile,
  getProviderAvailability,
  hasMyProviderGoLiveAddress,
  getCurrentAccountDetailsPending,
} from '../../services/databaseService';
import { resolveDepositMode } from '../../utils/depositPolicy';
import { STRIPE_CONNECT_PAYOUTS_ENABLED } from '../../constants/featureFlags';
import type { DbProvider, DbProviderAvailability } from '../../types/database';
import { tr, trp } from '../../i18n/translate';

export interface GoLiveStatus {
  /** Blocking — mirrors check_and_set_provider_live() exactly. */
  scheduleSet: boolean;
  servicesSet: boolean;
  /** A saved address that actually geocoded. A street address with no
   *  latitude/longitude does NOT satisfy the server, so it must not tick
   *  here either. */
  addressSet: boolean;
  /** Recommended — the server never gates go-live on this one. Don't imply
   *  otherwise in copy. */
  profileCompleteSet: boolean;
  /** Blocking as of 2026-09-03 — the server now requires both before
   *  has_gone_live can be true. */
  policiesSet: boolean;
  paymentSet: boolean;
  /** Blocking as of 2026-09-03 — same change, same day. */
  brandingSet: boolean;
  /** Blocking, but conditional: `true`/`false` when the Stripe Connect
   *  payouts feature is on (STRIPE_CONNECT_PAYOUTS_ENABLED), `undefined` when
   *  it's off. Undefined omits the step entirely (buildGoLiveSteps only emits
   *  it when the field is present), so the checklist matches the server gate,
   *  which is likewise held while the feature is off. Value is
   *  `providers.stripe_charges_enabled` — KYC complete, the account can be
   *  paid. Derive it via deriveStripeGoLiveField so both fetch sites agree.
   *  Explicitly `| undefined` (not merely optional): the fetch sites assign
   *  the derived value unconditionally, and exactOptionalPropertyTypes
   *  distinguishes "absent" from "present and undefined". */
  stripeSet?: boolean | undefined;
  /** providers.has_gone_live, straight from the database. The authority on
   *  whether clients can actually find this provider — never re-derive it
   *  from the steps below. */
  isLive: boolean;
  /** Server gate for admin-made blank providers. The admin must assign the
   * owner's login details before the profile can be published. */
  detailsPending?: boolean | undefined;
  /** Recommended, Profile-Health-only. Optional and left `undefined` by
   *  ProviderHomeScreen's fetch (it never renders them — its checklist
   *  filters on `blocking`, which these never are — so there's no reason to
   *  make its per-focus fetch do the extra reads). buildGoLiveSteps only
   *  emits a step for these when the field is actually present. */
  portfolioSet?: boolean;
  termsSet?: boolean;
  /** Recommended, Profile-Health-only, same rules as portfolioSet/termsSet:
   *  true once the provider has saved Automations at least once (see
   *  deriveAutomationsSet). Left undefined for a link-only provider, who has
   *  no Automations screen. */
  automationsSet?: boolean | undefined;
}

export type GoLiveStepKey =
  | 'ownerDetails' | 'profile' | 'schedule' | 'services' | 'address'
  | 'policies' | 'payment' | 'logo' | 'stripe' | 'portfolio' | 'terms'
  | 'automations';

export interface GoLiveStep {
  key: GoLiveStepKey;
  label: string;
  done: boolean;
  /** True for every step — `profile` is `required: true` in the "the
   *  checklist won't consider itself finished without this" sense, not in
   *  the "clients can't book you" sense — use `blocking`, not `required`,
   *  to tell those apart. */
  required: boolean;
  /** True for every step except `profile` — the six the server itself
   *  gates has_gone_live on, as of 2026-09-03. Copy may only claim "clients
   *  can't find/book you" for steps where this is true. */
  blocking: boolean;
}

export function buildGoLiveSteps(status: GoLiveStatus): GoLiveStep[] {
  const steps: GoLiveStep[] = [
    {
      key: 'profile',
      // Was "Complete your profile" — genuinely misleading, since
      // profileCompleteSet only checks the About/intro text (see
      // deriveRecommendedGoLiveFields below), not anything else about the
      // profile. A provider who'd just saved that one field read this as the
      // WHOLE profile being done while services/address/schedule were still
      // outstanding.
      label: tr('providerProfile.goLive.step.profile'),
      done: status.profileCompleteSet,
      required: true,
      blocking: false,
    },
    {
      key: 'schedule',
      label: tr('providerProfile.ui.setYourScheduleAndAvailability'),
      done: status.scheduleSet,
      required: true,
      blocking: true,
    },
    {
      key: 'services',
      label: tr('providerProfile.goLive.step.services'),
      done: status.servicesSet,
      required: true,
      blocking: true,
    },
    {
      key: 'address',
      label: tr('providerProfile.goLive.step.address'),
      done: status.addressSet,
      required: true,
      blocking: true,
    },
    {
      key: 'policies',
      label: tr('providerProfile.goLive.step.policies'),
      done: status.policiesSet,
      required: true,
      blocking: true,
    },
    // With Stripe payouts on, connecting Stripe and choosing how deposits
    // are taken are two separate rows (user, 2026-12-02; they were one
    // combined row from 2026-11-16). The setup checklist groups both under
    // Payments, so two rows can say which half is missing. The server still
    // gates on the deposit choice, so that row stays whether Stripe is on or
    // not. With Stripe off, the deposit row stands alone, as before Stripe.
    ...(status.stripeSet === undefined
      ? []
      : [{
          key: 'stripe' as const,
          label: tr('providerProfile.goLive.step.stripe'),
          done: status.stripeSet,
          required: true,
          blocking: true,
        }]),
    {
      key: 'payment',
      label: tr('providerProfile.goLive.step.payment'),
      done: status.paymentSet,
      required: true,
      blocking: true,
    },
    {
      key: 'logo',
      label: tr('providerProfile.goLive.step.logo'),
      done: status.brandingSet,
      required: true,
      blocking: true,
    },
  ];
  if (status.detailsPending) {
    steps.unshift({
      key: 'ownerDetails',
      label: tr('providerProfile.ui.addTheAccountOwnerSDetails'),
      done: false,
      required: true,
      blocking: true,
    });
  }
  // Recommended, Profile-Health-only — see the `portfolioSet`/`termsSet`
  // doc comment on GoLiveStatus for why these are conditional rather than
  // always present.
  if (status.portfolioSet !== undefined) {
    steps.push({
      key: 'portfolio',
      label: tr('providerProfile.goLive.step.portfolio'),
      done: status.portfolioSet,
      required: true,
      blocking: false,
    });
  }
  if (status.termsSet !== undefined) {
    steps.push({
      key: 'terms',
      label: tr('providerProfile.goLive.step.terms'),
      done: status.termsSet,
      required: true,
      blocking: false,
    });
  }
  if (status.automationsSet !== undefined) {
    steps.push({
      key: 'automations',
      label: tr('providerProfile.ui.setYourAutomations'),
      done: status.automationsSet,
      required: true,
      blocking: false,
    });
  }
  return steps;
}

export type GoLiveTone =
  /** Published and fully set up — nothing recommended is outstanding either. */
  | 'live'
  /** Published, but a recommended (non-blocking) step is still outstanding. */
  | 'liveWithExtras'
  /** A blocking step still outstanding. */
  | 'blocked'
  /** Every blocking step is ticked but the database still hasn't published
   *  them. In practice that always means the address never geocoded. */
  | 'stalled';

export const OWNER_DETAILS_GO_LIVE_MESSAGE =
  "Add the account holder's name, email and date of birth below. Set a sign-in password or have one generated. Once saved, we'll check the profile for publishing again.";

export interface GoLiveHeadline {
  tone: GoLiveTone;
  title: string;
  /** The one thing worth saying under the title, or null when the step list
   *  already says it. */
  detail: string | null;
}

/** Setup percent at which the Profile dashboard's go-live card stops leading
 *  and drops to the bottom (user, 2026-11-18). */
export const GO_LIVE_CARD_DROPS_AT_PERCENT = 80;

/** Whether the Profile dashboard's go-live card leads the page. It leads
 *  until setup is at least 80%, and always while clients can't book the
 *  provider yet: then it's the only place that says what's stopping them. */
export function goLiveCardLeads(percent: number, isLive: boolean): boolean {
  return !isLive || percent < GO_LIVE_CARD_DROPS_AT_PERCENT;
}

export function buildGoLiveHeadline(status: GoLiveStatus): GoLiveHeadline {
  const steps = buildGoLiveSteps(status);
  const blockingOutstanding = steps.filter(step => step.blocking && !step.done);
  // Required-but-not-blocking: profile only, as of 2026-09-03. The server
  // doesn't gate on this one, so copy must never claim it affects
  // visibility.
  const recommendedOutstanding = steps.filter(
    step => step.required && !step.blocking && !step.done,
  );

  if (status.isLive) {
    if (recommendedOutstanding.length === 0) {
      return { tone: 'live', title: tr('providerProfile.goLive.live'), detail: null };
    }
    return {
      tone: 'liveWithExtras',
      title: tr('providerProfile.goLive.liveWithExtras'),
      detail: trp('providerProfile.goLive.liveWithExtrasDetail', recommendedOutstanding.length),
    };
  }

  if (status.detailsPending) {
    return {
      tone: 'blocked',
      title: tr('providerProfile.ui.accountDetailsNeededBeforeGoingLive'),
      detail: OWNER_DETAILS_GO_LIVE_MESSAGE,
    };
  }

  if (blockingOutstanding.length === 0) {
    return {
      tone: 'stalled',
      title: tr('providerProfile.goLive.stalled'),
      // Used to name the address specifically ("couldn't confirm your
      // address on the map") — accurate back when address was the only
      // step prone to this client/server drift. Now six steps are blocking,
      // any of them could be the one that hasn't re-synced yet, so the copy
      // stays generic rather than pointing at a field that usually isn't
      // the actual cause any more.
      detail: tr('providerProfile.goLive.stalledDetail'),
    };
  }

  return {
    tone: 'blocked',
    title: trp('providerProfile.goLive.blocked', blockingOutstanding.length),
    // The schedule is the hard blocker and the least obvious one, so it gets
    // said out loud rather than left to a tick box.
    detail: status.scheduleSet
      ? tr('providerProfile.goLive.blockedDetail')
      : tr('providerProfile.goLive.blockedNoSchedule'),
  };
}

/** Three fields derived straight off a provider row — no extra reads
 *  needed, so every caller that already has the row (fetchGoLiveStatus,
 *  ProviderHomeScreen's own focus fetch) can compute these for free instead
 *  of duplicating the definitions. Despite the name, only
 *  `profileCompleteSet` is actually recommended (non-blocking) any more —
 *  `policiesSet`/`paymentSet` moved to the blocking tier 2026-09-03; kept
 *  here regardless since they're still cheap to derive from the same row. */
export function deriveRecommendedGoLiveFields(profile: DbProvider): {
  profileCompleteSet: boolean;
  policiesSet: boolean;
  paymentSet: boolean;
} {
  return {
    profileCompleteSet: !!profile.about_text?.trim(),
    // Presence of a saved cancellation-notice key is what distinguishes
    // "provider opened Policies and saved" from "never touched" — the RPCs
    // that read booking_policies fall back to a default either way, but the
    // checklist should only tick once the provider has actually chosen.
    policiesSet: profile.booking_policies?.cancelNotice != null,
    paymentSet: resolveDepositMode(profile.booking_policies) !== null,
  };
}

/** Whether the provider has saved Automations. Every save there writes
 *  rebookingNudgeWeeks to providers.automation_settings, and no other screen
 *  does (other screens write other keys into the same column, so "not empty"
 *  isn't the test). Until then nudges and review requests run on defaults
 *  nobody chose. */
export function deriveAutomationsSet(profile: DbProvider): boolean {
  return profile.automation_settings?.rebookingNudgeWeeks !== undefined;
}

/** The Stripe go-live field, or `undefined` when the payouts feature is off.
 *  Read straight off the provider row (providers.stripe_charges_enabled is a
 *  select('*') column) so no caller pays an extra query. `undefined` while
 *  STRIPE_CONNECT_PAYOUTS_ENABLED is off makes buildGoLiveSteps omit the step
 *  entirely, keeping the checklist identical to its pre-Stripe self and in
 *  step with the held server gate. Shared by both fetch sites (fetchGoLiveStatus
 *  and ProviderHomeScreen's focus fetch) so they can never disagree. */
export function deriveStripeGoLiveField(profile: DbProvider): boolean | undefined {
  return STRIPE_CONNECT_PAYOUTS_ENABLED ? profile.stripe_charges_enabled === true : undefined;
}

/**
 * Read the calling provider's live status in one pass.
 *
 * Pass `knownProfile` when the caller already holds their own provider row —
 * it saves an auth lookup plus a second read of the row they just fetched.
 * Omit it and this resolves the caller's own row itself. There is no
 * "someone else's provider" form on purpose: this reads an owner-only
 * private-details table, so the only id it should ever run against is the
 * caller's own.
 *
 * Returns null when the caller has no provider row at all (a client-only
 * account, or a provider profile that was never created) — callers show their
 * own empty state rather than an all-false checklist that would read as
 * "you've done nothing" to someone who has no profile to have done it in.
 *
 * Throws if any underlying read fails, per the databaseService contract —
 * a failed read must not be presented as "not live".
 */
export async function fetchGoLiveStatus(
  knownProfile?: DbProvider | null,
): Promise<GoLiveStatus | null> {
  const profile = knownProfile ?? (await getMyProviderProfile());
  if (!profile) return null;

  // Three independent reads — one round trip, not three in sequence. The
  // address check takes the id we already have so it doesn't re-resolve the
  // same provider row from the auth session a second time.
  const [availability, serviceCount, addressSet, detailsPending] = await Promise.all([
    getProviderAvailability(profile.id),
    countProviderServices(profile.id),
    hasMyProviderGoLiveAddress(profile.id),
    getCurrentAccountDetailsPending(),
  ]);

  return {
    scheduleSet: availability.some(day => !day.is_closed),
    servicesSet: serviceCount > 0,
    addressSet,
    ...deriveRecommendedGoLiveFields(profile),
    brandingSet: !!profile.logo_url,
    stripeSet: deriveStripeGoLiveField(profile),
    isLive: !!profile.has_gone_live,
    detailsPending,
  };
}

// ── Link-only providers ─────────────────────────────────────────────────────
//
// A link-only provider (booking_mode 'external') takes bookings on their own
// page, so none of the CERVICED-booking steps above apply. The server's
// external branch of check_and_set_provider_live() publishes them on exactly
// four things, and this list mirrors it — never add a step here the server
// doesn't also gate on (migration 20261018200000_link_only_providers).

export interface LinkOnlyGoLiveStatus {
  logoSet: boolean;
  aboutSet: boolean;
  /** At least one open day in their weekly hours (provider_availability). */
  hoursSet: boolean;
  /** At least one portfolio photo. */
  portfolioSet: boolean;
  portfolioCount: number;
  /** Their weekly opening hours, as read for `hoursSet` — Home's diary uses
   *  them to tell a free day from a day off. */
  hours: DbProviderAvailability[];
  /** providers.has_gone_live — the authority, never re-derived. */
  isLive: boolean;
}

export type LinkOnlyGoLiveStepKey = 'logo' | 'about' | 'hours' | 'portfolio';

export interface LinkOnlyGoLiveStep {
  key: LinkOnlyGoLiveStepKey;
  label: string;
  hint: string;
  done: boolean;
}

export function buildLinkOnlyGoLiveSteps(status: LinkOnlyGoLiveStatus): LinkOnlyGoLiveStep[] {
  return [
    { key: 'logo', label: tr('providerProfile.goLive.step.logo'), hint: tr('providerProfile.goLive.hint.logo'), done: status.logoSet },
    { key: 'about', label: tr('providerProfile.goLive.step.about'), hint: tr('providerProfile.goLive.hint.about'), done: status.aboutSet },
    { key: 'hours', label: tr('providerProfile.goLive.step.hours'), hint: tr('providerProfile.goLive.hint.hours'), done: status.hoursSet },
    { key: 'portfolio', label: tr('providerProfile.goLive.step.portfolio'), hint: tr('providerProfile.goLive.hint.portfolio'), done: status.portfolioSet },
  ];
}

/** The caller's own link-only go-live status. Null when they have no
 *  providers row yet (it's created on their first profile save). Throws on a
 *  failed read — a failed read is not "not live". */
export async function fetchLinkOnlyGoLiveStatus(
  knownProfile?: DbProvider | null,
): Promise<LinkOnlyGoLiveStatus | null> {
  const profile = knownProfile ?? (await getMyProviderProfile());
  if (!profile) return null;
  const [availability, portfolioCount] = await Promise.all([
    getProviderAvailability(profile.id),
    countProviderPortfolioItems(profile.id),
  ]);
  return {
    logoSet: !!profile.logo_url?.trim(),
    aboutSet: !!profile.about_text?.trim(),
    hoursSet: availability.some(day => !day.is_closed),
    portfolioSet: portfolioCount > 0,
    portfolioCount,
    hours: availability,
    isLive: !!profile.has_gone_live,
  };
}
