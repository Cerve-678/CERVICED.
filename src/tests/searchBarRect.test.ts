import {
  forgetSearchBarRect,
  rememberSearchBarRect,
  searchBarRectGuess,
  searchBarTarget,
} from '../features/search/searchBarRect';

describe('where Home grows its search icon to', () => {
  afterEach(() => forgetSearchBarRect());

  it('guesses the spot under the header before Search has ever opened', () => {
    expect(searchBarTarget(390, 47, 'ios')).toEqual({ x: 16, y: 47 + 44 + 12, width: 358, height: 40 });
    expect(searchBarRectGuess(400, 24, 'android')).toEqual({ x: 16, y: 24 + 56 + 12, width: 368, height: 40 });
  });

  it('uses the spot Search measured once it has', () => {
    rememberSearchBarRect({ x: 16, y: 105, width: 358, height: 41 });
    expect(searchBarTarget(390, 47, 'ios')).toEqual({ x: 16, y: 105, width: 358, height: 41 });
  });

  it('ignores a measured spot from a different window width', () => {
    rememberSearchBarRect({ x: 16, y: 105, width: 358, height: 41 });
    expect(searchBarTarget(844, 0, 'ios').width).toBe(812);
  });

  it('ignores an empty measurement', () => {
    rememberSearchBarRect({ x: 0, y: 0, width: 0, height: 0 });
    expect(searchBarTarget(390, 47, 'ios').height).toBe(40);
  });
});
