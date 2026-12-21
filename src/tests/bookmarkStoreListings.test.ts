// A "Not on CERVICED yet" listing can be bookmarked (owner, 2026-12-21). The
// store's bookmarked ids must hold it alongside live providers, so the
// listing page's bookmark shows as on and Home's Your Providers keeps it.

jest.mock('../utils/storage', () => ({
  storage: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}) },
  STORAGE_KEYS: { BOOKMARKED_VIDEOS: 'bookmarks', SAVED_PORTFOLIO: 'saved' },
}));
jest.mock('../services/databaseService', () => ({
  addBookmark: jest.fn(async () => {}),
  removeBookmark: jest.fn(async () => {}),
  getBookmarkedProviders: jest.fn(async () => [{ id: 'live-1' }]),
  getBookmarkedListings: jest.fn(async () => [{ id: 'listing-1' }]),
  getSavedPortfolioIds: jest.fn(async () => []),
  savePortfolioItemToDb: jest.fn(async () => {}),
  unsavePortfolioItemFromDb: jest.fn(async () => {}),
}));
jest.mock('../stores/useCollectionsStore', () => ({
  useCollectionsStore: { getState: () => ({ forgetItem: jest.fn() }) },
}));

import { useBookmarkStore } from '../stores/useBookmarkStore';

const db = jest.requireMock('../services/databaseService');

beforeEach(() => {
  useBookmarkStore.setState({ bookmarkedIds: [] });
});

describe('bookmarked listings in the bookmark store', () => {
  it('loads live providers and listings together', async () => {
    await useBookmarkStore.getState().loadBookmarks();
    expect(useBookmarkStore.getState().bookmarkedIds).toEqual(['live-1', 'listing-1']);
    expect(useBookmarkStore.getState().isBookmarked('listing-1')).toBe(true);
  });

  it('keeps the listings it already holds when the listings read fails', async () => {
    useBookmarkStore.setState({ bookmarkedIds: ['listing-1'] });
    db.getBookmarkedListings.mockRejectedValueOnce(new Error('offline'));
    await useBookmarkStore.getState().loadBookmarks();
    expect(useBookmarkStore.getState().bookmarkedIds).toEqual(['live-1', 'listing-1']);
  });

  it('holds a listing whose only bookmark is a listing', async () => {
    db.getBookmarkedProviders.mockResolvedValueOnce([]);
    await useBookmarkStore.getState().loadBookmarks();
    expect(useBookmarkStore.getState().bookmarkedIds).toEqual(['listing-1']);
  });
});
