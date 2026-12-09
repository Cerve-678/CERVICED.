import { lightTheme } from '../../constants/theme';
import {
  accentOnLightSurfaces,
  blend,
  contrastRatio,
  isDarkColor,
  resolveProviderTheme,
} from '../../constants/providerThemes';
import { isSolidHex, readableInk } from '../providers/ProfilePageStyle';

/** The colours Info & Reg draws its own chrome in (header, section titles,
 *  field labels, cards, inputs, modals, category-tab pills). `isDark` is
 *  whether that chrome is a dark one, never the app's dark/light mode. */
export interface InfoRegChromeTheme {
  bg: string;
  surface: string;
  surfaceRaised: string;
  card: string;
  accent: string;
  onAccent: string;
  text: string;
  sub: string;
  border: string;
  sep: string;
  isDark: boolean;
}

export const APP_DEFAULT_CHROME_THEME: InfoRegChromeTheme = {
  bg: lightTheme.bg,
  surface: lightTheme.surface,
  surfaceRaised: lightTheme.surfaceRaised,
  card: lightTheme.card,
  accent: lightTheme.accent,
  onAccent: lightTheme.onAccent,
  text: lightTheme.text,
  sub: lightTheme.sub,
  border: lightTheme.border,
  sep: lightTheme.sep,
  isDark: false,
};

/** The editor's chrome stays the flat app-default while a provider is
 *  filling this out for the first time (isEditMode false — there's no saved
 *  profile to have a theme yet), then switches to their own chosen branding
 *  once they're editing an existing published profile. `onAccent` isn't
 *  part of ProviderThemeTokens, so it's derived here the same way the rest
 *  of the app picks text-on-accent. `savedAccent` is the provider's own
 *  accent (providers.accent_color), which wins over the theme's, as on
 *  their page. */
export function resolveChromeTheme(
  isEditMode: boolean,
  profileTheme: string | null | undefined,
  savedAccent?: string | null,
): InfoRegChromeTheme {
  if (!isEditMode) return APP_DEFAULT_CHROME_THEME;
  const pt = resolveProviderTheme(profileTheme);
  // The theme's text follows the CARD's brightness, but this screen hands
  // out one ink for text on the page and text on its cards alike. When the
  // content area and the cards disagree (Black, Brown or Wine behind the
  // pale cards: owner, 2026-12-09, "black on black"), the chrome follows the
  // content area as the provider's page does (sheetInk), and the cards are
  // toned from the content area so that same ink reads on them too.
  // A dark card the same as a dark page (triple black: owner, 2026-12-09)
  // is lifted the same way, so the fields and boxes still show as boxes.
  const darkPage = isDarkColor(pt.bg);
  const card = darkPage === isDarkColor(pt.card) && !(darkPage && contrastRatio(pt.card, pt.bg) < 1.2)
    ? pt.card
    : blend(pt.bg, '#FFFFFF', darkPage ? 0.12 : 0.6);
  const ink = darkPage === pt.isDark
    ? { text: pt.text, sub: pt.sub, border: pt.border, separator: pt.sep }
    : readableInk(pt.bg);
  // Every button, picked pill and tab in the editor is filled with this, and
  // onAccent is its text: both come from the one readable accent.
  const accent = accentOnLightSurfaces(isSolidHex(savedAccent) ? savedAccent : pt.accent, pt.bg, card);
  return {
    bg: pt.bg,
    surface: pt.surface,
    surfaceRaised: card,
    card,
    accent,
    onAccent: isDarkColor(accent) ? '#FFFFFF' : '#1B2740',
    text: ink.text,
    sub: ink.sub,
    border: ink.border,
    sep: ink.separator,
    isDark: darkPage,
  };
}
