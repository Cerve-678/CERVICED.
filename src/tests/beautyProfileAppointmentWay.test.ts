import {
  APPOINTMENT_LISTENING, APPOINTMENT_LISTENING_NONE, APPOINTMENT_DRINKS, APPOINTMENT_SNACKS,
  APPOINTMENT_NOTHING, APPOINTMENT_CHAT,
} from '../features/beauty-profile/options';
import { beautyDataFromRow } from '../features/beauty-profile/profileRow';
import { computeBeautyProfileStats } from '../utils/beautyProfileStats';
import { EMPTY_BEAUTY_DATA } from '../types/beautyProfile';
import type { UserBeautyProfileRow } from '../services/databaseService';

describe('Your appointment, your way', () => {
  it('offers different things for different people', () => {
    expect(APPOINTMENT_LISTENING).toEqual([
      'My playlist', 'A podcast', 'An audiobook', 'A show or film', "Whatever's on", 'Peace and quiet',
    ]);
    expect(APPOINTMENT_DRINKS).toEqual(['Tea', 'Coffee', 'Water', 'Something cold', 'I bring my own', 'Nothing, thanks']);
    expect(APPOINTMENT_SNACKS).toEqual(['Something sweet', 'Something savoury', 'Fruit', 'Nothing, thanks']);
    expect(APPOINTMENT_CHAT).toEqual(['Love a chat', 'A bit of both', 'Quiet time']);
  });

  it('has a "none" answer in each list that clears the rest', () => {
    expect(APPOINTMENT_LISTENING).toContain(APPOINTMENT_LISTENING_NONE);
    expect(APPOINTMENT_DRINKS).toContain(APPOINTMENT_NOTHING);
    expect(APPOINTMENT_SNACKS).toContain(APPOINTMENT_NOTHING);
  });

  it('reads saved answers and treats older profiles as unanswered', () => {
    const data = beautyDataFromRow({
      appointment_listening: ['A podcast'], appointment_drink: ['Tea'],
      appointment_snack: ['Something sweet'], appointment_chat: 'Quiet time',
    } as UserBeautyProfileRow);
    expect(data.appointmentListening).toEqual(['A podcast']);
    expect(data.appointmentDrink).toEqual(['Tea']);
    expect(data.appointmentSnack).toEqual(['Something sweet']);
    expect(data.appointmentChat).toBe('Quiet time');

    const older = beautyDataFromRow({} as UserBeautyProfileRow);
    expect(older.appointmentListening).toEqual([]);
    expect(older.appointmentDrink).toEqual([]);
    expect(older.appointmentSnack).toEqual([]);
    expect(older.appointmentChat).toBe('');
  });

  it('counts each answer once in General', () => {
    const stats = computeBeautyProfileStats({
      ...EMPTY_BEAUTY_DATA,
      appointmentListening: ['My playlist', 'A podcast'], appointmentDrink: ['Coffee'],
      appointmentSnack: ['Fruit'], appointmentChat: 'Love a chat',
    });
    expect(stats.byCategory.general.fieldsSet).toBe(4);
    expect(stats.byCategory.general.fieldsTotal).toBe(13);
  });
});
