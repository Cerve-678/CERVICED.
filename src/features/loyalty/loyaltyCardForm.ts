// Checking the artist's loyalty card set-up before it's saved. The database
// has the same limits as CHECK constraints (20261208230000_loyalty_cards.sql);
// this says what's wrong in words first.
import type { LoyaltyCardLook, LoyaltyRewardType, LoyaltyStamping } from '../../types/loyalty';
import type { SaveLoyaltyCardInput } from '../../services/databaseService';

export interface LoyaltyCardForm {
  look: LoyaltyCardLook;
  visitsRequired: number;
  rewardType: LoyaltyRewardType;
  /** As typed. */
  rewardValue: string;
  /** As typed; empty = no cap. Only for a percentage reward. */
  rewardCap: string;
  serviceIds: string[];
  stamping: LoyaltyStamping;
  isActive: boolean;
}

export type LoyaltyCardFormResult =
  | { ok: true; value: SaveLoyaltyCardInput }
  | { ok: false; error: string };

function money(text: string): number | null {
  const cleaned = text.replace(/[£,%\s]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  return Number(cleaned);
}

export function validateLoyaltyCardForm(form: LoyaltyCardForm): LoyaltyCardFormResult {
  if (!Number.isInteger(form.visitsRequired) || form.visitsRequired < 4 || form.visitsRequired > 10) {
    return { ok: false, error: 'Pick between 4 and 10 visits.' };
  }
  const value = money(form.rewardValue);
  if (value === null || value <= 0) {
    return { ok: false, error: form.rewardType === 'percent' ? 'Enter how much off, as a percentage.' : 'Enter how much off, in pounds.' };
  }
  if (form.rewardType === 'percent' && value > 100) {
    return { ok: false, error: 'A percentage can’t be more than 100.' };
  }
  let cap: number | null = null;
  if (form.rewardType === 'percent' && form.rewardCap.trim() !== '') {
    cap = money(form.rewardCap);
    if (cap === null || cap <= 0) return { ok: false, error: 'Enter the most it can take off in pounds, or leave it empty.' };
  }
  return {
    ok: true,
    value: {
      look: form.look,
      visitsRequired: form.visitsRequired,
      rewardType: form.rewardType,
      rewardValue: value,
      rewardCap: cap,
      serviceIds: form.serviceIds,
      stamping: form.stamping,
      isActive: form.isActive,
    },
  };
}
