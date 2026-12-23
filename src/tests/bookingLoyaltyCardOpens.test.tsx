import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { BookingLoyaltyCard } from '../features/loyalty/BookingLoyaltyCard';
import { getBookingLoyalty, getClientLoyaltyCard, getMyLoyaltyCard, getMyProviderProfile } from '../services/databaseService';

jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn().mockResolvedValue(undefined), notificationAsync: jest.fn().mockResolvedValue(undefined), NotificationFeedbackType: { Success: 'success' } }));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../features/loyalty/LoyaltyCardView', () => ({ LoyaltyCardView: () => null }));
jest.mock('../services/databaseService', () => ({
  addLoyaltyStampForBooking: jest.fn(), getBookingLoyalty: jest.fn(), getClientLoyaltyCard: jest.fn(),
  getMyLoyaltyCard: jest.fn(), getMyProviderProfile: jest.fn(),
}));

const colors = { card: '#fff', text: '#000', sub: '#666', border: '#eee', accent: '#5C4033', onAccent: '#fff' };

beforeEach(() => {
  jest.clearAllMocks();
  (getBookingLoyalty as jest.Mock).mockResolvedValue({ serviceCounts: true, stamps: 3, visitsRequired: 8, stamped: false, stamping: 'manual' });
  (getClientLoyaltyCard as jest.Mock).mockResolvedValue(null);
  (getMyLoyaltyCard as jest.Mock).mockResolvedValue(null);
  (getMyProviderProfile as jest.Mock).mockResolvedValue(null);
});

test('tapping the card opens her loyalty card screen', async () => {
  const onOpenCard = jest.fn();
  const ui = render(<BookingLoyaltyCard bookingId="b1" clientId="c1" refreshKey="upcoming" visitHappened colors={colors} onOpenCard={onOpenCard} />);
  const card = await waitFor(() => ui.getByRole('button', { name: 'Loyalty card · 3 of 8. Open your loyalty card' }));
  fireEvent.press(card);
  expect(onOpenCard).toHaveBeenCalledTimes(1);
});

test('the stamp button still stamps and does not open the card', async () => {
  const onOpenCard = jest.fn();
  const ui = render(<BookingLoyaltyCard bookingId="b1" clientId="c1" refreshKey="upcoming" visitHappened colors={colors} onOpenCard={onOpenCard} />);
  fireEvent.press(await waitFor(() => ui.getByText('Add a stamp for this visit')));
  expect(onOpenCard).not.toHaveBeenCalled();
});
