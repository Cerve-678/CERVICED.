-- An add-on's description could be 300 characters, and providers were writing
-- more: the end was dropped as they typed, so clients read a sentence that
-- stopped halfway ("Patch test", "Lash infill" on a live page). The owner
-- asked for 600 on 2026-12-19.
--
-- Only the limit moves. replace_provider_add_ons is the live definition with
-- 300 read as 600 in its one check and that check's message.

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.replace_provider_add_ons(uuid, jsonb)'::regprocedure))
       <> 'cebfea53bae66fcbe3d40e80b97edf16' THEN
    RAISE EXCEPTION 'replace_provider_add_ons changed live since this migration was written';
  END IF;
END $$;

ALTER TABLE public.provider_add_ons
  DROP CONSTRAINT IF EXISTS provider_add_ons_description_check;
ALTER TABLE public.provider_add_ons
  ADD CONSTRAINT provider_add_ons_description_check
  CHECK (description IS NULL OR char_length(description) <= 600);

CREATE OR REPLACE FUNCTION public.replace_provider_add_ons(p_provider_id uuid, p_add_ons jsonb)
 RETURNS TABLE(client_key text, add_on_id uuid)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid      uuid := auth.uid();
  v_owner    uuid;
  v_items    jsonb := COALESCE(p_add_ons, '[]'::jsonb);
  v_item     jsonb;
  v_id       uuid;
  v_kept     uuid[] := '{}';
  v_order    integer := 0;
  v_name     text;
  v_price    numeric;
  v_minutes  integer;
  v_applies  text;
  v_desc     text;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT p.user_id INTO v_owner FROM public.providers p WHERE p.id = p_provider_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'provider not found'; END IF;
  IF v_owner <> v_uid THEN RAISE EXCEPTION 'not your provider'; END IF;

  IF jsonb_typeof(v_items) <> 'array' THEN RAISE EXCEPTION 'Your add-ons could not be read. Please try again.'; END IF;
  IF jsonb_array_length(v_items) > 50 THEN RAISE EXCEPTION 'You can have up to 50 add-ons.'; END IF;

  FOR v_item IN SELECT value FROM jsonb_array_elements(v_items)
  LOOP
    v_name := btrim(COALESCE(v_item->>'name', ''));
    IF v_name = '' THEN RAISE EXCEPTION 'Every add-on needs a name.'; END IF;
    IF char_length(v_name) > 80 THEN RAISE EXCEPTION 'Add-on names can be up to 80 characters.'; END IF;
    v_price := NULLIF(v_item->>'price', '')::numeric;
    IF v_price IS NULL OR v_price < 0 OR v_price > 10000 THEN
      RAISE EXCEPTION 'Give "%" a price between £0 and £10,000.', v_name;
    END IF;
    v_minutes := COALESCE(NULLIF(v_item->>'extra_minutes', '')::integer, 0);
    IF v_minutes < 0 OR v_minutes > 240 THEN
      RAISE EXCEPTION 'Extra time for "%" can be up to 4 hours.', v_name;
    END IF;
    v_applies := COALESCE(NULLIF(v_item->>'applies_to', ''), 'services');
    IF v_applies NOT IN ('all', 'categories', 'services') THEN
      RAISE EXCEPTION 'Choose which services "%" goes on.', v_name;
    END IF;
    v_desc := NULLIF(btrim(COALESCE(v_item->>'description', '')), '');
    IF v_desc IS NOT NULL AND char_length(v_desc) > 600 THEN
      RAISE EXCEPTION 'The description for "%" can be up to 600 characters.', v_name;
    END IF;

    v_id := NULLIF(v_item->>'id', '')::uuid;
    IF v_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.provider_add_ons x WHERE x.id = v_id AND x.provider_id = p_provider_id
    ) THEN
      UPDATE public.provider_add_ons SET
        name                 = v_name,
        price                = v_price,
        description          = v_desc,
        extra_minutes        = v_minutes,
        is_active            = COALESCE((v_item->>'is_active')::boolean, true),
        applies_to           = v_applies,
        category_names       = CASE WHEN jsonb_typeof(v_item->'category_names') = 'array'
                                 THEN ARRAY(SELECT jsonb_array_elements_text(v_item->'category_names')) ELSE '{}' END,
        included_service_ids = CASE WHEN jsonb_typeof(v_item->'included_service_ids') = 'array'
                                 THEN ARRAY(SELECT e::uuid FROM jsonb_array_elements_text(v_item->'included_service_ids') AS e) ELSE '{}' END,
        excluded_service_ids = CASE WHEN jsonb_typeof(v_item->'excluded_service_ids') = 'array'
                                 THEN ARRAY(SELECT e::uuid FROM jsonb_array_elements_text(v_item->'excluded_service_ids') AS e) ELSE '{}' END,
        sort_order           = v_order,
        updated_at           = now()
      WHERE id = v_id;
    ELSE
      INSERT INTO public.provider_add_ons (
        provider_id, name, price, description, extra_minutes, is_active, applies_to,
        category_names, included_service_ids, excluded_service_ids, sort_order
      ) VALUES (
        p_provider_id, v_name, v_price, v_desc, v_minutes,
        COALESCE((v_item->>'is_active')::boolean, true), v_applies,
        CASE WHEN jsonb_typeof(v_item->'category_names') = 'array'
          THEN ARRAY(SELECT jsonb_array_elements_text(v_item->'category_names')) ELSE '{}' END,
        CASE WHEN jsonb_typeof(v_item->'included_service_ids') = 'array'
          THEN ARRAY(SELECT e::uuid FROM jsonb_array_elements_text(v_item->'included_service_ids') AS e) ELSE '{}' END,
        CASE WHEN jsonb_typeof(v_item->'excluded_service_ids') = 'array'
          THEN ARRAY(SELECT e::uuid FROM jsonb_array_elements_text(v_item->'excluded_service_ids') AS e) ELSE '{}' END,
        v_order
      )
      RETURNING id INTO v_id;
    END IF;

    v_kept := v_kept || v_id;
    v_order := v_order + 1;
    client_key := v_item->>'client_key';
    add_on_id := v_id;
    RETURN NEXT;
  END LOOP;

  DELETE FROM public.provider_add_ons x
   WHERE x.provider_id = p_provider_id
     AND NOT (x.id = ANY(v_kept));

  PERFORM public.sync_provider_add_on_links(p_provider_id);
END;
$function$;

-- CREATE OR REPLACE keeps the grants; said again so a fresh database matches.
REVOKE ALL ON FUNCTION public.replace_provider_add_ons(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_provider_add_ons(uuid, jsonb) TO authenticated, service_role;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261219140000', 'add_on_descriptions_600')
ON CONFLICT (version) DO NOTHING;

COMMIT;
