-- The provider sees a client's "Your appointment, your way" answers (what
-- they'd like on, their drink, a favourite snack, chat or quiet) alongside
-- the Beauty Profile on the booking page and in My Clientele.
--
-- Both read functions gain four columns at the end. They are returned like
-- allergies: whatever the booked category, since they apply to every
-- appointment. The gate is unchanged: only the provider on an accepted
-- booking (confirmed, in progress, completed) gets anything back.
--
-- A new return shape can't be made with CREATE OR REPLACE, so each function is
-- dropped and recreated from its live definition (read 2026-12-24, md5 below),
-- with the same grants: EXECUTE for authenticated and service_role only.
BEGIN;

DO $guard$
BEGIN
  IF (SELECT md5(pg_get_functiondef('public.get_client_beauty_profile_for_booking(uuid)'::regprocedure)))
       <> '4670c231fd074c3896315cf14d91101c' THEN
    RAISE EXCEPTION 'get_client_beauty_profile_for_booking changed since this migration was written';
  END IF;
  IF (SELECT md5(pg_get_functiondef('public.get_client_beauty_profile_for_provider(uuid)'::regprocedure)))
       <> '8bceabb60d3f71a876160058ce8b23b3' THEN
    RAISE EXCEPTION 'get_client_beauty_profile_for_provider changed since this migration was written';
  END IF;
END
$guard$;

DROP FUNCTION IF EXISTS public.get_client_beauty_profile_for_booking(uuid);

CREATE FUNCTION public.get_client_beauty_profile_for_booking(p_booking_id uuid)
 RETURNS TABLE(service_category text, hair_type text[], hair_porosity text, hair_thickness text, scalp_condition text[], hair_goals text[], treatment_history text[], skin_type text[], skin_tone text, skin_undertone text, skin_concerns text[], sensitive_areas text[], nail_length text[], nail_shape text[], nail_condition text[], nail_service text[], nail_style text[], nail_colours text[], eye_shape text[], lash_style text[], lash_status text, lash_curl text, lash_map smallint[], brow_style text[], brow_condition text[], face_shape text, eye_colour text, makeup_coverage text[], makeup_finish text[], makeup_eyes text[], blush_style text[], makeup_lips text[], style_vibe text[], allergies text[], medical_notes text, photography_consent boolean, appointment_listening text[], appointment_drink text[], appointment_snack text[], appointment_chat text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_client uuid;
  v_category text;
  f text[];
BEGIN
  -- Only the provider on this booking gets anything back, and only once they
  -- have accepted it: a request, a declined or cancelled booking, or a
  -- checkout hold shares nothing.
  -- The first of these that is a real category. The snapshot once held a
  -- provider's menu heading ("Acrylic") instead, which would otherwise win
  -- the coalesce and leave the provider with the safety fields only.
  SELECT b.user_id,
         coalesce(
           (SELECT c FROM unnest(ARRAY[
              upper(s.service_category::text),
              upper(b.service_category_snapshot),
              upper(p.service_category::text)
            ]) WITH ORDINALITY AS t(c, n)
            WHERE c IN ('HAIR', 'NAILS', 'LASHES', 'BROWS', 'MUA', 'AESTHETICS', 'MALE', 'KIDS', 'OTHER')
            ORDER BY n
            LIMIT 1),
           'UNKNOWN')
    INTO v_client, v_category
  FROM public.bookings b
  JOIN public.providers p ON p.id = b.provider_id
  LEFT JOIN public.services s ON s.id = b.service_id
  WHERE b.id = p_booking_id
    AND p.user_id = auth.uid()
    AND b.status IN ('confirmed', 'in_progress', 'completed');

  IF v_client IS NULL THEN
    RETURN;
  END IF;

  f := public.beauty_profile_fields_for_category(v_category);

  RETURN QUERY
  SELECT v_category,
         CASE WHEN 'hair_type' = ANY (f) THEN u.hair_type END,
         CASE WHEN 'hair_porosity' = ANY (f) THEN u.hair_porosity END,
         CASE WHEN 'hair_thickness' = ANY (f) THEN u.hair_thickness END,
         CASE WHEN 'scalp_condition' = ANY (f) THEN u.scalp_condition END,
         CASE WHEN 'hair_goals' = ANY (f) THEN u.hair_goals END,
         CASE WHEN 'treatment_history' = ANY (f) THEN u.treatment_history END,
         CASE WHEN 'skin_type' = ANY (f) THEN u.skin_type END,
         CASE WHEN 'skin_tone' = ANY (f) THEN u.skin_tone END,
         CASE WHEN 'skin_undertone' = ANY (f) THEN u.skin_undertone END,
         CASE WHEN 'skin_concerns' = ANY (f) THEN u.skin_concerns END,
         CASE WHEN 'sensitive_areas' = ANY (f) THEN u.sensitive_areas END,
         CASE WHEN 'nail_length' = ANY (f) THEN u.nail_length END,
         CASE WHEN 'nail_shape' = ANY (f) THEN u.nail_shape END,
         CASE WHEN 'nail_condition' = ANY (f) THEN u.nail_condition END,
         CASE WHEN 'nail_service' = ANY (f) THEN u.nail_service END,
         CASE WHEN 'nail_style' = ANY (f) THEN u.nail_style END,
         CASE WHEN 'nail_colours' = ANY (f) THEN u.nail_colours END,
         CASE WHEN 'eye_shape' = ANY (f) THEN u.eye_shape END,
         CASE WHEN 'lash_style' = ANY (f) THEN u.lash_style END,
         CASE WHEN 'lash_status' = ANY (f) THEN u.lash_status END,
         CASE WHEN 'lash_curl' = ANY (f) THEN u.lash_curl END,
         CASE WHEN 'lash_map' = ANY (f) THEN u.lash_map END,
         CASE WHEN 'brow_style' = ANY (f) THEN u.brow_style END,
         CASE WHEN 'brow_condition' = ANY (f) THEN u.brow_condition END,
         CASE WHEN 'face_shape' = ANY (f) THEN u.face_shape END,
         CASE WHEN 'eye_colour' = ANY (f) THEN u.eye_colour END,
         CASE WHEN 'makeup_coverage' = ANY (f) THEN u.makeup_coverage END,
         CASE WHEN 'makeup_finish' = ANY (f) THEN u.makeup_finish END,
         CASE WHEN 'makeup_eyes' = ANY (f) THEN u.makeup_eyes END,
         CASE WHEN 'blush_style' = ANY (f) THEN u.blush_style END,
         CASE WHEN 'makeup_lips' = ANY (f) THEN u.makeup_lips END,
         CASE WHEN 'style_vibe' = ANY (f) THEN u.style_vibe END,
         u.allergies,
         u.medical_notes,
         u.photography_consent,
         u.appointment_listening,
         u.appointment_drink,
         u.appointment_snack,
         u.appointment_chat
  FROM public.users u
  WHERE u.id = v_client;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_client_beauty_profile_for_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_client_beauty_profile_for_booking(uuid) TO authenticated, service_role;

DROP FUNCTION IF EXISTS public.get_client_beauty_profile_for_provider(uuid);

CREATE FUNCTION public.get_client_beauty_profile_for_provider(p_client_id uuid)
 RETURNS TABLE(service_categories text[], hair_type text[], hair_porosity text, hair_thickness text, scalp_condition text[], hair_goals text[], treatment_history text[], skin_type text[], skin_tone text, skin_undertone text, skin_concerns text[], sensitive_areas text[], nail_length text[], nail_shape text[], nail_condition text[], nail_service text[], nail_style text[], nail_colours text[], eye_shape text[], lash_style text[], lash_status text, lash_curl text, lash_map smallint[], brow_style text[], brow_condition text[], face_shape text, eye_colour text, makeup_coverage text[], makeup_finish text[], makeup_eyes text[], blush_style text[], makeup_lips text[], style_vibe text[], allergies text[], medical_notes text, photography_consent boolean, appointment_listening text[], appointment_drink text[], appointment_snack text[], appointment_chat text)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
#variable_conflict use_column
DECLARE
  v_categories text[];
  f text[];
BEGIN
  -- Every category this provider has an accepted booking with this client
  -- in. Same category pick as get_client_beauty_profile_for_booking: the
  -- first of service, snapshot, provider category that is a real category.
  SELECT array_agg(DISTINCT cat)
    INTO v_categories
  FROM (
    SELECT coalesce(
           (SELECT c FROM unnest(ARRAY[
              upper(s.service_category::text),
              upper(b.service_category_snapshot),
              upper(p.service_category::text)
            ]) WITH ORDINALITY AS t(c, n)
            WHERE c IN ('HAIR', 'NAILS', 'LASHES', 'BROWS', 'MUA', 'AESTHETICS', 'MALE', 'KIDS', 'OTHER')
            ORDER BY n
            LIMIT 1),
           'UNKNOWN') AS cat
    FROM public.bookings b
    JOIN public.providers p ON p.id = b.provider_id
    LEFT JOIN public.services s ON s.id = b.service_id
    WHERE b.user_id = p_client_id
      AND p.user_id = auth.uid()
      AND b.status IN ('confirmed', 'in_progress', 'completed')
  ) cats;

  IF v_categories IS NULL THEN
    RETURN;
  END IF;

  SELECT coalesce(array_agg(DISTINCT field), '{}')
    INTO f
  FROM unnest(v_categories) AS c(cat),
       unnest(public.beauty_profile_fields_for_category(c.cat)) AS x(field);

  RETURN QUERY
  SELECT v_categories,
         CASE WHEN 'hair_type' = ANY (f) THEN u.hair_type END,
         CASE WHEN 'hair_porosity' = ANY (f) THEN u.hair_porosity END,
         CASE WHEN 'hair_thickness' = ANY (f) THEN u.hair_thickness END,
         CASE WHEN 'scalp_condition' = ANY (f) THEN u.scalp_condition END,
         CASE WHEN 'hair_goals' = ANY (f) THEN u.hair_goals END,
         CASE WHEN 'treatment_history' = ANY (f) THEN u.treatment_history END,
         CASE WHEN 'skin_type' = ANY (f) THEN u.skin_type END,
         CASE WHEN 'skin_tone' = ANY (f) THEN u.skin_tone END,
         CASE WHEN 'skin_undertone' = ANY (f) THEN u.skin_undertone END,
         CASE WHEN 'skin_concerns' = ANY (f) THEN u.skin_concerns END,
         CASE WHEN 'sensitive_areas' = ANY (f) THEN u.sensitive_areas END,
         CASE WHEN 'nail_length' = ANY (f) THEN u.nail_length END,
         CASE WHEN 'nail_shape' = ANY (f) THEN u.nail_shape END,
         CASE WHEN 'nail_condition' = ANY (f) THEN u.nail_condition END,
         CASE WHEN 'nail_service' = ANY (f) THEN u.nail_service END,
         CASE WHEN 'nail_style' = ANY (f) THEN u.nail_style END,
         CASE WHEN 'nail_colours' = ANY (f) THEN u.nail_colours END,
         CASE WHEN 'eye_shape' = ANY (f) THEN u.eye_shape END,
         CASE WHEN 'lash_style' = ANY (f) THEN u.lash_style END,
         CASE WHEN 'lash_status' = ANY (f) THEN u.lash_status END,
         CASE WHEN 'lash_curl' = ANY (f) THEN u.lash_curl END,
         CASE WHEN 'lash_map' = ANY (f) THEN u.lash_map END,
         CASE WHEN 'brow_style' = ANY (f) THEN u.brow_style END,
         CASE WHEN 'brow_condition' = ANY (f) THEN u.brow_condition END,
         CASE WHEN 'face_shape' = ANY (f) THEN u.face_shape END,
         CASE WHEN 'eye_colour' = ANY (f) THEN u.eye_colour END,
         CASE WHEN 'makeup_coverage' = ANY (f) THEN u.makeup_coverage END,
         CASE WHEN 'makeup_finish' = ANY (f) THEN u.makeup_finish END,
         CASE WHEN 'makeup_eyes' = ANY (f) THEN u.makeup_eyes END,
         CASE WHEN 'blush_style' = ANY (f) THEN u.blush_style END,
         CASE WHEN 'makeup_lips' = ANY (f) THEN u.makeup_lips END,
         CASE WHEN 'style_vibe' = ANY (f) THEN u.style_vibe END,
         u.allergies,
         u.medical_notes,
         u.photography_consent,
         u.appointment_listening,
         u.appointment_drink,
         u.appointment_snack,
         u.appointment_chat
  FROM public.users u
  WHERE u.id = p_client_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_client_beauty_profile_for_provider(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_client_beauty_profile_for_provider(uuid) TO authenticated, service_role;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261224160000', 'provider_sees_appointment_way')
ON CONFLICT DO NOTHING;

COMMIT;
