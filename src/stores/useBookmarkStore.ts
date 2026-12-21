import { create } from 'zustand';
import { storage, STORAGE_KEYS } from '../utils/storage';
import {
  addBookmark as dbAddBookmark,
  removeBookmark as dbRemoveBookmark,
  getBookmarkedProviders,
  getBookmarkedListings,
  getSavedPortfolioIds,
  savePortfolioItemToDb,
  unsavePortfolioItemFromDb,
} from '../services/databaseService';
import { logger } from '../utils/logger';
import { useCollectionsStore } from './useCollectionsStore';

interface BookmarkStore {
  // Provider bookmarks (existing)
  bookmarkedIds: string[];
  isBookmarked: (id: string) => boolean;
  addBookmark: (id: string) => Promise<void>;
  removeBookmark: (id: string) => Promise<void>;
  loadBookmarks: () => Promise<void>;

  // Portfolio/image bookmarks (new)
  savedPortfolioIds: string[];
  isPortfolioSaved: (id: string) => boolean;
  savePortfolioItem: (id: string) => Promise<void>;
  unsavePortfolioItem: (id: string) => Promise<void>;
  loadSavedPortfolio: () => Promise<void>;
}

export const useBookmarkStore = create<BookmarkStore>((set, get) => ({
  bookmarkedIds: [],
  savedPortfolioIds: [],

  isBookmarked: (id: string) => {
    return get().bookmarkedIds.includes(id);
  },

  addBookmark: async (id: string) => {
    if (get().bookmarkedIds.includes(id)) return;
    // Ownership is verified before updating either the UI or local storage.
    await dbAddBookmark(id);
    const updated = [...new Set([...get().bookmarkedIds, id])];
    set({ bookmarkedIds: updated });
    await storage.setItem(STORAGE_KEYS.BOOKMARKED_VIDEOS, updated);
  },

  removeBookmark: async (id: string) => {
    const current = get().bookmarkedIds;
    const updated = current.filter(bid => bid !== id);
    set({ bookmarkedIds: updated });
    try {
      await storage.setItem(STORAGE_KEYS.BOOKMARKED_VIDEOS, updated);
      await dbRemoveBookmark(id);
    } catch (error) {
      logger.error('Failed to remove bookmark:', error);
      set({ bookmarkedIds: current });
    }
  },

  loadBookmarks: async () => {
    try {
      // Try Supabase first, fall back to AsyncStorage. Live providers and
      // "Not on CERVICED yet" listings are both bookmarks, read apart.
      const [dbProviders, dbListings] = await Promise.all([
        getBookmarkedProviders().catch(error => {
          logger.warn('Bookmarked providers could not be read:', error);
          return null;
        }),
        getBookmarkedListings().catch(error => {
          logger.warn('Bookmarked listings could not be read:', error);
          return null;
        }),
      ]);
      const dbRows = [...(dbProviders ?? []), ...(dbListings ?? [])];
      if (dbRows.length > 0) {
        const ids = dbRows.map(p => p.id);
        // One read failing mustn't drop that half's bookmarks: keep the ids
        // already held until a read that works says otherwise.
        if (dbProviders === null || dbListings === null) ids.push(...get().bookmarkedIds);
        const unique = [...new Set(ids)];
        set({ bookmarkedIds: unique });
        await storage.setItem(STORAGE_KEYS.BOOKMARKED_VIDEOS, unique);
        logger.log('Loaded bookmarks from Supabase:', unique.length);
        return;
      }
      // Fallback to local cache
      const local = await storage.getItem<string[]>(STORAGE_KEYS.BOOKMARKED_VIDEOS) || [];
      const unique = [...new Set(local)];
      set({ bookmarkedIds: unique });
      logger.log('Loaded bookmarks from local:', unique.length);
    } catch (error) {
      logger.error('Failed to load bookmarks:', error);
      set({ bookmarkedIds: [] });
    }
  },

  // Portfolio bookmarks
  isPortfolioSaved: (id: string) => {
    return get().savedPortfolioIds.includes(id);
  },

  savePortfolioItem: async (id: string) => {
    const current = get().savedPortfolioIds;
    if (!current.includes(id)) {
      const updated = [...current, id];
      set({ savedPortfolioIds: updated });
      try {
        await storage.setItem(STORAGE_KEYS.SAVED_PORTFOLIO, updated);
        await savePortfolioItemToDb(id);
      } catch (error) {
        logger.error('Failed to save portfolio item:', error);
        set({ savedPortfolioIds: current });
      }
    }
  },

  unsavePortfolioItem: async (id: string) => {
    const current = get().savedPortfolioIds;
    const updated = current.filter(pid => pid !== id);
    set({ savedPortfolioIds: updated });
    try {
      await storage.setItem(STORAGE_KEYS.SAVED_PORTFOLIO, updated);
      await unsavePortfolioItemFromDb(id);
      // The database has already taken it out of every collection (trigger
      // on users.saved_portfolio); keep the folders on screen in step.
      useCollectionsStore.getState().forgetItem(id);
    } catch (error) {
      logger.error('Failed to unsave portfolio item:', error);
      set({ savedPortfolioIds: current });
    }
  },

  loadSavedPortfolio: async () => {
    try {
      // Try Supabase first, fall back to AsyncStorage
      const dbIds = await getSavedPortfolioIds().catch(() => null);
      if (dbIds && dbIds.length > 0) {
        const unique = [...new Set(dbIds)];
        set({ savedPortfolioIds: unique });
        await storage.setItem(STORAGE_KEYS.SAVED_PORTFOLIO, unique);
        logger.log('Loaded saved portfolio from Supabase:', unique.length);
        return;
      }
      const saved = await storage.getItem<string[]>(STORAGE_KEYS.SAVED_PORTFOLIO) || [];
      const uniqueSaved = [...new Set(saved)];
      set({ savedPortfolioIds: uniqueSaved });
      logger.log('Loaded saved portfolio from local:', uniqueSaved.length);
    } catch (error) {
      logger.error('Failed to load saved portfolio:', error);
      set({ savedPortfolioIds: [] });
    }
  },
}));
