// The chat screens are reused for another provider when their chat is opened
// in place (a notification, Becca). A sheet opened in one chat must not stay
// on screen in the next, and "Send my address" must never post this client's
// address into the other provider's chat.
import { act, renderHook, waitFor } from '@testing-library/react-native';

const mockGetPolicy = jest.fn();
const mockGetBookings = jest.fn();
const mockSetAddress = jest.fn();
const mockNotify = jest.fn();
const mockSendCard = jest.fn();

jest.mock('../services/databaseService', () => ({
  getProviderAddressPolicy: (...args: unknown[]) => mockGetPolicy(...args),
  getClientBookingsForAddressShare: (...args: unknown[]) => mockGetBookings(...args),
  setBookingClientAddress: (...args: unknown[]) => mockSetAddress(...args),
  insertProviderNotification: (...args: unknown[]) => mockNotify(...args),
  getConversationCards: jest.fn(async () => []),
  sendConversationCard: (...args: unknown[]) => mockSendCard(...args),
}));
jest.mock('../i18n', () => ({ tr: (key: string) => key }));

import { useAddressShare } from '../features/messaging/useAddressShare';
import { useChatShare } from '../features/messaging/useChatCards';

const bookingWithA = {
  id: 'booking-a',
  service_name_snapshot: 'Knotless braids',
  booking_date: '2026-12-20',
  booking_time: '10:00',
  client_address: '1 Home Street',
};

describe('Send my address stays with the provider it was opened for', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockGetPolicy.mockImplementation(async (id: string) => ({
      business_type: id === 'mobile-a' ? 'mobile' : 'salon',
    }));
    mockGetBookings.mockImplementation(async (id: string) => (id === 'mobile-a' ? [bookingWithA] : []));
    mockSetAddress.mockResolvedValue(undefined);
    mockNotify.mockResolvedValue(undefined);
  });

  function render(postMessage: jest.Mock) {
    return renderHook(
      ({ providerId }: { providerId: string }) =>
        useAddressShare({ providerId, postMessage, onSendFailed: jest.fn() }),
      { initialProps: { providerId: 'mobile-a' } },
    );
  }

  it('closes the sheet and offers no address when the chat switches to another provider', async () => {
    const postMessage = jest.fn(async () => {});
    const hook = render(postMessage);
    await waitFor(() => expect(hook.result.current.isMobileProvider).toBe(true));

    await act(async () => { await hook.result.current.open(); });
    expect(hook.result.current.visible).toBe(true);
    expect(hook.result.current.selected?.id).toBe('booking-a');

    hook.rerender({ providerId: 'salon-b' });
    expect(hook.result.current.visible).toBe(false);
    expect(hook.result.current.isMobileProvider).toBe(false);
  });

  it('refuses to send once the chat belongs to another provider', async () => {
    const postMessage = jest.fn(async () => {});
    const hook = render(postMessage);
    await act(async () => { await hook.result.current.open(); });

    hook.rerender({ providerId: 'salon-b' });
    await act(async () => { await hook.result.current.send(); });

    expect(mockSetAddress).not.toHaveBeenCalled();
    expect(postMessage).not.toHaveBeenCalled();
    expect(mockNotify).not.toHaveBeenCalled();
  });

  it('drops a bookings load that lands after the chat moved on', async () => {
    let finish: ((rows: unknown[]) => void) | undefined;
    mockGetBookings.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const postMessage = jest.fn(async () => {});
    const hook = render(postMessage);

    let opening: Promise<void> | undefined;
    act(() => { opening = hook.result.current.open(); });
    hook.rerender({ providerId: 'salon-b' });
    await act(async () => { finish?.([bookingWithA]); await opening; });

    expect(hook.result.current.bookings).toEqual([]);
    expect(hook.result.current.selected).toBeNull();
  });

  it('sends to the provider it was opened for', async () => {
    const postMessage = jest.fn(async () => {});
    const hook = render(postMessage);
    await act(async () => { await hook.result.current.open(); });
    await act(async () => { await hook.result.current.send(); });

    expect(mockSetAddress).toHaveBeenCalledWith('booking-a', '1 Home Street');
    expect(postMessage).toHaveBeenCalledWith('📍 Sent my address for Knotless braids: 1 Home Street');
    expect(mockNotify).toHaveBeenCalledWith(expect.objectContaining({ provider_id: 'mobile-a', booking_id: 'booking-a' }));
    expect(hook.result.current.visible).toBe(false);
  });
});

describe('the "+" share sheet stays with its conversation', () => {
  it('is not open in the next conversation', () => {
    const hook = renderHook(
      ({ conversationId }: { conversationId: string }) =>
        useChatShare({
          conversationId,
          side: 'client',
          bookings: [],
          services: [],
          onSent: jest.fn(),
          onError: jest.fn(),
        }),
      { initialProps: { conversationId: 'conversation-a' } },
    );

    act(() => hook.result.current.open());
    expect(hook.result.current.sheet.visible).toBe(true);

    hook.rerender({ conversationId: 'conversation-b' });
    expect(hook.result.current.sheet.visible).toBe(false);
  });
});
