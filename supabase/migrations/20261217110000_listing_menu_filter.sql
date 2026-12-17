-- ============================================================
-- Search's Speciality and Price filters for directory listings
--
-- listing_ids_matching_menu(phrases, price_min, price_max) returns the ids of
-- live directory listings with ONE service on their menu (listing_services)
-- that matches both:
--   - phrases: what the chosen Speciality chips mean, worked out in the app
--     (src/features/providers/directoryListings.ts, listingMenuPhrases): a
--     list of phrases, each a list of lowercased words. A service matches a
--     phrase when every word starts a word in its name or section ("braid"
--     finds "Knotless Braids"), or when the phrase's letters run together
--     inside the name ("blowout" in "Blow Out"). Any phrase is enough.
--     NULL or [] = no speciality asked.
--   - price_min/price_max: the Price band. The service's own price must sit
--     inside it; free services (consultations, patch tests) never count.
--     NULL = no band asked.
-- One service has to satisfy both, the same rule bookable providers follow
-- (src/utils/serviceFilterMatch.ts): "braids" + "<£30" means cheap braids,
-- not a cheap anything.
--
-- Returns one array rather than a set of rows, so PostgREST's row cap can't
-- cut the answer short. SECURITY INVOKER: the caller's RLS on
-- listing_services (live, unclaimed listings only) still applies.
-- ============================================================

CREATE FUNCTION public.listing_ids_matching_menu(
  p_phrases jsonb DEFAULT NULL,
  p_price_min numeric DEFAULT NULL,
  p_price_max numeric DEFAULT NULL
)
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, pg_temp
AS $$
  WITH phrases AS (
    SELECT
      ph.ord,
      array_agg(regexp_replace(lower(w.word), '[^a-z0-9]', '', 'g')) FILTER (WHERE regexp_replace(lower(w.word), '[^a-z0-9]', '', 'g') <> '') AS words
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_phrases) = 'array' THEN p_phrases ELSE '[]'::jsonb END)
         WITH ORDINALITY AS ph(value, ord)
    CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(ph.value) = 'array' THEN ph.value ELSE '[]'::jsonb END) AS w(word)
    GROUP BY ph.ord
  ),
  usable AS (
    SELECT words, array_to_string(words, '') AS flat FROM phrases WHERE cardinality(words) > 0
  )
  SELECT COALESCE(array_agg(DISTINCT s.provider_id), '{}')
  FROM public.listing_services s
  WHERE (p_price_min IS NULL OR (s.price > 0 AND s.price >= p_price_min AND s.price <= COALESCE(p_price_max, s.price)))
    AND (
      NOT EXISTS (SELECT 1 FROM usable)
      OR EXISTS (
        SELECT 1 FROM usable u
        WHERE regexp_replace(lower(s.name), '[^a-z0-9]', '', 'g') LIKE '%' || u.flat || '%'
           OR NOT EXISTS (
             SELECT 1 FROM unnest(u.words) AS t(word)
             WHERE lower(s.name || ' ' || COALESCE(s.section, '')) !~ ('\m' || t.word)
           )
      )
    );
$$;

REVOKE ALL ON FUNCTION public.listing_ids_matching_menu(jsonb, numeric, numeric) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.listing_ids_matching_menu(jsonb, numeric, numeric) TO anon, authenticated;
