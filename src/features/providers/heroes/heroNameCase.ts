// src/features/providers/heroes/heroNameCase.ts
//
// The provider's AA / Ab / aa pick (Branding → Name) for the tops that letter
// the name in their own case. ProfileHeroLayout provides it; a top reads it
// with useHeroNameCase() and letters the name through constants/nameCase's
// letterName, so the pick reaches every top without threading a prop
// through each one.

import { createContext, useContext } from "react";
import type { NameCase } from "../../../constants/nameCase";

export const HeroNameCaseContext = createContext<NameCase | null>(null);

/** The pick, or null when the style keeps its own lettering. */
export function useHeroNameCase(): NameCase | null {
  return useContext(HeroNameCaseContext);
}
