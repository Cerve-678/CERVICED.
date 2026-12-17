-- Branding → Layout: a provider's own names for the sections of their page
-- (src/features/providers/page/sectionTitles.ts). NULL keeps every page
-- style's own headings, so every page stays exactly as it is until the
-- provider names something. A new nullable column with no default: no
-- rewrite, no change to any row. Read like section_order (a public page
-- field, in the client-facing provider projection); written by the
-- provider's own update through the existing providers RLS. The providers
-- grants are table-wide, so the column takes them as section_order did.
--
-- The check keeps it to what the app writes: an object whose keys are the
-- sections that can be renamed and whose values are one line of 1 to 30
-- characters, with no control characters or direction marks.

BEGIN;

CREATE OR REPLACE FUNCTION public.provider_section_titles_valid(p_titles jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = public, pg_temp
AS $$
  SELECT p_titles IS NULL OR (
    jsonb_typeof(p_titles) = 'object'
    AND NOT EXISTS (
      SELECT 1
      FROM jsonb_each(p_titles) AS e(key, value)
      WHERE e.key NOT IN ('about', 'policies', 'services', 'reviews', 'hours', 'contact', 'portfolio', 'info', 'policyPages')
         OR jsonb_typeof(e.value) <> 'string'
         OR char_length(btrim(e.value #>> '{}')) NOT BETWEEN 1 AND 30
         -- Controls (a new line, a tab) and the marks that flip text direction.
         OR (e.value #>> '{}') ~ '[[:cntrl:]\u202A-\u202E\u2066-\u2069]'
    )
  );
$$;

ALTER TABLE public.providers ADD COLUMN IF NOT EXISTS section_titles jsonb NULL;

ALTER TABLE public.providers DROP CONSTRAINT IF EXISTS providers_section_titles_check;
ALTER TABLE public.providers
  ADD CONSTRAINT providers_section_titles_check CHECK (public.provider_section_titles_valid(section_titles));

COMMENT ON COLUMN public.providers.section_titles IS
  'Branding → Layout: the provider''s own names for their page sections (features/providers/page/sectionTitles.ts), keyed by section, at most 30 characters each. NULL keeps the page style''s headings.';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261217130000', 'providers_section_titles')
ON CONFLICT (version) DO NOTHING;

COMMIT;
