import { stripeReturnMessage } from '../features/payments/stripeReturnMessage';

test('connected: says so and names the bank it pays into', () => {
  expect(stripeReturnMessage({ connected: true, payoutsEnabled: true, detailsSubmitted: true, bankAccount: { bankName: 'Monzo', last4: '4821' } })).toEqual({
    title: "You're set up to get paid!",
    message: 'Your bank is connected through Stripe. Payouts go to Monzo ending 4821. Your booking payments and paydays show here from now on.',
  });
  expect(stripeReturnMessage({ connected: true, payoutsEnabled: true, detailsSubmitted: true, bankAccount: { bankName: null, last4: '0001' } }).message)
    .toContain('Payouts go to your bank ending 0001.');
  expect(stripeReturnMessage({ connected: true, payoutsEnabled: true, detailsSubmitted: true }).message)
    .toBe('Your bank is connected through Stripe. Your booking payments and paydays show here from now on.');
});

test('submitted with nothing outstanding: Stripe is still checking', () => {
  expect(stripeReturnMessage({ connected: true, payoutsEnabled: false, detailsSubmitted: true, requirementsDue: 0 }).title).toBe('Stripe has your details');
});

test('not finished: names the button the page actually shows', () => {
  const before = stripeReturnMessage({ connected: true, payoutsEnabled: false, detailsSubmitted: false });
  expect(before.title).toBe("Setup isn't finished yet");
  expect(before.message).toContain('Tap Continue with Stripe');
  expect(stripeReturnMessage({ connected: true, payoutsEnabled: false, detailsSubmitted: true, requirementsDue: 2 }).message)
    .toContain('Tap Update required details');
});
