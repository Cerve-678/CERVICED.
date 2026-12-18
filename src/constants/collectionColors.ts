import type { CollectionColor } from '../types/collections';

/**
 * The folder looks for Explore collections: three pastel "jelly" colours
 * (chosen 2026-11-09 from the folder options page) and four real materials
 * (dalmatian, cow and zebra on short hair, and croc leather, picked
 * 2026-12-18). Fixed in both light and dark mode: the folders are objects
 * sitting on the screen, not part of its theme.
 *
 * A material is two pictures drawn offline at the folder's own 150 × 124
 * design size with a 5-unit margin all round for the hair and the shadow:
 * the back panel with its tab (160 × 134) and the front pocket (160 × 94).
 */
export interface CollectionTexture {
  /** Bundled pictures: what require() gives back for an asset. */
  back: number;
  front: number;
}

export interface CollectionPalette {
  /** The see-through front panel. */
  front: string;
  /** The back panel and its tab. */
  back: string;
  /** The back panel darkened where the looks go in, for depth. */
  backShade: string;
  /** Soft shadow under the folder. */
  deep: string;
  /** Name and count printed on the front. */
  ink: string;
  label: string;
  /** Set for the materials: drawn in place of the coloured panels. */
  texture?: CollectionTexture;
}

export const COLLECTION_PALETTES: Record<CollectionColor, CollectionPalette> = {
  pink: { front: '#F3BECF', back: '#E8A3BA', backShade: '#C9869E', deep: '#C97F99', ink: '#6E2B45', label: 'Pink' },
  blue: { front: '#BAD3EF', back: '#98BCE5', backShade: '#879AC1', deep: '#7399C9', ink: '#24456F', label: 'Blue' },
  green: { front: '#C0E2CA', back: '#A0D0AE', backShade: '#8EAB94', deep: '#78B08A', ink: '#275A3B', label: 'Green' },
  dalmatian: {
    front: '#F1EEEA', back: '#E4E0DB', backShade: '#C9C4BE', deep: '#8F8A85', ink: '#3B2A2C', label: 'Dalmatian',
    texture: { back: require('../../assets/collections/dalmatian-back.webp'), front: require('../../assets/collections/dalmatian-front.webp') },
  },
  cow: {
    front: '#F1EEEA', back: '#E4E0DB', backShade: '#C9C4BE', deep: '#8A6A58', ink: '#3B2A2C', label: 'Cow',
    texture: { back: require('../../assets/collections/cow-back.webp'), front: require('../../assets/collections/cow-front.webp') },
  },
  zebra: {
    front: '#EEEBE7', back: '#2A2624', backShade: '#1E1B19', deep: '#4A4440', ink: '#3B2A2C', label: 'Zebra',
    texture: { back: require('../../assets/collections/zebra-back.webp'), front: require('../../assets/collections/zebra-front.webp') },
  },
  croc: {
    front: '#5A3324', back: '#4A2A1E', backShade: '#3A2017', deep: '#2E1811', ink: '#3B2A2C', label: 'Croc',
    texture: { back: require('../../assets/collections/croc-back.webp'), front: require('../../assets/collections/croc-front.webp') },
  },
};
