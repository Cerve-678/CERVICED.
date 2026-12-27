import { patchTestNeeded, type PatchTestFacts } from '../features/bookings/patchTestNeed';

const facts = (over: Partial<PatchTestFacts>): PatchTestFacts => ({
  serviceRequiresPatchTest: true,
  providerPolicy: 'always',
  hasEarlierCompletedVisit: false,
  ...over,
});

describe('patchTestNeeded', () => {
  it('asks when the treatment needs one and the provider always asks', () => {
    expect(patchTestNeeded(facts({}))).toBe(true);
    expect(patchTestNeeded(facts({ hasEarlierCompletedVisit: true }))).toBe(true);
  });

  it('asks a new client only, when the provider asks new clients', () => {
    expect(patchTestNeeded(facts({ providerPolicy: 'new_clients' }))).toBe(true);
    expect(patchTestNeeded(facts({ providerPolicy: 'new_clients', hasEarlierCompletedVisit: true }))).toBe(false);
  });

  it('never asks when the treatment does not need one', () => {
    expect(patchTestNeeded(facts({ serviceRequiresPatchTest: false }))).toBe(false);
  });

  it('follows the treatment, as the menu does, whatever the provider\'s general rule says', () => {
    // The menu reads "Patch test required before this treatment" from the
    // treatment alone; the booking must not then go quiet about it.
    for (const providerPolicy of ['optional', 'not_needed', null] as const) {
      expect(patchTestNeeded(facts({ providerPolicy }))).toBe(true);
    }
  });
});
