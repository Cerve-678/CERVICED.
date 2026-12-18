// Explore collections: named, coloured folders a client sorts their hearted
// Explore photos into. Stored in explore_collections / explore_collection_items
// (migration 20261110100000). An item id is the same id the heart saves into
// users.saved_portfolio, and the database only accepts ids that are saved.

// The three pastel colours, plus four real-material looks (prints on short
// hair and a croc leather) added 2026-12-18. The database CHECK on
// explore_collections.color lists the same seven (migration 20261218120000).
export type CollectionPlainColor = 'pink' | 'blue' | 'green';
export type CollectionMaterial = 'dalmatian' | 'cow' | 'zebra' | 'croc';
export type CollectionColor = CollectionPlainColor | CollectionMaterial;

export const COLLECTION_PLAIN_COLORS: readonly CollectionPlainColor[] = ['pink', 'blue', 'green'];
export const COLLECTION_MATERIALS: readonly CollectionMaterial[] = ['dalmatian', 'cow', 'zebra', 'croc'];
export const COLLECTION_COLORS: readonly CollectionColor[] = [...COLLECTION_PLAIN_COLORS, ...COLLECTION_MATERIALS];

/** A new collection's suggested colour: the pastels in turn, never a material. */
export function suggestedCollectionColor(existingCount: number): CollectionPlainColor {
  return COLLECTION_PLAIN_COLORS[existingCount % COLLECTION_PLAIN_COLORS.length] ?? 'pink';
}

export const COLLECTION_NAME_MAX = 40;

export interface ExploreCollection {
  id: string;
  name: string;
  color: CollectionColor;
  createdAt: string;
  /** Saved-item ids in the order they were added, oldest first. */
  itemIds: string[];
}
