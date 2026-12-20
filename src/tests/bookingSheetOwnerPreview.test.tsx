import fs from 'fs';
import path from 'path';
import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { BookingSheet } from '../features/bookings/BookingSheet';
import { AvailabilityService } from '../services/AvailabilityService';
import { getProviderTerms } from '../services/databaseService';

/**
 * My Profile's logo preview lets the provider go through their own booking
 * sheet to its last step, so they see what a client sees (user, 2026-12-20).
 * Nothing can be booked or added to a cart from it.
 */
jest.mock('react-native-safe-area-context', () => ({
  ...jest.requireActual('react-native-safe-area-context'),
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('../components/SafeArea', () => ({ SafeAreaView: 'SafeAreaView' }));
jest.mock('../components/FullImageViewer', () => ({ FullImageViewer: () => null }));
jest.mock('../features/bookings/ModernBeautyCalendar', () => ({ ModernBeautyCalendar: () => null }));
jest.mock('../features/bookings/EmergencyBookingPrompt', () => ({ EmergencyBookingPrompt: () => null }));
jest.mock('../services/AvailabilityService', () => ({
  AvailabilityService: { resolveNextAvailableSlot: jest.fn(async () => null) },
}));
jest.mock('../services/databaseService', () => ({
  getProviderBookingPoliciesById: jest.fn(async () => null),
  getProviderDepositPoliciesByDisplayNames: jest.fn(async () => ({})),
  getProviderIdByDisplayName: jest.fn(async () => null),
  getProviderTerms: jest.fn(async () => null),
  validatePromoCode: jest.fn(async () => null),
}));

const PROVIDER_ID = '11111111-1111-4111-8111-111111111111';

async function openSheet(props: { isOwnerPreview?: boolean } = {}) {
  const onSubmit = jest.fn();
  const onClose = jest.fn();
  render(
    <BookingSheet
      isVisible
      onClose={onClose}
      mode="add"
      service={{ id: 1, name: 'Classic Lashes', price: 45, duration: '1h', description: '' }}
      providerIdentifier={PROVIDER_ID}
      providerDisplayName="Lash Studio"
      providerKey="Lash Studio"
      adaptiveAccentColor="#AF9197"
      backgroundColor="#FFFFFF"
      onSubmit={onSubmit}
      {...props}
    />,
  );
  await act(async () => {});
  return { onSubmit, onClose };
}

describe('the booking sheet in the owner preview', () => {
  it('reaches the last step with no free time to pick', async () => {
    const { onSubmit, onClose } = await openSheet({ isOwnerPreview: true });
    fireEvent.press(screen.getByText('Continue'));
    fireEvent.press(screen.getByText('Continue'));
    fireEvent.press(screen.getByText('Add to Cart'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('still asks for the tick on the provider’s own terms, as a client is asked', async () => {
    (getProviderTerms as jest.Mock).mockResolvedValueOnce({ title: 'Terms', body: 'Be on time.' });
    const { onSubmit } = await openSheet({ isOwnerPreview: true });
    fireEvent.press(screen.getByText('Continue'));
    fireEvent.press(screen.getByText('Continue'));
    expect(screen.queryByText('Add to Cart')).toBeNull();
    fireEvent.press(screen.getByRole('checkbox'));
    fireEvent.press(screen.getByText('Add to Cart'));
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('never lets a client past without a date and time', async () => {
    const { onSubmit } = await openSheet();
    expect(AvailabilityService.resolveNextAvailableSlot).toHaveBeenCalled();
    expect(screen.queryByText('Continue')).toBeNull();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('Book on the logo preview', () => {
  const profile = fs.readFileSync(path.join(__dirname, '..', 'screens', 'client', 'ProviderProfileScreen.tsx'), 'utf8');
  const between = (start: string, end: string) => {
    const from = profile.indexOf(start);
    expect(from).toBeGreaterThan(-1);
    return profile.slice(from, profile.indexOf(end, from));
  };

  it('opens the real sheet, before the "you can’t book yourself" refusal', () => {
    const handleBook = between('const handleBook = useCallback', '// Maison\'s Book this look');
    expect(handleBook.indexOf('openSheetInOwnPreview(service)')).toBeGreaterThan(-1);
    expect(handleBook.indexOf('openSheetInOwnPreview(service)')).toBeLessThan(handleBook.indexOf('if (isOwnProvider)'));
  });

  it('ends without touching the cart', () => {
    const submit = between('const handleBookingSheetSubmit = useCallback', '[provider, providerDbId, addToCart');
    const previewEnd = submit.indexOf('if (asOwnPreview)');
    expect(previewEnd).toBeGreaterThan(-1);
    expect(previewEnd).toBeLessThan(submit.indexOf('addToCart(cartItem)'));
  });

  it('lets every Book on the page open it, Parlour’s round button too', () => {
    const services = fs.readFileSync(path.join(__dirname, '..', 'features', 'providers', 'page', 'ProviderPageServices.tsx'), 'utf8');
    expect(services).not.toContain('bookDisplayOnly');
    expect(services).toContain('serviceFullyBooked[service.dbId] === true) && !ownerPreview)}');
  });

  it('leaves the pinned Book bar working too', () => {
    expect(profile).not.toContain('disabled={asOwnPreview}');
  });
});
