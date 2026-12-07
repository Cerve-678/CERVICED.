-- Service search leaves a word holding a digit as typed.
--
-- A client typed "24looks", a listing's name. search_rewrite_query took it
-- for a typo, corrected it to "looks" (two edits away) and Search showed
-- nearly every service under "Showing results for looks". Step b already left
-- an all-digit word alone; it now leaves any word with a digit in it alone.
--
-- Redefined from the live function (pg_get_functiondef on 2026-12-07), with
-- only that one condition and its comment changed. The guard stops it
-- replacing a definition someone has changed since.

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.search_rewrite_query(text)'::regprocedure)) <> 'eb4d641b6fc0755345ce522b3a7f8180' THEN
    RAISE EXCEPTION 'search_rewrite_query changed since this migration was written; redefine it from live';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.search_rewrite_query(p_query text)
 RETURNS text[]
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
DECLARE
  toks text[];
  n integer;
  freq jsonb;
  words text[];
  out_words text[] := '{}';
  i integer := 1;
  t text;
  joined text;
  best text;
  k integer;
  split_score integer;
  best_split_score integer;
  split_a text;
  split_b text;
  known text[];
BEGIN
  SELECT coalesce(array_agg(t0), '{}') INTO toks
  FROM (
    SELECT t0
    FROM regexp_split_to_table(public.search_clean_query(p_query), '[^a-z0-9]+') AS t0
    WHERE t0 <> '' AND length(t0) <= 40
    LIMIT 8
  ) first_words;
  n := coalesce(array_length(toks, 1), 0);
  IF n = 0 THEN RETURN toks; END IF;

  -- word -> how many live services use it
  SELECT coalesce(jsonb_object_agg(w, c), '{}'::jsonb), coalesce(array_agg(w), '{}')
  INTO freq, words
  FROM (
    SELECT w, count(*) AS c
    FROM (
      SELECT regexp_split_to_table(lower(unaccent(concat_ws(' ',
               s.name, s.category_name, s.description, s.category_description, p.display_name,
               public.search_category_words(coalesce(s.service_category, p.service_category)),
               array_to_string(
                 coalesce(s.tags, '{}') || coalesce(s.technique_tags, '{}') || coalesce(s.outcome_tags, '{}')
                 || coalesce(s.occasion_tags, '{}') || coalesce(s.trend_names, '{}'), ' ')
             ))), '[^a-z0-9]+') AS w
      FROM public.services s
      JOIN public.providers p ON p.id = s.provider_id
      WHERE p.has_gone_live = true AND p.is_active = true AND s.is_active = true
    ) all_words
    WHERE length(w) BETWEEN 3 AND 40
    GROUP BY w
  ) vocab;

  -- Words this search understands even when no live service uses them yet:
  -- every category, audience and synonym word. Left as typed, never
  -- "corrected" into a different real word ("brow" into "blow", "fade" into
  -- "face"), and offered as correction targets below so "shelac" still
  -- reaches shellac.
  SELECT coalesce(array_agg(DISTINCT kw), '{}') INTO known
  FROM regexp_split_to_table(concat_ws(' ',
         (SELECT string_agg(public.search_category_words(c), ' ')
            FROM unnest(ARRAY['NAILS', 'HAIR', 'LASHES', 'BROWS', 'MUA', 'AESTHETICS']) c),
         public.search_audience_words('men', NULL, NULL),
         public.search_audience_words('kids', NULL, NULL),
         public.search_audience_words('women', NULL, NULL),
         (SELECT string_agg(m.trigger, ' ') FROM public.search_synonym_map() m)
       ), '[^a-z0-9]+') AS kw
  WHERE length(kw) >= 3;

  -- Role words ("braider", "tech") are words a client may type, so they count
  -- as known, but nobody books a "braider": never correct a typo INTO one, or
  -- "brades" would become "braider" instead of braids.
  words := ARRAY(
    SELECT DISTINCT w FROM unnest(words || known) w
    WHERE w <> ALL (ARRAY['tech', 'technician', 'manicurist', 'stylist', 'braider', 'barber',
                          'artist', 'artists', 'practitioner', 'clinic', 'hairdresser', 'hairstylist',
                          'aesthetician', 'aestheticians', 'injector', 'nurse'])
  );

  WHILE i <= n LOOP
    t := toks[i];

    -- a. two words that are one word in the catalogue ("pony tail")
    IF i < n THEN
      joined := t || toks[i + 1];
      IF length(joined) >= 5 AND freq ? joined THEN
        out_words := out_words || joined;
        i := i + 2;
        CONTINUE;
      END IF;
    END IF;

    -- b. short, holding a digit, a real word, or the start of one: leave it
    -- alone. A word with a digit in it is a name or a handle ("24looks"),
    -- a size ("2ml") or a number, never a treatment: one slip away from
    -- "looks", it was searched as "looks" and matched every service.
    IF length(t) < 4 OR t ~ '[0-9]' OR freq ? t OR t = ANY(known)
       OR EXISTS (SELECT 1 FROM unnest(words) w WHERE w LIKE t || '%') THEN
      out_words := out_words || t;
      i := i + 1;
      CONTINUE;
    END IF;

    -- c. two real words run together ("blowdry", "nailart")
    best_split_score := 0;
    FOR k IN 3..(length(t) - 3) LOOP
      IF freq ? left(t, k) AND freq ? substr(t, k + 1) THEN
        split_score := (freq ->> left(t, k))::integer + (freq ->> substr(t, k + 1))::integer;
        IF split_score > best_split_score THEN
          best_split_score := split_score;
          split_a := left(t, k);
          split_b := substr(t, k + 1);
        END IF;
      END IF;
    END LOOP;
    IF best_split_score > 0 THEN
      out_words := out_words || split_a || split_b;
      i := i + 1;
      CONTINUE;
    END IF;

    -- d. the nearest real word. Fewest edits, then same first letter (people
    -- rarely mistype the first letter), then the commoner word, then
    -- alphabetical so the answer is stable.
    SELECT w INTO best
    FROM (
      SELECT w, public.search_edit_distance(t, w) AS d
      FROM unnest(words) w
      WHERE length(w) >= 4 AND abs(length(w) - length(t)) <= 2
    ) c
    WHERE d <= CASE
                 WHEN length(t) >= 6 THEN 2
                 WHEN length(t) = 5 AND left(w, 3) = left(t, 3) THEN 2
                 ELSE 1
               END
      -- Short words are too close to each other to also allow a wrong first
      -- letter: "brows" must not become "grows".
      AND (length(t) >= 6 OR left(w, 1) = left(t, 1))
    ORDER BY d, (left(w, 1) <> left(t, 1)), coalesce((freq ->> w)::integer, 0) DESC, w
    LIMIT 1;

    -- e. the word still being typed: a misspelt start of a real word
    IF best IS NULL AND i = n AND length(t) >= 5 THEN
      SELECT w INTO best
      FROM unnest(words) w
      WHERE length(w) > length(t)
        AND left(w, 1) = left(t, 1)
        AND public.search_edit_distance(t, left(w, length(t))) <= 1
      ORDER BY public.search_edit_distance(t, left(w, length(t))), coalesce((freq ->> w)::integer, 0) DESC, w
      LIMIT 1;
    END IF;

    out_words := out_words || coalesce(best, t);
    best := NULL;
    i := i + 1;
  END LOOP;

  RETURN out_words;
END;
$function$;

COMMIT;
