-- Branding → Layout: the order a provider puts the sections of their page in
-- (src/features/providers/page/sectionOrder.ts). NULL follows the page style,
-- so every provider's page stays exactly as it is until they drag something.
-- A new nullable column with no default: no rewrite, no change to any row.
-- Read like profile_theme (public page fields); written by the provider's own
-- update through the existing providers RLS.

BEGIN;

ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS section_order text[] NULL;

COMMENT ON COLUMN public.providers.section_order IS
  'Branding → Layout: the provider''s order of their page sections (features/providers/page/sectionOrder.ts). NULL follows the page style.';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208140000', 'providers_section_order')
ON CONFLICT (version) DO NOTHING;

COMMIT;
