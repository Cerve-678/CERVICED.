import React from 'react';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { FreezeWhenFar } from '../components/FreezeWhenFar';

describe('FreezeWhenFar', () => {
  const renders = jest.fn();
  const Page = ({ value }: { value: string }) => { renders(value); return <Text>{value}</Text>; };
  beforeEach(() => renders.mockClear());

  it('holds a far page as it last drew, then catches it up as it comes near', () => {
    const view = render(<FreezeWhenFar frozen={false}><Page value="a" /></FreezeWhenFar>);
    view.rerender(<FreezeWhenFar frozen><Page value="ab" /></FreezeWhenFar>);
    expect(screen.getByText('ab')).toBeTruthy(); // the render that freezes it still lands
    view.rerender(<FreezeWhenFar frozen><Page value="abc" /></FreezeWhenFar>);
    view.rerender(<FreezeWhenFar frozen><Page value="abcd" /></FreezeWhenFar>);
    expect(renders).toHaveBeenCalledTimes(2);
    expect(screen.getByText('ab')).toBeTruthy();
    view.rerender(<FreezeWhenFar frozen={false}><Page value="abcd" /></FreezeWhenFar>);
    expect(screen.getByText('abcd')).toBeTruthy();
  });

  it('redraws on every change while near', () => {
    const view = render(<FreezeWhenFar frozen={false}><Page value="a" /></FreezeWhenFar>);
    view.rerender(<FreezeWhenFar frozen={false}><Page value="ab" /></FreezeWhenFar>);
    expect(renders).toHaveBeenCalledTimes(2);
  });
});

describe('InfoRegScreen pager pages', () => {
  const source = readFileSync(join(__dirname, '../screens/provider/InfoRegScreen.tsx'), 'utf8');

  it('freezes every page only when more than one page away, so a swipe never reveals a stale neighbour', () => {
    for (const page of [0, 1, 2, 3, 4]) {
      expect(source).toContain(`<FreezeWhenFar frozen={!pagerJumping && Math.abs(activePage - ${page}) > 1}>\n              {mountedPages.has(${page}) && (`);
    }
  });

  it('marks a jump destination active before the slide starts, so it never slides in frozen', () => {
    const goTo = source.slice(source.indexOf('const goToSection = useCallback'), source.indexOf('const handleActivePageChange'));
    expect(goTo.indexOf('setActivePage(idx)')).toBeGreaterThan(-1);
    expect(goTo.indexOf('setActivePage(idx)')).toBeLessThan(goTo.indexOf('pagerRef.current?.scrollTo'));
    // ...and nothing the slide passes stays frozen, until the pager settles.
    expect(goTo.indexOf('setPagerJumping(true)')).toBeLessThan(goTo.indexOf('pagerRef.current?.scrollTo'));
    const settle = source.slice(source.indexOf('const handleActivePageChange'), source.indexOf('// Keep the current page aligned'));
    expect(settle).toContain('setPagerJumping(false)');
  });
});
