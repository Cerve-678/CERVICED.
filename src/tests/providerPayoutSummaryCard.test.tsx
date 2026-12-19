import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import ProviderPayoutSummaryCard from '../features/payments/ProviderPayoutSummaryCard';
import {
  getPayoutSchedule, getProviderFinance, getProviderPayouts, getProviderTipEarnings,
} from '../services/providerPaymentService';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn().mockResolvedValue(undefined) }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-blur', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { View } = require('react-native');
  return { BlurView: View };
});
// Run the focus effect once on mount, as a focused screen would.
jest.mock('@react-navigation/native', () => ({
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  useFocusEffect: (effect: () => void) => require('react').useEffect(effect, [effect]),
}));
jest.mock('../services/providerPaymentService', () => ({
  getProviderPayouts: jest.fn(), getProviderFinance: jest.fn(), getProviderTipEarnings: jest.fn(), getPayoutSchedule: jest.fn(),
}));

const props = {
  cardBg: '#fff', blurIntensity: 25, blurTint: 'light' as const, borderColor: '#eee',
  textColor: '#111', subTextColor: '#888', accentColor: '#AF9197',
};

beforeEach(() => {
  jest.clearAllMocks();
  (getProviderTipEarnings as jest.Mock).mockResolvedValue([]);
  // No schedule: the card shows the totals, as before paydays existed.
  (getPayoutSchedule as jest.Mock).mockResolvedValue(null);
  (getProviderPayouts as jest.Mock).mockResolvedValue([
    { id: 'a', booking_id: 'b1', payout_amount: 4500, gross_amount: 5000, platform_fee: 500, currency: 'gbp', status: 'held', release_after: '', created_at: '' },
    { id: 'b', booking_id: 'b2', payout_amount: 3000, gross_amount: 3300, platform_fee: 300, currency: 'gbp', status: 'held', release_after: '', created_at: '' },
    { id: 'c', booking_id: 'b3', payout_amount: 9999, gross_amount: 9999, platform_fee: 0, currency: 'gbp', status: 'transferred', release_after: '', created_at: '' },
  ]);
  (getProviderFinance as jest.Mock).mockResolvedValue({
    connected: true, livemode: true, hasMore: false,
    available: [{ amount: 2000, currency: 'gbp' }], pending: [],
    payouts: [{ id: 'po', amount: 1200, currency: 'gbp', status: 'in_transit', arrivalDate: 1791021600, created: 0, automatic: true }],
  });
});

test('shows the Stripe balance, the held total and the next bank payout, and opens Payments', async () => {
  const onOpenPayments = jest.fn();
  const ui = render(<ProviderPayoutSummaryCard {...props} onOpenPayments={onOpenPayments} />);
  await waitFor(() => expect(ui.getByText('£20.00')).toBeTruthy());
  // Only held rows count towards "held" — the transferred one has already left.
  expect(ui.getByText('£75.00')).toBeTruthy();
  expect(ui.getByText(/Next to your bank: £12\.00/)).toBeTruthy();
  // No explainer paragraph under the numbers (user, 2026-11-23).
  expect(ui.queryByText(/Ready for payday is cleared money/)).toBeNull();
  fireEvent.press(ui.getByRole('button', { name: 'Payouts. Open Payments.' }));
  expect(onOpenPayments).toHaveBeenCalledTimes(1);
});

test('asks a provider with no Stripe account to set up payouts', async () => {
  (getProviderFinance as jest.Mock).mockResolvedValue({ connected: false, livemode: true, available: [], pending: [], payouts: [], hasMore: false });
  (getProviderPayouts as jest.Mock).mockResolvedValue([]);
  const ui = render(<ProviderPayoutSummaryCard {...props} onOpenPayments={jest.fn()} />);
  await waitFor(() => expect(ui.getByText('Set up payouts')).toBeTruthy());
});

test('says so plainly when nothing could load', async () => {
  (getProviderFinance as jest.Mock).mockRejectedValue(new Error('offline'));
  (getProviderPayouts as jest.Mock).mockRejectedValue(new Error('offline'));
  const ui = render(<ProviderPayoutSummaryCard {...props} onOpenPayments={jest.fn()} />);
  await waitFor(() => expect(ui.getByText("Payouts couldn't load. Tap to open Payments.")).toBeTruthy());
});

test('with a payout schedule, shows the next paydays and the bookings in the one picked', async () => {
  const inDays = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000).toISOString();
  const booking = (service: string, client: string) => ({ service_name_snapshot: service, customer_name: client, booking_date: '', status: 'confirmed', group_booking_id: null });
  (getPayoutSchedule as jest.Mock).mockResolvedValue({ interval: 'daily', weeklyDays: [], monthlyDays: [] });
  (getProviderPayouts as jest.Mock).mockResolvedValue([
    { id: 'a', booking_id: 'b1', payout_amount: 4230, gross_amount: 4700, platform_fee: 470, currency: 'gbp', status: 'held', release_after: inDays(1), created_at: inDays(-5), refundRequestOpen: false, bankDispute: null, booking: booking('Lash Lift', 'Amy') },
    { id: 'b', booking_id: 'b2', payout_amount: 3570, gross_amount: 4000, platform_fee: 430, currency: 'gbp', status: 'held', release_after: inDays(12), created_at: inDays(-5), refundRequestOpen: false, bankDispute: null, booking: booking('Brow Lamination', 'Priya') },
  ]);
  const onOpenPayments = jest.fn();
  const ui = render(<ProviderPayoutSummaryCard {...props} onOpenPayments={onOpenPayments} />);
  await waitFor(() => expect(ui.getByText('Your paydays')).toBeTruthy());
  // The soonest payday is picked: only its booking is listed.
  expect(ui.getByText(/Lash Lift/)).toBeTruthy();
  expect(ui.queryByText(/Brow Lamination/)).toBeNull();
  fireEvent.press(ui.getByRole('button', { name: /£35\.70, 1 payment/ }));
  expect(ui.getByText(/Brow Lamination/)).toBeTruthy();
  expect(ui.queryByText(/Lash Lift/)).toBeNull();
  // No description or footnote around the paydays (user, 2026-11-23).
  expect(ui.getByText(/^IN YOUR .+ PAYDAY$/)).toBeTruthy();
  expect(ui.queryByText(/on its way to your bank, by the day it should arrive/)).toBeNull();
  expect(ui.queryByText(/Amounts are what you get/)).toBeNull();
  fireEvent.press(ui.getByRole('button', { name: 'Your paydays. Open Payments.' }));
  expect(onOpenPayments).toHaveBeenCalledTimes(1);
});

describe('the first bank payout', () => {
  const stripePayout = { id: 'po', amount: 1200, currency: 'gbp', status: 'paid', arrivalDate: 1791021600, created: 0, automatic: true };
  const paydayShown = async (bankPayouts: unknown[]) => {
    jest.useFakeTimers({ now: new Date(2026, 11, 19, 14), doNotFake: ['nextTick', 'setImmediate'] });
    (getPayoutSchedule as jest.Mock).mockResolvedValue({ interval: 'daily', weeklyDays: [], monthlyDays: [] });
    (getProviderFinance as jest.Mock).mockResolvedValue({ connected: true, livemode: true, hasMore: false, available: [], pending: [], payouts: bankPayouts });
    (getProviderPayouts as jest.Mock).mockResolvedValue([{
      id: 'a', booking_id: 'b1', payout_amount: 1000, gross_amount: 1199, platform_fee: 199, currency: 'gbp', status: 'held',
      created_at: new Date(2026, 11, 19, 13).toISOString(), release_after: new Date(2026, 11, 22, 13).toISOString(),
      refundRequestOpen: false, bankDispute: null, booking: null,
    }]);
    const ui = render(<ProviderPayoutSummaryCard {...props} onOpenPayments={jest.fn()} />);
    await waitFor(() => expect(ui.getByText('Your paydays')).toBeTruthy());
    return ui.getByText(/^IN YOUR .+ PAYDAY$/).props['children'];
  };
  afterEach(() => jest.useRealTimers());

  test('is expected a week after the money is sent when Stripe has never paid them', async () => {
    expect(await paydayShown([])).toBe('IN YOUR TUE 29 DEC PAYDAY');
  });

  test('is behind a provider Stripe has already paid', async () => {
    expect(await paydayShown([stripePayout])).toBe('IN YOUR WED 23 DEC PAYDAY');
  });
});
