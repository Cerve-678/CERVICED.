import { useEffect, useRef } from 'react';
import type { PreviewPlace } from './previewJump';

/** Calls `jump` with where a setting shows on the page each time it changes
 *  while `active` (Branding's full Preview is open). Changes made while it
 *  is shut, and opening it, don't jump. */
export function useJumpOnChange<T>(
  value: T,
  active: boolean,
  placeFor: (before: T, after: T) => PreviewPlace | null,
  jump: (place: PreviewPlace | null) => void,
): void {
  const before = useRef(value);
  const placeForRef = useRef(placeFor);
  useEffect(() => {
    placeForRef.current = placeFor;
  });
  useEffect(() => {
    const previous = before.current;
    before.current = value;
    if (active && previous !== value) jump(placeForRef.current(previous, value));
  }, [value, active, jump]);
}
