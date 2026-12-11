import { introTiming, SOFT_FOCUS_FOR, SOFT_FOCUS_WASH_UNTIL } from '../features/providers/page/motion/PageIntroOverlay';
import { SOFT_FOCUS_SCALE } from '../features/providers/page/motion/usePageIntro';

describe('Soft focus (owner, 2026-12-11: "too fast, I can\'t see it")', () => {
  it('takes long enough to see the page come into place', () => {
    expect(SOFT_FOCUS_FOR).toBeGreaterThanOrEqual(2000);
    expect(introTiming('softFocus', 0).doneAt).toBe(SOFT_FOCUS_FOR);
  });

  it('lifts the wash over most of it, and settles from far enough out to notice', () => {
    expect(SOFT_FOCUS_WASH_UNTIL * SOFT_FOCUS_FOR).toBeGreaterThanOrEqual(1500);
    expect(SOFT_FOCUS_SCALE).toBeGreaterThanOrEqual(1.08);
  });
});
