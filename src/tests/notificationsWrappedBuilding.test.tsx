import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';

jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({
    isDarkMode: false,
    palette: new Proxy({}, { get: () => '#3F1E36' }),
    theme: { statusBar: 'dark-content' },
  }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('../services/databaseService', () => ({
  DEFAULT_NOTIF_PREFS: {
    bookingConfirm: true,
    bookingReminder: true,
    bookingUpdates: true,
    maintenanceReminders: false,
    promotions: false,
    newProviders: true,
    weeklySummary: false,
  },
  getNotificationPreferences: jest.fn(),
  saveNotificationPreferences: jest.fn(() => Promise.resolve()),
}));

import NotificationsSettingsScreen from '../screens/client/NotificationsSettingsScreen';
import { DEFAULT_NOTIF_PREFS, getNotificationPreferences } from '../services/databaseService';

// CERVICED Wrapped isn't a screen yet (owner's call, 2026-11-30, accepting the
// App Review 2.1 risk): client Notifications shows it under COMING UP with no
// switch, saying "Building…", and a tap opens a pop-up rather than a screen.
describe('client Notifications: CERVICED Wrapped is building', () => {
  it('lists Wrapped as building, with no switch of its own', async () => {
    (getNotificationPreferences as jest.Mock).mockResolvedValue(DEFAULT_NOTIF_PREFS);
    render(<NotificationsSettingsScreen navigation={{ goBack: () => {} }} />);

    expect(await screen.findByText('COMING UP')).toBeTruthy();
    expect(screen.getByText('CERVICED Wrapped')).toBeTruthy();
    expect(screen.getByText(/Building/)).toBeTruthy();
    expect(screen.queryByText('Coming soon')).toBeNull();
    expect(screen.UNSAFE_getAllByType(require('react-native').Switch)).toHaveLength(
      Object.keys(DEFAULT_NOTIF_PREFS).length,
    );
  });

  it('opens a pop-up saying it is still building, not a screen', async () => {
    (getNotificationPreferences as jest.Mock).mockResolvedValue(DEFAULT_NOTIF_PREFS);
    render(<NotificationsSettingsScreen navigation={{ goBack: () => {} }} />);

    fireEvent.press(await screen.findByLabelText('CERVICED Wrapped, Building'));
    expect(await screen.findByText(/Still building/)).toBeTruthy();
  });
});
