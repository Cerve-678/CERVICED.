-- Preview → Options: which of their photos fill the photo spots further down
-- a provider's page (src/features/providers/page/pagePhotoPicks.ts): the
-- "Tag me" photos at the foot, After Dark's About and policies photos, and
-- the phone beside Glaze's menu. The top's photos stay on
-- portfolio_items.is_featured / hero_order. NULL fills every spot the way it
-- always has, so every page stays exactly as it is until the provider picks.
-- A new nullable column with no default: no rewrite, no change to any row.
-- Read like section_titles (a public page field, in the client-facing
-- provider projection); written by the provider's own update through the
-- existing providers RLS. The providers grants are table-wide, so the column
-- takes them as section_titles did.
--
-- The check keeps it to what the app writes: an object whose keys are the
-- four spots and whose values are lists of 1 to that spot's limit of
-- portfolio ids. A picked photo that is later deleted is simply skipped by
-- the app, so no foreign key is needed.

BEGIN;

CREATE OR REPLACE FUNCTION public.provider_page_photo_picks_valid(p_picks jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT p_picks IS NULL OR (
    jsonb_typeof(p_picks) = 'object'
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_each(p_picks) AS e(key, value)
      WHERE e.key NOT IN ('tagMe', 'about', 'policies', 'menu')
         OR jsonb_typeof(e.value) <> 'array'
         OR jsonb_array_length(e.value) < 1
         OR jsonb_array_length(e.value) > CASE e.key WHEN 'tagMe' THEN 2 WHEN 'about' THEN 2 WHEN 'policies' THEN 1 ELSE 4 END
         OR EXISTS (
           SELECT 1
           FROM jsonb_array_elements(e.value) AS id(value)
           WHERE jsonb_typeof(id.value) <> 'string'
              OR (id.value #>> '{}') !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
         )
    )
  );
$$;

ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS page_photo_picks jsonb NULL;

ALTER TABLE public.providers DROP CONSTRAINT IF EXISTS providers_page_photo_picks_check;
ALTER TABLE public.providers
  ADD CONSTRAINT providers_page_photo_picks_check CHECK (public.provider_page_photo_picks_valid(page_photo_picks));

COMMENT ON COLUMN public.providers.page_photo_picks IS
  'Preview → Options: portfolio ids picked for each photo spot below the top of the page (features/providers/page/pagePhotoPicks.ts): tagMe ≤2, about ≤2, policies 1, menu ≤4. NULL fills every spot as usual.';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261219160000', 'providers_page_photo_picks')
ON CONFLICT (version) DO NOTHING;

COMMIT;
