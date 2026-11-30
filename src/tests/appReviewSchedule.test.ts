import {
  REVIEW_PROMPT_INTERVAL_DAYS,
  isReviewPromptDue,
  isReviewPromptRoute,
} from '../utils/appReviewSchedule';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 10, 30, 12);

describe('isReviewPromptDue', () => {
  it('uses a three-week interval', () => {
    expect(REVIEW_PROMPT_INTERVAL_DAYS).toBe(21);
  });

  it('never asks before the app has recorded a first visit', () => {
    expect(isReviewPromptDue({ firstSeenAt: null, lastAskedAt: null }, NOW)).toBe(false);
  });

  it('waits three weeks after the first visit before the first ask', () => {
    expect(isReviewPromptDue({ firstSeenAt: NOW - 20 * DAY, lastAskedAt: null }, NOW)).toBe(false);
    expect(isReviewPromptDue({ firstSeenAt: NOW - 21 * DAY, lastAskedAt: null }, NOW)).toBe(true);
  });

  it('asks again only three weeks after the last ask', () => {
    const firstSeenAt = NOW - 200 * DAY;
    expect(isReviewPromptDue({ firstSeenAt, lastAskedAt: NOW - 20 * DAY }, NOW)).toBe(false);
    expect(isReviewPromptDue({ firstSeenAt, lastAskedAt: NOW - 21 * DAY }, NOW)).toBe(true);
  });
});

describe('isReviewPromptRoute', () => {
  it('allows each hat home screen', () => {
    expect(isReviewPromptRoute('HomeMain')).toBe(true);
    expect(isReviewPromptRoute('ProviderHomeMain')).toBe(true);
    expect(isReviewPromptRoute('LinkOnlyHomeMain')).toBe(true);
  });

  it('never asks mid-task', () => {
    expect(isReviewPromptRoute('Cart')).toBe(false);
    expect(isReviewPromptRoute('ProviderProfile')).toBe(false);
    expect(isReviewPromptRoute(undefined)).toBe(false);
  });
});
