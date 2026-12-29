// Home's Collections (the "the mix" mockup, owner 2026-12-29): the client's
// own folders of saved looks, in their real materials and colours (dalmatian,
// zebra, cow, croc or jelly), swiped sideways. Tapping one opens it in
// Explore → Favourites. Folders are made and edited there, not here.

import React, { memo, useCallback } from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { useFolderPhotos } from '../../stores/useCollectionsStore';
import type { ExploreCollection } from '../../types/collections';
import { CollectionFolder } from '../explore/collections/CollectionFolder';
import { MIX_PAGE_INSET } from './mixStyles';

const FOLDER_WIDTH = 150;

const HomeFolder = memo(function HomeFolder({
  collection,
  onOpen,
}: {
  collection: ExploreCollection;
  onOpen: (collection: ExploreCollection) => void;
}) {
  const photos = useFolderPhotos(collection.itemIds);
  const open = useCallback(() => onOpen(collection), [collection, onOpen]);
  return (
    <CollectionFolder
      name={collection.name}
      count={collection.itemIds.length}
      color={collection.color}
      photos={photos}
      width={FOLDER_WIDTH}
      onPress={open}
    />
  );
});

export const HomeCollections = memo(function HomeCollections({
  collections,
  onOpen,
}: {
  collections: readonly ExploreCollection[];
  onOpen: (collection: ExploreCollection) => void;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={styles.rail}>
      {collections.map(collection => (
        <HomeFolder key={collection.id} collection={collection} onOpen={onOpen} />
      ))}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  bleed: { marginHorizontal: -MIX_PAGE_INSET },
  // Room above for the photos sticking out of the folders, and below for their shadow.
  rail: { paddingHorizontal: MIX_PAGE_INSET, gap: 16, paddingTop: 10, paddingBottom: 6 },
});
