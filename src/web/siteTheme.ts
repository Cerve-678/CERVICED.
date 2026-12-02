/**
 * The website's own colours for its plain pages (the one-message page and a
 * client's booking page): the site's provider-hat palette (waitlist/README.md),
 * following the site's light/dark switch, i.e. the visitor's saved choice
 * (`cerviced-theme`, written by the static pages' header toggle), else the
 * device setting. A provider's own page never does this: it keeps the
 * provider's colours whatever the viewer's mode.
 */
import { useMemo } from 'react';
import { useColorScheme } from 'react-native';

export interface SiteColours {
  bg: string;
  card: string;
  border: string;
  text: string;
  sub: string;
  button: string;
  onButton: string;
  danger: string;
  isDark: boolean;
}

const LIGHT: SiteColours = {
  bg: '#F5F1EC', card: '#FFFFFF', border: '#E6DDD4', text: '#5C4033', sub: '#8A7466',
  button: '#5C4033', onButton: '#FFFFFF', danger: '#B3261E', isDark: false,
};
const DARK: SiteColours = {
  bg: '#1A1815', card: '#24211D', border: '#3A342E', text: '#F5F1EC', sub: '#B5A9A0',
  button: '#AF9197', onButton: '#FFFFFF', danger: '#F2B8B5', isDark: true,
};

function savedSiteTheme(): 'light' | 'dark' | null {
  try {
    const value = window.localStorage.getItem('cerviced-theme');
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function useSiteColours(): SiteColours {
  const deviceScheme = useColorScheme();
  return useMemo(() => {
    const mode = savedSiteTheme() ?? (deviceScheme === 'dark' ? 'dark' : 'light');
    return mode === 'dark' ? DARK : LIGHT;
  }, [deviceScheme]);
}
