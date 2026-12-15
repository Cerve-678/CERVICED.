// Picking a booking or service from "+" doesn't send it: it waits above the
// message box and goes with what's typed as one message, never on its own
// (20261215120000_chat_card_note).
import { act, renderHook } from '@testing-library/react-native';

const mockSendCard = jest.fn();

jest.mock('../services/databaseService', () => ({
  getConversationCards: jest.fn(async () => []),
  sendConversationCard: (...args: unknown[]) => mockSendCard(...args),
}));
jest.mock('../i18n', () => ({ tr: (key: string) => key }));

import { cardLineOf, useChatShare } from '../features/messaging/useChatCards';

const services = [{ id: 'service-1', name: 'Box braids', line: '£80 · 3 hr' }];

function render(onSent = jest.fn()) {
  return renderHook(
    ({ conversationId }: { conversationId: string }) =>
      useChatShare({ conversationId, side: 'client', bookings: [], services, onSent }),
    { initialProps: { conversationId: 'conversation-a' } },
  );
}

function pickService(hook: ReturnType<typeof render>) {
  act(() => hook.result.current.open());
  const menu = hook.result.current.sheet.actions.find((a) => a.key === 'service');
  act(() => menu?.onPress());
  const service = hook.result.current.sheet.actions.find((a) => a.key === 'service-1');
  act(() => service?.onPress());
}

describe('a picked card waits above the message box', () => {
  beforeEach(() => mockSendCard.mockReset());

  it('attaches the service without sending anything', () => {
    const hook = render();
    pickService(hook);

    expect(mockSendCard).not.toHaveBeenCalled();
    expect(hook.result.current.sheet.visible).toBe(false);
    expect(hook.result.current.attached).toEqual({
      kind: 'service', refId: 'service-1', title: 'Box braids', line: '£80 · 3 hr',
    });
  });

  it('sends the card and the typed words as one message, then clears it', async () => {
    const sent = { id: 'message-1', content: 'Service: Box braids\nIs this OK?', note: 'Is this OK?' };
    mockSendCard.mockResolvedValue(sent);
    const onSent = jest.fn();
    const hook = render(onSent);
    pickService(hook);

    await act(async () => { await hook.result.current.sendAttached('Is this OK?'); });

    expect(mockSendCard).toHaveBeenCalledTimes(1);
    expect(mockSendCard).toHaveBeenCalledWith({
      conversationId: 'conversation-a', kind: 'service', refId: 'service-1', note: 'Is this OK?',
    });
    expect(onSent).toHaveBeenCalledWith(sent);
    expect(hook.result.current.attached).toBeNull();
  });

  it('sends nothing while no words are typed, keeping the card', async () => {
    const hook = render();
    pickService(hook);

    await act(async () => { await hook.result.current.sendAttached(''); });
    await act(async () => { await hook.result.current.sendAttached('  \n '); });

    expect(mockSendCard).not.toHaveBeenCalled();
    expect(hook.result.current.attached?.refId).toBe('service-1');
  });

  it('keeps the card attached when sending fails', async () => {
    mockSendCard.mockRejectedValue(new Error('offline'));
    const hook = render();
    pickService(hook);

    await act(async () => {
      await expect(hook.result.current.sendAttached('Is this OK?')).rejects.toThrow('offline');
    });
    expect(hook.result.current.attached?.refId).toBe('service-1');
  });

  it('comes off with the ✕, sending nothing', () => {
    const hook = render();
    pickService(hook);
    act(() => hook.result.current.detach());
    expect(hook.result.current.attached).toBeNull();
    expect(mockSendCard).not.toHaveBeenCalled();
  });

  it('does not follow into another conversation', () => {
    const hook = render();
    pickService(hook);
    hook.rerender({ conversationId: 'conversation-b' });
    expect(hook.result.current.attached).toBeNull();
  });
});

describe('cardLineOf', () => {
  it('takes the note off the end of a card message', () => {
    expect(cardLineOf({ content: 'Service: Box braids\nIs this OK?', note: 'Is this OK?' })).toBe('Service: Box braids');
  });

  it('leaves a card with no note as it is', () => {
    expect(cardLineOf({ content: 'Booking: Box braids, Sat 20 Dec at 10:00am', note: null })).toBe(
      'Booking: Box braids, Sat 20 Dec at 10:00am',
    );
  });
});
