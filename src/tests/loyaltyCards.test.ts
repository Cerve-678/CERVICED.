// Loyalty cards: the wording the app shows (which must match the database's
// notifications in 20261208230000_loyalty_cards.sql), the artist's set-up
// checks, the card's colours, and where a stamp notification opens.
import * as fs from 'fs';
import * as path from 'path';
import {
  loyaltyCardColours,
  loyaltyMarkInitial,
  loyaltyOfferLine,
  loyaltyProgressLine,
  loyaltyRewardPhrase,
} from '../features/loyalty/loyaltyPresentation';
import { validateLoyaltyCardForm, type LoyaltyCardForm } from '../features/loyalty/loyaltyCardForm';
import { contrastRatio, PROVIDER_THEMES } from '../constants/providerThemes';
import { loyaltyDiscountsForCart, loyaltyPriceChangeReason, loyaltyRewardSaving, type LoyaltyCheckoutLine } from '../features/loyalty/loyaltyCheckout';
import { calculateBookingPaymentBreakdown } from '../features/bookings/paymentPresentation';
import { loyaltyRewardLine } from '../web/webCheckout';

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
    const sql = read('supabase/migrations/20261208230000_loyalty_cards.sql');
    expect(sql).toContain("'Your card is full: ' || v_phrase || ' your next booking with ' || v_name || '.'");
    expect(sql).toContain("'That''s ' || v_count || ' of ' || v_m.visits_required || '. '");
    expect(sql).toContain("|| (v_m.visits_required - v_count) || ' more '");
    expect(sql).toContain("|| ' and you get ' || v_phrase || ' your next booking.'");
    expect(sql).toContain("|| CASE WHEN p_cap IS NOT NULL THEN ' (up to ' || public.loyalty_money(p_cap) || ')' ELSE '' END");
  });

  it('spells the offer out', () => {
    expect(loyaltyOfferLine(10, 'amount', 15)).toBe('After 10 visits, £15 off your next booking.');
  });

  it('takes the first letter of the artist\'s name for her mark', () => {
    expect(loyaltyMarkInitial('lashes by amara')).toBe('L');
    expect(loyaltyMarkInitial('  9 Nails ')).toBe('9');
    expect(loyaltyMarkInitial('✨')).toBe('•');
  });
});

describe('where clients see a loyalty card', () => {
  it('is in Rewards and the cart, never on the artist\'s page', () => {
    expect(read('src/features/providers/page/ProviderPageServices.tsx')).not.toMatch(/loyalty/i);
    expect(read('src/screens/client/ProviderProfileScreen.tsx')).not.toMatch(/loyalty/i);
    expect(fs.existsSync(path.join(__dirname, '..', 'features', 'loyalty', 'ProviderPageLoyaltyCard.tsx'))).toBe(false);
  });
});

describe('artist entry to the loyalty card', () => {
  it('sits on My Profile, above her work, while Offers are switched off', () => {
    expect(read('src/constants/featureFlags.ts')).toContain('export const OFFERS_ENABLED = false');
    const profile = read('src/screens/provider/ProviderMyProfileScreen.tsx');
    const card = profile.indexOf("navigation.navigate('LoyaltyCard')");
    expect(card).toBeGreaterThan(-1);
    expect(card).toBeLessThan(profile.indexOf("tr('providerProfile.myProfile.work.section')"));
    expect(read('src/navigation/provider/tabs/ProviderServicesNavigator.tsx')).toContain('name="LoyaltyCard"');
    // Moved, not copied: Account no longer has its own row.
    expect(read('src/screens/provider/ProviderAccountScreen.tsx')).not.toContain("navigate('LoyaltyCard')");
  });
});

describe('loyalty card set-up checks', () => {
  const base: LoyaltyCardForm = {
    look: 'stamps', visitsRequired: 6, rewardType: 'percent', rewardValue: '50', rewardCap: '',
    serviceIds: [], stamping: 'auto', isActive: true,
  };

  it('accepts a sensible card', () => {
    const r = validateLoyaltyCardForm({ ...base, rewardCap: '£30' });
    expect(r).toEqual({ ok: true, value: { look: 'stamps', visitsRequired: 6, rewardType: 'percent', rewardValue: 50, rewardCap: 30, serviceIds: [], stamping: 'auto', isActive: true } });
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
    const sql = read('supabase/migrations/20261208230000_loyalty_cards.sql');
    expect(sql).toContain("v_types := v_types || 'loyalty_stamp'::text;");
  });
});

describe('the reward at checkout (same rules as prepare_checkout)', () => {
  const half = { type: 'percent' as const, value: 50, cap: null, serviceIds: [] };
  const line = (id: string, over: Partial<LoyaltyCheckoutLine> = {}): LoyaltyCheckoutLine => ({
    id, providerId: 'amara', serviceId: 'gel', price: 34.3, addOnsTotal: 0, promoDiscount: 0, ...over,
  });

  it('prices a reward the way the server does', () => {
    expect(loyaltyRewardSaving(half, 34.3, 0)).toBe(17.15);
    expect(loyaltyRewardSaving({ ...half, cap: 10 }, 34.3, 0)).toBe(10);
    expect(loyaltyRewardSaving({ ...half, value: 12.5 }, 34.3, 0)).toBe(4.29);
    // Add-ons count towards a percentage, but never more than the service price.
    expect(loyaltyRewardSaving(half, 10, 30)).toBe(10);
    expect(loyaltyRewardSaving({ type: 'amount', value: 40, cap: null, serviceIds: [] }, 34.3, 0)).toBe(34.3);
  });

  it('goes on the line it takes most off, once per artist, never beside a promo code', () => {
    const lines = [
      line('elsewhere', { providerId: 'someone-else' }),
      line('cheap', { serviceId: 'polish', price: 10 }),
      line('gel'),
      line('second-gel'),
    ];
    expect(loyaltyDiscountsForCart(lines, { amara: half })).toEqual({ gel: 17.15 });
    expect(loyaltyDiscountsForCart([line('gel', { promoDiscount: 3.43 })], { amara: half })).toEqual({});
    expect(loyaltyDiscountsForCart(lines, { amara: { ...half, serviceIds: ['polish'] } })).toEqual({ cheap: 5 });
    expect(loyaltyDiscountsForCart(lines, {})).toEqual({});
  });

  it('tells a reward the server applied differently apart from a changed price', () => {
    expect(loyaltyPriceChangeReason(0, 17.15)).toBe('loyaltyAdded');
    expect(loyaltyPriceChangeReason(17.15, 0)).toBe('loyaltyMissing');
    expect(loyaltyPriceChangeReason(17.15, 17.15)).toBe('price');
  });

  it('flags a reward that leaves nothing to pay before checkout, not after', () => {
    const cart = read('src/screens/client/CartScreen.tsx');
    expect(cart).toContain('issues.set(itemId, CART_ISSUE.loyaltyCoversAll)');
    expect(cart).toContain("showAlert(tr('cart.checkout.nothingToPayTitle'), CART_ISSUE.loyaltyCoversAll)");
  });

  it('matches the numbers the SQL tests pin', () => {
    const sql = read('supabase/tests/database/loyalty_cards.sql');
    expect(sql).toContain("'the next booking with her is 50% off: £17.15 of £34.30'");
    expect(sql).toContain("'a capped percentage takes off no more than its cap'");
    expect(sql).toContain("(34.30 + 10 + 17.15)::numeric");
  });

  it('shows on the receipt as its own line, with the service at full price', () => {
    const payment = calculateBookingPaymentBreakdown({ price: 17.15, loyaltyDiscount: 17.15 } as Parameters<typeof calculateBookingPaymentBreakdown>[0]);
    expect(payment.listPrice).toBe(34.3);
    expect(payment.loyaltyDiscount).toBe(17.15);
  });

  it('is named on the website when the server took it off', () => {
    expect(loyaltyRewardLine(17.15, 'Amara')).toBe('Your loyalty card with Amara took £17.15 off.');
    expect(loyaltyRewardLine(0, 'Amara')).toBeNull();
  });
});
