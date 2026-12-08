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
