import { keepIfSameItems, keepIfShallowEqual, keepWhileSource, type KeepRef } from '../utils/keepIfUnchanged';

const ref = <T,>(): KeepRef<T> => ({ current: null });

describe('keepIfShallowEqual', () => {
  it("hands back last render's object when every field is the same", () => {
    const cache = ref<{ count: number; onPress: () => void }>();
    const onPress = () => {};
    const first = keepIfShallowEqual(cache, { count: 3, onPress });
    expect(keepIfShallowEqual(cache, { count: 3, onPress })).toBe(first);
  });

  it('takes the new object as soon as any field differs', () => {
    const cache = ref<{ count: number; onPress: () => void }>();
    const onPress = () => {};
    keepIfShallowEqual(cache, { count: 3, onPress });
    const changed = { count: 4, onPress };
    expect(keepIfShallowEqual(cache, changed)).toBe(changed);
    const newHandler = { count: 4, onPress: () => {} };
    expect(keepIfShallowEqual(cache, newHandler)).toBe(newHandler);
  });

  it('treats an added or removed field as a change', () => {
    const cache = ref<{ a: number; b?: number | undefined }>();
    keepIfShallowEqual(cache, { a: 1 });
    const withB = { a: 1, b: undefined };
    expect(keepIfShallowEqual(cache, withB)).toBe(withB);
  });
});

describe('keepIfSameItems', () => {
  it('keeps the array while it holds the same items in order', () => {
    const cache = ref<string[]>();
    const first = keepIfSameItems(cache, ['Lashes', 'Brows']);
    expect(keepIfSameItems(cache, ['Lashes', 'Brows'])).toBe(first);
    const reordered = ['Brows', 'Lashes'];
    expect(keepIfSameItems(cache, reordered)).toBe(reordered);
    const shorter = ['Brows'];
    expect(keepIfSameItems(cache, shorter)).toBe(shorter);
  });
});

describe('keepWhileSource', () => {
  it('builds again only when the source object changes', () => {
    const cache = ref<{ source: object; value: number }>();
    const make = jest.fn(() => Math.random());
    const source = {};
    const first = keepWhileSource(cache, source, make);
    expect(keepWhileSource(cache, source, make)).toBe(first);
    expect(make).toHaveBeenCalledTimes(1);
    keepWhileSource(cache, {}, make);
    expect(make).toHaveBeenCalledTimes(2);
  });
});
