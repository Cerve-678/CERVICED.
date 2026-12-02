/**
 * Keeps the browser's own bars the page's colour. Safari colours its bars
 * from the theme-color tag and the page's background, and takes their light
 * or dark look from color-scheme. The web app's HTML has none of them, so the
 * bars stayed white over a dark provider page (owner, 2026-12-01). The static
 * pages in waitlist/ do the same in their own <head>.
 */
import { useEffect, useState } from 'react';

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

/** The page's own darkening over the top of a backdrop photo
 *  (ProviderWebPage: rgba(0,0,0,0.38) at the very top). */
const PHOTO_TOP_SHADE = 0.38;

function toHex(r: number, g: number, b: number): string {
  return `#${[r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * The colour at the very top of a provider page's hero, for the strip behind
 * the phone's clock and battery (owner, 2026-12-02: it should match the
 * hero, not the sheet below it). A gradient hero's is its first colour. For a
 * backdrop photo it's the average of the photo's top strip, with the page's
 * own darkening on it; until the photo is read (or if it can't be) it stays
 * the gradient's colour.
 */
export function useHeroTopColour(photoUri: string | null | undefined, gradientTop: string): string {
  const [photoTop, setPhotoTop] = useState<string | null>(null);
  useEffect(() => {
    setPhotoTop(null);
    if (!photoUri || typeof document === 'undefined') return;
    let cancelled = false;
    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (cancelled || !image.naturalWidth || !image.naturalHeight) return;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 24;
        canvas.height = 4;
        const context = canvas.getContext('2d');
        if (!context) return;
        // The top 6% of the photo, squeezed into a few pixels and averaged.
        context.drawImage(image, 0, 0, image.naturalWidth, Math.max(1, image.naturalHeight * 0.06), 0, 0, 24, 4);
        const { data } = context.getImageData(0, 0, 24, 4);
        let r = 0, g = 0, b = 0;
        const pixels = data.length / 4;
        for (let i = 0; i < data.length; i += 4) {
          r += data[i] ?? 0; g += data[i + 1] ?? 0; b += data[i + 2] ?? 0;
        }
        const keep = 1 - PHOTO_TOP_SHADE;
        setPhotoTop(toHex((r / pixels) * keep, (g / pixels) * keep, (b / pixels) * keep));
      } catch {
        // A photo served without CORS can't be read: keep the gradient colour.
      }
    };
    image.src = photoUri;
    return () => { cancelled = true; };
  }, [photoUri]);
  return photoTop ?? gradientTop;
}
