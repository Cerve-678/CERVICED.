import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import ProviderInboxScreen from '../screens/provider/ProviderInboxScreen';
import { getProviderConversations } from '../services/databaseService';
import { forgetLastShown, peekLastShown, rememberLastShown } from '../stores/lastShown';

// Gesture Handler 3's swipeable installs native bindings as it mounts, and these
// tests never swipe, so the row just renders its content. Its props are kept so
// a test can check how each row is set up.
const mockSwipeableProps: { childrenContainerStyle?: { backgroundColor?: string } }[] = [];
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({
  __esModule: true,
  default: ({ children, ...props }: { children: React.ReactNode }) => {
    mockSwipeableProps.push(props);
    return children;
  },
}));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: any) => require('react').useEffect(callback, [callback]),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('../contexts/ThemeContext', () => ({ useTheme: () => ({ isDarkMode: false }) }));
jest.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'owner' } }) }));
jest.mock('../components/AppDialog', () => ({ useAppDialog: () => ({ showToast: jest.fn(), DialogHost: () => null }) }));
jest.mock('../components/IslandPillTabBar', () => ({ FLOATING_TAB_BAR_CLEARANCE: 100 }));
jest.mock('../services/databaseService', () => ({
  getProviderConversations: jest.fn(),
  markConversationReadByProvider: jest.fn(async () => {}),
  sendConversationQuickReply: jest.fn(async () => {}),
}));

const conversations = [
  { id: 'enquiry-1', user_id: 'visitor', client: { name: 'Visitor' }, has_booking: false, unread_count_provider: 1, last_message: 'Do you offer braids?', last_message_at: null },
  { id: 'client-1', user_id: 'client', client: { name: 'Booked Client' }, has_booking: true, unread_count_provider: 0, last_message: 'See you tomorrow', last_message_at: null },
];
const navigation = { navigate: jest.fn(), goBack: jest.fn(), canGoBack: jest.fn(() => true), setParams: jest.fn() };

beforeEach(() => {
  jest.clearAllMocks();
  // Each test opens the inbox for the first time unless it says otherwise.
  forgetLastShown();
  mockSwipeableProps.length = 0;
  (getProviderConversations as jest.Mock).mockResolvedValue(conversations);
});

it('shows only messaging tabs and keeps enquiries separate from client messages', async () => {
  render(<ProviderInboxScreen navigation={navigation} route={{ params: {} }} />);
  await waitFor(() => expect(screen.getByText('Booked Client')).toBeTruthy());
  expect(screen.queryByText('Visitor')).toBeNull();
  expect(screen.queryByText('Pending')).toBeNull();
  expect(screen.queryByText('Completed')).toBeNull();
  fireEvent.press(screen.getByRole('tab', { name: 'General enquiries, 1 unread conversations' }));
  expect(screen.getByText('Visitor')).toBeTruthy();
  expect(screen.queryByText('Booked Client')).toBeNull();
  fireEvent.press(screen.getByText('Visitor'));
  expect(navigation.navigate).toHaveBeenCalledWith('ProviderConversation', {
    conversationId: 'enquiry-1', clientUserId: 'visitor', clientName: 'Visitor',
  });
});

it('opens the enquiry section for a generic notification about an unread enquiry', async () => {
  render(<ProviderInboxScreen navigation={navigation} route={{ params: { initialFilter: 'unread' } }} />);
  await waitFor(() => expect(screen.getByText('Visitor')).toBeTruthy());
  expect(screen.queryByText('Booked Client')).toBeNull();
});

it('shows a load failure instead of an empty or misclassified inbox', async () => {
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  (getProviderConversations as jest.Mock).mockRejectedValue(new Error('Offline'));
  render(<ProviderInboxScreen navigation={navigation} route={{ params: {} }} />);
  await waitFor(() => expect(screen.getByText("Couldn't load your inbox")).toBeTruthy());
  expect(screen.queryByText('No client messages yet')).toBeNull();
  errorLog.mockRestore();
});

it('opens on the list it showed last time, and keeps it with a note when the refresh fails', async () => {
  rememberLastShown('providerInbox', 'owner', conversations);
  let fail: (error: Error) => void = () => {};
  (getProviderConversations as jest.Mock).mockReturnValue(new Promise((_, reject) => { fail = reject; }));
  render(<ProviderInboxScreen navigation={navigation} route={{ params: {} }} />);
  // Drawn straight away, before the fresh read has answered.
  expect(screen.getByText('Booked Client')).toBeTruthy();
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  fail(new Error('Offline'));
  await waitFor(() => expect(screen.getByText(/out of date/i)).toBeTruthy());
  expect(screen.getByText('Booked Client')).toBeTruthy();
  errorLog.mockRestore();
});

it('remembers the inbox it loaded for the next open', async () => {
  render(<ProviderInboxScreen navigation={navigation} route={{ params: {} }} />);
  await screen.findByText('Booked Client');
  await waitFor(() => expect(peekLastShown('providerInbox', 'owner')).toEqual(conversations));
});

it('gives each row a solid background so Mark read and Reply stay hidden until swiped', async () => {
  render(<ProviderInboxScreen navigation={navigation} route={{ params: { initialFilter: 'enquiries' } }} />);
  await screen.findByText('Visitor');
  expect(mockSwipeableProps.length).toBeGreaterThan(0);
  for (const props of mockSwipeableProps) {
    expect(props.childrenContainerStyle?.backgroundColor).toBe('#FFFFFF');
  }
});

it('filters the open tab by read state and name, and offers a way out when nothing matches', async () => {
  render(<ProviderInboxScreen navigation={navigation} route={{ params: { initialFilter: 'enquiries' } }} />);
  await screen.findByText('Visitor');

  fireEvent.press(screen.getByText('Read'));
  expect(screen.queryByText('Visitor')).toBeNull();
  expect(screen.getByText('Nothing matches')).toBeTruthy();

  fireEvent.press(screen.getByText('Clear filters'));
  expect(screen.getByText('Visitor')).toBeTruthy();

  fireEvent.press(screen.getByText('Unread'));
  expect(screen.getByText('Visitor')).toBeTruthy();

  fireEvent.changeText(screen.getByLabelText('Search conversations by name'), 'nobody');
  expect(screen.queryByText('Visitor')).toBeNull();
  fireEvent.changeText(screen.getByLabelText('Search conversations by name'), 'vis');
  expect(screen.getByText('Visitor')).toBeTruthy();
});
