import { PERSONALITY_TYPES, BEAUTY_ERAS, BEAUTY_MEANINGS, MUSIC_TASTES, ALLERGENS } from '../features/beauty-profile/options';
import { beautyDataFromRow } from '../features/beauty-profile/profileRow';
import { computeBeautyProfileStats } from '../utils/beautyProfileStats';
import { EMPTY_BEAUTY_DATA } from '../types/beautyProfile';
import type { UserBeautyProfileRow } from '../services/databaseService';

describe('General personality type', () => {
  it('offers one described choice for each type', () => {
    expect(PERSONALITY_TYPES.map(type => type.name)).toEqual([
      'Type A · The planner', 'Type B · The free spirit', 'Type C · The organised chaos',
    ]);
    expect(PERSONALITY_TYPES.every(type => type.line.length > 0)).toBe(true);
  });

  it('reads a saved answer and treats older profiles as unanswered', () => {
    expect(beautyDataFromRow({ personality_type: 'Type C · The organised chaos' } as UserBeautyProfileRow).personalityType)
      .toBe('Type C · The organised chaos');
    expect(beautyDataFromRow({} as UserBeautyProfileRow).personalityType).toBe('');
  });

  it('counts the optional answer in General', () => {
    const stats = computeBeautyProfileStats({ ...EMPTY_BEAUTY_DATA, personalityType: 'Type A · The planner' });
    expect(stats.byCategory.general.fieldsSet).toBe(1);
    expect(stats.byCategory.general.fieldsTotal).toBe(13);
  });
});

describe('Beauty era', () => {
  it('offers the eight requested eras', () => {
    expect(BEAUTY_ERAS).toEqual([
      'My maintenance era', 'My soft life era', 'My reinvention era', 'My natural beauty era',
      'My budget-conscious era', 'My experimental era', 'My self-care era', 'My luxury era',
    ]);
  });

  it('reads a saved era and treats older profiles as unanswered', () => {
    expect(beautyDataFromRow({ beauty_era: 'My self-care era' } as UserBeautyProfileRow).beautyEra)
      .toBe('My self-care era');
    expect(beautyDataFromRow({} as UserBeautyProfileRow).beautyEra).toBe('');
  });

  it('counts a selected era once in General', () => {
    const stats = computeBeautyProfileStats({ ...EMPTY_BEAUTY_DATA, beautyEra: 'My luxury era' });
    expect(stats.byCategory.general.fieldsSet).toBe(1);
    expect(stats.byCategory.general.fieldsTotal).toBe(13);
  });
});

describe('Relationship with beauty', () => {
  it('offers the seven requested meanings', () => {
    expect(BEAUTY_MEANINGS).toEqual([
      'A form of self-expression.', 'A confidence boost.', 'A moment to myself.',
      'Part of my everyday lifestyle.', 'A creative outlet.',
      'A professional necessity.', 'Something I enjoy on special occasions.',
    ]);
  });

  it('reads multiple saved answers and treats older profiles as unanswered', () => {
    const answers = ['A confidence boost.', 'A moment to myself.'];
    expect(beautyDataFromRow({ beauty_meaning: answers } as UserBeautyProfileRow).beautyMeaning).toEqual(answers);
    expect(beautyDataFromRow({} as UserBeautyProfileRow).beautyMeaning).toEqual([]);
  });

  it('counts a multi-pick question once in General', () => {
    const stats = computeBeautyProfileStats({
      ...EMPTY_BEAUTY_DATA,
      beautyMeaning: ['A confidence boost.', 'A creative outlet.'],
    });
    expect(stats.byCategory.general.fieldsSet).toBe(1);
    expect(stats.byCategory.general.fieldsTotal).toBe(13);
  });
});

it('includes more product sensitivities while keeping None known last', () => {
  expect(ALLERGENS).toEqual(expect.arrayContaining([
    'Cobalt', 'Chromium', 'Cocamidopropyl betaine', 'Propylene glycol',
    'Balsam of Peru', 'Sunscreen filters', 'Chemical peel acids',
  ]));
  expect(ALLERGENS.at(-1)).toBe('None known');
});

describe('Music taste', () => {
  it('offers the genres, podcasts and a catch-all', () => {
    expect(MUSIC_TASTES).toEqual([
      'Pop', 'R&B', 'Hip-hop', 'Afrobeats', 'Amapiano', 'Dancehall', 'House', 'Garage',
      'Rap & drill', 'Soul', 'Indie & rock', 'Gospel', 'Podcasts', 'A bit of everything',
    ]);
  });

  it('reads several saved answers and treats older profiles as unanswered', () => {
    expect(beautyDataFromRow({ music_taste: ['Afrobeats', 'Podcasts'] } as UserBeautyProfileRow).musicTaste)
      .toEqual(['Afrobeats', 'Podcasts']);
    expect(beautyDataFromRow({} as UserBeautyProfileRow).musicTaste).toEqual([]);
  });

  it('counts music taste once in General, however many are picked', () => {
    const stats = computeBeautyProfileStats({ ...EMPTY_BEAUTY_DATA, musicTaste: ['Pop', 'Soul', 'Podcasts'] });
    expect(stats.byCategory.general.fieldsSet).toBe(1);
    expect(stats.byCategory.general.fieldsTotal).toBe(13);
  });
});
