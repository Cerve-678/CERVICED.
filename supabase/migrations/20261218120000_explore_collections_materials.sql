-- Explore collections: the folder can now be a real material as well as one
-- of the three pastels. Dalmatian, cow and zebra (prints on short hair) and
-- croc leather, picked 2026-12-18; the app draws each from two pictures
-- (src/constants/collectionColors.ts). The column keeps its name and its
-- 'pink' default; only the list it accepts grows. Every existing row is a
-- pastel, so the new check holds for all of them.
--
-- An app build from before this keeps working: it reads a colour it doesn't
-- know as pink (toCollectionColor in src/services/database/portfolio.ts).
--
-- The list must match COLLECTION_COLORS in src/types/collections.ts
-- (src/tests/collectionMaterials.test.ts reads both);
-- supabase/tests/database/explore_collections_materials.sql pins it in CI.

BEGIN;

ALTER TABLE public.explore_collections
  DROP CONSTRAINT explore_collections_color_check;

ALTER TABLE public.explore_collections
  ADD CONSTRAINT explore_collections_color_check
  CHECK (color IN ('pink', 'blue', 'green', 'dalmatian', 'cow', 'zebra', 'croc'));

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261218120000', 'explore_collections_materials')
ON CONFLICT (version) DO NOTHING;

COMMIT;
