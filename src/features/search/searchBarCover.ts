// Shared between Home's growing search bar (SearchGrowOverlay), Search's own
// bar, and the soft blur over Home (SearchGrowBlur).
import { makeMutable } from 'react-native-reanimated';

// 1 while Home's search icon is growing into Search's bar: Search keeps its
// own bar hidden until the grown one has landed on it, then both read the
// flip to 0 in the same frame.
export const searchBarCovered = makeMutable(0);

// How far the grow has got, 0 to 1, so Home can blur in step with it.
export const searchGrowProgress = makeMutable(0);
