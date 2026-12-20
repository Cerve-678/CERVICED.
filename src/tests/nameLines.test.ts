import { nameLines } from '../features/providers/heroes/nameLines';

describe('nameLines: a name never breaks in the middle of a word', () => {
  it('holds a one-word name to one line, so it shrinks instead of splitting', () => {
    expect(nameLines('Reeslashess', 3)).toBe(1);
    expect(nameLines('  Reeslashess ', 2)).toBe(1);
  });

  it('gives a longer name the lines its style allows', () => {
    expect(nameLines('Halo Lash & Brow', 2)).toBe(2);
    expect(nameLines('Uniquely Aesthetics', 3)).toBe(2);
  });

  it('is never less than a line', () => {
    expect(nameLines('', 2)).toBe(1);
  });
});
