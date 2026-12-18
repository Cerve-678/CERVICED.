-- Branding → "A cut-out of you" (Glaze, owner 2026-12-18): a photo of the
-- provider with the background taken away (iPhone's press-and-hold, saved as
-- a see-through PNG), standing in front of their name at the top of a Glaze
-- page.
--
-- Kept apart from portrait_url on purpose: the owner wants "A photo of you"
-- to stay as it is on every style, with the cut-out as its own picture.
--
-- Public by the provider's own choice, exactly like logo_url and
-- portrait_url: the file goes in the public provider-logos bucket under the
-- provider's own folder, and the column is read with the rest of the public
-- profile fields. No new policy or grant: providers_owner_all already lets a
-- provider update their own row, and the table-level UPDATE grant covers a
-- new column.
--
-- Additive and nullable: nothing existing changes, and every provider starts
-- with no cut-out.

BEGIN;

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS cutout_url text;

COMMENT ON COLUMN public.providers.cutout_url IS
  'Public URL of an optional see-through PNG of the provider (Branding → A cut-out of you), standing in front of their name on the Glaze page style. Null when they have not added one.';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261218130000', 'providers_cutout_url')
ON CONFLICT (version) DO NOTHING;

COMMIT;
