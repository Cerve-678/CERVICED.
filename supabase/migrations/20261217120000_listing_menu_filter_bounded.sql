-- ============================================================
-- listing_ids_matching_menu: bound what a caller can ask
--
-- The function (20261217110000) tests every phrase against every service, so
-- an anonymous caller sending thousands of phrases or very long words could
-- keep the database busy until the statement timeout. Search's Speciality
-- chips send a handful of short phrases; this keeps at most the first 20
-- phrases, the first 6 words of each and 40 letters of each word, and
-- matches exactly as before otherwise. The app trims the same way
-- (listingMenuPhrases).
--
-- Redefined from the live body behind an md5 guard.
-- ============================================================

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.listing_ids_matching_menu(jsonb,numeric,numeric)'::regprocedure))
     <> '242b8920258af7184ec9f20ebb359e9c' THEN
    RAISE EXCEPTION 'listing_ids_matching_menu changed live since 20261217110000; redefine from the live body';
  END IF;
END
$$;

CREATE OR REPLACE FUNCTION public.listing_ids_matching_menu(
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
      array_agg(left(regexp_replace(lower(w.word), '[^a-z0-9]', '', 'g'), 40))
        FILTER (WHERE regexp_replace(lower(w.word), '[^a-z0-9]', '', 'g') <> '') AS words
    FROM jsonb_array_elements(CASE WHEN jsonb_typeof(p_phrases) = 'array' THEN p_phrases ELSE '[]'::jsonb END)
         WITH ORDINALITY AS ph(value, ord)
    CROSS JOIN LATERAL jsonb_array_elements_text(CASE WHEN jsonb_typeof(ph.value) = 'array' THEN ph.value ELSE '[]'::jsonb END)
         WITH ORDINALITY AS w(word, n)
    WHERE ph.ord <= 20 AND w.n <= 6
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
