import type { CartItem } from '../contexts/CartContext';
import { checkoutTotalsFrom, pricedCheckoutItems } from '../features/cart/pricing';

// What the Cart's review screen and the payment sheet both total from. These
// two helpers lived inside CartScreen; the numbers here pin what they did
// there so the move changed nothing.
const item = (id: string, price: number, addOns: { name: string; price: number }[] = []) =>
  ({ id, price, addOns }) as unknown as CartItem;

describe('pricedCheckoutItems', () => {
  it('charges a paid-in-full service its price plus add-ons', () => {
    const [line] = pricedCheckoutItems([item('a', 50, [{ name: 'Nail art', price: 10 }])], {
      a: { isDepositOnly: false },
    });
    expect(line).toMatchObject({ effectivePrice: 60, isDeposit: false });
    expect(line?.item.id).toBe('a');
  });

  it('charges a deposit service its deposit, from the policy stamped on the booking', () => {
    const priced = pricedCheckoutItems([item('a', 120), item('b', 300)], {
      a: { isDepositOnly: true, depositPolicy: { type: 'percentage', amount: 25 } },
      b: { isDepositOnly: true, depositPolicy: { type: 'fixed', amount: 60 } },
    });
    expect(priced.map(p => [p.effectivePrice, p.isDeposit])).toEqual([[30, true], [60, true]]);
  });

  it('falls back to 20% when a deposit booking has no policy', () => {
    const [line] = pricedCheckoutItems([item('a', 50)], { a: { isDepositOnly: true } });
    expect(line?.effectivePrice).toBe(10);
  });

  it('charges the full price when an item has no booking details', () => {
    const [line] = pricedCheckoutItems([item('a', 45)], {});
    expect(line).toMatchObject({ effectivePrice: 45, isDeposit: false });
  });
});

describe('checkoutTotalsFrom', () => {
  it('puts one platform fee on what the card is charged (PAYMENTS_AND_LOGIC §1.3 example)', () => {
    // £120 paid in full plus a £300 service with a £60 deposit: £180 charged,
    // fee 5% + 40p = £9.40.
    const totals = checkoutTotalsFrom(
      pricedCheckoutItems([item('a', 120), item('b', 300)], {
        a: { isDepositOnly: false },
        b: { isDepositOnly: true, depositPolicy: { type: 'fixed', amount: 60 } },
      }),
    );
    expect(totals.subtotal).toBe(180);
    expect(totals.fee).toBeCloseTo(9.4, 10);
    expect(totals.total).toBeCloseTo(189.4, 10);
  });

  it('applies the £1.99 minimum fee', () => {
    const totals = checkoutTotalsFrom(pricedCheckoutItems([item('a', 25)], {}));
    expect(totals).toEqual({ subtotal: 25, fee: 1.99, total: 26.99 });
  });

  it('is all zeros for an empty checkout', () => {
    expect(checkoutTotalsFrom([])).toEqual({ subtotal: 0, fee: 0, total: 0 });
  });
});
