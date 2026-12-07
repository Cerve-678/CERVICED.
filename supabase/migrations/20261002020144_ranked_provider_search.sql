-- GENERATED FROM THE LINKED CERVICED SUPABASE PROJECT.
-- Remote version: 20261002020144
-- Remote name: ranked_provider_search
-- Recovered 2026-12-07 from supabase_migrations.schema_migrations.statements: applied live
-- (via the MCP/CLI) but never saved to the repo. Do not edit; create a new migration for changes.
-- Ranked, fuzzy, tag-aware provider search. Additive: enables pg_trgm +
-- unaccent and creates search_providers_ranked. No table/data changes.
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS unaccent WITH SCHEMA extensions;

CREATE OR REPLACE FUNCTION public.search_providers_ranked(
  p_query      text,
  p_category   text   DEFAULT NULL,
  p_location   text   DEFAULT NULL,
  p_synonyms   text[] DEFAULT '{}',
  p_boost_tags text[] DEFAULT '{}',
  p_limit      int    DEFAULT 200
)
RETURNS TABLE (provider_id uuid, rank real)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
  WITH qb AS (
    SELECT
      websearch_to_tsquery('english', unaccent(
        coalesce(nullif(trim(p_query), ''), ' ')
        || CASE WHEN coalesce(array_length(p_synonyms, 1), 0) > 0
                THEN ' OR ' || array_to_string(p_synonyms, ' OR ')
                ELSE '' END
      )) AS tsq,
      CASE WHEN coalesce(array_length(p_boost_tags, 1), 0) > 0
           THEN websearch_to_tsquery('english', unaccent(array_to_string(p_boost_tags, ' OR ')))
           ELSE NULL END AS btsq,
      lower(unaccent(coalesce(p_query, ''))) AS qnorm
  ),
  prov AS (
    SELECT
      p.id,
      p.is_featured,
      p.rating,
      p.location_text,
      ( setweight(to_tsvector('english', unaccent(coalesce(p.display_name, ''))), 'A')
      || setweight(to_tsvector('english', unaccent(coalesce(string_agg(DISTINCT ps.specialty, ' '), ''))), 'A')
      || setweight(to_tsvector('english', unaccent(coalesce(string_agg(DISTINCT s.name, ' '), ''))), 'B')
      || setweight(to_tsvector('english', unaccent(coalesce(string_agg(DISTINCT array_to_string(
             coalesce(s.tags, '{}') || coalesce(s.technique_tags, '{}') || coalesce(s.outcome_tags, '{}')
             || coalesce(s.occasion_tags, '{}') || coalesce(s.trend_names, '{}'), ' '), ' '), ''))), 'B')
      || setweight(to_tsvector('english', unaccent(coalesce(p.about_text, '') || ' '
             || coalesce(string_agg(DISTINCT s.description, ' '), ''))), 'C')
      ) AS doc,
      lower(unaccent(
        coalesce(p.display_name, '') || ' '
        || coalesce(string_agg(DISTINCT ps.specialty, ' '), '') || ' '
        || coalesce(string_agg(DISTINCT s.name, ' '), '') || ' '
        || coalesce(string_agg(DISTINCT array_to_string(
             coalesce(s.tags, '{}') || coalesce(s.technique_tags, '{}') || coalesce(s.outcome_tags, '{}')
             || coalesce(s.occasion_tags, '{}') || coalesce(s.trend_names, '{}'), ' '), ' '), '')
      )) AS terms
    FROM public.providers p
    LEFT JOIN public.services s           ON s.provider_id = p.id AND s.is_active = true
    LEFT JOIN public.provider_specialties ps ON ps.provider_id = p.id
    WHERE p.has_gone_live = true
      AND p.is_active = true
      AND (p_category IS NULL OR p_category = 'ALL'
           OR p.service_category = p_category
           OR p_category = ANY(coalesce(p.service_categories, '{}')))
    GROUP BY p.id
  )
  SELECT
    prov.id AS provider_id,
    ( ts_rank(prov.doc, qb.tsq)
      + 0.4  * word_similarity(qb.qnorm, prov.terms)
      + 0.15 * coalesce(ts_rank(prov.doc, qb.btsq), 0)
    )::real AS rank
  FROM prov, qb
  WHERE (prov.doc @@ qb.tsq OR word_similarity(qb.qnorm, prov.terms) > 0.5)
    AND (p_location IS NULL OR p_location = ''
         OR prov.location_text ILIKE '%' || p_location || '%'
         OR word_similarity(lower(p_location), lower(coalesce(prov.location_text, ''))) > 0.5)
  ORDER BY rank DESC, prov.is_featured DESC NULLS LAST, prov.rating DESC NULLS LAST
  LIMIT greatest(p_limit, 1);
$$;

COMMENT ON FUNCTION public.search_providers_ranked(text, text, text, text[], text[], int)
  IS 'Ranked/fuzzy/tag-aware provider search. Returns provider ids ordered by relevance. v1 computes the search document inline; see migration file header for the materialized-column scale follow-up.';

GRANT EXECUTE ON FUNCTION public.search_providers_ranked(text, text, text, text[], text[], int)
  TO anon, authenticated;
