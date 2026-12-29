-- 20261229120000_service_audience_they_them.sql
--
-- "Who's it for?" on a service: Everyone is removed and They/them is added
-- (owner, 2026-12-29). The choices are now women, men, they_them and kids,
-- and a provider picks at least one (the app already asks for one).
--
-- Every service saved as Everyone gets all four (owner's call: kids
-- included), 60 services on 2026-12-29. They now show for each group in
-- Search and in Home's Male and Kids rows, which Everyone never did.
--
-- App builds already on phones still offer Everyone. So:
--   - services_sync_audiences turns 'everyone', in either column, into the
--     four, before the check below runs;
--   - the old single `audience` column reads 'everyone' when a service has
--     all four, so an older build still shows the choice it knows;
--   - services_audience_check (the old column) keeps 'everyone' and gains
--     'they_them'.
-- search_audience_words gives a They/them service the words people type for
-- it ("non-binary", "enby", "gender neutral"). "They" and "them" are English
-- stop words, so to_tsvector drops them; they're left out on purpose. Search
-- ranking (search_services_ranked's named_audience) is unchanged.
--
-- Both functions are redefined from their live definitions
-- (pg_get_functiondef, 2026-12-29), each guarded by an md5.

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.services_sync_audiences()'::regprocedure)) <> '075376c6063a03fc20addfa24f6e2b7e' THEN
    RAISE EXCEPTION 'services_sync_audiences changed since this was written';
  END IF;
  IF md5(pg_get_functiondef('public.search_audience_words(text,text,text)'::regprocedure)) <> '74d4adfce8a39fde96b96304967f946b' THEN
    RAISE EXCEPTION 'search_audience_words changed since this was written';
  END IF;
END $$;

ALTER TABLE public.services DROP CONSTRAINT services_audiences_check;
ALTER TABLE public.services DROP CONSTRAINT services_audience_check;

CREATE OR REPLACE FUNCTION public.services_sync_audiences()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_all CONSTANT text[] := ARRAY['women', 'men', 'they_them', 'kids'];
BEGIN
  -- Everyone was removed on 2026-12-29: from an older build it means all four.
  IF NEW.audiences IS NOT NULL AND 'everyone' = ANY (NEW.audiences) THEN
    NEW.audiences := v_all;
  END IF;
  IF NEW.audiences IS NOT NULL AND cardinality(NEW.audiences) = 0 THEN
    NEW.audiences := NULL;
  END IF;

  IF TG_OP = 'INSERT' AND NEW.audiences IS NULL AND NEW.audience IS NOT NULL THEN
    NEW.audiences := CASE WHEN NEW.audience = 'everyone' THEN v_all ELSE ARRAY[NEW.audience] END;
  ELSIF TG_OP = 'INSERT' OR NEW.audiences IS DISTINCT FROM OLD.audiences THEN
    NEW.audience := CASE
      WHEN NEW.audiences IS NULL THEN NULL
      WHEN NEW.audiences @> v_all THEN 'everyone'
      WHEN 'women' = ANY (NEW.audiences) THEN 'women'
      WHEN 'men' = ANY (NEW.audiences) THEN 'men'
      WHEN 'they_them' = ANY (NEW.audiences) THEN 'they_them'
      WHEN 'kids' = ANY (NEW.audiences) THEN 'kids'
    END;
  ELSIF NEW.audience IS DISTINCT FROM OLD.audience THEN
    NEW.audiences := CASE
      WHEN NEW.audience IS NULL THEN NULL
      WHEN NEW.audience = 'everyone' THEN v_all
      ELSE ARRAY[NEW.audience]
    END;
  END IF;
  RETURN NEW;
END;
$function$;

-- The 60 services saved as Everyone. The trigger above turns them into the
-- four and sets the old column to 'everyone'.
UPDATE public.services SET audiences = ARRAY['everyone'] WHERE 'everyone' = ANY (audiences);

ALTER TABLE public.services ADD CONSTRAINT services_audiences_check CHECK (
  audiences IS NULL
  OR (cardinality(audiences) > 0 AND audiences <@ ARRAY['women', 'men', 'they_them', 'kids']::text[])
);
ALTER TABLE public.services ADD CONSTRAINT services_audience_check CHECK (
  audience IS NULL
  OR audience = ANY (ARRAY['women', 'men', 'they_them', 'kids', 'everyone']::text[])
);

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
         THEN 'women womens ladies female' END,
    CASE WHEN lower(coalesce(p_audience, '')) ~ '\mthey_them\M'
           OR lower(concat_ws(' ', p_heading, p_name)) ~ '\m(non-binary|non binary|nonbinary|enby|gender neutral|gender-neutral|genderless)\M'
         THEN 'nonbinary non-binary enby genderneutral gender-neutral genderless' END
  );
$function$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261229120000', 'service_audience_they_them')
ON CONFLICT (version) DO NOTHING;

COMMIT;
