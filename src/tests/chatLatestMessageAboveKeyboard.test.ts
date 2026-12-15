// Opening the keyboard in a chat scrolls to the newest message once the
// keyboard is fully up, so it isn't left behind the keyboard and message box.
import { readFileSync } from 'fs';
import { join } from 'path';
import { Keyboard } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { useLatestMessageAboveKeyboard } from '../features/messaging/useLatestMessageAboveKeyboard';

const listeners = new Map<string, () => void>();
const mockRemove = jest.fn();

beforeEach(() => {
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, handler: () => void) => {
    listeners.set(event, handler);
    return { remove: mockRemove };
  }) as unknown as typeof Keyboard.addListener);
});

afterEach(() => jest.restoreAllMocks());

describe('useLatestMessageAboveKeyboard', () => {
  beforeEach(() => {
    listeners.clear();
    mockRemove.mockClear();
  });

  it('scrolls the list to its end once the keyboard has opened', () => {
    const scrollToEnd = jest.fn();
    renderHook(() => useLatestMessageAboveKeyboard({ current: { scrollToEnd } }));

    expect(listeners.has('keyboardDidShow')).toBe(true);
    listeners.get('keyboardDidShow')?.();
    expect(scrollToEnd).toHaveBeenCalledWith({ animated: true });
  });

  it('stops listening when the chat closes', () => {
    const hook = renderHook(() => useLatestMessageAboveKeyboard({ current: null }));
    hook.unmount();
    expect(mockRemove).toHaveBeenCalledTimes(1);
  });
});

describe('both chats use it', () => {
  it.each([
    'screens/client/ProviderChatScreen.tsx',
    'screens/provider/ProviderConversationScreen.tsx',
  ])('%s keeps its newest message above the keyboard', (file) => {
    const source = readFileSync(join(__dirname, '..', file), 'utf8');
    expect(source).toContain('useLatestMessageAboveKeyboard(flatListRef)');
  });
});
