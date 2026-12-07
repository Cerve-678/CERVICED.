-- GENERATED FROM THE LINKED CERVICED SUPABASE PROJECT.
-- Remote version: 20260903124244
-- Remote name: fix_go_live_deposit_null_coalesce
-- Recovered 2026-12-07 from supabase_migrations.schema_migrations.statements: applied live
-- (via the MCP/CLI) but never saved to the repo. Do not edit; create a new migration for changes.
-- Fixes 20260903123949_go_live_requires_policies_and_payment.sql: with every
-- deposit field NULL, the OR-chain evaluated to NULL (SQL three-valued
-- logic), not FALSE, and assigning NULL into has_gone_live (NOT NULL)
-- raised 23502 on the one live provider with no deposit choice at all.
-- COALESCE(..., FALSE) forces the "not configured" case to read as
-- not-satisfied, matching resolveDepositMode()'s own null = "not set"
-- semantics.
CREATE OR REPLACE FUNCTION public.check_and_set_provider_live(p_provider_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.providers p
  SET has_gone_live = (
    EXISTS (
      SELECT 1 FROM public.provider_availability a
      WHERE a.provider_id = p_provider_id AND a.is_closed = FALSE
    )
    AND EXISTS (
      SELECT 1 FROM public.services s
      WHERE s.provider_id = p_provider_id
    )
    AND EXISTS (
      SELECT 1 FROM public.provider_private_details d
      WHERE d.provider_id = p_provider_id
        AND btrim(COALESCE(d.full_address, '')) <> ''
        AND d.latitude IS NOT NULL
        AND d.longitude IS NOT NULL
    )
    AND p.booking_policies ->> 'cancelNotice' IS NOT NULL
    AND COALESCE(
      p.booking_policies ->> 'depositMode' IN ('full_only', 'client_choice', 'deposit_required')
      OR p.booking_policies ->> 'depositRequired' = 'false'
      OR p.booking_policies ->> 'depositOnly' = 'true'
      OR p.booking_policies ->> 'depositRequired' = 'true',
      FALSE
    )
  )
  WHERE p.id = p_provider_id;
END;
$function$;
