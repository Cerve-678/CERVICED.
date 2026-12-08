// Loyalty cards: the wording the app shows (which must match the database's
// notifications in 20261208170000_loyalty_cards.sql), the artist's set-up
// checks, the card's colours, and where a stamp notification opens.
import * as fs from 'fs';
import * as path from 'path';
import {
  loyaltyCardColours,
  loyaltyMarkInitial,
  loyaltyOfferLine,
  loyaltyProgressLine,
  loyaltyRewardPhrase,
  loyaltyStampHint,
} from '../features/loyalty/loyaltyPresentation';
import { validateLoyaltyCardForm, type LoyaltyCardForm } from '../features/loyalty/loyaltyCardForm';
import { contrastRatio, PROVIDER_THEMES } from '../constants/providerThemes';

const read = (rel: string) => fs.readFileSync(path.join(__dirname, '..', '..', rel), 'utf8');

describe('loyalty wording', () => {
  it('names the reward as the database does', () => {
    expect(loyaltyRewardPhrase('percent', 50)).toBe('50% off');
    expect(loyaltyRewardPhrase('percent', 12.5)).toBe('12.5% off');
    expect(loyaltyRewardPhrase('amount', 10)).toBe('£10 off');
    expect(loyaltyRewardPhrase('amount', 7.5)).toBe('£7.50 off');
    expect(loyaltyRewardPhrase('percent', 50, 30)).toBe('50% off (up to £30)');
    expect(loyaltyRewardPhrase('percent', 50, 12.5)).toBe('50% off (up to £12.50)');
  });

  it('says where the client is, in the same words as the stamp notification', () => {
    expect(loyaltyProgressLine(4, 6, 'percent', 50, null, 0, 'Amara')).toBe('That\'s 4 of 6. 2 more visits and you get 50% off your next booking.');
    expect(loyaltyProgressLine(5, 6, 'percent', 50, 30, 0, 'Amara')).toBe('That\'s 5 of 6. 1 more visit and you get 50% off (up to £30) your next booking.');
    expect(loyaltyProgressLine(0, 6, 'percent', 50, null, 0, 'Amara')).toBe('After 6 visits, 50% off your next booking.');
    expect(loyaltyProgressLine(0, 6, 'amount', 10, null, 1, 'Amara')).toBe('Your card is full: £10 off your next booking with Amara.');
  });

  it('keeps the database notifications in step with the app', () => {
    const sql = read('supabase/migrations/20261208170000_loyalty_cards.sql');
    expect(sql).toContain("'Your card is full: ' || v_phrase || ' your next booking with ' || v_name || '.'");
    expect(sql).toContain("'That''s ' || v_count || ' of ' || v_m.visits_required || '. '");
    expect(sql).toContain("|| (v_m.visits_required - v_count) || ' more '");
    expect(sql).toContain("|| ' and you get ' || v_phrase || ' your next booking.'");
    expect(sql).toContain("|| CASE WHEN p_cap IS NOT NULL THEN ' (up to ' || public.loyalty_money(p_cap) || ')' ELSE '' END");
  });

  it('spells the offer out', () => {
    expect(loyaltyOfferLine(10, 'amount', 15)).toBe('After 10 visits, £15 off your next booking.');
    expect(loyaltyStampHint('Amara', false)).toBe('You get a stamp each time Amara marks a visit done.');
  });

  it('takes the first letter of the artist\'s name for her mark', () => {
    expect(loyaltyMarkInitial('lashes by amara')).toBe('L');
    expect(loyaltyMarkInitial('  9 Nails ')).toBe('9');
    expect(loyaltyMarkInitial('✨')).toBe('•');
  });
});

describe('loyalty card set-up checks', () => {
  const base: LoyaltyCardForm = {
    look: 'stamps', visitsRequired: 6, rewardType: 'percent', rewardValue: '50', rewardCap: '',
    serviceIds: [], isActive: true,
  };

  it('accepts a sensible card', () => {
    const r = validateLoyaltyCardForm({ ...base, rewardCap: '£30' });
    expect(r).toEqual({ ok: true, value: { look: 'stamps', visitsRequired: 6, rewardType: 'percent', rewardValue: 50, rewardCap: 30, serviceIds: [], isActive: true } });
  });

  it('refuses what the database would refuse, in words', () => {
    expect(validateLoyaltyCardForm({ ...base, visitsRequired: 3 })).toMatchObject({ ok: false });
    expect(validateLoyaltyCardForm({ ...base, visitsRequired: 11 })).toMatchObject({ ok: false });
    expect(validateLoyaltyCardForm({ ...base, rewardValue: '0' })).toMatchObject({ ok: false });
    expect(validateLoyaltyCardForm({ ...base, rewardValue: '101' })).toMatchObject({ ok: false, error: 'A percentage can’t be more than 100.' });
    expect(validateLoyaltyCardForm({ ...base, rewardValue: 'half' })).toMatchObject({ ok: false });
    expect(validateLoyaltyCardForm({ ...base, rewardCap: '-5' })).toMatchObject({ ok: false });
  });

  it('drops the cap for a pounds-off reward', () => {
    const r = validateLoyaltyCardForm({ ...base, rewardType: 'amount', rewardValue: '10', rewardCap: '30' });
    expect(r).toMatchObject({ ok: true, value: { rewardType: 'amount', rewardValue: 10, rewardCap: null } });
  });
});

describe('loyalty card colours', () => {
  it('keeps the wording readable on the artist\'s own colours', () => {
    for (const theme of [null, ...PROVIDER_THEMES.map(t => t.key)]) {
      const stamps = loyaltyCardColours('stamps', theme, null);
      expect(contrastRatio(stamps.ink, stamps.background[0])).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(stamps.ink, stamps.background[1])).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(stamps.stampInk, stamps.stampFill)).toBeGreaterThanOrEqual(3);
      const mark = loyaltyCardColours('mark', theme, '#FFFFFF');
      expect(contrastRatio(mark.ink, mark.background[0])).toBeGreaterThanOrEqual(3);
      expect(contrastRatio(mark.stampInk, mark.background[0])).toBeGreaterThanOrEqual(3);
    }
  });
});

describe('loyalty stamp notifications', () => {
  it('open Rewards from the list and from a push, and never in the provider hat', () => {
    const tap = read('src/services/notificationTapHandler.ts');
    expect(tap.match(/type === 'loyalty_stamp'/g)?.length).toBe(2);
    const screen = read('src/screens/shared/NotificationsScreen.tsx');
    expect(screen).toContain("notification.type === 'loyalty_stamp'");
    const clientOnly = screen.slice(
      screen.indexOf('const CLIENT_ONLY_TYPES'),
      screen.indexOf(']);', screen.indexOf('const CLIENT_ONLY_TYPES')),
    );
    expect(clientOnly).toContain('loyalty_stamp');
  });

  it('is allowed by the database', () => {
    const sql = read('supabase/migrations/20261208170000_loyalty_cards.sql');
    expect(sql).toContain("v_types := v_types || 'loyalty_stamp'::text;");
  });
});
