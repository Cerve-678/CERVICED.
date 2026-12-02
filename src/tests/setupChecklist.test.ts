import { buildGoLiveSteps, type GoLiveStatus } from '../features/providers/goLiveStatus';
import {
  buildSetupChecklist,
  buildSetupHeadline,
  deriveSetupExtras,
  firstMissingLine,
  setupLeftWords,
  type SetupExtras,
} from '../features/providers/setupChecklist';
import type { DbProvider } from '../types/database';

/**
 * The grouped setup checklist (spec: docs/superpowers/specs/
 * 2026-12-02-go-live-checklist-groups-design.md). Blocking rows must stay
 * exactly the go-live rows the server gates on; everything else is a
 * suggestion that only moves the bar.
 */

const status: GoLiveStatus = {
  scheduleSet: false,
  servicesSet: false,
  addressSet: false,
  profileCompleteSet: false,
  policiesSet: false,
  paymentSet: false,
  brandingSet: false,
  stripeSet: false,
  isLive: false,
  portfolioSet: false,
  termsSet: false,
  automationsSet: false,
};

const allDone: GoLiveStatus = {
  ...status,
  scheduleSet: true,
  servicesSet: true,
  addressSet: true,
  profileCompleteSet: true,
  policiesSet: true,
  paymentSet: true,
  brandingSet: true,
  stripeSet: true,
  isLive: true,
  portfolioSet: true,
  termsSet: true,
  automationsSet: true,
};

const noExtras: SetupExtras = {
  contactGaps: ['phoneOrEmail', 'link'],
  pricingGaps: ['specialty', 'priceRange'],
  aboutGaps: ['patchTest', 'qualifications', 'languages'],
  bookingSettingsSet: false,
  brandingSet: false,
  commsSet: false,
};

const extrasDone: SetupExtras = {
  contactGaps: [],
  pricingGaps: [],
  aboutGaps: [],
  bookingSettingsSet: true,
  brandingSet: true,
  commsSet: true,
};

/** A freshly signed-up provider row: every column at its DB default. */
const provider = (over: Partial<DbProvider> = {}): DbProvider =>
  ({
    phone: null,
    email: null,
    instagram: null,
    tiktok: null,
    website: null,
    price_tier: null,
    price_bands: [],
    patch_test_policy: null,
    qualifications: null,
    languages_spoken: [],
    service_locations: null,
    business_type: 'salon',
    booking_window_days: 30,
    slot_interval_mins: 30,
    buffer_mins: 0,
    min_booking_notice_hrs: 0,
    profile_theme: 'app',
    accent_color: null,
    preferred_contact_methods: ['in_app'],
    automation_settings: null,
    ...over,
  }) as DbProvider;

const row = (c: ReturnType<typeof buildSetupChecklist>, key: string) =>
  c.groups.flatMap(g => g.rows).find(r => r.key === key);
const group = (c: ReturnType<typeof buildSetupChecklist>, key: string) =>
  c.groups.find(g => g.key === key);

describe('setup checklist groups', () => {
  it('puts all 17 rows in four groups when every input is present', () => {
    const c = buildSetupChecklist(status, noExtras);
    expect(c.total).toBe(17);
    expect(c.groups.map(g => g.key)).toEqual(['profile', 'payments', 'details', 'brand']);
    expect(c.groups.map(g => g.rows.length)).toEqual([7, 2, 5, 3]);
  });

  it('keeps exactly the go-live blocking rows blocking', () => {
    const c = buildSetupChecklist(status, noExtras);
    const blocking = c.groups.flatMap(g => g.rows).filter(r => r.blocking).map(r => r.key).sort();
    const goLive = buildGoLiveSteps(status).filter(s => s.blocking).map(s => s.key).sort();
    expect(blocking).toEqual(goLive);
  });

  it('puts the owner-details row first in Profile and blocking', () => {
    const c = buildSetupChecklist({ ...status, detailsPending: true }, noExtras);
    const first = group(c, 'profile')?.rows[0];
    expect(first?.key).toBe('ownerDetails');
    expect(first?.blocking).toBe(true);
  });

  it('lists undone rows first, required before suggestions', () => {
    const c = buildSetupChecklist({ ...status, profileCompleteSet: true, brandingSet: true }, noExtras);
    const keys = group(c, 'profile')!.rows.map(r => r.key);
    expect(keys).toEqual(['address', 'services', 'portfolio', 'contact', 'terms', 'logo', 'profile']);
  });

  it('counts Stripe-without-deposit as one required left in Payments', () => {
    const c = buildSetupChecklist({ ...status, stripeSet: true, paymentSet: false }, noExtras);
    expect(group(c, 'payments')).toMatchObject({ left: 1, requiredLeft: 1 });
  });

  it('leaves the extras rows out when extras is null', () => {
    const c = buildSetupChecklist(status, null);
    expect(c.total).toBe(11);
    expect(row(c, 'pricing')).toBeUndefined();
    expect(group(c, 'brand')?.rows.map(r => r.key)).toEqual(['automations']);
  });

  it('counts done, required left and suggested left', () => {
    const c = buildSetupChecklist(allDone, extrasDone);
    expect(c).toMatchObject({ done: 17, total: 17, ratio: 1, requiredLeft: 0, suggestedLeft: 0, isLive: true });
    const fresh = buildSetupChecklist(status, noExtras);
    expect(fresh).toMatchObject({ done: 0, requiredLeft: 7, suggestedLeft: 10, isLive: false });
    expect(c.isLive).toBe(true);
  });
});

describe('setup checklist hints', () => {
  it('names what is missing in a partial About You', () => {
    const c = buildSetupChecklist(status, { ...noExtras, aboutGaps: ['languages', 'patchTest'] });
    expect(row(c, 'aboutYou')?.hint).toBe('Missing: patch test, languages');
  });

  it('names a missing link and price range', () => {
    const c = buildSetupChecklist(status, { ...noExtras, contactGaps: ['link'], pricingGaps: ['priceRange'] });
    expect(row(c, 'contact')?.hint).toBe('Missing: Instagram, TikTok or website');
    expect(row(c, 'pricing')?.hint).toBe('Missing: price range');
  });
});

describe('deriveSetupExtras', () => {
  it('only asks a travelling provider for areas', () => {
    expect(deriveSetupExtras(provider({ business_type: 'salon' }), 0).aboutGaps).not.toContain('areas');
    expect(deriveSetupExtras(provider({ business_type: 'mobile' }), 0).aboutGaps).toContain('areas');
    expect(
      deriveSetupExtras(provider({ business_type: 'mobile', service_locations: ['London'] }), 0).aboutGaps,
    ).not.toContain('areas');
  });

  it('reports every gap for a fresh row', () => {
    const e = deriveSetupExtras(provider(), 0);
    expect(e.contactGaps).toEqual(['phoneOrEmail', 'link']);
    expect(e.pricingGaps).toEqual(['specialty', 'priceRange']);
    expect(e.aboutGaps).toEqual(['patchTest', 'qualifications', 'languages']);
    expect(e).toMatchObject({ bookingSettingsSet: false, brandingSet: false, commsSet: false });
  });

  it('has no gaps once the row is filled in', () => {
    const e = deriveSetupExtras(
      provider({
        email: 'a@b.co',
        instagram: 'studio',
        price_bands: ['££'],
        patch_test_policy: 'always',
        qualifications: 'NVQ 3',
        languages_spoken: ['English'],
      }),
      2,
    );
    expect(e).toMatchObject({ contactGaps: [], pricingGaps: [], aboutGaps: [] });
  });

  it('ticks branding and comms from customised values without the saved marker', () => {
    const e = deriveSetupExtras(
      provider({ profile_theme: 'blush|#F9EEEA|blend|rounded|neon', preferred_contact_methods: ['in_app', 'phone'] }),
      0,
    );
    expect(e.brandingSet).toBe(true);
    expect(e.commsSet).toBe(true);
  });

  it('ticks a screen once its saved marker is set, even on defaults', () => {
    const e = deriveSetupExtras(
      provider({ automation_settings: { brandingSaved: true, commsSaved: true, schedulingSaved: true } }),
      0,
    );
    expect(e).toMatchObject({ bookingSettingsSet: true, brandingSet: true, commsSet: true });
  });

  it('ticks booking settings when any setting differs from the default', () => {
    expect(deriveSetupExtras(provider({ buffer_mins: 15 }), 0).bookingSettingsSet).toBe(true);
  });
});

describe('setup checklist words', () => {
  it('says how many required and suggested are left', () => {
    expect(setupLeftWords({ groups: [], done: 5, total: 17, ratio: 5 / 17, requiredLeft: 3, suggestedLeft: 9, isLive: false }))
      .toBe('3 required · 9 suggested left');
    expect(setupLeftWords({ groups: [], done: 8, total: 17, ratio: 8 / 17, requiredLeft: 0, suggestedLeft: 9, isLive: false }))
      .toBe('9 suggested left');
    expect(setupLeftWords({ groups: [], done: 15, total: 17, ratio: 15 / 17, requiredLeft: 2, suggestedLeft: 0, isLive: true }))
      .toBe('2 required left');
    expect(setupLeftWords({ groups: [], done: 17, total: 17, ratio: 1, requiredLeft: 0, suggestedLeft: 0, isLive: true }))
      .toBe("Everything's set up");
  });

  it('names the next missing row in a group', () => {
    const c = buildSetupChecklist({ ...status, addressSet: true, servicesSet: true, profileCompleteSet: true, portfolioSet: true }, { ...noExtras, contactGaps: [] });
    expect(firstMissingLine(group(c, 'profile')!)).toBe('Next: Add your logo · +1 more');
    expect(firstMissingLine(group(buildSetupChecklist(allDone, extrasDone), 'profile')!)).toBe('All done');
  });
});

describe('review fixes', () => {
  it('does not tick branding from the colour theme picked at sign-up alone', () => {
    const e = deriveSetupExtras(provider({ profile_theme: 'linenink|#F5F1EC|glow|rounded', accent_color: '#4A2C1E' }), 0);
    expect(e.brandingSet).toBe(false);
  });

  it('ticks branding once a page style other than the default is picked', () => {
    const e = deriveSetupExtras(provider({ profile_theme: 'linenink|#F5F1EC|glow|rounded|neon' }), 0);
    expect(e.brandingSet).toBe(true);
  });

  it('treats an empty contact-method list as the in-app default', () => {
    expect(deriveSetupExtras(provider({ preferred_contact_methods: [] }), 0).commsSet).toBe(false);
    expect(deriveSetupExtras(provider({ preferred_contact_methods: null }), 0).commsSet).toBe(false);
  });

  it('gives a live provider the checklist suggestion count in the headline', () => {
    const c = buildSetupChecklist(allDone, { ...extrasDone, commsSet: false, brandingSet: false });
    const h = buildSetupHeadline(allDone, c);
    expect(h.tone).toBe('liveWithExtras');
    expect(h.detail).toContain('2 more recommended steps');
  });

  it('keeps the plain live headline when nothing is left', () => {
    const c = buildSetupChecklist(allDone, extrasDone);
    expect(buildSetupHeadline(allDone, c).tone).toBe('live');
  });
});
