-- A provider's "New Booking" notice says what the client paid, and names any
-- add-ons with a "+".
--
--   Laura booked Re Install + Curls for Saturday 26th Dec 2026 at 1:00pm and
--   paid a £15.00 deposit. Check their client profile for anything important.
--
-- The amount is the provider's share: amount_paid less service_charge
-- (CERVICED's booking fee, which the client pays on top and the provider never
-- receives). It is said only for money the app actually took: a Stripe
-- payment_intent_id on the row and payment_status deposit_paid/fully_paid. A
-- booking the provider added by hand, paid in person, never gets this line:
-- the app doesn't attest to money it didn't move (CLAUDE.md, Security).
--
-- A request's notice (card held, not taken) says how much is held:
--   "Their £15.00 deposit is held on their card and only taken if you accept."
--
-- 1. booking_service_with_add_ons(uuid): "Re Install + Curls".
-- 2. booking_paid_words(uuid, boolean): "a £15.00 deposit" / "£75.00 in
--    full" once taken, "Their £15.00 deposit" / "Their £75.00 payment" while
--    held; NULL when there's nothing the app took or holds.
-- 3. book_checkout_booking(): the provider's notice at payment (New Booking,
--    New Booking Request, Outside Your Hours) uses both. Its add-ons are
--    written earlier in the same function, so they are there to read.
-- 4. notify_provider_request_confirmed(): "New Booking" after the provider
--    accepts a request names the add-ons. The money is still held at that
--    moment (taken just after, by the edge function), so it has no paid line.
--
-- Both functions redefined FROM LIVE, per supabase/MIGRATION_OWNER.md:
-- literals swapped in the live bodies, behind md5 guards read on 2026-12-23.

BEGIN;

DO $$
BEGIN
  IF (SELECT max(version) FROM supabase_migrations.schema_migrations) > '20261223120000' THEN
    RAISE EXCEPTION 'A newer migration is live: renumber this one above it';
  END IF;
END $$;

-- Replace each pair once, refusing if a line isn't there exactly once.
CREATE FUNCTION pg_temp.swap(p_def text, p_pairs text[]) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  i integer;
BEGIN
  FOR i IN 1 .. array_length(p_pairs, 1) BY 2 LOOP
    IF array_length(string_to_array(p_def, p_pairs[i]), 1) <> 2 THEN
      RAISE EXCEPTION 'Line to change not found exactly once: %', p_pairs[i];
    END IF;
    p_def := replace(p_def, p_pairs[i], p_pairs[i + 1]);
  END LOOP;
  RETURN p_def;
END $$;

-- ── 1. The service and its add-ons ─────────────────────────────────────────

CREATE FUNCTION public.booking_service_with_add_ons(p_booking_id uuid)
RETURNS text
LANGUAGE sql STABLE
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT b.service_name_snapshot || COALESCE((
    SELECT string_agg(' + ' || a.name_snapshot, '' ORDER BY a.name_snapshot, a.id)
      FROM public.booking_add_ons a WHERE a.booking_id = b.id
  ), '')
    FROM public.bookings b WHERE b.id = p_booking_id
$$;

-- ── 2. What the client paid, or has held ───────────────────────────────────

CREATE FUNCTION public.booking_paid_words(p_booking_id uuid, p_held boolean)
RETURNS text
LANGUAGE sql STABLE
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT CASE
    WHEN b.payment_intent_id IS NULL
      OR COALESCE(b.amount_paid, 0) - COALESCE(b.service_charge, 0) <= 0 THEN NULL
    WHEN p_held AND b.payment_status = 'authorised' THEN
      'Their ' || m.amount || CASE WHEN b.payment_type = 'deposit' THEN ' deposit' ELSE ' payment' END
    WHEN NOT p_held AND b.payment_status = 'deposit_paid' THEN 'a ' || m.amount || ' deposit'
    WHEN NOT p_held AND b.payment_status = 'fully_paid' THEN m.amount || ' in full'
  END
    FROM public.bookings b
   CROSS JOIN LATERAL (
     SELECT '£' || to_char(COALESCE(b.amount_paid, 0) - COALESCE(b.service_charge, 0), 'FM999999990.00') AS amount
   ) m
   WHERE b.id = p_booking_id
$$;

-- Called only from the SECURITY DEFINER notice functions below.
REVOKE ALL ON FUNCTION public.booking_service_with_add_ons(uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.booking_paid_words(uuid, boolean) FROM PUBLIC, anon, authenticated;

-- ── 3. The notice at payment ───────────────────────────────────────────────

DO $$
DECLARE
  v_def text := pg_get_functiondef('public.book_checkout_booking(uuid, uuid, uuid, text, boolean)'::regprocedure);
BEGIN
  IF md5(v_def) <> '2ce17cecb83fefa03df6a3f3784e19e8' THEN
    RAISE EXCEPTION 'book_checkout_booking changed live since this migration was written';
  END IF;
  EXECUTE pg_temp.swap(v_def, ARRAY[
    E'CASE WHEN v_auto_accept THEN '' booked '' ELSE '' requested '' END || v_booking.service_name_snapshot ||',
    E'CASE WHEN v_auto_accept THEN '' booked '' ELSE '' requested '' END || public.booking_service_with_add_ons(v_booking.id) ||',

    E'WHEN v_auto_accept THEN ''. Check their client profile for anything important.''',
    E'WHEN v_auto_accept THEN COALESCE('' and paid '' || public.booking_paid_words(v_booking.id, false), '''') || ''. Check their client profile for anything important.''',

    E'CASE WHEN p_request THEN '' Their payment is held on their card and only taken if you accept.'' ELSE '''' END',
    E'CASE WHEN p_request THEN '' '' || COALESCE(public.booking_paid_words(v_booking.id, true), ''Their payment'') || '' is held on their card and only taken if you accept.'' ELSE '''' END'
  ]);
END $$;

-- ── 4. The notice when a provider accepts a request ────────────────────────

DO $$
DECLARE
  v_def text := pg_get_functiondef('public.notify_provider_request_confirmed()'::regprocedure);
BEGIN
  IF md5(v_def) <> 'c59e91274ba5ac736b98ab800df53414' THEN
    RAISE EXCEPTION 'notify_provider_request_confirmed changed live since this migration was written';
  END IF;
  EXECUTE pg_temp.swap(v_def, ARRAY[
    E''' booked '' || NEW.service_name_snapshot ||',
    E''' booked '' || public.booking_service_with_add_ons(NEW.id) ||'
  ]);
END $$;

NOTIFY pgrst, 'reload schema';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261223120000', 'new_booking_says_what_was_paid')
ON CONFLICT (version) DO NOTHING;

COMMIT;
