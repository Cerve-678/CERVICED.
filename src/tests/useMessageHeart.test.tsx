// Double-tap the other person's message to heart it, again to take it off
// (20261216120000_chat_message_heart).
import { useState } from 'react';
import { act, renderHook } from '@testing-library/react-native';

const mockSetHeart = jest.fn();
const mockHaptic = jest.fn(async () => undefined);
const mockLogError = jest.fn();

jest.mock('../services/databaseService', () => ({
  setMessageHeart: (...args: unknown[]) => mockSetHeart(...args),
}));
jest.mock('expo-haptics', () => ({ selectionAsync: () => mockHaptic() }));
const mockLogWarn = jest.fn();
jest.mock('../utils/logger', () => ({
  logger: { log: jest.fn(), warn: (...a: unknown[]) => mockLogWarn(...a), error: (...a: unknown[]) => mockLogError(...a) },
  reportError: (...a: unknown[]) => mockLogError(...a),
}));
jest.mock('../i18n', () => ({ tr: (key: string) => key }));

import { DOUBLE_TAP_MS, mergeMessageUpdate, useMessageHeart } from '../features/messaging/useMessageHeart';

type Msg = { id: string; hearted_at?: string | null };

function setup(initial: Msg[], onError = jest.fn()) {
  const hook = renderHook(() => {
    const [messages, setMessages] = useState<Msg[]>(initial);
    const heart = useMessageHeart<Msg>(setMessages, onError);
    return { messages, heart };
  });
  const press = (id: string, mine = false, onSingle?: () => void) => {
    const message = hook.result.current.messages.find((m) => m.id === id)!;
    const { onPress } = hook.result.current.heart.pressHandlers(message, mine, onSingle);
    act(() => onPress?.());
  };
  return { hook, press, onError };
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
});
afterEach(() => jest.useRealTimers());

it('hearts the other person\'s message on a double-tap, at once', async () => {
  mockSetHeart.mockResolvedValue('2026-12-16T10:00:00Z');
  const { hook, press } = setup([{ id: 'm1', hearted_at: null }]);

  press('m1');
  press('m1');

  expect(hook.result.current.messages[0]?.hearted_at).toBeTruthy();
  expect(mockSetHeart).toHaveBeenCalledTimes(1);
  expect(mockSetHeart).toHaveBeenCalledWith('m1', true);
  expect(mockHaptic).toHaveBeenCalledTimes(1);
  await act(async () => { await Promise.resolve(); });
  expect(hook.result.current.messages[0]?.hearted_at).toBe('2026-12-16T10:00:00Z');
});

it('takes the heart off on another double-tap', async () => {
  mockSetHeart.mockResolvedValue(null);
  const { hook, press } = setup([{ id: 'm1', hearted_at: '2026-12-16T10:00:00Z' }]);

  press('m1');
  press('m1');

  expect(hook.result.current.messages[0]?.hearted_at).toBeNull();
  expect(mockSetHeart).toHaveBeenCalledWith('m1', false);
});

it('ignores own messages', () => {
  const { hook, press } = setup([{ id: 'm1', hearted_at: null }]);
  const single = jest.fn();

  press('m1', true, single);
  press('m1', true, single);

  expect(mockSetHeart).not.toHaveBeenCalled();
  expect(hook.result.current.messages[0]?.hearted_at).toBeNull();
  // An own card still opens on a tap, straight away.
  expect(single).toHaveBeenCalledTimes(2);
});

it('gives an own plain message no tap at all', () => {
  const { hook } = setup([{ id: 'm1' }]);
  const { onPress } = hook.result.current.heart.pressHandlers(hook.result.current.messages[0]!, true);
  expect(onPress).toBeUndefined();
});

it('single press fires only after the window', () => {
  const { press } = setup([{ id: 'm1', hearted_at: null }]);
  const single = jest.fn();

  press('m1', false, single);
  expect(single).not.toHaveBeenCalled();
  act(() => { jest.advanceTimersByTime(DOUBLE_TAP_MS - 1); });
  expect(single).not.toHaveBeenCalled();
  act(() => { jest.advanceTimersByTime(2); });
  expect(single).toHaveBeenCalledTimes(1);
  expect(mockSetHeart).not.toHaveBeenCalled();
});

it('a double-tap on a card hearts it and never opens it', () => {
  mockSetHeart.mockResolvedValue('2026-12-16T10:00:00Z');
  const { press } = setup([{ id: 'm1', hearted_at: null }]);
  const single = jest.fn();

  press('m1', false, single);
  press('m1', false, single);
  act(() => { jest.advanceTimersByTime(DOUBLE_TAP_MS * 2); });

  expect(single).not.toHaveBeenCalled();
  expect(mockSetHeart).toHaveBeenCalledWith('m1', true);
});

it('two slow taps are two single taps, not a heart', () => {
  const { press } = setup([{ id: 'm1', hearted_at: null }]);

  press('m1');
  act(() => { jest.advanceTimersByTime(DOUBLE_TAP_MS + 1); });
  press('m1');
  act(() => { jest.advanceTimersByTime(DOUBLE_TAP_MS + 1); });

  expect(mockSetHeart).not.toHaveBeenCalled();
});

it('a tap on one message then another is not a double-tap', () => {
  const { press } = setup([{ id: 'm1', hearted_at: null }, { id: 'm2', hearted_at: null }]);

  press('m1');
  press('m2');

  expect(mockSetHeart).not.toHaveBeenCalled();
});

it('rolls back on failure', async () => {
  mockSetHeart.mockRejectedValue(new Error('something odd happened'));
  const { hook, press, onError } = setup([{ id: 'm1', hearted_at: null }]);

  press('m1');
  press('m1');
  expect(hook.result.current.messages[0]?.hearted_at).toBeTruthy();
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });

  expect(hook.result.current.messages[0]?.hearted_at).toBeNull();
  expect(onError).toHaveBeenCalledWith('shared.chat.heart.failed');
  expect(mockLogError).toHaveBeenCalled();
});

describe('mergeMessageUpdate', () => {
  it('replaces the changed message by id', () => {
    const prev: Msg[] = [{ id: 'm1', hearted_at: null }, { id: 'm2', hearted_at: null }];
    const next = mergeMessageUpdate(prev, { id: 'm2', hearted_at: '2026-12-16T10:00:00Z' });
    expect(next).toEqual([{ id: 'm1', hearted_at: null }, { id: 'm2', hearted_at: '2026-12-16T10:00:00Z' }]);
  });

  it('ignores a message that isn\'t loaded', () => {
    const prev: Msg[] = [{ id: 'm1', hearted_at: null }];
    expect(mergeMessageUpdate(prev, { id: 'old', hearted_at: '2026-12-16T10:00:00Z' })).toBe(prev);
  });
});

it('hearts from the screen reader\'s Heart action, without a double-tap', () => {
  mockSetHeart.mockResolvedValue('2026-12-16T10:00:00Z');
  const { hook } = setup([{ id: 'm1', hearted_at: null }]);

  act(() => hook.result.current.heart.toggle(hook.result.current.messages[0]!));

  expect(mockSetHeart).toHaveBeenCalledWith('m1', true);
  expect(hook.result.current.messages[0]?.hearted_at).toBeTruthy();
});

it('keeps the same handlers across renders, so the message list doesn\'t redraw', () => {
  const onError = jest.fn();
  const setMessages = jest.fn();
  const hook = renderHook(() => useMessageHeart<Msg>(setMessages, onError));
  const first = hook.result.current;
  hook.rerender({});
  expect(hook.result.current).toBe(first);
});

it('shows the database\'s own reason when it refuses, as a warning not an error', async () => {
  mockSetHeart.mockRejectedValue({ code: 'P0001', message: "You can't send messages in this conversation." });
  const { hook, press, onError } = setup([{ id: 'm1', hearted_at: null }]);

  press('m1');
  press('m1');
  await act(async () => { await Promise.resolve(); await Promise.resolve(); });

  expect(hook.result.current.messages[0]?.hearted_at).toBeNull();
  expect(onError).toHaveBeenCalledWith("You can't send messages in this conversation.");
  expect(mockLogWarn).toHaveBeenCalled();
  expect(mockLogError).not.toHaveBeenCalled();
});
