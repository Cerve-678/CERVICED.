// What a loyalty card says and what colours it wears. Pure, so the wording
// the app shows matches the notifications the database writes
// (loyalty_reward_phrase / loyalty_add_stamp in 20261208230000_loyalty_cards.sql).
import {
  accentOnSheet,
  contrastRatio,
  isDarkColor,
  resolveProviderTheme,
} from '../../constants/providerThemes';
import type { LoyaltyCardLook, LoyaltyRewardType } from '../../types/loyalty';

function money(value: number): string {
  return `£${Number.isInteger(value) ? value : value.toFixed(2)}`;
}

/** "50% off", "50% off (up to £30)", "£10 off", "£7.50 off". A cap only
 *  applies to a percentage, and is always shown when there is one. */
export function loyaltyRewardPhrase(type: LoyaltyRewardType, value: number, cap: number | null = null): string {
  if (type === 'percent') {
    const n = Math.round(value * 100) / 100;
    return `${n}% off${cap !== null ? ` (up to ${money(cap)})` : ''}`;
  }
  return `${money(value)} off`;
}

/** The line under the card: where the client is and what's coming. Same
 *  words as the notifications loyalty_add_stamp sends. */
export function loyaltyProgressLine(
  stamps: number,
  visitsRequired: number,
  rewardType: LoyaltyRewardType,
  rewardValue: number,
  rewardCap: number | null,
  readyRewards: number,
  providerName: string,
): string {
  const phrase = loyaltyRewardPhrase(rewardType, rewardValue, rewardCap);
  if (readyRewards > 0) return `Your card is full: ${phrase} your next booking with ${providerName}.`;
  if (stamps === 0) return loyaltyOfferLine(visitsRequired, rewardType, rewardValue, rewardCap);
  const left = Math.max(0, visitsRequired - stamps);
  return `That's ${stamps} of ${visitsRequired}. ${left} more ${left === 1 ? 'visit' : 'visits'} and you get ${phrase} your next booking.`;
}

/** "After 6 visits, 50% off your next booking." The card's own offer. The
 *  reward is on the booking after the card fills, not on the last visit. */
export function loyaltyOfferLine(
  visitsRequired: number,
  rewardType: LoyaltyRewardType,
  rewardValue: number,
  rewardCap: number | null = null,
): string {
  return `After ${visitsRequired} visits, ${loyaltyRewardPhrase(rewardType, rewardValue, rewardCap)} your next booking.`;
}

/** The small line under the card on her page. */
export function loyaltyStampHint(providerName: string, kept: boolean): string {
  const how = `You get a stamp each time ${providerName} marks a visit done.`;
  return kept ? `It's in your Rewards. ${how}` : how;
}

/** The artist's initial for the "mark" look. */
export function loyaltyMarkInitial(providerName: string): string {
  const letter = providerName.trim().match(/[A-Za-z0-9]/);
  return letter ? letter[0].toUpperCase() : '•';
}

export interface LoyaltyCardColours {
  /** Two-stop gradient behind the card. Equal stops for a flat card. */
  background: [string, string];
  /** Name, wording and the outline of an empty stamp. */
  ink: string;
  /** A filled stamp. */
  stampFill: string;
  /** The tick or initial on a filled stamp. */
  stampInk: string;
}

/** Colours from the artist's own Branding: her page's hero gradient for
 *  Stamps, her page's sheet with her accent pressed in for Her mark. Both stay
 *  readable whatever she picked. */
export function loyaltyCardColours(
  look: LoyaltyCardLook,
  profileTheme: string | null,
  accentColor: string | null,
): LoyaltyCardColours {
  const tokens = resolveProviderTheme(profileTheme);
  const accent = accentColor || tokens.accent;
  if (look === 'mark') {
    const sheet = tokens.bg;
    const ink = accentOnSheet(accent, sheet, 3);
    return { background: [sheet, sheet], ink: readableText(sheet), stampFill: 'transparent', stampInk: ink };
  }
  const [from, to] = tokens.gradient;
  const ink = readableText(from, to);
  // A gradient that runs from light to dark has no ink that reads on both
  // ends: the card goes flat in the colour the ink reads on.
  const both = Math.min(contrastRatio(ink, from), contrastRatio(ink, to)) >= 3;
  const flat = readableText(from);
  const background: [string, string] = both ? [from, to] : [from, from];
  const cardInk = both ? ink : flat;
  return { background, ink: cardInk, stampFill: cardInk, stampInk: readableText(cardInk) };
}

/** White or near-black, whichever reads better on every colour given. */
function readableText(first: string, ...rest: string[]): string {
  const light = '#FFFFFF';
  const dark = '#1A1815';
  if (rest.length === 0) return isDarkColor(first) ? light : dark;
  const all = [first, ...rest];
  const worst = (fg: string) => Math.min(...all.map(bg => contrastRatio(fg, bg)));
  return worst(light) >= worst(dark) ? light : dark;
}
