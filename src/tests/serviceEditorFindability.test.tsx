import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent, screen, waitFor } from '@testing-library/react-native';
import ServiceEditorSheet, {
  EMPTY_SERVICE_VALUE,
  editorDurationMinutes,
  splitDuration,
  toEditorValue,
} from '../features/providers/ServiceEditorSheet';

jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn().mockResolvedValue(undefined),
  notificationAsync: jest.fn().mockResolvedValue(undefined),
  NotificationFeedbackType: { Warning: 'warning', Success: 'success', Error: 'error' },
}));
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../utils/bottomSafeGap', () => ({ useSystemBottomInset: () => 0 }));
// Only the Info Pack / Form tip reads these; the sheet without onSaveAndOpen never does.
jest.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1' } }) }));
jest.mock('../services/tourService', () => ({
  resolveTourForUser: jest.fn().mockResolvedValue({ show: true, steps: [{ key: 'tip' }], stampVersion: 1 }),
  recordTourSeen: jest.fn().mockResolvedValue(undefined),
}));

const palette = { bg: '#fff', card: '#fafafa', text: '#111', sub: '#888', border: '#eee', accent: '#AF9197' };

function open(props: Partial<React.ComponentProps<typeof ServiceEditorSheet>> = {}) {
  const onSave = jest.fn();
  render(
    <ServiceEditorSheet
      visible
      initial={EMPTY_SERVICE_VALUE}
      categoryName="Gel"
      fallbackKind="NAILS"
      isNew
      saving={false}
      palette={palette}
      onSave={onSave}
      onClose={jest.fn()}
      {...props}
    />,
  );
  return onSave;
}

const chip = (label: string) => screen.getByText(label).parent;

describe('ServiceEditorSheet content area contrast', () => {
  it('uses light page ink and dark card ink when the sheet is black with pale cards', () => {
    open({ palette: { bg: '#000000', card: '#F6F1EE', text: '#26201E', sub: '#5E5451', border: '#DDD3CF', accent: '#111111' } });

    expect(StyleSheet.flatten(screen.getByText('New service').props['style']).color).toBe('#F2EDEA');
    expect(StyleSheet.flatten(screen.getByText('HOW LONG').props['style']).color).toBe('#C9BEB9');
    expect(StyleSheet.flatten(screen.getByPlaceholderText('e.g. Gel Overlay').props['style']).color).toBe('#26201E');
    expect(StyleSheet.flatten(screen.getByText('Add service').props['style']).color).toBe('#FFFFFF');
  });

  it('keeps selected controls readable when both sheet and cards are black', () => {
    open({ palette: { bg: '#000000', card: '#111111', text: '#F2EDEA', sub: '#C9BEB9', border: '#555555', accent: '#BDBDBD' } });

    expect(StyleSheet.flatten(screen.getByText('New service').props['style']).color).toBe('#F2EDEA');
    expect(StyleSheet.flatten(screen.getByText('Any time').props['style']).color).toBe('#1F1A18');
  });

  it('uses light page ink on the deep brown content area', () => {
    open({ palette: { bg: '#3A2A22', card: '#F6F1EE', text: '#26201E', sub: '#5E5451', border: '#DDD3CF', accent: '#B07A5A' } });

    expect(StyleSheet.flatten(screen.getByText('New service').props['style']).color).toBe('#F2EDEA');
    expect(StyleSheet.flatten(screen.getByText('HOW LONG').props['style']).color).toBe('#C9BEB9');
    expect(StyleSheet.flatten(screen.getByPlaceholderText('e.g. Gel Overlay').props['style']).color).toBe('#26201E');
  });

  it('keeps everything readable when the sheet, cards and accent are all white', () => {
    open({ palette: { bg: '#FFFFFF', card: '#FFFFFF', text: '#26201E', sub: '#5E5451', border: '#DDD3CF', accent: '#FFFFFF' } });

    expect(StyleSheet.flatten(screen.getByText('New service').props['style']).color).toBe('#26201E');
    expect(StyleSheet.flatten(screen.getByText('HOW LONG').props['style']).color).toBe('#5E5451');
    // A white accent button still gets dark words.
    expect(StyleSheet.flatten(screen.getByText('Add service').props['style']).color).not.toBe('#FFFFFF');
  });
});

describe('ServiceEditorSheet findability', () => {
  it('ticks tags read from a typed name and offers the heading’s unticked', () => {
    open();
    fireEvent.changeText(screen.getByPlaceholderText('e.g. Gel Overlay'), 'Slick French');
    expect(screen.getByText('Ticked from the name. Untick anything that’s wrong.')).toBeTruthy();
    expect(screen.getByRole('checkbox', { name: 'french' }).props['accessibilityState']).toEqual({ checked: true });
    expect(screen.getByRole('checkbox', { name: 'gel' }).props['accessibilityState']).toEqual({ checked: false });
    expect(chip('french')).toBeTruthy();
  });

  it('holds a new service back until a client could find and understand it', () => {
    const onSave = open();
    fireEvent.changeText(screen.getByPlaceholderText('e.g. Gel Overlay'), 'Slick French');
    fireEvent.changeText(screen.getByPlaceholderText('35'), '30');
    fireEvent.changeText(screen.getByLabelText('Minutes'), '45');

    fireEvent.press(screen.getByText('Add service'));
    expect(screen.getByText(/Add a short description/)).toBeTruthy();

    fireEvent.changeText(screen.getByPlaceholderText("What's included, what to expect"), 'Glossy gel with a crisp French edge.');
    fireEvent.press(screen.getByText('Add service'));
    expect(screen.getByText('Choose who this service is for.')).toBeTruthy();

    fireEvent.press(screen.getByText('Everyone'));
    fireEvent.press(screen.getByText('Add service'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      name: 'Slick French',
      audiences: ['everyone'],
      tags: expect.objectContaining({ techniqueTags: ['french'] }),
    }));
  });

  it('takes several answers for who it’s for, with Everyone standing alone', () => {
    const onSave = open();
    fireEvent.changeText(screen.getByPlaceholderText('e.g. Gel Overlay'), 'Slick French');
    fireEvent.changeText(screen.getByPlaceholderText('35'), '30');
    fireEvent.changeText(screen.getByLabelText('Minutes'), '45');
    fireEvent.changeText(screen.getByPlaceholderText("What's included, what to expect"), 'Glossy gel with a crisp French edge.');
    fireEvent.press(screen.getByText('Everyone'));
    fireEvent.press(screen.getByText('Kids'));
    fireEvent.press(screen.getByText('Women'));
    expect(screen.getByRole('checkbox', { name: 'Everyone' }).props['accessibilityState']).toEqual({ checked: false });
    fireEvent.press(screen.getByText('Add service'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ audiences: ['women', 'kids'] }));
  });

  it('lets the provider untick a suggestion, and keeps it unticked as they type', () => {
    const onSave = open();
    fireEvent.changeText(screen.getByPlaceholderText('e.g. Gel Overlay'), 'Slick French');
    fireEvent.press(screen.getByRole('checkbox', { name: 'gel' }));
    fireEvent.press(screen.getByRole('checkbox', { name: 'french' }));
    fireEvent.changeText(screen.getByPlaceholderText('e.g. Gel Overlay'), 'Slick French Tips');
    expect(screen.getByRole('checkbox', { name: 'french' }).props['accessibilityState']).toEqual({ checked: false });

    fireEvent.changeText(screen.getByPlaceholderText('35'), '30');
    fireEvent.changeText(screen.getByLabelText('Minutes'), '45');
    fireEvent.changeText(screen.getByPlaceholderText("What's included, what to expect"), 'Glossy gel with a crisp French edge.');
    fireEvent.press(screen.getByText('Women'));
    fireEvent.press(screen.getByText('Add service'));
    expect(onSave).toHaveBeenCalledWith(expect.objectContaining({
      tags: expect.objectContaining({ techniqueTags: ['gel'] }),
    }));
  });

  it('offers a template’s description first, without writing it in', () => {
    open({ categoryName: 'Acrylic' });
    fireEvent.changeText(screen.getByPlaceholderText('e.g. Gel Overlay'), 'Full set acrylic');
    const offers = screen.getAllByRole('button', { name: /^Use suggested description/ });
    expect(offers.length).toBeLessThanOrEqual(3);
    const offer = offers[0]!;
    expect(screen.getByPlaceholderText("What's included, what to expect").props['value']).toBe('');
    fireEvent.press(offer);
    expect(screen.getByPlaceholderText("What's included, what to expect").props['value']).toMatch(/acrylic extensions/);
    // Once there's a description, the ideas step aside.
    expect(screen.queryAllByRole('button', { name: /^Use suggested description/ })).toHaveLength(0);
  });

  it('leaves an existing service’s tags to the full editor, and never blocks its edit', () => {
    const onSave = open({
      isNew: false,
      initial: toEditorValue({
        name: 'Classic French', price: 30, duration_minutes: 45, description: 'Any colour',
        is_active: true, technique_tags: ['french'], audiences: ['women'],
      }),
    });
    expect(screen.queryByText('HELP CLIENTS FIND IT')).toBeNull();
    expect(screen.queryByText('WHO’S IT FOR?')).toBeNull();
    // A short description is pointed out, not a reason to refuse a price change.
    expect(screen.getByText(/Say a little more/)).toBeTruthy();
    fireEvent.press(screen.getByText('Save changes'));
    const draft = onSave.mock.calls[0][0];
    expect(draft).not.toHaveProperty('tags');
    expect(draft).not.toHaveProperty('audiences');
  });

  it('offers tags and who-it’s-for on an existing service that has neither', () => {
    const onSave = open({
      isNew: false,
      categoryName: 'Volume Lashes',
      fallbackKind: 'LASHES',
      initial: toEditorValue({
        name: 'Volume spikes', price: 60, duration_minutes: 120, description: null, is_active: true,
      }),
    });
    expect(screen.getByRole('checkbox', { name: 'volume' }).props['accessibilityState']).toEqual({ checked: true });
    fireEvent.press(screen.getByText('Save changes'));
    expect(onSave.mock.calls[0][0]).toEqual(expect.objectContaining({
      tags: expect.objectContaining({ techniqueTags: expect.arrayContaining(['volume']) }),
    }));
  });

  it('shows a saved length in hours and minutes, and saves the boxes back as minutes', () => {
    const onSave = open({
      isNew: false,
      initial: toEditorValue({
        name: 'Knotless braids', price: 120, duration_minutes: 270, description: 'Waist length, hair included.',
        is_active: true, technique_tags: ['knotless'], audiences: ['women'],
      }),
    });
    expect(screen.getByLabelText('Hours').props['value']).toBe('4');
    expect(screen.getByLabelText('Minutes').props['value']).toBe('30');

    fireEvent.changeText(screen.getByLabelText('Hours'), '5');
    fireEvent.changeText(screen.getByLabelText('Minutes'), '');
    fireEvent.press(screen.getByText('Save changes'));
    expect(onSave.mock.calls[0][0]).toEqual(expect.objectContaining({ durationMinutes: 300 }));
  });

  it('refuses a service with no length', () => {
    const onSave = open({
      isNew: false,
      initial: toEditorValue({
        name: 'Classic French', price: 30, duration_minutes: 45, description: 'Any colour',
        is_active: true, technique_tags: ['french'], audiences: ['women'],
      }),
    });
    fireEvent.changeText(screen.getByLabelText('Minutes'), '');
    fireEvent.press(screen.getByText('Save changes'));
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getByText('Enter how long it takes, in hours and minutes.')).toBeTruthy();
  });
});

describe('service editor duration boxes', () => {
  it.each([
    [45, { hours: '', minutes: '45' }],
    [60, { hours: '1', minutes: '' }],
    [90, { hours: '1', minutes: '30' }],
    [480, { hours: '8', minutes: '' }],
  ])('%i minutes round-trips through the hour and minute boxes', (total, boxes) => {
    expect(splitDuration(total)).toEqual(boxes);
    expect(editorDurationMinutes(boxes)).toBe(total);
  });

  it('rejects anything that is not a whole number', () => {
    expect(editorDurationMinutes({ hours: '1.5', minutes: '' })).toBeNull();
    expect(editorDurationMinutes({ hours: '', minutes: 'abc' })).toBeNull();
  });
});

describe('ServiceEditorSheet Info Pack / Form tip', () => {
  it('saves the service before opening Info Packs, and only once it can be saved', async () => {
    const onSaveAndOpen = jest.fn();
    const onSave = open({ isNew: false, initial: { ...EMPTY_SERVICE_VALUE, name: '', price: '35', hours: '1', minutes: '0' }, onSaveAndOpen });
    await waitFor(() => expect(screen.getByText('Aftercare or questions before they come?')).toBeTruthy());
    // No name yet: the same message Save would give, and nothing opens.
    fireEvent.press(screen.getByText('INFO PACK'));
    expect(screen.getByText('Give the service a name.')).toBeTruthy();
    expect(onSaveAndOpen).not.toHaveBeenCalled();

    fireEvent.changeText(screen.getByPlaceholderText('e.g. Gel Overlay'), 'Lash Lift');
    fireEvent.press(screen.getByText('INFO PACK'));
    expect(onSaveAndOpen).toHaveBeenCalledWith(expect.objectContaining({ name: 'Lash Lift', price: 35 }), 'packs');
    expect(onSave).not.toHaveBeenCalled();
  });

  it("doesn't show the tip unless the screen can open Info Packs", () => {
    open();
    expect(screen.queryByText('Aftercare or questions before they come?')).toBeNull();
  });
});
