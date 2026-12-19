-- Providers kept losing services they had typed in (owner, 2026-12-19: TKB
-- Beauty lost 11 on 15 Dec, CuratedByCilva 1 on 19 Dec, "this isn't the
-- first complaint").
--
-- Why: in Edit Profile a service's own Save only kept it on the screen. It
-- reached `services` only when the whole page was published through
-- replace_provider_services, so leaving the page, or the phone closing the
-- app, dropped everything added since. And that Publish deleted every
-- service it was not sent, so a hidden service (which Edit Profile never
-- loads) was deleted too.
--
-- This migration:
--   1. adds services.needs_attention: a service put back for the provider
--      that still needs a price and time. Always hidden from clients until
--      the provider saves it.
--   2. adds save_provider_service(provider, service): saves ONE service
--      straight away, with the same rules as a publish, and returns its id.
--      The app calls it from the service's own Save.
--   3. remakes replace_provider_services with p_loaded_ids. A new build sends
--      the ids it loaded and only those can be deleted by leaving them out.
--      A build already on phones sends nothing, and then only visible
--      services it could have seen are deleted: hidden and needs-attention
--      ones are kept.
--      A trigger keeps it hidden whichever screen writes the row.
--   4. has_gone_live counts only bookable services (visible, not needing
--      attention), and is re-checked when one is hidden, shown or completed,
--      so a page never goes live on services nobody can book.
--
-- The per-service body of replace_provider_services moves, unchanged apart
-- from needs_attention, into internal.upsert_provider_service so the two
-- entry points can't drift apart.

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.replace_provider_services(uuid, jsonb)'::regprocedure))
       <> '7fdbd9636cc1e40051efb0c5c8af1d6c' THEN
    RAISE EXCEPTION 'replace_provider_services changed live since this migration was written';
  END IF;
  IF md5(pg_get_functiondef('public.check_and_set_provider_live(uuid)'::regprocedure))
       <> 'e274548a33538d38ec5aa60073a9955d' THEN
    RAISE EXCEPTION 'check_and_set_provider_live changed live since this migration was written';
  END IF;
END $$;

-- 1. ─────────────────────────────────────────────────────────────────────

ALTER TABLE public.services
  ADD COLUMN IF NOT EXISTS needs_attention boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.services.needs_attention IS
  'True for a service put back for the provider that still needs a price and time. Always hidden (is_active false) until the provider saves it in Edit Profile, which clears this.';

-- Whatever screen writes the row (My Services edits and shows/hides services
-- directly), a service needing attention stays hidden, and giving it a price
-- or time there counts as completing it.
CREATE OR REPLACE FUNCTION public.services_keep_attention_hidden()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'UPDATE' AND OLD.needs_attention AND NEW.needs_attention
     AND (NEW.price IS DISTINCT FROM OLD.price
          OR NEW.duration_minutes IS DISTINCT FROM OLD.duration_minutes) THEN
    NEW.needs_attention := false;
  END IF;
  IF NEW.needs_attention THEN
    NEW.is_active := false;
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.services_keep_attention_hidden() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS services_keep_attention_hidden ON public.services;
CREATE TRIGGER services_keep_attention_hidden
  BEFORE INSERT OR UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.services_keep_attention_hidden();

-- 2. ─────────────────────────────────────────────────────────────────────

-- One service, as replace_provider_services has always written it. No
-- ownership check here: both callers check first, and nobody else can call
-- it (internal schema, execute revoked).
CREATE OR REPLACE FUNCTION internal.upsert_provider_service(
  p_provider_id uuid,
  p_svc jsonb,
  p_position int
)
RETURNS uuid
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_service_id  uuid;
  v_incoming_id uuid := NULLIF(p_svc->>'id', '')::uuid;
  v_attention   boolean;
  v_img         jsonb;
  v_addon       jsonb;
  v_addon_id    uuid;
  v_pa_id       uuid;
  v_ticked      uuid[];
BEGIN
  IF v_incoming_id IS NOT NULL AND EXISTS (
    SELECT 1 FROM public.services WHERE id = v_incoming_id AND provider_id = p_provider_id
  ) THEN
    -- A build that doesn't know needs_attention leaves it as it is.
    SELECT CASE WHEN p_svc ? 'needs_attention'
                THEN COALESCE((p_svc->>'needs_attention')::boolean, false)
                ELSE s.needs_attention END
      INTO v_attention
      FROM public.services s WHERE s.id = v_incoming_id;

    UPDATE public.services SET
      category_name         = p_svc->>'category_name',
      service_category      = p_svc->>'service_category',
      category_description  = p_svc->>'category_description',
      name                  = p_svc->>'name',
      description           = p_svc->>'description',
      price                 = (p_svc->>'price')::numeric,
      duration_minutes      = (p_svc->>'duration_minutes')::int,
      buffer_before_mins    = NULLIF(p_svc->>'buffer_before_mins','')::int,
      buffer_after_mins     = NULLIF(p_svc->>'buffer_after_mins','')::int,
      needs_attention       = v_attention,
      is_active             = COALESCE((p_svc->>'is_active')::boolean, true) AND NOT v_attention,
      sort_order            = COALESCE((p_svc->>'sort_order')::int, p_position),
      tags                  = CASE WHEN jsonb_typeof(p_svc->'tags')          = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'tags')) END,
      technique_tags        = CASE WHEN jsonb_typeof(p_svc->'technique_tags') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'technique_tags')) END,
      outcome_tags          = CASE WHEN jsonb_typeof(p_svc->'outcome_tags')   = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'outcome_tags')) END,
      occasion_tags         = CASE WHEN jsonb_typeof(p_svc->'occasion_tags')  = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'occasion_tags')) END,
      trend_names           = CASE WHEN jsonb_typeof(p_svc->'trend_names')    = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'trend_names')) END,
      is_pregnancy_safe     = COALESCE((p_svc->>'is_pregnancy_safe')::boolean, true),
      patch_test_required   = COALESCE((p_svc->>'patch_test_required')::boolean, false),
      min_age               = NULLIF(p_svc->>'min_age','')::int,
      contraindications     = CASE WHEN jsonb_typeof(p_svc->'contraindications') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'contraindications')) END,
      aftercare_notes       = p_svc->>'aftercare_notes',
      service_type          = p_svc->>'service_type',
      hair_types_suitable   = CASE WHEN jsonb_typeof(p_svc->'hair_types_suitable') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'hair_types_suitable')) END,
      skin_tones_suitable   = CASE WHEN p_svc ? 'skin_tones_suitable' THEN
        CASE WHEN jsonb_typeof(p_svc->'skin_tones_suitable') = 'array'
          THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'skin_tones_suitable')) END
        ELSE skin_tones_suitable END,
      -- A payload from an app build that knows the list sends 'audiences'
      -- and leaves audience for the sync trigger to set. An older build
      -- sends only 'audience': the list is left alone unless that changed.
      audiences             = CASE WHEN p_svc ? 'audiences' THEN CASE WHEN jsonb_typeof(p_svc->'audiences') = 'array' AND jsonb_array_length(p_svc->'audiences') > 0 THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'audiences')) END ELSE audiences END,
      audience              = CASE WHEN p_svc ? 'audiences' THEN audience ELSE p_svc->>'audience' END
    WHERE id = v_incoming_id;
    v_service_id := v_incoming_id;
  ELSE
    v_attention := COALESCE((p_svc->>'needs_attention')::boolean, false);
    INSERT INTO public.services (
      provider_id, category_name, service_category, category_description, name, description, price, duration_minutes,
      buffer_before_mins, buffer_after_mins, is_active, needs_attention, sort_order,
      tags, technique_tags, outcome_tags, occasion_tags, trend_names,
      is_pregnancy_safe, patch_test_required, min_age, contraindications,
      aftercare_notes, service_type, hair_types_suitable, skin_tones_suitable, audience, audiences
    ) VALUES (
      p_provider_id,
      p_svc->>'category_name',
      p_svc->>'service_category',
      p_svc->>'category_description',
      p_svc->>'name',
      p_svc->>'description',
      (p_svc->>'price')::numeric,
      (p_svc->>'duration_minutes')::int,
      NULLIF(p_svc->>'buffer_before_mins','')::int,
      NULLIF(p_svc->>'buffer_after_mins','')::int,
      COALESCE((p_svc->>'is_active')::boolean, true) AND NOT v_attention,
      v_attention,
      COALESCE((p_svc->>'sort_order')::int, p_position),
      CASE WHEN jsonb_typeof(p_svc->'tags')          = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'tags')) END,
      CASE WHEN jsonb_typeof(p_svc->'technique_tags') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'technique_tags')) END,
      CASE WHEN jsonb_typeof(p_svc->'outcome_tags')   = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'outcome_tags')) END,
      CASE WHEN jsonb_typeof(p_svc->'occasion_tags')  = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'occasion_tags')) END,
      CASE WHEN jsonb_typeof(p_svc->'trend_names')    = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'trend_names')) END,
      COALESCE((p_svc->>'is_pregnancy_safe')::boolean, true),
      COALESCE((p_svc->>'patch_test_required')::boolean, false),
      NULLIF(p_svc->>'min_age','')::int,
      CASE WHEN jsonb_typeof(p_svc->'contraindications') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'contraindications')) END,
      p_svc->>'aftercare_notes',
      p_svc->>'service_type',
      CASE WHEN jsonb_typeof(p_svc->'hair_types_suitable') = 'array' THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'hair_types_suitable')) END,
      CASE WHEN jsonb_typeof(p_svc->'skin_tones_suitable') = 'array'
        THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'skin_tones_suitable')) END,
      p_svc->>'audience',
      CASE WHEN jsonb_typeof(p_svc->'audiences') = 'array' AND jsonb_array_length(p_svc->'audiences') > 0 THEN ARRAY(SELECT jsonb_array_elements_text(p_svc->'audiences')) END
    )
    RETURNING id INTO v_service_id;
  END IF;

  DELETE FROM public.service_images WHERE service_id = v_service_id;
  FOR v_img IN SELECT * FROM jsonb_array_elements(COALESCE(p_svc->'images', '[]'::jsonb))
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

  -- Universal add-ons (20261105223541): an older app build still sends this
  -- service's own add-on list. Read it as "these are ticked on this
  -- service". The current app sends no 'add_ons' key, so nothing happens.
  IF p_svc ? 'add_ons' THEN
    v_ticked := '{}';
    FOR v_addon IN SELECT * FROM jsonb_array_elements(COALESCE(p_svc->'add_ons', '[]'::jsonb))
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
              OR (pa.applies_to = 'categories' AND (p_svc->>'category_name') = ANY(pa.category_names)))
             AND NOT (v_service_id = ANY(pa.excluded_service_ids))
          THEN pa.excluded_service_ids || v_service_id
        ELSE pa.excluded_service_ids END,
      updated_at = now()
    WHERE pa.provider_id = p_provider_id;
  END IF;

  RETURN v_service_id;
END;
$function$;

REVOKE ALL ON FUNCTION internal.upsert_provider_service(uuid, jsonb, int) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.save_provider_service(p_provider_id uuid, p_service jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid   uuid := auth.uid();
  v_owner uuid;
  v_id    uuid;
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT user_id INTO v_owner FROM public.providers WHERE id = p_provider_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'provider not found'; END IF;
  IF v_owner <> v_uid THEN RAISE EXCEPTION 'not your provider'; END IF;
  IF p_service IS NULL OR jsonb_typeof(p_service) <> 'object' THEN
    RAISE EXCEPTION 'no service to save';
  END IF;

  v_id := internal.upsert_provider_service(
    p_provider_id, p_service, COALESCE((p_service->>'sort_order')::int, 0));

  -- A new service picks up every add-on whose rule covers it.
  PERFORM public.sync_provider_add_on_links(p_provider_id);
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.save_provider_service(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_provider_service(uuid, jsonb) TO authenticated;

-- 3. ─────────────────────────────────────────────────────────────────────

DROP FUNCTION public.replace_provider_services(uuid, jsonb);

CREATE FUNCTION public.replace_provider_services(
  p_provider_id uuid,
  p_services jsonb,
  p_loaded_ids uuid[] DEFAULT NULL
)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_uid              uuid := auth.uid();
  v_owner            uuid;
  v_svc              jsonb;
  v_count            int := 0;
  v_kept_service_ids uuid[] := '{}';
BEGIN
  IF v_uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;

  SELECT user_id INTO v_owner FROM public.providers WHERE id = p_provider_id;
  IF v_owner IS NULL THEN RAISE EXCEPTION 'provider not found'; END IF;
  IF v_owner <> v_uid THEN RAISE EXCEPTION 'not your provider'; END IF;

  FOR v_svc IN SELECT * FROM jsonb_array_elements(COALESCE(p_services, '[]'::jsonb))
  LOOP
    v_kept_service_ids := v_kept_service_ids
      || internal.upsert_provider_service(p_provider_id, v_svc, v_count);
    v_count := v_count + 1;
  END LOOP;

  -- Only a service the app could see is deleted by leaving it out. A build
  -- that sends p_loaded_ids names them. One that doesn't only ever loaded
  -- visible services, so hidden and needs-attention ones stay.
  DELETE FROM public.services s
   WHERE s.provider_id = p_provider_id
     AND NOT (s.id = ANY(v_kept_service_ids))
     AND CASE WHEN p_loaded_ids IS NULL
              THEN COALESCE(s.is_active, true) AND NOT s.needs_attention
              ELSE s.id = ANY(p_loaded_ids) END;

  -- New services pick up every add-on whose rule covers them, and links
  -- to deleted services are already gone (ON DELETE CASCADE).
  PERFORM public.sync_provider_add_on_links(p_provider_id);

  RETURN v_count;
END;
$function$;

REVOKE ALL ON FUNCTION public.replace_provider_services(uuid, jsonb, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_provider_services(uuid, jsonb, uuid[]) TO authenticated;

-- 4. ─────────────────────────────────────────────────────────────────────

-- Redefined from the live body: only the services clause changes.
DO $$
DECLARE
  v_def text := pg_get_functiondef('public.check_and_set_provider_live(uuid)'::regprocedure);
  v_old text := E'SELECT 1 FROM public.services s\n      WHERE s.provider_id = p_provider_id\n    )';
  v_new text := E'SELECT 1 FROM public.services s\n      WHERE s.provider_id = p_provider_id\n        AND COALESCE(s.is_active, true)\n        AND NOT s.needs_attention\n    )';
BEGIN
  IF position(v_old IN v_def) = 0 THEN
    RAISE EXCEPTION 'check_and_set_provider_live: services clause not found';
  END IF;
  EXECUTE replace(v_def, v_old, v_new);
END $$;

CREATE OR REPLACE FUNCTION public.handle_provider_service_bookable_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  PERFORM public.check_and_set_provider_live(NEW.provider_id);
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.handle_provider_service_bookable_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS on_provider_service_bookable_change ON public.services;
CREATE TRIGGER on_provider_service_bookable_change
  AFTER UPDATE OF is_active, needs_attention ON public.services
  FOR EACH ROW
  WHEN (OLD.is_active IS DISTINCT FROM NEW.is_active
        OR OLD.needs_attention IS DISTINCT FROM NEW.needs_attention)
  EXECUTE FUNCTION public.handle_provider_service_bookable_change();

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261219120000', 'services_save_one_and_recover')
ON CONFLICT (version) DO NOTHING;

COMMIT;
