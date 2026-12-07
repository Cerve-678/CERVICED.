-- GENERATED FROM THE LINKED CERVICED SUPABASE PROJECT.
-- Remote version: 20260925181050
-- Remote name: merge_provider_booking_policies
-- Recovered 2026-12-07 from supabase_migrations.schema_migrations.statements: applied live
-- (via the MCP/CLI) but never saved to the repo. Do not edit; create a new migration for changes.
CREATE OR REPLACE FUNCTION public.merge_provider_booking_policies(p_patch jsonb)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_rows integer;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = 'P0001';
  END IF;
  IF p_patch IS NULL OR jsonb_typeof(p_patch) <> 'object' THEN
    RAISE EXCEPTION 'Policies must be an object' USING ERRCODE = 'P0001';
  END IF;

  UPDATE public.providers
     SET booking_policies = COALESCE(booking_policies, '{}'::jsonb) || p_patch
   WHERE user_id = auth.uid();

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  RETURN v_rows > 0;
END;
$$;

REVOKE ALL ON FUNCTION public.merge_provider_booking_policies(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.merge_provider_booking_policies(jsonb) TO authenticated;
