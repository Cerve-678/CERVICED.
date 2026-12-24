import { addressEmailSendAt } from './addressEmailTiming.ts';

describe('addressEmailSendAt', () => {
  const queued = '2026-12-24T16:04:35.019Z';

  it('waits until a minute after a confirmation queued moments ago', () => {
    expect(addressEmailSendAt(queued, new Date('2026-12-24T16:04:36.500Z'))).toBe('2026-12-24T16:05:35.019Z');
  });

  it('sends now once the confirmation is over a minute old', () => {
    expect(addressEmailSendAt(queued, new Date('2026-12-24T16:05:36.000Z'))).toBeNull();
    expect(addressEmailSendAt('2026-12-20T09:00:00Z', new Date('2026-12-24T09:00:00Z'))).toBeNull();
  });

  it('sends now when there is no confirmation time to go by', () => {
    expect(addressEmailSendAt(null, new Date())).toBeNull();
    expect(addressEmailSendAt('not a date', new Date())).toBeNull();
  });
});
