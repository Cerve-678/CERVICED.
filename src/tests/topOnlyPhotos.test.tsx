import React from 'react';
import { readFileSync } from 'node:fs';
import { fireEvent, render } from '@testing-library/react-native';
import { HeroPhotoPicker } from '../features/providers/HeroPhotoPicker';
import { heroPhotos, heroPhotosForPage, savedHeroPicks } from '../features/providers/heroPhotos';
import type { DbPortfolioItem } from '../types/database';

/**
 * Branding → Your Photos can add a photo from the phone for the top of the
 * page (owner, 2026-12-20). "Also show it in my portfolio" starts ticked; an
 * untick keeps it at the top only (portfolio_items.in_portfolio = false) and
 * stays an untick.
 */
const photo = (id: string, opts: { featured?: boolean; order?: number | null; inPortfolio?: boolean } = {}) => ({
  id,
  is_featured: opts.featured ?? false,
  hero_order: opts.order ?? null,
  in_portfolio: opts.inPortfolio ?? true,
  image_url: `https://x/${id}.jpg`,
});

describe('a photo kept for the top only', () => {
  it('shows at the top when picked', () => {
    const items = [photo('top', { featured: true, order: 1, inPortfolio: false }), photo('a'), photo('b')];
    expect(heroPhotos(items, 3).map(p => p.id)).toEqual(['top', 'a', 'b']);
    expect(savedHeroPicks(items)).toEqual(['top']);
  });

  it('never fills a slot at the top by itself', () => {
    const items = [photo('top', { inPortfolio: false }), photo('a')];
    expect(heroPhotos(items, 3).map(p => p.id)).toEqual(['a']);
    // A style that picks nothing takes the newest of their portfolio only.
    expect(heroPhotosForPage(items, 0).map(p => p.id)).toEqual(['a']);
  });

  it('is kept out of every public portfolio read: Explore, Search, the feed count, saved looks', () => {
    const source = readFileSync('src/services/database/portfolio.ts', 'utf8');
    for (const fn of ['getExplorePortfolioItems', 'getPortfolioItems', 'searchPortfolio', 'getDiscoverFeedTotal', 'getSavedPortfolioDetails', 'countProviderWorkPortfolioItems']) {
      const start = source.indexOf(`export async function ${fn}(`);
      const end = source.indexOf('\nexport ', start + 1);
      expect(start).toBeGreaterThan(-1);
      expect(source.slice(start, end)).toContain('.eq("in_portfolio", true)');
    }
    // getProviderPortfolio's `work` is their portfolio; the top-only photos come back apart.
    expect(source).toContain('work: rows.filter(item => item.in_portfolio !== false)');
  });
});

describe('Your Photos: add from your phone', () => {
  const items = [photo('new'), photo('a')] as unknown as DbPortfolioItem[];

  it('offers a tile that adds a photo from the phone', () => {
    const onAdd = jest.fn();
    const picker = render(<HeroPhotoPicker items={items} picked={[]} onChange={jest.fn()} limit={3} accent="#AF9197" subColor="#777777" onAddPhoto={onAdd} />);
    fireEvent.press(picker.getByLabelText('Add from your phone'));
    expect(onAdd).toHaveBeenCalledTimes(1);
  });

  it('still offers the tile with no photos yet', () => {
    const picker = render(<HeroPhotoPicker items={[]} picked={[]} onChange={jest.fn()} limit={1} accent="#AF9197" subColor="#777777" onAddPhoto={jest.fn()} />);
    expect(picker.getByLabelText('Add from your phone')).toBeTruthy();
  });

  it('ticks "Also show it in my portfolio" only for the photos added there, and unticks it', () => {
    const onToggle = jest.fn();
    const picker = render(
      <HeroPhotoPicker items={items} picked={['new']} onChange={jest.fn()} limit={3} accent="#AF9197" subColor="#777777" onAddPhoto={jest.fn()} inPortfolio={{ new: true }} onToggleInPortfolio={onToggle} />,
    );
    const ticks = picker.getAllByRole('checkbox', { name: 'Also show it in my portfolio' });
    expect(ticks).toHaveLength(1);
    expect(ticks[0]).toHaveProperty('props.accessibilityState.checked', true);
    fireEvent.press(ticks[0]!);
    expect(onToggle).toHaveBeenCalledWith('new', false);
  });

  it('keeps an untick', () => {
    const picker = render(
      <HeroPhotoPicker items={items} picked={[]} onChange={jest.fn()} limit={3} accent="#AF9197" subColor="#777777" onAddPhoto={jest.fn()} inPortfolio={{ new: false }} onToggleInPortfolio={jest.fn()} />,
    );
    expect(picker.getByRole('checkbox', { name: 'Also show it in my portfolio' })).toHaveProperty('props.accessibilityState.checked', false);
  });

  // Owner, 2026-12-20: "add a minus button to remove images added in your photos section".
  it('puts a minus on the photos added there only, which removes that photo', () => {
    const onRemove = jest.fn();
    const picker = render(
      <HeroPhotoPicker items={items} picked={['new']} onChange={jest.fn()} limit={3} accent="#AF9197" subColor="#777777" onAddPhoto={jest.fn()} inPortfolio={{ new: true }} onToggleInPortfolio={jest.fn()} onRemove={onRemove} />,
    );
    const minus = picker.getAllByRole('button', { name: 'Remove photo' });
    expect(minus).toHaveLength(1);
    fireEvent.press(minus[0]!);
    expect(onRemove).toHaveBeenCalledWith(expect.objectContaining({ id: 'new' }));
  });

  it('removes in Branding only after asking, then forgets the photo everywhere it was held', () => {
    const source = readFileSync('src/screens/provider/BrandingScreen.tsx', 'utf8');
    const start = source.indexOf('const removeTopPhoto = useCallback(');
    expect(start).toBeGreaterThan(-1);
    const body = source.slice(start, source.indexOf('}, [', start));
    expect(body).toContain("tr('providerProfile.portfolio.removeTitle')");
    expect(body).toContain('deletePortfolioItem(item.id)');
    for (const held of ['setAddedItems', 'setTopOnlyItems', 'setHeroPicked', 'savedHeroPicked.current', 'setInPortfolio', 'savedInPortfolio.current', 'setHeroFrames', 'savedHeroFrames.current']) {
      expect(body).toContain(held);
    }
    expect(source).toContain('onRemove={removeTopPhoto}');
  });

  it('has no tile or ticks where it was not asked for (the photo spots further down)', () => {
    const picker = render(<HeroPhotoPicker items={items} picked={[]} onChange={jest.fn()} limit={2} accent="#AF9197" subColor="#777777" />);
    expect(picker.queryByLabelText('Add from your phone')).toBeNull();
    expect(picker.queryAllByRole('checkbox', { name: 'Also show it in my portfolio' })).toHaveLength(0);
  });
});
