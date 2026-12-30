// src/config/occasions.ts
//
// The occasions Home's occasion panel follows (owner, 2026-12-30; design in
// docs/superpowers/specs/2026-12-30-home-occasion-panel-design.md). While one
// is on, Home shows a coloured panel titled with its name, holding one card of
// bookable looks per treatment listed here.
//
// Dates are UK dates (Europe/London), both ends included. The list is written
// out year by year because the moon-dated ones (the two Eids, Diwali) move;
// once a year's list runs out no panel shows until the next is added.
//
// Every occasion that's on shows, each as its own panel, the one whose day
// comes first on top. Home keeps them apart: the first under Choose a
// service, any other further down (owner, 2026-12-30: "not together,
// separated"; see homeMix.ts's 'moreOccasions'). An occasion's day is the last day of its
// window (Valentine's Day ends on the 14th, Mother's Day on the day itself).

import type { TranslationKey } from '../i18n';
import type { ServiceCategory } from '../types/database';
import { ukTodayYMD } from '../utils/bookingHorizon';

/** The panel's ground and the colour of its title, for one mode. The title
 *  colour is at least 4.5:1 against the ground (src/tests/occasions.test.ts). */
export interface OccasionColours {
  panel: string;
  ink: string;
}

export interface Occasion {
  id: string;
  nameKey: TranslationKey;
  /** First day, 'YYYY-MM-DD' on the UK calendar. */
  start: string;
  /** Last day, included: the occasion's own day. */
  end: string;
  colours: { light: OccasionColours; dark: OccasionColours };
  /** One card per treatment, in this order. */
  categories: readonly ServiceCategory[];
}

// Henna, braids and kids' hair have no category of their own, so they ride on
// Hair and Makeup (MUA). Skin is AESTHETICS: facials and peels as well as
// injectables (owner, 2026-12-30: "lots of options"), so it's on most
// occasions, but never Back to school, whose panel reaches under-18s, who
// can't legally have botox or fillers in England.
export const OCCASIONS: readonly Occasion[] = [
  // This year's New Year's Eve (owner, 2026-12-30: "cant see panel"), so the
  // panel shows now rather than first on 1 Feb.
  {
    id: 'new-years-eve-2026',
    nameKey: 'discover.occasion.newYearsEve',
    start: '2026-12-26',
    end: '2026-12-31',
    colours: { light: { panel: '#EFE6D6', ink: '#4D3A1C' }, dark: { panel: '#24201A', ink: '#E9D3A6' } },
    categories: ['MUA', 'NAILS', 'LASHES', 'HAIR', 'AESTHETICS'],
  },
  // Back to school after the Christmas holidays, from the start of the break
  // (owner, 2026-12-30), on at the same time as New Year's Eve but shown
  // apart from it on Home.
  {
    id: 'back-to-school-jan-2027',
    nameKey: 'discover.occasion.backToSchool',
    start: '2026-12-26',
    end: '2027-01-08',
    colours: { light: { panel: '#DCE8F5', ink: '#24456F' }, dark: { panel: '#1B2533', ink: '#C7DAF0' } },
    categories: ['HAIR', 'NAILS', 'LASHES', 'BROWS'],
  },
  {
    id: 'valentines-2027',
    nameKey: 'discover.occasion.valentines',
    start: '2027-02-01',
    end: '2027-02-14',
    colours: { light: { panel: '#F9DDE5', ink: '#6B1F3A' }, dark: { panel: '#3A1C28', ink: '#F6C9D6' } },
    categories: ['MUA', 'LASHES', 'NAILS', 'BROWS', 'AESTHETICS'],
  },
  {
    id: 'mothers-day-2027',
    nameKey: 'discover.occasion.mothersDay',
    start: '2027-02-22',
    end: '2027-03-07',
    colours: { light: { panel: '#FBE4DA', ink: '#6A2F1C' }, dark: { panel: '#33221C', ink: '#F5C8B6' } },
    categories: ['AESTHETICS', 'NAILS', 'HAIR'],
  },
  {
    // Moon-dated (about 9 March): a day's slack either side.
    id: 'eid-al-fitr-2027',
    nameKey: 'discover.occasion.eidAlFitr',
    start: '2027-03-07',
    end: '2027-03-11',
    colours: { light: { panel: '#DFF0DC', ink: '#26502A' }, dark: { panel: '#1A2D1B', ink: '#C2E4C0' } },
    categories: ['MUA', 'HAIR', 'LASHES', 'NAILS', 'AESTHETICS'],
  },
  // Back to school after the Easter holidays (owner, 2026-12-30).
  {
    id: 'back-to-school-apr-2027',
    nameKey: 'discover.occasion.backToSchool',
    start: '2027-04-06',
    end: '2027-04-12',
    colours: { light: { panel: '#DCE8F5', ink: '#24456F' }, dark: { panel: '#1B2533', ink: '#C7DAF0' } },
    categories: ['HAIR', 'NAILS', 'LASHES', 'BROWS'],
  },
  {
    // Moon-dated (about 16 May): the run-up, with slack after.
    id: 'eid-al-adha-2027',
    nameKey: 'discover.occasion.eidAlAdha',
    start: '2027-05-05',
    end: '2027-05-18',
    colours: { light: { panel: '#D8EEEA', ink: '#1D4F47' }, dark: { panel: '#172D2A', ink: '#B4E0D7' } },
    categories: ['MUA', 'HAIR', 'LASHES', 'NAILS', 'AESTHETICS'],
  },
  {
    id: 'prom-2027',
    nameKey: 'discover.occasion.prom',
    start: '2027-06-01',
    end: '2027-07-05',
    colours: { light: { panel: '#F4E1F4', ink: '#5B2160' }, dark: { panel: '#2C1A2E', ink: '#EBC4EE' } },
    categories: ['MUA', 'HAIR', 'LASHES', 'NAILS', 'AESTHETICS'],
  },
  {
    id: 'summer-holidays-2027',
    nameKey: 'discover.occasion.summerHolidays',
    start: '2027-07-12',
    end: '2027-08-15',
    colours: { light: { panel: '#D6EFF0', ink: '#12505A' }, dark: { panel: '#142C30', ink: '#B5E3E6' } },
    categories: ['NAILS', 'LASHES', 'HAIR', 'AESTHETICS'],
  },
  {
    id: 'notting-hill-carnival-2027',
    nameKey: 'discover.occasion.carnival',
    start: '2027-08-16',
    end: '2027-08-30',
    colours: { light: { panel: '#FFD6CC', ink: '#7A2116' }, dark: { panel: '#3A1D19', ink: '#FFB9A9' } },
    categories: ['HAIR', 'NAILS', 'LASHES', 'MUA', 'AESTHETICS'],
  },
  {
    // One card only, so the 2-card rule keeps it hidden until Hair can be
    // joined by another treatment here.
    id: 'back-to-school-2027',
    nameKey: 'discover.occasion.backToSchool',
    start: '2027-08-31',
    end: '2027-09-06',
    colours: { light: { panel: '#DCE8F5', ink: '#24456F' }, dark: { panel: '#1B2533', ink: '#C7DAF0' } },
    categories: ['HAIR', 'NAILS', 'LASHES', 'BROWS'],
  },
  {
    id: 'diwali-2027',
    nameKey: 'discover.occasion.diwali',
    start: '2027-10-15',
    end: '2027-10-29',
    colours: { light: { panel: '#FCEBB8', ink: '#5E4300' }, dark: { panel: '#302915', ink: '#F2D684' } },
    categories: ['MUA', 'HAIR', 'NAILS', 'LASHES', 'AESTHETICS'],
  },
  {
    id: 'halloween-2027',
    nameKey: 'discover.occasion.halloween',
    start: '2027-10-30',
    end: '2027-10-31',
    colours: { light: { panel: '#FFDDB8', ink: '#6A3300' }, dark: { panel: '#2B1E14', ink: '#FFB877' } },
    categories: ['MUA', 'NAILS', 'LASHES'],
  },
  {
    id: 'christmas-2027',
    nameKey: 'discover.occasion.christmas',
    start: '2027-12-01',
    end: '2027-12-24',
    colours: { light: { panel: '#F7D9D4', ink: '#7A1F17' }, dark: { panel: '#331816', ink: '#F5BDB4' } },
    categories: ['MUA', 'NAILS', 'LASHES', 'HAIR', 'AESTHETICS'],
  },
  {
    id: 'new-years-eve-2027',
    nameKey: 'discover.occasion.newYearsEve',
    start: '2027-12-26',
    end: '2027-12-31',
    colours: { light: { panel: '#EFE6D6', ink: '#4D3A1C' }, dark: { panel: '#24201A', ink: '#E9D3A6' } },
    categories: ['MUA', 'NAILS', 'LASHES', 'HAIR', 'AESTHETICS'],
  },
];

/**
 * Every occasion on at `now` (a UK date), the one whose own day comes first
 * first; on a tie, the earlier in the list. 'YYYY-MM-DD' strings compare
 * correctly as text.
 */
export function activeOccasions(now: Date, occasions: readonly Occasion[] = OCCASIONS): Occasion[] {
  const today = ukTodayYMD(now);
  return occasions
    .map((occasion, index) => ({ occasion, index }))
    .filter(({ occasion }) => today >= occasion.start && today <= occasion.end)
    .sort((a, b) => (a.occasion.end < b.occasion.end ? -1 : a.occasion.end > b.occasion.end ? 1 : a.index - b.index))
    .map(({ occasion }) => occasion);
}
