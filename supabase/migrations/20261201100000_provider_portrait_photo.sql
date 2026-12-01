-- Branding → "A photo of you": an optional photo of the provider themselves,
-- shown beside their About on every page style (owner, 2026-12-01: "some
-- providers may want to display their face").
--
-- Until now the only pictures on a provider's page were their logo and their
-- portfolio (work photos). This is a separate, single photo of the person, so
-- it never shows up in their work gallery.
--
-- It is public by the provider's own choice, exactly like logo_url: the file
-- goes in the public provider-logos bucket under the provider's own folder,
-- and the column is read with the rest of the public profile fields. No new
-- policy or grant: providers_owner_all already lets a provider update their
-- own row, and the table-level UPDATE grant covers a new column.
--
-- Additive and nullable: nothing existing changes, and every provider starts
-- with no photo.

BEGIN;

ALTER TABLE public.providers
  ADD COLUMN IF NOT EXISTS portrait_url text;

COMMENT ON COLUMN public.providers.portrait_url IS
  'Public URL of an optional photo of the provider themselves (Branding → A photo of you), shown beside their About. Null when they have not added one.';

COMMIT;
