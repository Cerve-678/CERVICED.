// src/features/providers/page/useSheetTop.ts
// Where a provider page's content sheet starts, as the screen measured it.
// ProfileHeroBackdrop lays the hero finish and the moving background out over
// the part of the top above it (the part that shows), and the cartoons that
// live on the edge stand on it. Without it they fall back to a guess from the
// width, which is too tall on a short top like My Profile's, so a line or a
// character lands behind the sheet.
import { useCallback, useState } from 'react';

/** The sheet's top, and the handler that records it. Only a move of a point
 *  or more re-renders, so layout passes that land on the same spot don't. */
export function useSheetTop(): [number | undefined, (y: number) => void] {
  const [sheetTop, setSheetTop] = useState<number | undefined>(undefined);
  const onSheetTop = useCallback((y: number) => {
    setSheetTop(prev => (prev !== undefined && Math.abs(prev - y) < 1 ? prev : y));
  }, []);
  return [sheetTop, onSheetTop];
}
