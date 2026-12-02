-- 20261202110000_service_audiences_and_more_types.sql
--
-- Two changes to the provider's add-service sheet.
--
-- 1. "Who's it for?" takes several answers. services.audience held one of
--    women / men / kids / everyone, so a service for women and kids had to
--    pick one. services.audiences holds the list: any mix of women, men and
--    kids, or everyone on its own. The old column stays, kept in step by a
--    trigger, because app builds already on phones read and write it:
--      - a write to audiences sets audience to its first value (everyone,
--        then women, men, kids), so an older build still shows a choice;
--      - a write to audience alone (an older build) sets audiences to that
--        one value.
--    replace_provider_services stores the list when the payload carries one
--    and otherwise behaves as before. Search reads the list:
--    search_audience_words now matches each audience as a word, so it can be
--    handed the list joined with spaces, and search_services_ranked does that.
--
-- 2. Eight more Service Type choices, offered for every kind of service:
--    signature, bespoke, corrective, transformation, preventative,
--    relaxation, beginner_friendly, advanced. Widens
--    services_service_type_check only; every saved row still passes.
--    THIS LIST IS MIRRORED IN src/constants/serviceTypes.ts
--    (SERVICE_TYPE_KEYS); src/tests/serviceTypes.test.ts parses the ARRAY
--    below and fails if the two disagree.
--
-- The three functions are redefined from their live definitions
-- (pg_get_functiondef, 2026-12-02), each guarded by an md5 that refuses to
-- run if live has changed since.

BEGIN;

DO $$
DECLARE
  v_def text;
BEGIN
  IF md5(pg_get_functiondef('public.replace_provider_services(uuid,jsonb)'::regprocedure)) <> '398ce5f2aea558f4bb5c684942cc2412' THEN
    RAISE EXCEPTION 'replace_provider_services changed since this was written';
  END IF;
  IF md5(pg_get_functiondef('public.search_audience_words(text,text,text)'::regprocedure)) <> '4bc5571402f80089a20bcd052ef5ffe7' THEN
    RAISE EXCEPTION 'search_audience_words changed since this was written';
  END IF;
  IF md5(pg_get_functiondef('public.search_services_ranked(text,text,text[],integer,numeric)'::regprocedure)) <> '8453d49abc665393ca1fd2a0956ee4c6' THEN
    RAISE EXCEPTION 'search_services_ranked changed since this was written';
  END IF;
  SELECT pg_get_constraintdef(oid) INTO v_def
    FROM pg_constraint
   WHERE conrelid = 'public.services'::regclass
     AND conname = 'services_service_type_check';
  IF v_def IS DISTINCT FROM
     'CHECK ((service_type = ANY (ARRAY[''treatment''::text, ''enhancement''::text, ''maintenance''::text, ''restorative''::text, ''consultation''::text, ''full_set''::text, ''infill''::text, ''removal''::text, ''repair''::text, ''express''::text, ''touch_up''::text, ''top_up''::text, ''patch_test''::text, ''install''::text, ''trial''::text, ''occasion''::text, ''lesson''::text, ''review''::text, ''course''::text])))'
  THEN
    RAISE EXCEPTION 'services_service_type_check changed since this was written: %', v_def;
  END IF;
END $$;

-- ── 1. Who it's for, as a list ──────────────────────────────────────────

ALTER TABLE public.services
  ADD COLUMN audiences text[];

ALTER TABLE public.services
  ADD CONSTRAINT services_audiences_check
  CHECK (
    audiences IS NULL
    OR (
      cardinality(audiences) > 0
      AND audiences <@ ARRAY['women', 'men', 'kids', 'everyone']::text[]
      AND (NOT ('everyone' = ANY (audiences)) OR cardinality(audiences) = 1)
    )
  );

UPDATE public.services
   SET audiences = ARRAY[audience]
 WHERE audience IS NOT NULL;

CREATE OR REPLACE FUNCTION public.services_sync_audiences()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $fn$
BEGIN
  IF NEW.audiences IS NOT NULL AND cardinality(NEW.audiences) = 0 THEN
    NEW.audiences := NULL;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.audiences IS NULL AND NEW.audience IS NOT NULL THEN
    NEW.audiences := ARRAY[NEW.audience];
  ELSIF TG_OP = 'INSERT' OR NEW.audiences IS DISTINCT FROM OLD.audiences THEN
    NEW.audience := CASE
      WHEN NEW.audiences IS NULL THEN NULL
      WHEN 'everyone' = ANY (NEW.audiences) THEN 'everyone'
      WHEN 'women' = ANY (NEW.audiences) THEN 'women'
      WHEN 'men' = ANY (NEW.audiences) THEN 'men'
      WHEN 'kids' = ANY (NEW.audiences) THEN 'kids'
    END;
  ELSIF NEW.audience IS DISTINCT FROM OLD.audience THEN
    NEW.audiences := CASE WHEN NEW.audience IS NULL THEN NULL ELSE ARRAY[NEW.audience] END;
  END IF;
  RETURN NEW;
END;
$fn$;

CREATE TRIGGER services_sync_audiences
  BEFORE INSERT OR UPDATE OF audience, audiences ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.services_sync_audiences();

CREATE OR REPLACE FUNCTION public.replace_provider_services(p_provider_id uuid, p_services jsonb)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid              uuid := auth.uid();
  v_owner            uuid;
  v_svc              jsonb;
  v_service_id       uuid;
  v_incoming_id      uuid;
  v_img              jsonb;
  v_addon            jsonb;
  v_addon_id         uuid;
  v_count            int := 0;
  v_kept_service_ids uuid[] := '{}';
  v_pa_id            uuid;
  v_ticked           uuid[];
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;

  SELECT user_id INTO v_owner FROM public.providers WHERE id = p_provider_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'provider not found'; END IF;
  IF v_owner <> v_uid THEN RAISE EXCEPTION 'not your provider'; END IF;

  FOR v_svc IN SELECT * FROM jsonb_array_elements(COALESCE(p_services, '[]'::jsonb))
  LOOP
    v_incoming_id := NULLIF(v_svc->>'id', '')::uuid;

    IF v_incoming_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.services WHERE id = v_incoming_id AND provider_id = p_provider_id
    ) THEN
      UPDATE public.services SET
        category_name         = v_svc->>'category_name',
        service_category      = v_svc->>'service_category',
        category_description  = v_svc->>'category_description',
        name                  = v_svc->>'name',
        description           = v_svc->>'description',
        price                 = (v_svc->>'price')::numeric,
        duration_minutes      = (v_svc->>'duration_minutes')::int,
        buffer_before_mins    = NULLIF(v_svc->>'buffer_before_mins','')::int,
        buffer_after_mins     = NULLIF(v_svc->>'buffer_after_mins','')::int,
        is_active             = COALESCE((v_svc->>'is_active')::boolean, true),
        sort_order            = COALESCE((v_svc->>'sort_order')::int, v_count),
        tags                  = CASE WHEN jsonb_typeof(v_svc->'tags')          = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'tags')) END,
        technique_tags        = CASE WHEN jsonb_typeof(v_svc->'technique_tags') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'technique_tags')) END,
        outcome_tags          = CASE WHEN jsonb_typeof(v_svc->'outcome_tags')   = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'outcome_tags')) END,
        occasion_tags         = CASE WHEN jsonb_typeof(v_svc->'occasion_tags')  = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'occasion_tags')) END,
        trend_names           = CASE WHEN jsonb_typeof(v_svc->'trend_names')    = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'trend_names')) END,
        is_pregnancy_safe     = COALESCE((v_svc->>'is_pregnancy_safe')::boolean, true),
        patch_test_required   = COALESCE((v_svc->>'patch_test_required')::boolean, false),
        min_age               = NULLIF(v_svc->>'min_age','')::int,
        contraindications     = CASE WHEN jsonb_typeof(v_svc->'contraindications') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'contraindications')) END,
        aftercare_notes       = v_svc->>'aftercare_notes',
        service_type          = v_svc->>'service_type',
        hair_types_suitable   = CASE WHEN jsonb_typeof(v_svc->'hair_types_suitable') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'hair_types_suitable')) END,
        skin_tones_suitable   = CASE WHEN v_svc ? 'skin_tones_suitable' THEN
          CASE WHEN jsonb_typeof(v_svc->'skin_tones_suitable') = 'array'
            THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'skin_tones_suitable')) END
          ELSE skin_tones_suitable END,
        -- A payload from an app build that knows the list sends 'audiences'
        -- and leaves audience for the sync trigger to set. An older build
        -- sends only 'audience': the list is left alone unless that changed.
        audiences             = CASE WHEN v_svc ? 'audiences' THEN CASE WHEN jsonb_typeof(v_svc->'audiences') = 'array' AND jsonb_array_length(v_svc->'audiences') > 0 THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'audiences')) END ELSE audiences END,
        audience              = CASE WHEN v_svc ? 'audiences' THEN audience ELSE v_svc->>'audience' END
      WHERE id = v_incoming_id;
      v_service_id := v_incoming_id;
    ELSE
      INSERT INTO public.services (
        provider_id, category_name, service_category, category_description, name, description, price, duration_minutes,
        buffer_before_mins, buffer_after_mins, is_active, sort_order,
        tags, technique_tags, outcome_tags, occasion_tags, trend_names,
        is_pregnancy_safe, patch_test_required, min_age, contraindications,
        aftercare_notes, service_type, hair_types_suitable, skin_tones_suitable, audience, audiences
      ) VALUES (
        p_provider_id,
        v_svc->>'category_name',
        v_svc->>'service_category',
        v_svc->>'category_description',
        v_svc->>'name',
        v_svc->>'description',
        (v_svc->>'price')::numeric,
        (v_svc->>'duration_minutes')::int,
        NULLIF(v_svc->>'buffer_before_mins','')::int,
        NULLIF(v_svc->>'buffer_after_mins','')::int,
        COALESCE((v_svc->>'is_active')::boolean, true),
        COALESCE((v_svc->>'sort_order')::int, v_count),
        CASE WHEN jsonb_typeof(v_svc->'tags')          = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'tags')) END,
        CASE WHEN jsonb_typeof(v_svc->'technique_tags') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'technique_tags')) END,
        CASE WHEN jsonb_typeof(v_svc->'outcome_tags')   = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'outcome_tags')) END,
        CASE WHEN jsonb_typeof(v_svc->'occasion_tags')  = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'occasion_tags')) END,
        CASE WHEN jsonb_typeof(v_svc->'trend_names')    = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'trend_names')) END,
        COALESCE((v_svc->>'is_pregnancy_safe')::boolean, true),
        COALESCE((v_svc->>'patch_test_required')::boolean, false),
        NULLIF(v_svc->>'min_age','')::int,
        CASE WHEN jsonb_typeof(v_svc->'contraindications') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'contraindications')) END,
        v_svc->>'aftercare_notes',
        v_svc->>'service_type',
        CASE WHEN jsonb_typeof(v_svc->'hair_types_suitable') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'hair_types_suitable')) END,
        CASE WHEN jsonb_typeof(v_svc->'skin_tones_suitable') = 'array'
          THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'skin_tones_suitable')) END,
        v_svc->>'audience',
        CASE WHEN jsonb_typeof(v_svc->'audiences') = 'array' AND jsonb_array_length(v_svc->'audiences') > 0 THEN ARRAY(SELECT jsonb_array_elements_text(v_svc->'audiences')) END
      )
      RETURNING id INTO v_service_id;
    END IF;

    v_kept_service_ids := v_kept_service_ids || v_service_id;

    DELETE FROM public.service_images WHERE service_id = v_service_id;
    FOR v_img IN SELECT * FROM jsonb_array_elements(COALESCE(v_svc->'images', '[]'::jsonb))
    LOOP
      INSERT INTO public.service_images (service_id, url, sort_order, aspect_ratio, fit)
      VALUES (
        v_service_id,
        v_img->>'url',
        COALESCE((v_img->>'sort_order')::int, 0),
        NULLIF(v_img->>'aspect_ratio','')::numeric,
        COALESCE(NULLIF(v_img->>'fit',''), 'cover')
      );
    END LOOP;

    -- Universal add-ons (20261105223541): add-ons belong to the provider now
    -- (provider_add_ons), and this service's rows in service_add_ons are
    -- derived from those by sync_provider_add_on_links() below. The current
    -- app saves add-ons with replace_provider_add_ons() and sends no
    -- 'add_ons' key here, so nothing happens for it.
    --
    -- An older app build still sends this service's own add-on list. Read it
    -- as "these are ticked on this service": a row it already knew keeps its
    -- shared add-on, a name it typed fresh reuses a shared add-on with the
    -- same name and price or creates one, and anything left out is unticked
    -- for this service only. Name/price edits from an old build are not
    -- applied, because the price is shared with other services now. An old
    -- build never saw paused add-ons, so saving from one unticks them here.
    IF v_svc ? 'add_ons' THEN
      v_ticked := '{}';
      FOR v_addon IN SELECT * FROM jsonb_array_elements(COALESCE(v_svc->'add_ons', '[]'::jsonb))
      LOOP
        v_addon_id := NULLIF(v_addon->>'id', '')::uuid;
        v_pa_id := NULL;
        IF v_addon_id IS NOT NULL THEN
          SELECT sa.provider_add_on_id INTO v_pa_id
            FROM public.service_add_ons sa
           WHERE sa.id = v_addon_id AND sa.service_id = v_service_id;
        END IF;
        IF v_pa_id IS NULL THEN
          SELECT pa.id INTO v_pa_id
            FROM public.provider_add_ons pa
           WHERE pa.provider_id = p_provider_id
             AND lower(btrim(pa.name)) = lower(btrim(v_addon->>'name'))
             AND pa.price = (v_addon->>'price')::numeric
           ORDER BY pa.created_at
           LIMIT 1;
        END IF;
        IF v_pa_id IS NULL THEN
          INSERT INTO public.provider_add_ons (provider_id, name, price, applies_to, included_service_ids, sort_order)
          VALUES (
            p_provider_id, btrim(v_addon->>'name'), (v_addon->>'price')::numeric, 'services', ARRAY[v_service_id],
            (SELECT COALESCE(max(x.sort_order) + 1, 0) FROM public.provider_add_ons x WHERE x.provider_id = p_provider_id)
          )
          RETURNING id INTO v_pa_id;
        END IF;
        v_ticked := v_ticked || v_pa_id;
      END LOOP;

      UPDATE public.provider_add_ons pa SET
        included_service_ids = CASE
          WHEN pa.id = ANY(v_ticked) THEN
            CASE WHEN v_service_id = ANY(pa.included_service_ids) THEN pa.included_service_ids
                 ELSE pa.included_service_ids || v_service_id END
          ELSE array_remove(pa.included_service_ids, v_service_id) END,
        excluded_service_ids = CASE
          WHEN pa.id = ANY(v_ticked) THEN array_remove(pa.excluded_service_ids, v_service_id)
          WHEN (pa.applies_to = 'all'
                OR (pa.applies_to = 'categories' AND (v_svc->>'category_name') = ANY(pa.category_names)))
               AND NOT (v_service_id = ANY(pa.excluded_service_ids))
            THEN pa.excluded_service_ids || v_service_id
          ELSE pa.excluded_service_ids END,
        updated_at = now()
      WHERE pa.provider_id = p_provider_id;
    END IF;

    v_count := v_count + 1;
  END LOOP;

  DELETE FROM public.services
   WHERE provider_id = p_provider_id
     AND NOT (id = ANY(v_kept_service_ids));

  -- New services pick up every add-on whose rule covers them, and links
  -- to deleted services are already gone (ON DELETE CASCADE).
  PERFORM public.sync_provider_add_on_links(p_provider_id);

  RETURN v_count;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.search_audience_words(p_audience text, p_heading text, p_name text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  -- 58 of 60 live services had no audience set on 2026-10-25, so the name
  -- and menu heading count too: "Men's Hair", "Male facial", "Kids braids".
  -- p_audience can hold several, space-separated: services.audiences joined.
  SELECT concat_ws(' ',
    CASE WHEN lower(coalesce(p_audience, '')) ~ '\mmen\M'
           OR lower(concat_ws(' ', p_heading, p_name)) ~ '\m(men|mens|men''s|male|gents|gentlemen|barber|beard)\M'
         THEN 'men mens male man guys gents gentlemen' END,
    CASE WHEN lower(coalesce(p_audience, '')) ~ '\mkids\M'
           OR lower(concat_ws(' ', p_heading, p_name)) ~ '\m(kids|kid|children|child|childrens|girls|boys|teen|teens)\M'
         THEN 'kids kid children child girls boys teen teens' END,
    CASE WHEN lower(coalesce(p_audience, '')) ~ '\mwomen\M'
         THEN 'women womens ladies female' END
  );
$function$
;

CREATE OR REPLACE FUNCTION public.search_services_ranked(p_query text, p_category text DEFAULT NULL::text, p_locations text[] DEFAULT '{}'::text[], p_limit integer DEFAULT 60, p_max_price numeric DEFAULT NULL::numeric)
 RETURNS TABLE(service_id uuid, provider_id uuid, provider_slug text, provider_name text, provider_logo_url text, provider_location text, booking_mode text, service_name text, service_description text, menu_heading text, service_category text, price numeric, price_max numeric, duration_minutes integer, rank real, corrected_query text)
 LANGUAGE sql
 STABLE
 SET search_path TO 'public', 'extensions', 'pg_temp'
AS $function$
  WITH rewritten AS (
    SELECT public.search_rewrite_query(p_query) AS w
  ),
  original AS (
    SELECT coalesce(array_agg(t), '{}') AS w
    FROM (
      SELECT t
      FROM regexp_split_to_table(public.search_clean_query(p_query), '[^a-z0-9]+') AS t
      WHERE t <> '' AND length(t) <= 40
      LIMIT 8
    ) x
  ),
  qwords AS (
    -- Stopwords ("the", "for") come back as an empty query and are dropped, so
    -- they don't count against how much of the query a service matched.
    SELECT word, q_stem,
           -- 'simple' keeps the typed letters: "acry" stems to "acri", which
           -- starts nothing; unstemmed "acry" starts "acryl".
           CASE WHEN length(word) >= 3 THEN to_tsquery('simple', word || ':*') END AS q_prefix,
           CASE WHEN length(word) >= 5 THEN word END AS inner_word
    FROM (
      SELECT DISTINCT word, to_tsquery('english', word) AS q_stem
      FROM unnest((SELECT w FROM rewritten)) AS word
      WHERE length(word) >= 2
    ) x
    WHERE numnode(q_stem) > 0
  ),
  nwords AS (SELECT count(*)::real AS n FROM qwords),
  phrase AS (
    SELECT CASE WHEN (SELECT n FROM nwords) >= 2
                THEN phraseto_tsquery('english', array_to_string((SELECT w FROM rewritten), ' '))
           END AS q
  ),
  syn AS (
    SELECT DISTINCT phraseto_tsquery('english', e) AS q
    FROM public.search_synonym_map() m
    CROSS JOIN LATERAL unnest(m.expansions) AS e
    WHERE ' ' || array_to_string((SELECT w FROM rewritten), ' ') || ' ' LIKE '% ' || m.trigger || ' %'
  ),
  named_audience AS (
    -- Who the query says it's for ("male", "mens", "kids").
    SELECT a AS audience
    FROM unnest(ARRAY['men', 'kids', 'women']) AS a
    WHERE EXISTS (
      SELECT 1 FROM qwords qw
      WHERE to_tsvector('english', public.search_audience_words(a, NULL, NULL)) @@ qw.q_stem
    )
  ),
  named_specific AS (
    -- Categories the query names outright ("eyelash", "makeup", "nails"),
    -- not counting role words several categories share.
    SELECT c AS category
    FROM unnest(ARRAY['NAILS', 'HAIR', 'LASHES', 'BROWS', 'MUA', 'AESTHETICS']) AS c
    WHERE EXISTS (
      SELECT 1 FROM qwords qw
      WHERE qw.word <> ALL (ARRAY['tech', 'technician', 'artist', 'artists', 'practitioner', 'clinic'])
        AND to_tsvector('english', public.search_category_words(c)) @@ qw.q_stem
    )
  ),
  named AS (
    -- A shared role word only names its categories when nothing more specific
    -- does: "lash tech" is lashes, a bare "tech" is still nails.
    SELECT category FROM named_specific
    UNION ALL
    SELECT c
    FROM unnest(ARRAY['NAILS', 'HAIR', 'LASHES', 'BROWS', 'MUA', 'AESTHETICS']) AS c
    WHERE NOT EXISTS (SELECT 1 FROM named_specific)
      AND EXISTS (
        SELECT 1 FROM qwords qw
        WHERE to_tsvector('english', public.search_category_words(c)) @@ qw.q_stem
      )
  ),
  compact AS (
    -- The query with its spaces taken out, for a provider name typed apart
    -- ("face by jen" for FacebyJen). Only the words as typed: a "correction"
    -- of a name is never what the client meant.
    SELECT array_to_string((SELECT w FROM original), '') AS c
  ),
  live AS (
    SELECT
      s.id, s.provider_id, s.name, s.description, s.category_name,
      coalesce(s.service_category, p.service_category) AS category,
      s.price, s.price_max, s.duration_minutes, s.sort_order,
      p.slug, p.display_name, p.logo_url, p.location_text, p.booking_mode, p.is_featured, p.rating,
      lower(unaccent(coalesce(s.name, ''))) AS name_t,
      lower(unaccent(concat_ws(' ', s.category_name, array_to_string(
        coalesce(s.tags, '{}') || coalesce(s.technique_tags, '{}') || coalesce(s.outcome_tags, '{}')
        || coalesce(s.occasion_tags, '{}') || coalesce(s.trend_names, '{}'), ' ')))) AS tag_t,
      lower(unaccent(concat_ws(' ', s.description, s.category_description))) AS desc_t,
      public.search_category_words(coalesce(s.service_category, p.service_category)) || ' '
        || public.search_audience_words(array_to_string(s.audiences, ' '), s.category_name, s.name) AS cat_t,
      public.search_audience_words(array_to_string(s.audiences, ' '), s.category_name, s.name) AS audience_t,
      lower(unaccent(coalesce(p.display_name, ''))) AS prov_t
    FROM public.services s
    JOIN public.providers p ON p.id = s.provider_id
    WHERE p.has_gone_live = true
      AND p.is_active = true
      AND s.is_active = true
      AND (p_category IS NULL OR p_category = 'ALL'
           OR coalesce(s.service_category, p.service_category) = p_category)
      AND (p_max_price IS NULL OR s.price IS NULL OR s.price <= p_max_price)
      AND (coalesce(array_length(p_locations, 1), 0) = 0
           OR p.location_text ILIKE ANY (
             SELECT '%' || l || '%' FROM unnest(p_locations[1:5]) AS l WHERE l <> ''
           ))
  ),
  vec AS (
    SELECT live.*,
           to_tsvector('english', name_t) AS name_v,
           to_tsvector('english', tag_t)  AS tag_v,
           to_tsvector('english', cat_t)  AS cat_v,
           to_tsvector('english', desc_t) AS desc_v,
           to_tsvector('english', prov_t) AS prov_v
    FROM live
  ),
  per_word AS (
    -- Each query word's best field in each service.
    SELECT v.id,
           max(CASE
             WHEN v.name_v @@ qw.q_stem OR v.name_v @@ qw.q_prefix
                  OR position(qw.inner_word IN v.name_t) > 0 THEN 1.0
             WHEN v.tag_v @@ qw.q_stem OR v.tag_v @@ qw.q_prefix
                  OR position(qw.inner_word IN v.tag_t) > 0 THEN 0.75
             WHEN v.cat_v @@ qw.q_stem OR v.cat_v @@ qw.q_prefix THEN 0.6
             WHEN v.desc_v @@ qw.q_stem OR v.desc_v @@ qw.q_prefix
                  OR position(qw.inner_word IN v.desc_t) > 0 THEN 0.5
             WHEN v.prov_v @@ qw.q_stem OR v.prov_v @@ qw.q_prefix THEN 0.35
             ELSE 0 END) AS level,
           qw.word
    FROM vec v CROSS JOIN qwords qw
    GROUP BY v.id, qw.word
  ),
  scored AS (
    SELECT
      v.*,
      coalesce((SELECT sum(pw.level) FROM per_word pw WHERE pw.id = v.id), 0) AS word_score,
      coalesce((SELECT count(*) FROM per_word pw WHERE pw.id = v.id AND pw.level > 0), 0) AS matched,
      (SELECT coalesce(max(
                CASE WHEN v.name_v @@ sy.q THEN 0.9
                     WHEN v.tag_v  @@ sy.q THEN 0.7
                     WHEN v.desc_v @@ sy.q THEN 0.45
                     ELSE 0 END), 0)
       FROM syn sy) AS syn_score,
      CASE WHEN (SELECT q FROM phrase) IS NOT NULL
                AND (v.name_v @@ (SELECT q FROM phrase) OR v.tag_v @@ (SELECT q FROM phrase)
                     OR v.desc_v @@ (SELECT q FROM phrase))
           THEN 0.1 ELSE 0 END AS phrase_bonus,
      CASE WHEN EXISTS (SELECT 1 FROM named) AND v.category NOT IN (SELECT category FROM named)
           THEN 0.5 ELSE 1 END
      * CASE WHEN EXISTS (SELECT 1 FROM named_audience)
                  AND NOT EXISTS (
                    SELECT 1 FROM named_audience na
                    WHERE to_tsvector('english', v.audience_t)
                          @@ to_tsquery('english', na.audience))
             THEN 0.5 ELSE 1 END AS category_factor,
      word_similarity(array_to_string((SELECT w FROM rewritten), ' '), v.name_t || ' ' || v.tag_t) AS looks_like,
      (length((SELECT c FROM compact)) >= 5
       AND position((SELECT c FROM compact) IN replace(v.prov_t, ' ', '')) > 0) AS names_provider
    FROM vec v
  ),
  matched_scores AS (
    SELECT
      sc.*,
      CASE WHEN (nw.n > 0 AND sc.matched * 2 >= nw.n AND sc.word_score > 0) OR sc.syn_score > 0
           THEN (greatest(CASE WHEN nw.n > 0 THEN sc.word_score / nw.n ELSE 0 END, sc.syn_score)
                 + sc.phrase_bonus) * sc.category_factor
           -- Nothing matched properly: fall back to names that LOOK like the
           -- query, scored low so they never outrank a real match.
           WHEN sc.looks_like >= 0.6 AND length(array_to_string((SELECT w FROM rewritten), ' ')) >= 5
           THEN 0.3 * sc.looks_like
      END AS base_score,
      (nw.n > 0 AND sc.matched * 2 >= nw.n AND sc.word_score > 0) OR sc.syn_score > 0 AS base_strict
    FROM scored sc, nwords nw
  ),
  candidates AS (
    -- Naming the provider is as strong as naming the service.
    SELECT
      ms.*,
      CASE WHEN ms.names_provider THEN greatest(coalesce(ms.base_score, 0), 0.95)
           ELSE ms.base_score END AS score,
      ms.base_strict OR ms.names_provider AS strict
    FROM matched_scores ms
  ),
  ranked AS (
    SELECT c.*,
           row_number() OVER (PARTITION BY c.provider_id ORDER BY c.score DESC, c.sort_order NULLS LAST) AS per_provider,
           bool_or(c.strict) OVER () AS any_strict,
           max(c.score) OVER () AS best
    FROM candidates c
    WHERE c.score IS NOT NULL
  )
  SELECT
    r.id, r.provider_id, r.slug, r.display_name, r.logo_url, r.location_text, r.booking_mode,
    r.name, r.description, r.category_name, r.category,
    r.price, r.price_max, r.duration_minutes,
    r.score::real,
    CASE WHEN (SELECT w FROM rewritten) IS DISTINCT FROM (SELECT w FROM original)
         THEN array_to_string((SELECT w FROM rewritten), ' ') END
  FROM ranked r
  WHERE r.per_provider <= 3
    -- the fallback only when nothing matched properly
    AND (r.strict OR NOT r.any_strict)
    -- A weak side-match ("volume" in a lip filler's description, for
    -- "volume lashes") shouldn't sit in the list beside real answers.
    AND r.score >= 0.4 * r.best
  ORDER BY r.score DESC, r.is_featured DESC NULLS LAST, r.rating DESC NULLS LAST, r.sort_order NULLS LAST
  LIMIT least(greatest(p_limit, 1), 200);
$function$
;

-- ── 2. More Service Type choices ────────────────────────────────────────

ALTER TABLE public.services DROP CONSTRAINT services_service_type_check;

ALTER TABLE public.services ADD CONSTRAINT services_service_type_check
  CHECK (service_type = ANY (ARRAY[
    'treatment', 'enhancement', 'maintenance', 'restorative', 'consultation',
    'full_set', 'infill', 'removal', 'repair', 'express',
    'touch_up', 'top_up', 'patch_test', 'install', 'trial',
    'occasion', 'lesson', 'review', 'course',
    'signature', 'bespoke', 'corrective', 'transformation',
    'preventative', 'relaxation', 'beginner_friendly', 'advanced'
  ]::text[]));

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261202110000', 'service_audiences_and_more_types')
ON CONFLICT (version) DO NOTHING;

COMMIT;
