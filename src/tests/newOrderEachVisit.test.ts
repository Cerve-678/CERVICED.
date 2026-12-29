import { readFileSync } from 'fs';
import { join } from 'path';
import { NEW_VISIT_AFTER_MS, createNewVisitClock } from '../features/home/useNewOrderEachVisit';

/**
 * Home keeps one order for a whole visit (owner, 2026-12-29: "I don't like how
 * home keeps changing after every action"). It used to draw a new order every
 * time Home was covered, so opening a provider and coming back moved every
 * section.
 */
describe('a new Home order only on a new visit', () => {
  const minute = 60 * 1000;

  it('keeps the order when the client comes back within the half hour', () => {
    const clock = createNewVisitClock();
    expect(clock.changed('background', 0)).toBe(false);
    expect(clock.changed('active', NEW_VISIT_AFTER_MS - minute)).toBe(false);
  });

  it('draws a new order after half an hour away', () => {
    const clock = createNewVisitClock();
    clock.changed('background', 0);
    expect(clock.changed('active', NEW_VISIT_AFTER_MS)).toBe(true);
  });

  it('counts from when the app first went to the background', () => {
    const clock = createNewVisitClock();
    clock.changed('background', 0);
    clock.changed('inactive', 10 * minute);
    clock.changed('background', 20 * minute);
    expect(clock.changed('active', NEW_VISIT_AFTER_MS)).toBe(true);
  });

  it('treats Control Centre or the app switcher as the same visit', () => {
    const clock = createNewVisitClock();
    clock.changed('inactive', 0);
    expect(clock.changed('active', 2 * NEW_VISIT_AFTER_MS)).toBe(false);
  });

  it('starts counting again after each return', () => {
    const clock = createNewVisitClock();
    clock.changed('background', 0);
    expect(clock.changed('active', NEW_VISIT_AFTER_MS)).toBe(true);
    expect(clock.changed('active', 3 * NEW_VISIT_AFTER_MS)).toBe(false);
  });

  it('is what Home uses, not a reshuffle each time Home is covered', () => {
    const home = readFileSync(join(__dirname, '../screens/client/HomeScreen.tsx'), 'utf8');
    expect(home).toContain('useNewOrderEachVisit(');
    expect(home).not.toMatch(/useReshuffleWhenHidden|transitionEnd/);
  });
});
