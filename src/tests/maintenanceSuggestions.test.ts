import { shouldAskProtectiveStyle, buildMaintenanceSuggestions, scheduleNewReminder } from '../utils/maintenanceSuggestions';
import { MAINTENANCE_SERVICE_TYPES } from '../constants/maintenanceServiceTypes';
import { EMPTY_BEAUTY_DATA, type BeautyData } from '../types/beautyProfile';
import type { MaintenanceItem, MaintenanceSetupAnswers } from '../types/maintenance';

const TODAY = new Date(2026, 9, 10); // 10 Oct 2026, local
const NO_ANSWERS: MaintenanceSetupAnswers = {
  protectiveStyle: null,
  protectiveWearWeeks: 6,
  protectiveWeeksIn: null,
  events: [],
  lastPatchTestOn: null,
};
const profile = (p: Partial<BeautyData>): BeautyData => ({ ...EMPTY_BEAUTY_DATA, ...p });
const defaultWeeks = (key: string) => MAINTENANCE_SERVICE_TYPES.find(t => t.key === key)!.defaultWeeks;

function item(p: Partial<MaintenanceItem>): MaintenanceItem {
  return {
    id: 'x', kind: 'service', origin: 'client', title: 't', typeKey: null, providerId: null,
    serviceId: null, providerName: null, repeatWeeks: 4, intervalEdited: false, intervalSource: 'client',
    learnedDays: null, learnedFrom: null, lastDoneOn: null,
    dueOn: '2026-11-01', eventOn: null, paused: false, note: null, pendingSince: null, createdAt: '2026-10-01T00:00:00Z', ...p,
  };
}

describe('protective style setup question', () => {
  it('skips the question without a relevant profile answer', () => {
    for (const hairType of [[], ['Straight'], ['Wavy', '2C']]) {
      expect(shouldAskProtectiveStyle(profile({ hairType }))).toBe(false);
    }
  });

  it('recognises mixed curl codes, direct interest, history and saved styles', () => {
    const straight = profile({ hairType: ['Straight'] });
    expect(shouldAskProtectiveStyle(profile({ hairType: ['2B', '3A'] }))).toBe(true);
    expect(shouldAskProtectiveStyle(profile({ hairType: ['4C'] }))).toBe(true);
    expect(shouldAskProtectiveStyle({ ...straight, hairGoals: ['Protective styling'] })).toBe(true);
    expect(shouldAskProtectiveStyle({ ...straight, treatmentHistory: ['Wigs / units'] })).toBe(true);
    expect(shouldAskProtectiveStyle(straight, 'braids')).toBe(true);
  });
});

describe('hair routine suggestions', () => {
  const suggest = (data: Partial<BeautyData>) => buildMaintenanceSuggestions(profile(data), NO_ANSWERS, [], TODAY);

  it('offers a wash and blow-dry and trim for straight hair', () => {
    const result = suggest({ hairType: ['Straight'] });
    expect(result.map(s => s.typeKey)).toEqual(['hair_general', 'trim']);
    expect(result[0]).toMatchObject({ title: 'Wash and blow-dry', answer: 'Hair type: Straight' });
  });

  it('prioritises stated goals and avoids duplicates and paused reminders', () => {
    const data = profile({ hairType: ['Straight'], hairGoals: ['Volume', 'Moisture'] });
    expect(suggest(data).map(s => s.answer)).toEqual(['Hair goal: Moisture', 'Hair goal: Volume', 'Hair type: Straight']);
    const results = buildMaintenanceSuggestions(data, NO_ANSWERS, [item({ typeKey: 'hair_general', paused: true })], TODAY);
    expect(results.map(s => s.typeKey)).toEqual(['deep_conditioning', 'trim']);
  });

  it('respects heat-free styling for waves and mixed curls', () => {
    const hairGoals = ['Heat-free styling', 'Volume'];
    expect(suggest({ hairType: ['2B'], hairGoals }).map(s => s.typeKey)).toEqual(['wash_and_go', 'trim']);
    expect(suggest({ hairType: ['2C', '3A'], hairGoals }).map(s => s.typeKey))
      .toEqual(['wash_and_go', 'deep_conditioning', 'trim']);
  });

  it('respects grow-out goals over past treatments', () => {
    expect(suggest({
      hairGoals: ['Growing out colour', 'Growing out a relaxer'],
      treatmentHistory: ['Coloured', 'Relaxed / permed'],
    }).map(s => s.typeKey)).toEqual(['trim', 'deep_conditioning']);
  });
});

describe('buildMaintenanceSuggestions', () => {
  it('keeps stated preferences ahead of opt-in extras for a quick routine', () => {
    const result = buildMaintenanceSuggestions(profile({
      styleRoutine: 'Quick & easy', hairType: ['Straight'], browStyle: ['Tinted'],
      lashStatus: 'Lash lift & tint', nailService: ['Gel pedicure', 'Japanese manicure'],
    }), NO_ANSWERS, [], TODAY);
    expect(result.filter(s => !s.optional).map(s => s.typeKey)).toEqual([
      'trim', 'lash_lift', 'pedicure', 'nails_general', 'brow_tint',
    ]);
    expect(result.filter(s => s.optional).map(s => s.title)).toEqual(['Wash and blow-dry']);
    expect(result.find(s => s.typeKey === 'nails_general')?.title).toBe('Japanese manicure');
  });

  it('keeps an explicit volume goal even with a low-maintenance style', () => {
    const result = buildMaintenanceSuggestions(profile({
      styleVibe: ['Low-maintenance'], hairType: ['Straight'], hairGoals: ['Volume'],
    }), NO_ANSWERS, [], TODAY);
    expect(result[0]).toMatchObject({ title: 'Wash and blow-dry', answer: 'Hair goal: Volume' });
    expect(result[0]?.optional).toBeFalsy();
  });

  it('uses current locs instead of loose-hair styling defaults', () => {
    const result = buildMaintenanceSuggestions(profile({ hairType: ['4C'] }),
      { ...NO_ANSWERS, protectiveStyle: 'locs' }, [], TODAY);
    expect(result.map(s => s.typeKey)).toEqual(['loc_retwist']);
  });

  it('respects press-ons and growing out extensions over older history', () => {
    expect(buildMaintenanceSuggestions(profile({
      nailService: ['Press-ons'], nailShape: ['Square'], lashStatus: 'Growing out',
      treatmentHistory: ['Lash extensions'],
    }), NO_ANSWERS, [], TODAY)).toEqual([]);
  });

  it('suggests French tips from the selected look and leaves an inferred pedicure off', () => {
    const result = buildMaintenanceSuggestions(profile({
      nailShape: ['Almond'], nailStyle: ['French tip'],
    }), NO_ANSWERS, [], TODAY);
    expect(result[0]).toMatchObject({ title: 'French tips', answer: 'Nails: French tip' });
    expect(result[1]).toMatchObject({ typeKey: 'pedicure', optional: true });
  });

  it('suggests nothing for an empty profile with no answers', () => {
    expect(buildMaintenanceSuggestions(EMPTY_BEAUTY_DATA, NO_ANSWERS, [], TODAY)).toEqual([]);
  });

  it('offers the textured-hair services for coily hair, each citing the answer', () => {
    const s = buildMaintenanceSuggestions(profile({ hairType: ['Coily'] }), NO_ANSWERS, [], TODAY);
    expect(s.map(x => x.typeKey)).toEqual(['wash_and_go', 'silk_press', 'deep_conditioning', 'trim']);
    s.forEach(x => expect(x.answer).toBe('Hair type: Coily'));
  });

  it('offers relaxer and root colour from treatment history', () => {
    const s = buildMaintenanceSuggestions(
      profile({ treatmentHistory: ['Relaxed / permed', 'Coloured'] }), NO_ANSWERS, [], TODAY);
    expect(s.map(x => x.typeKey)).toEqual(['relaxer_touch_up', 'root_colour']);
  });

  it('never lets a profile answer change an interval length', () => {
    // Hair type and history may choose WHICH types, never how long (legal mitigation 2).
    const variants: Partial<BeautyData>[] = [
      { hairType: ['Straight'] }, { hairType: ['4C'] },
      { hairType: ['4C'], treatmentHistory: ['Relaxed / permed', 'Bleached / lightened'] },
      { hairType: ['Wavy'], hairGoals: ['Moisture'], skinTone: 'Deep' },
    ];
    for (const v of variants) {
      for (const s of buildMaintenanceSuggestions(profile(v), NO_ANSWERS, [], TODAY)) {
        if (s.typeKey) expect(s.repeatWeeks).toBe(defaultWeeks(s.typeKey));
      }
    }
  });

  it('ignores skin tone and skin concerns entirely', () => {
    const base = buildMaintenanceSuggestions(profile({ skinType: ['Dry'] }), NO_ANSWERS, [], TODAY);
    const withSensitive = buildMaintenanceSuggestions(
      profile({ skinType: ['Dry'], skinTone: 'Deep', skinConcerns: ['Eczema', 'Rosacea'] }), NO_ANSWERS, [], TODAY);
    expect(withSensitive).toEqual(base);
  });

  it('does not offer lash infill once the client says they have no extensions', () => {
    const s = buildMaintenanceSuggestions(
      profile({ lashStatus: 'No extensions', treatmentHistory: ['Lash extensions'] }), NO_ANSWERS, [], TODAY);
    expect(s.map(x => x.typeKey)).not.toContain('lash_infill');
  });

  it('skips types the client already has, paused or not', () => {
    const s = buildMaintenanceSuggestions(
      profile({ hairType: ['Coily'] }), NO_ANSWERS,
      [item({ typeKey: 'silk_press', paused: true }), item({ typeKey: 'trim' })], TODAY);
    expect(s.map(x => x.typeKey)).toEqual(['wash_and_go', 'deep_conditioning']);
  });

  it('times a protective-style take-down from the weeks already worn', () => {
    const s = buildMaintenanceSuggestions(EMPTY_BEAUTY_DATA,
      { ...NO_ANSWERS, protectiveStyle: 'braids', protectiveWearWeeks: 7, protectiveWeeksIn: 5 }, [], TODAY);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ kind: 'takedown', title: 'Braids take-down', repeatWeeks: null, dueOn: '2026-10-24' });
  });

  it('turns locs into a retwist service rather than a take-down', () => {
    const s = buildMaintenanceSuggestions(EMPTY_BEAUTY_DATA,
      { ...NO_ANSWERS, protectiveStyle: 'locs', protectiveWeeksIn: 2 }, [], TODAY);
    expect(s.map(x => x.typeKey)).toEqual(['loc_retwist']);
  });

  it('gives an event a book-by date four weeks ahead, never in the past', () => {
    const s = buildMaintenanceSuggestions(EMPTY_BEAUTY_DATA, {
      ...NO_ANSWERS,
      events: [
        { name: 'Wedding', date: '2026-12-12' },
        { name: 'Soon', date: '2026-10-20' },
        { name: 'Gone', date: '2026-10-01' },
        { name: '  ', date: '2026-12-01' },
      ],
    }, [], TODAY);
    expect(s.map(x => [x.title, x.dueOn, x.eventOn])).toEqual([
      ['Wedding', '2026-11-14', '2026-12-12'],
      ['Soon', '2026-10-10', '2026-10-20'],
    ]);
  });

  it('offers brow lamination for laminated brows, the general brow visit otherwise', () => {
    const lam = buildMaintenanceSuggestions(profile({ browStyle: ['Laminated'] }), NO_ANSWERS, [], TODAY);
    expect(lam.map(x => [x.typeKey, x.answer])).toEqual([['brow_lamination', 'Brows: Laminated']]);
    const nat = buildMaintenanceSuggestions(profile({ browStyle: ['Natural'] }), NO_ANSWERS, [], TODAY);
    expect(nat.map(x => x.typeKey)).toEqual(['brows_general']);
  });

  it('offers a lash lift only for natural lashes with no extensions', () => {
    const lift = buildMaintenanceSuggestions(
      profile({ lashStatus: 'No extensions', lashStyle: ['Natural'] }), NO_ANSWERS, [], TODAY);
    expect(lift.map(x => x.typeKey)).toEqual(['lash_lift']);
    const ext = buildMaintenanceSuggestions(
      profile({ lashStatus: 'Currently have extensions', lashStyle: ['Natural'] }), NO_ANSWERS, [], TODAY);
    expect(ext.map(x => x.typeKey)).toEqual(['lash_infill']);
  });

  it('offers a pedicure alongside the nail visit, citing the same answer', () => {
    const s = buildMaintenanceSuggestions(profile({ nailShape: ['Almond'] }), NO_ANSWERS, [], TODAY);
    expect(s.map(x => [x.typeKey, x.answer])).toEqual([
      ['nails_general', 'Nails: Almond'],
      ['pedicure', 'Nails: Almond'],
    ]);
  });

  it('never suggests waxing, whatever the sensitive areas say', () => {
    const s = buildMaintenanceSuggestions(
      profile({ sensitiveAreas: ['Legs', 'Bikini / Brazilian'], skinType: ['Dry'] }), NO_ANSWERS, [], TODAY);
    expect(s.map(x => x.typeKey)).not.toContain('waxing');
    expect(s).toEqual(buildMaintenanceSuggestions(profile({ skinType: ['Dry'] }), NO_ANSWERS, [], TODAY));
  });

  it('never suggests a patch test', () => {
    const s = buildMaintenanceSuggestions(profile({ treatmentHistory: ['Coloured'] }),
      { ...NO_ANSWERS, lastPatchTestOn: '2025-01-01' }, [], TODAY);
    expect(s.every(x => !/patch/i.test(x.title))).toBe(true);
  });
});

describe('scheduleNewReminder', () => {
  it('counts a repeat from the last visit, or from today when unknown', () => {
    expect(scheduleNewReminder({ mode: 'repeats', weeks: 6, lastDoneOn: '2026-10-02' }, TODAY))
      .toEqual({ kind: 'service', repeatWeeks: 6, lastDoneOn: '2026-10-02', dueOn: '2026-11-13', eventOn: null });
    expect(scheduleNewReminder({ mode: 'repeats', weeks: 3, lastDoneOn: null }, TODAY).dueOn).toBe('2026-10-31');
  });

  it('lets a long-ago last visit come out overdue rather than hiding it', () => {
    expect(scheduleNewReminder({ mode: 'repeats', weeks: 2, lastDoneOn: '2026-08-01' }, TODAY).dueOn).toBe('2026-08-15');
  });

  it('times an event like setup does: book by four weeks ahead, never in the past', () => {
    expect(scheduleNewReminder({ mode: 'event', eventOn: '2026-11-29' }, TODAY))
      .toEqual({ kind: 'event', repeatWeeks: null, lastDoneOn: null, dueOn: '2026-11-01', eventOn: '2026-11-29' });
    expect(scheduleNewReminder({ mode: 'event', eventOn: '2026-10-20' }, TODAY).dueOn).toBe('2026-10-10');
  });

  it('makes a one-off on the chosen date', () => {
    expect(scheduleNewReminder({ mode: 'once', date: '2026-12-01' }, TODAY))
      .toEqual({ kind: 'service', repeatWeeks: null, lastDoneOn: null, dueOn: '2026-12-01', eventOn: null });
  });
});
