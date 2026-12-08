-- "Did you book?" on directory listings.
--
-- A client who comes back from a listing's own booking page (Fresha, Acuity …)
-- is asked whether they booked, exactly as on a link-only provider's profile,
-- and the answer is saved as their own note in client_external_bookings.
-- Until now the insert rule only took a live link-only provider; a listing can
-- never go live, so the save was refused.
--
-- The listing branch matches getDirectoryListings' scope (is_claimed = false,
-- source = 'scraped', is_active = true): the listings a client can open from
-- Search. Everything else in the rule is unchanged from
-- 20261018200000_link_only_providers.sql. No payment, deposit or status is
-- stored: the entry is the client's note, not a booking CERVICED handles.

BEGIN;

-- Refuse if the live rule changed since this was written (md5 of its
-- WITH CHECK as live had it on 2026-12-08).
DO $$
BEGIN
  IF (SELECT md5(pg_get_expr(polwithcheck, polrelid)) FROM pg_policy
      WHERE polname = 'client_external_bookings_insert_own') IS DISTINCT FROM '0677c4ed066207b8f15bed3e6831cc4b' THEN
    RAISE EXCEPTION 'client_external_bookings_insert_own changed since this migration was written; redefine it from live';
  END IF;
END $$;

drop policy if exists client_external_bookings_insert_own on public.client_external_bookings;
create policy client_external_bookings_insert_own
  on public.client_external_bookings for insert to authenticated
  with check (
    client_id = auth.uid()
    and booking_date between current_date - 365 and current_date + 730
    and exists (
      select 1 from public.providers p
      where p.id = provider_id
        and p.is_active = true
        and (
          -- A live link-only provider.
          (p.booking_mode = 'external' and p.has_gone_live = true)
          -- Or a directory listing ("Not on CERVICED yet"); these never go live.
          or (p.is_claimed = false and p.source = 'scraped')
        )
    )
    and (
      select count(*) from public.client_external_bookings mine
      where mine.client_id = auth.uid()
    ) < 500
  );

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208120000', 'external_bookings_accept_listings')
ON CONFLICT DO NOTHING;

COMMIT;
