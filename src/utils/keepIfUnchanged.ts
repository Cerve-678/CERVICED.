// Keep the value from last render when nothing in it changed, so a memoised
// child that receives it can skip its render.
//
// For values a screen has to build below its early returns ("still loading",
// "not found"), where useMemo and useCallback aren't allowed. Each takes a ref
// made with useRef above those returns. The comparison is exact (Object.is,
// field by field or item by item), so the value handed back always equals
// what would have been built: it can't go stale, only skip identical work.
//
// ProviderProfileScreen uses these so opening a sheet or pop-up doesn't
// redraw the whole page behind it.

export interface KeepRef<T> {
  current: T | null;
}

/** `next`, or last render's object if every field is the same. */
export function keepIfShallowEqual<T extends object>(cache: KeepRef<T>, next: T): T {
  const previous = cache.current;
  if (previous && sameFields(previous, next)) return previous;
  cache.current = next;
  return next;
}

/** `next`, or last render's array if it holds the same items in order. */
export function keepIfSameItems<T>(cache: KeepRef<T[]>, next: T[]): T[] {
  const previous = cache.current;
  if (previous && previous.length === next.length && previous.every((item, i) => Object.is(item, next[i]))) {
    return previous;
  }
  cache.current = next;
  return next;
}

/**
 * Last render's derived value while its source is the same object; otherwise
 * `make(source)`. For a callback or element built from an object that
 * keepIfShallowEqual already keeps steady.
 */
export function keepWhileSource<S, V>(cache: KeepRef<{ source: S; value: V }>, source: S, make: (source: S) => V): V {
  const previous = cache.current;
  if (previous && Object.is(previous.source, source)) return previous.value;
  const value = make(source);
  cache.current = { source, value };
  return value;
}

function sameFields<T extends object>(a: T, b: T): boolean {
  const aKeys = Object.keys(a) as (keyof T)[];
  if (aKeys.length !== Object.keys(b).length) return false;
  return aKeys.every(key => Object.prototype.hasOwnProperty.call(b, key) && Object.is(a[key], b[key]));
}
