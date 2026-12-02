/**
 * Keeps the browser's own bars the page's colour. Safari colours its bars
 * from the theme-color tag and the page's background, and takes their light
 * or dark look from color-scheme. The web app's HTML has none of them, so the
 * bars stayed white over a dark provider page (owner, 2026-12-01). The static
 * pages in waitlist/ do the same in their own <head>.
 */
import { useEffect } from 'react';

export function useBrowserChromeColour(colour: string, isDark: boolean): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
      meta = document.createElement('meta');
      meta.name = 'theme-color';
      document.head.appendChild(meta);
    }
    meta.content = colour;
    const root = document.documentElement;
    root.style.backgroundColor = colour;
    root.style.colorScheme = isDark ? 'dark' : 'light';
    document.body.style.backgroundColor = colour;
  }, [colour, isDark]);
}
