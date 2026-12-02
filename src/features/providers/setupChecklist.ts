/**
 * The grouped setup checklist: everything a CERVICED-booking provider needs
 * filled in for a fully working account, in the four places the app already
 * keeps it (Profile / Payments / Business Details / Business Profile).
 *
 * Spec: docs/superpowers/specs/2026-12-02-go-live-checklist-groups-design.md.
 *
 * Two tiers, and the line between them is not this file's to move:
 *  - Blocking rows come straight from buildGoLiveSteps, which mirrors
 *    check_and_set_provider_live(). Their labels and done-ness are never
 *    re-derived here.
 *  - Every other row is a suggestion. It moves the setup bar and never claims
 *    to affect whether clients can find or book the provider.
 *
 * Link-only providers don't use this; they have buildLinkOnlyGoLiveSteps.
 */
import {
  buildGoLiveHeadline,
  buildGoLiveSteps,
  deriveAutomationsSet,
  fetchGoLiveStatus,
  OWNER_DETAILS_GO_LIVE_MESSAGE,
  type GoLiveHeadline,
  type GoLiveStatus,
  type GoLiveStepKey,
} from './goLiveStatus';
import { parseThemeKey } from '../../constants/providerThemes';
import { DEFAULT_PAGE_STYLE } from '../../constants/pageStyles';
import { providerTravelsToClient } from '../business-details/options';
import {
  countProviderWorkPortfolioItems,
  getMyProviderProfile,
  getMyProviderTermsText,
  getProviderSpecialties,
} from '../../services/databaseService';
import type { ProviderServicesStackParamList } from '../../navigation/types';
import type { DbProvider } from '../../types/database';
import { logger } from '../../utils/logger';
import { tr, trp } from '../../i18n/translate';
import type { TranslationKey } from '../../i18n/types';

export type SetupGroupKey = 'profile' | 'payments' | 'details' | 'brand';
export type SetupRowKey =
  | GoLiveStepKey
  | 'contact' | 'pricing' | 'aboutYou' | 'bookingSettings' | 'branding' | 'comms';

export interface SetupRow {
  key: SetupRowKey;
  label: string;
  hint: string;
  done: boolean;
  blocking: boolean;
}

export interface SetupGroup {
  key: SetupGroupKey;
  name: string;
  /** The screen the group's rows mostly live in, e.g. "Edit profile". */
  where: string;
  /** Undone first (blocking before suggestions), then done. */
  rows: SetupRow[];
  left: number;
  requiredLeft: number;
}

export interface SetupChecklist {
  groups: SetupGroup[];
  done: number;
  total: number;
  ratio: number;
  requiredLeft: number;
  suggestedLeft: number;
  /** providers.has_gone_live, passed through from GoLiveStatus — the bar is
   *  amber until it's true. Never re-derived from the rows. */
  isLive: boolean;
}

export type ContactGap = 'phoneOrEmail' | 'link';
export type PricingGap = 'specialty' | 'priceRange';
export type AboutGap = 'patchTest' | 'qualifications' | 'languages' | 'areas';

/** The six suggestion rows that aren't part of GoLiveStatus. */
export interface SetupExtras {
  contactGaps: ContactGap[];
  pricingGaps: PricingGap[];
  aboutGaps: AboutGap[];
  bookingSettingsSet: boolean;
  brandingSet: boolean;
  commsSet: boolean;
}

const GROUP_ROWS: Record<SetupGroupKey, SetupRowKey[]> = {
  profile: ['ownerDetails', 'logo', 'address', 'services', 'profile', 'portfolio', 'contact', 'terms'],
  payments: ['stripe', 'payment'],
  details: ['schedule', 'policies', 'pricing', 'aboutYou', 'bookingSettings'],
  brand: ['branding', 'comms', 'automations'],
};

const GROUP_ORDER: SetupGroupKey[] = ['profile', 'payments', 'details', 'brand'];

const HINT_KEY: Partial<Record<SetupRowKey, TranslationKey>> = {
  logo: 'providerProfile.setup.hint.logo',
  address: 'providerProfile.setup.hint.address',
  services: 'providerProfile.setup.hint.services',
  profile: 'providerProfile.setup.hint.profile',
  portfolio: 'providerProfile.setup.hint.portfolio',
  terms: 'providerProfile.setup.hint.terms',
  stripe: 'providerProfile.setup.hint.stripe',
  payment: 'providerProfile.setup.hint.payment',
  schedule: 'providerProfile.setup.hint.schedule',
  policies: 'providerProfile.setup.hint.policies',
  bookingSettings: 'providerProfile.setup.hint.bookingSettings',
  branding: 'providerProfile.setup.hint.branding',
  comms: 'providerProfile.setup.hint.comms',
  automations: 'providerProfile.setup.hint.automations',
};

const GAP_KEY: Record<ContactGap | PricingGap | AboutGap, TranslationKey> = {
  phoneOrEmail: 'providerProfile.setup.gap.phoneOrEmail',
  link: 'providerProfile.setup.gap.link',
  specialty: 'providerProfile.setup.gap.specialty',
  priceRange: 'providerProfile.setup.gap.priceRange',
  patchTest: 'providerProfile.setup.gap.patchTest',
  qualifications: 'providerProfile.setup.gap.qualifications',
  languages: 'providerProfile.setup.gap.languages',
  areas: 'providerProfile.setup.gap.areas',
};

/** Fixed order, so "Missing: …" reads the same however the gaps arrived. */
const GAP_ORDER: (ContactGap | PricingGap | AboutGap)[] = [
  'phoneOrEmail', 'link', 'specialty', 'priceRange', 'patchTest', 'qualifications', 'languages', 'areas',
];

function missingHint(gaps: (ContactGap | PricingGap | AboutGap)[], fallback: TranslationKey): string {
  if (gaps.length === 0) return tr(fallback);
  const list = GAP_ORDER.filter(g => gaps.includes(g)).map(g => tr(GAP_KEY[g])).join(', ');
  return tr('providerProfile.setup.missing', { list });
}

const filled = (v: string | null | undefined) => !!v?.trim();

/** The six suggestion rows' state, read off the provider's own row plus the
 *  specialty count (provider_specialties is its own table). */
export function deriveSetupExtras(profile: DbProvider, specialtyCount: number): SetupExtras {
  const contactGaps: ContactGap[] = [];
  if (!filled(profile.phone) && !filled(profile.email)) contactGaps.push('phoneOrEmail');
  if (!filled(profile.instagram) && !filled(profile.tiktok) && !filled(profile.website)) contactGaps.push('link');

  const pricingGaps: PricingGap[] = [];
  if (specialtyCount === 0) pricingGaps.push('specialty');
  if (!profile.price_tier && (profile.price_bands ?? []).length === 0) pricingGaps.push('priceRange');

  const aboutGaps: AboutGap[] = [];
  if (!profile.patch_test_policy) aboutGaps.push('patchTest');
  if (!filled(profile.qualifications)) aboutGaps.push('qualifications');
  if (!profile.languages_spoken?.length) aboutGaps.push('languages');
  // Only a provider who travels to clients covers "areas"; a salon is found
  // by its address instead.
  if (providerTravelsToClient(profile.business_type) && !profile.service_locations?.length) {
    aboutGaps.push('areas');
  }

  // These three screens start on DB defaults, so a value that differs from
  // the default also counts as chosen — a provider who customised before the
  // saved markers existed isn't told to do it again.
  const saved = profile.automation_settings ?? {};
  const methods = profile.preferred_contact_methods;
  return {
    contactGaps,
    pricingGaps,
    aboutGaps,
    bookingSettingsSet:
      saved.schedulingSaved === true ||
      profile.booking_window_days !== 30 ||
      profile.slot_interval_mins !== 30 ||
      profile.buffer_mins !== 0 ||
      profile.min_booking_notice_hrs !== 0,
    // Sign-up already asks for a colour theme and fills in an accent, so
    // neither says the provider has been to Branding. A page style other
    // than the default only comes from Branding.
    brandingSet:
      saved.brandingSaved === true ||
      parseThemeKey(profile.profile_theme).pageStyle !== DEFAULT_PAGE_STYLE,
    // In-app is always on, so an empty list (as many rows hold) and
    // ['in_app'] both mean "never changed".
    commsSet:
      saved.commsSaved === true ||
      (methods ?? []).some(m => m !== 'in_app'),
  };
}

function extrasRows(extras: SetupExtras): SetupRow[] {
  const suggestion = (key: SetupRowKey, labelKey: TranslationKey, done: boolean, hint: string): SetupRow =>
    ({ key, label: tr(labelKey), hint, done, blocking: false });
  return [
    suggestion('contact', 'providerProfile.setup.row.contact', extras.contactGaps.length === 0,
      missingHint(extras.contactGaps, 'providerProfile.setup.hint.contact')),
    suggestion('pricing', 'providerProfile.setup.row.pricing', extras.pricingGaps.length === 0,
      missingHint(extras.pricingGaps, 'providerProfile.setup.hint.pricing')),
    suggestion('aboutYou', 'providerProfile.setup.row.aboutYou', extras.aboutGaps.length === 0,
      missingHint(extras.aboutGaps, 'providerProfile.setup.hint.aboutYou')),
    suggestion('bookingSettings', 'providerProfile.setup.row.bookingSettings', extras.bookingSettingsSet,
      tr('providerProfile.setup.hint.bookingSettings')),
    suggestion('branding', 'providerProfile.setup.row.branding', extras.brandingSet,
      tr('providerProfile.setup.hint.branding')),
    suggestion('comms', 'providerProfile.setup.row.comms', extras.commsSet,
      tr('providerProfile.setup.hint.comms')),
  ];
}

const GROUP_NAME: Record<SetupGroupKey, TranslationKey> = {
  profile: 'providerProfile.setup.group.profile',
  payments: 'providerProfile.setup.group.payments',
  details: 'providerProfile.setup.group.details',
  brand: 'providerProfile.setup.group.brand',
};
const GROUP_WHERE: Record<SetupGroupKey, TranslationKey> = {
  profile: 'providerProfile.setup.where.profile',
  payments: 'providerProfile.setup.where.payments',
  details: 'providerProfile.setup.where.details',
  brand: 'providerProfile.setup.where.brand',
};

/** Rows are left out when their input is absent: portfolio/terms/automations
 *  follow GoLiveStatus's own optional-field rule, and the six extras rows are
 *  left out when `extras` is null (a failed specialties read must not show
 *  as "not done"). Empty groups are dropped. */
export function buildSetupChecklist(status: GoLiveStatus, extras: SetupExtras | null): SetupChecklist {
  const rows = new Map<SetupRowKey, SetupRow>();
  for (const step of buildGoLiveSteps(status)) {
    const hint = step.key === 'ownerDetails'
      ? OWNER_DETAILS_GO_LIVE_MESSAGE.split('. ')[0] + '.'
      : tr(HINT_KEY[step.key] ?? 'providerProfile.setup.hint.profile');
    rows.set(step.key, { key: step.key, label: step.label, hint, done: step.done, blocking: step.blocking });
  }
  if (extras) for (const r of extrasRows(extras)) rows.set(r.key, r);

  const groups: SetupGroup[] = [];
  for (const key of GROUP_ORDER) {
    const present = GROUP_ROWS[key].flatMap(k => rows.get(k) ?? []);
    if (present.length === 0) continue;
    const rank = (r: SetupRow) => (r.done ? 2 : 0) + (r.blocking ? 0 : 1);
    // Array.prototype.sort is stable, so equal ranks keep GROUP_ROWS order.
    const ordered = [...present].sort((a, b) => rank(a) - rank(b));
    groups.push({
      key,
      name: tr(GROUP_NAME[key]),
      where: tr(GROUP_WHERE[key]),
      rows: ordered,
      left: ordered.filter(r => !r.done).length,
      requiredLeft: ordered.filter(r => !r.done && r.blocking).length,
    });
  }

  const all = groups.flatMap(g => g.rows);
  const done = all.filter(r => r.done).length;
  return {
    groups,
    done,
    total: all.length,
    ratio: all.length === 0 ? 0 : done / all.length,
    requiredLeft: all.filter(r => !r.done && r.blocking).length,
    suggestedLeft: all.filter(r => !r.done && !r.blocking).length,
    isLive: status.isLive,
  };
}

/** The card's headline, with the live case counting the checklist's own
 *  outstanding rows so it can't disagree with the bar under it. Not live:
 *  buildGoLiveHeadline, unchanged — only blocking rows decide that. */
export function buildSetupHeadline(status: GoLiveStatus, c: SetupChecklist): GoLiveHeadline {
  if (!status.isLive) return buildGoLiveHeadline(status);
  // Required rows count too: the Stripe gate is held server-side, so a live
  // provider can still have an undone required row.
  const left = c.requiredLeft + c.suggestedLeft;
  if (left === 0) return { tone: 'live', title: tr('providerProfile.goLive.live'), detail: null };
  return {
    tone: 'liveWithExtras',
    title: tr('providerProfile.goLive.liveWithExtras'),
    detail: trp('providerProfile.goLive.liveWithExtrasDetail', left),
  };
}

/** The words above the setup bar. Counts only what's left — never "x/17"
 *  (user, 2026-12-02). */
export function setupLeftWords(c: SetupChecklist): string {
  const { requiredLeft: r, suggestedLeft: s } = c;
  if (r === 0 && s === 0) return tr('providerProfile.setup.allSet');
  if (r > 0 && s > 0) return tr('providerProfile.setup.leftBoth', { required: r, suggested: s });
  if (r > 0) return tr('providerProfile.setup.leftRequired', { count: r });
  return tr('providerProfile.setup.leftSuggested', { count: s });
}

/** A group's one-line summary on the My Profile card. */
export function firstMissingLine(group: SetupGroup): string {
  const [first, ...rest] = group.rows.filter(r => !r.done);
  if (!first) return tr('providerProfile.setup.allDone');
  const next = tr('providerProfile.setup.next', { label: first.label });
  return rest.length > 0
    ? `${next} · ${tr('providerProfile.setup.more', { count: rest.length })}`
    : next;
}

/** Where each row is fixed, on the My Profile stack. ownerDetails takes a
 *  param and portfolio opens Edit profile's own gallery, so callers handle
 *  those two themselves. */
/** Routes on the My Profile stack that can be opened with no params. */
type NoParamRoute = {
  [K in keyof ProviderServicesStackParamList]: undefined extends ProviderServicesStackParamList[K] ? K : never;
}[keyof ProviderServicesStackParamList];

export const SETUP_ROW_SCREENS: Record<Exclude<SetupRowKey, 'ownerDetails'>, NoParamRoute> = {
  profile: 'EditProfile',
  logo: 'EditProfile',
  address: 'EditProfile',
  services: 'EditProfile',
  portfolio: 'EditProfile',
  contact: 'EditProfile',
  terms: 'EditProfile',
  stripe: 'Payments',
  payment: 'Payments',
  schedule: 'ProviderSchedule',
  policies: 'Policies',
  pricing: 'ServicesPricing',
  aboutYou: 'AboutYou',
  bookingSettings: 'Scheduling',
  branding: 'Branding',
  comms: 'Communications',
  automations: 'Automations',
};

/** The caller's own checklist, for the Setup checklist page. Null for a
 *  missing provider row or a link-only provider. A failed specialties read
 *  leaves the extras rows out rather than showing them undone; any other
 *  failed read throws. */
export async function fetchSetupChecklist(): Promise<SetupChecklist | null> {
  const profile = await getMyProviderProfile();
  if (!profile || profile.booking_mode === 'external') return null;
  const [status, portfolioCount, termsText, specialtyCount] = await Promise.all([
    fetchGoLiveStatus(profile),
    countProviderWorkPortfolioItems(profile.id),
    getMyProviderTermsText(),
    getProviderSpecialties(profile.id).then(
      list => list.length,
      (err: unknown) => {
        logger.error('[SetupChecklist] specialties load failed:', err);
        return null;
      },
    ),
  ]);
  if (!status) return null;
  return buildSetupChecklist(
    {
      ...status,
      portfolioSet: portfolioCount > 0,
      termsSet: termsText.trim().length > 0,
      automationsSet: deriveAutomationsSet(profile),
    },
    specialtyCount === null ? null : deriveSetupExtras(profile, specialtyCount),
  );
}
