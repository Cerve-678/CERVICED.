import { buildPolicyDisplayRows } from '../utils/policyDisplay';

const cancellation = (policy: Record<string, unknown>, hours?: number) =>
  buildPolicyDisplayRows(policy, hours).find(r => r.label === 'Cancellation')?.value;

describe('a non-refundable deposit in the policy', () => {
  const deposit = { depositMode: 'deposit_required', depositType: 'fixed', depositAmount: '5', depositNonRefundable: true };

  it('says so on the Deposit line and the Cancellation line', () => {
    const rows = buildPolicyDisplayRows({ ...deposit, cancelPenalty: 'none', cancelNotice: '24h' }, 24);
    expect(rows.find(r => r.label === 'Deposit')?.value).toBe('£5 required, non-refundable');
    expect(cancellation({ ...deposit, cancelPenalty: 'none', cancelNotice: '24h' }, 24)).toBe("24 hours' notice · deposit non-refundable");
  });

  it('says non-refundable instead of "deposit kept", which it is either way', () => {
    expect(cancellation({ ...deposit, cancelPenalty: 'deposit' }, 48)).toBe("48 hours' notice · deposit non-refundable");
  });

  it('keeps the late-cancel charge beside it', () => {
    expect(cancellation({ ...deposit, cancelPenalty: 'half' }, 24)).toBe("24 hours' notice · half the price charged · deposit non-refundable");
  });

  it('still has a Cancellation line with no notice picked, as a fixed rule', () => {
    const row = buildPolicyDisplayRows({ ...deposit, cancelNotice: 'none' }).find(r => r.label === 'Cancellation');
    expect(row).toMatchObject({ value: 'Deposit non-refundable' });
    expect(row?.ownWords).toBeUndefined();
  });

  it('says nothing about it when no deposit is taken', () => {
    expect(cancellation({ depositMode: 'full_only', depositNonRefundable: true, cancelPenalty: 'none' }, 24)).toBe("24 hours' notice");
    expect(cancellation({ depositNonRefundable: true, cancelPenalty: 'deposit' }, 24)).toBe("24 hours' notice · deposit kept");
  });

  it('leaves a refundable deposit as it was', () => {
    expect(cancellation({ ...deposit, depositNonRefundable: false, cancelPenalty: 'deposit' }, 24)).toBe("24 hours' notice · deposit kept");
  });
});
