// 1 while Home's search icon is growing into Search's bar
// (SearchGrowOverlay): Search keeps its own bar hidden until the grown one
// has landed on it, then both read the flip to 0 in the same frame.
import { makeMutable } from 'react-native-reanimated';

export const searchBarCovered = makeMutable(0);
