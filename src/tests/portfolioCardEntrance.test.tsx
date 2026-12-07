import React from 'react';
import { render } from '@testing-library/react-native';
import { PortfolioCard } from '../features/explore/PortfolioCard';
import type { PortfolioItem } from '../types/providers';

jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({
    theme: { cardBackground: '#FFFFFF' },
    palette: new Proxy({}, { get: () => '#1A1815' }),
  }),
}));
jest.mock('../stores/useBookmarkStore', () => ({
  useBookmarkStore: () => ({ isPortfolioSaved: () => false, savePortfolioItem: jest.fn(), unsavePortfolioItem: jest.fn() }),
}));
jest.mock('../stores/useCollectionsStore', () => ({ useCollectionsStore: { getState: () => ({ offerFor: jest.fn() }) } }));
jest.mock('../components/CircleStack', () => ({ CircleStack: () => null }));
jest.mock('../components/TabIcon', () => () => null);

const item = {
  id: 'look-1',
  image: { uri: 'https://example.com/look.jpg' },
  caption: '',
  category: 'LASHES',
  aspectRatio: 0.8,
  providerId: 'lash-lab',
  providerName: 'Lash Lab',
} as PortfolioItem;

const renderCard = (props: { entrance: boolean; index: number; onEntrance: (id: string) => void }) =>
  render(
    <PortfolioCard item={item} columnWidth={170} imageHeight={212} onPress={jest.fn()} {...props} />,
  );

describe('PortfolioCard fade-in', () => {
  it('reports its fade-in once it starts, so the grid can skip it next time', () => {
    const onEntrance = jest.fn();
    renderCard({ entrance: true, index: 0, onEntrance });
    expect(onEntrance).toHaveBeenCalledTimes(1);
    expect(onEntrance).toHaveBeenCalledWith('look-1');
  });

  it('reports nothing when it mounts without a fade-in', () => {
    const onEntrance = jest.fn();
    renderCard({ entrance: false, index: 0, onEntrance });
    renderCard({ entrance: true, index: 12, onEntrance }); // past the first viewport
    expect(onEntrance).not.toHaveBeenCalled();
  });

  it('does not start again when a later render changes the card', () => {
    const onEntrance = jest.fn();
    const view = renderCard({ entrance: true, index: 0, onEntrance });
    // The photo's real ratio arriving re-renders the card at a new height.
    view.rerender(
      <PortfolioCard item={item} columnWidth={170} imageHeight={240} onPress={jest.fn()} entrance={false} index={0} onEntrance={onEntrance} />,
    );
    expect(onEntrance).toHaveBeenCalledTimes(1);
  });
});
