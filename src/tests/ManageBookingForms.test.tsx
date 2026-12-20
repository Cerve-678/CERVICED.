/** The form on the website's booking page: it can't go without the tick, it
 *  sends what was answered, and it says so. */
import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockSend = jest.fn();
jest.mock('../services/databaseService', () => {
  class ManageBookingError extends Error {
    problem: string | null;
    constructor(mockProblem: string | null, message: string) { super(message); this.problem = mockProblem; }
  }
  return { ManageBookingError, sendManagedBookingForm: (...args: unknown[]) => mockSend(...args) };
});

import { ManageBookingForms } from '../web/ManageBookingForms';

const colours = {
  bg: '#F5F1EC', card: '#FFFFFF', border: '#E6DDD4', text: '#5C4033', sub: '#8A7466',
  button: '#5C4033', onButton: '#FFFFFF', danger: '#B3261E', isDark: false,
};
const form = {
  id: 'f1', title: 'Before your lashes', requiresSignature: false, dueAt: null,
  questions: [{ id: 'a', type: 'yesno' as const, label: 'Any allergies?', required: true }],
};

function show(startOpen: boolean, onSent = jest.fn()) {
  return {
    onSent,
    ...render(
      <ManageBookingForms bookingId="b1" linkKey="k" providerName="Amara" forms={[form]} colours={colours} startOpen={startOpen} onSent={onSent} />,
    ),
  };
}

beforeEach(() => mockSend.mockReset());

it('waits behind a button unless the form email opened it', () => {
  const screen = show(false);
  expect(screen.queryByText(/Any allergies/)).toBeNull();
  fireEvent.press(screen.getByText('Fill in your form'));
  expect(screen.getByText(/Any allergies/)).toBeTruthy();
});

it('asks for the answer, then the tick, then sends both', async () => {
  mockSend.mockResolvedValue(undefined);
  const screen = show(true);
  fireEvent.press(screen.getByText('Send my answers'));
  expect(screen.getByText('Please answer: "Any allergies?"')).toBeTruthy();
  fireEvent.press(screen.getByText('No'));
  fireEvent.press(screen.getByText('Send my answers'));
  expect(screen.getByText('Tick the box under the questions to send your answers.')).toBeTruthy();
  expect(mockSend).not.toHaveBeenCalled();

  fireEvent.press(screen.getByText("I'm happy for Amara to use my answers, including anything about my health, for this appointment."));
  expect(screen.queryByText(/^Tick the box/)).toBeNull();
  fireEvent.press(screen.getByText('Send my answers'));
  await waitFor(() => expect(screen.onSent).toHaveBeenCalledWith('Sent. Amara has your answers.'));
  expect(mockSend).toHaveBeenCalledWith('b1', 'k', { formId: 'f1', answers: { a: 'No' }, signature: undefined, consent: true });
});

it('shows the server’s own reason when it won’t take the form', async () => {
  const { ManageBookingError } = jest.requireMock('../services/databaseService') as {
    ManageBookingError: new (problem: string, message: string) => Error;
  };
  mockSend.mockRejectedValue(new ManageBookingError('cannot_send_form', 'This form has already been sent.'));
  const screen = show(true);
  fireEvent.press(screen.getByText('No'));
  fireEvent.press(screen.getByRole('checkbox'));
  fireEvent.press(screen.getByText('Send my answers'));
  await waitFor(() => expect(screen.getByText('This form has already been sent.')).toBeTruthy());
  expect(screen.onSent).not.toHaveBeenCalled();
});
