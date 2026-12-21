-- Provider's own record at booking time. Never adjust processor balances,
-- refunds, payouts or the client's receipt based on this answer.
create table public.manual_booking_collection (
  booking_id uuid primary key references public.bookings(id) on delete cascade,
  collection text not null check (collection in ('none', 'partial', 'full'))
);
alter table public.manual_booking_collection enable row level security;
revoke all on public.manual_booking_collection from public, anon, authenticated;
grant select, insert on public.manual_booking_collection to authenticated;
create policy "Provider records collection for own manual bookings"
on public.manual_booking_collection for all to authenticated
using (exists (
  select 1 from public.bookings b join public.providers p on p.id = b.provider_id
  where b.id = manual_booking_collection.booking_id and b.added_by_provider
    and p.user_id = (select auth.uid())
));

-- Keep the original RPC available for older builds. Either both writes
-- succeed or neither does, including when scheduling warnings are retried.
create function public.provider_book_with_collection(
  p_collection text, p_client_user_id uuid, p_service_id uuid,
  p_booking_date date, p_booking_time time, p_notes text,
  p_add_on_ids uuid[], p_safety_ack boolean, p_override_scheduling boolean,
  p_extra_minutes integer
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare
  v_booking_id uuid;
begin
  v_booking_id := public.provider_create_manual_booking(
    p_client_user_id, p_service_id, p_booking_date, p_booking_time, p_notes,
    p_add_on_ids, p_safety_ack, p_override_scheduling, p_extra_minutes
  );
  insert into public.manual_booking_collection(booking_id, collection)
    values (v_booking_id, p_collection);
  return v_booking_id;
end;
$$;
revoke all on function public.provider_book_with_collection(text,uuid,uuid,date,time,text,uuid[],boolean,boolean,integer) from public, anon;
grant execute on function public.provider_book_with_collection(text,uuid,uuid,date,time,text,uuid[],boolean,boolean,integer) to authenticated;
