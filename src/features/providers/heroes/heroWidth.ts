// src/features/providers/heroes/heroWidth.ts
//
// The width a top is drawn across. On the profile that's the screen; in
// Branding's Preview it's the Preview itself, which sits beside the column of
// styles and so is narrower than the screen. Tops that size themselves from
// the width (Boutique's logo block, Stripes' name) read it here, so the
// Preview draws them in the same proportions as the page.

import { createContext, useContext } from "react";
import { useWindowDimensions } from "react-native";

/** Set by Branding's Preview to its own width; unset on the profile. */
export const HeroWidthContext = createContext<number | null>(null);

/** The width the top is drawn across: the Preview's when inside it, else the screen's. */
export function useHeroWidth(): number {
  const { width } = useWindowDimensions();
  return useContext(HeroWidthContext) ?? width;
}
