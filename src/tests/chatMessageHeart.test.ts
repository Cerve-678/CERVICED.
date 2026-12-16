// Either person in a chat can heart the other's message
// (20261216120000_chat_message_heart): the database layer.

const mockRpc = jest.fn();
const mockSelect = jest.fn();
const mockOn = jest.fn();

jest.mock('../lib/supabase', () => {
  const query = {
    select: (columns: string) => { mockSelect(columns); return query; },
    eq: () => query,
    order: () => query,
    limit: async () => ({ data: [], error: null }),
  };
  const channel = {
    on: (...args: unknown[]) => { mockOn(...args); return channel; },
    subscribe: () => channel,
  };
  return {
    clearCachedReads: jest.fn(),
    supabase: {
      rpc: (...args: unknown[]) => mockRpc(...args),
      from: () => query,
      channel: () => channel,
      removeChannel: jest.fn(),
    },
  };
});

import {
  getConversationMessages,
  setMessageHeart,
  subscribeToConversationMessages,
} from '../services/databaseService';

beforeEach(() => jest.clearAllMocks());

describe('setMessageHeart', () => {
  it('asks the database to heart the message and returns when it was hearted', async () => {
    mockRpc.mockResolvedValue({ data: '2026-12-16T10:00:00Z', error: null });
    await expect(setMessageHeart('m1', true)).resolves.toBe('2026-12-16T10:00:00Z');
    expect(mockRpc).toHaveBeenCalledWith('set_provider_message_heart', { p_message_id: 'm1', p_hearted: true });
  });

  it('returns null once the heart is taken off', async () => {
    mockRpc.mockResolvedValue({ data: null, error: null });
    await expect(setMessageHeart('m1', false)).resolves.toBeNull();
    expect(mockRpc).toHaveBeenCalledWith('set_provider_message_heart', { p_message_id: 'm1', p_hearted: false });
  });

  it('throws when the database refuses', async () => {
    const refusal = { message: "You can't heart your own message.", code: 'P0001' };
    mockRpc.mockResolvedValue({ data: null, error: refusal });
    await expect(setMessageHeart('m1', true)).rejects.toBe(refusal);
  });
});

it('reads whether each message is hearted', async () => {
  await getConversationMessages('c1');
  expect(mockSelect.mock.calls[0][0]).toContain('hearted_at');
});

describe('live changes in a chat', () => {
  it('hears hearts as well as new messages when asked to', () => {
    const onUpdate = jest.fn();
    subscribeToConversationMessages('c1', jest.fn(), onUpdate);
    const events = mockOn.mock.calls.map((call) => (call[1] as { event: string }).event);
    expect(events).toEqual(['INSERT', 'UPDATE']);

    const updateHandler = mockOn.mock.calls[1][2] as (payload: { new: unknown }) => void;
    updateHandler({ new: { id: 'm1', hearted_at: '2026-12-16T10:00:00Z' } });
    expect(onUpdate).toHaveBeenCalledWith({ id: 'm1', hearted_at: '2026-12-16T10:00:00Z' });
  });

  it('listens for new messages only when nobody asked for updates', () => {
    subscribeToConversationMessages('c1', jest.fn());
    const events = mockOn.mock.calls.map((call) => (call[1] as { event: string }).event);
    expect(events).toEqual(['INSERT']);
  });
});

describe('both chats let you heart a message', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const fs = require('fs') as typeof import('fs');
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const path = require('path') as typeof import('path');
  const screens = [
    'src/screens/client/ProviderChatScreen.tsx',
    'src/screens/provider/ProviderConversationScreen.tsx',
  ];

  it.each(screens)('%s double-taps through useMessageHeart', (file) => {
    const source = fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
    expect(source).toMatch(/useMessageHeart</);
    expect(source).toMatch(/pressHandlers\(item, isUser|pressHandlers\(item, isMine/);
  });

  it.each(screens)('%s draws the heart on a hearted message', (file) => {
    const source = fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
    expect(source).toMatch(/item\.hearted_at \? <HeartBadge/);
  });

  it.each(screens)('%s hears a heart from the other person live', (file) => {
    const source = fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');
    expect(source).toMatch(/mergeMessageUpdate\(prev, row/);
  });
});
