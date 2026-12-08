import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { fireEvent, render, screen, within } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, type PageStyle } from '../constants/pageStyles';
import { SectionOrderCard, draggableRows, orderAfterDrag } from '../features/providers/SectionOrderCard';
import { resolveBlockOrder, type PageBlockKey, type SectionRowKey } from '../features/providers/page/sectionOrder';

jest.mock('@expo/vector-icons', () => ({
  Ionicons: ({ name }: { name: string }) => require('react').createElement(require('react-native').Text, null, `icon:${name}`),
}));
jest.mock('expo-haptics', () => ({ selectionAsync: jest.fn(async () => {}), impactAsync: jest.fn(async () => {}), ImpactFeedbackStyle: {} }));

const plain = getPageStyle('velvet');
const classic = getPageStyle('classic');
const aboutInHero = PAGE_STYLES.find(s => s.aboutInHero)!;
const colours = { text: '#000000', sub: '#777777', card: '#FFFFFF', border: '#DDDDDD', accent: '#5C4033' };

function renderCard(style: PageStyle, opts: { saved?: PageBlockKey[] | null; isLinkOnly?: boolean; onReset?: () => void } = {}) {
  return render(
    <SectionOrderCard
      order={resolveBlockOrder(opts.saved ?? null, style)}
      hasSavedOrder={!!opts.saved}
      style={style}
      policyPlacement="afterServices"
      isLinkOnly={opts.isLinkOnly ?? false}
      styleName={style.name}
      colours={colours}
      onChange={jest.fn()}
      onReset={opts.onReset ?? jest.fn()}
    />,
  );
}

const rowNames = () => screen.getAllByTestId(/^section-row-/).map(node => String(node.props['testID']).replace('section-row-', ''));

describe('Branding → Order of your page', () => {
  it('lists every section on a plain style, in the page\'s order', () => {
    renderCard(plain);
    expect(rowNames()).toEqual(['about', 'policies', 'services', 'policyPictures', 'reviews', 'hoursContact', 'photos', 'additionalInfo', 'ownSections']);
    expect(screen.getByText('Opening hours & contact')).toBeTruthy();
  });

  it('keeps About in place, marked, on a style that puts it in the top', () => {
    renderCard(aboutInHero);
    expect(rowNames()[0]).toBe('about');
    expect(screen.getByText('In your top on this style')).toBeTruthy();
    expect(draggableRows(resolveBlockOrder(null, aboutInHero), aboutInHero, 'afterServices', false)).not.toContain('about');
  });

  it('shows Classic\'s About and Policies as one row', () => {
    renderCard(classic);
    expect(screen.getByText('About & policies')).toBeTruthy();
    expect(rowNames()).not.toContain('policies');
    expect(rowNames()).not.toContain('policyPictures');
  });

  it('has no Reviews and calls Services Specialities on a link-only page', () => {
    renderCard(plain, { isLinkOnly: true });
    expect(rowNames()).not.toContain('reviews');
    expect(screen.getByText('Specialities')).toBeTruthy();
  });

  it('offers the way back only once an order is saved, and going back asks for no order', () => {
    renderCard(plain);
    expect(screen.queryByText('Back to how Velvet sets it')).toBeNull();
    const onReset = jest.fn();
    renderCard(plain, { saved: ['photos'], onReset });
    const reset = screen.getByRole('button', { name: /Back to how Velvet sets it/ });
    // A back chevron before the words, so it reads as a button, not a note.
    const parts = within(reset).getAllByText(/icon:|Back to how/).map(node => String(node.props['children']));
    expect(parts[0]).toBe('icon:chevron-back');
    fireEvent.press(reset);
    expect(onReset).toHaveBeenCalledTimes(1);
  });
});

describe('a drag', () => {
  it('puts the rows that can\'t move back where they were', () => {
    const order = resolveBlockOrder(null, aboutInHero);
    const rows = draggableRows(order, aboutInHero, 'afterServices', false);
    const moved = [rows[rows.length - 1]!, ...rows.slice(0, -1)];
    const next = orderAfterDrag(order, aboutInHero, 'afterServices', false, moved);
    expect(next[0]).toBe('about');
    expect(next[1]).toBe(moved[0]);
  });

  it('gives Classic\'s combined row back as About then Policies', () => {
    const order = resolveBlockOrder(null, classic);
    const rows = draggableRows(order, classic, 'afterServices', false);
    const moved: SectionRowKey[] = ['photos', ...rows.filter(row => row !== 'photos')];
    const next = orderAfterDrag(order, classic, 'afterServices', false, moved);
    expect(next.indexOf('policies')).toBe(next.indexOf('about') + 1);
    expect(next[0]).toBe('photos');
  });
});

describe('saving from Branding', () => {
  const source = readFileSync(join(__dirname, '../screens/provider/BrandingScreen.tsx'), 'utf8');
  it('writes the order as it stands, and "back" clears it rather than saving the style\'s order', () => {
    expect(source).toContain('section_order: sectionOrder,');
    expect(source).toContain('onReset={() => setSectionOrder(null)}');
  });
});
