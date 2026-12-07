-- GENERATED FROM THE LINKED CERVICED SUPABASE PROJECT.
-- Remote version: 20260925220427
-- Remote name: booking_confirmation_delivery_is_recorded_and_retried
-- Recovered 2026-12-07 from supabase_migrations.schema_migrations.statements: applied live
-- (via the MCP/CLI) but never saved to the repo. Do not edit; create a new migration for changes.
alter table public.bookings
  add column if not exists confirmation_email_sent_at timestamptz,
  add column if not exists confirmation_email_attempts smallint;

comment on column public.bookings.confirmation_email_queued_at is
  'When the confirmation was LAST handed to pg_net (first attempt, then each retry). Non-null stops queue_booking_confirmation_email() re-sending on a later UPDATE. It does not mean the email was sent — see confirmation_email_sent_at.';
comment on column public.bookings.confirmation_email_sent_at is
  'Set by the send-booking-confirmation edge function when Resend accepted the send. NULL with confirmation_email_attempts >= 3 means we gave up.';
comment on column public.bookings.confirmation_email_attempts is
  'Times the confirmation was handed to the edge function (1 = the trigger, 2-3 = retries). NULL = the booking predates delivery tracking and is never retried.';
comment on column public.bookings.confirmation_email_error is
  'Why the last attempt failed: Resend''s rejection text, or a note that the function never confirmed a send. Cleared when a later attempt succeeds.';

create or replace function public.request_booking_confirmation_email(p_booking_id uuid)
returns boolean
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_key text;
begin
  select decrypted_secret into v_key
    from vault.decrypted_secrets
   where name = 'service_role_key'
   limit 1;

  if v_key is null or v_key = '' or v_key like '<%' then
    return false;
  end if;

  perform net.http_post(
    url     := 'https://ztrfpfvvejzaysrelmfm.supabase.co/functions/v1/send-booking-confirmation',
    headers := jsonb_build_object(
      'Content-Type',  'application/json',
      'Authorization', 'Bearer ' || v_key
    ),
    body    := jsonb_build_object('bookingId', p_booking_id),
    timeout_milliseconds := 15000
  );
  return true;
end;
$function$;

revoke all on function public.request_booking_confirmation_email(uuid) from public, anon, authenticated;

create or replace function public.queue_booking_confirmation_email()
returns trigger
language plpgsql
security definer
set search_path to 'public'
as $function$
begin
  if new.customer_email is null or new.customer_email = '' then
    return new;
  end if;

  if new.confirmation_email_queued_at is not null then
    return new;
  end if;

  if new.status is null or new.status in ('on_hold', 'cancelled', 'declined', 'rejected') then
    return new;
  end if;

  if not public.request_booking_confirmation_email(new.id) then
    return new;
  end if;

  new.confirmation_email_queued_at := now();
  new.confirmation_email_attempts := 1;
  return new;
end;
$function$;

create or replace function public.retry_unsent_booking_confirmations()
returns integer
language plpgsql
security definer
set search_path to 'public'
as $function$
declare
  v_retried integer := 0;
begin
  update public.bookings b
     set confirmation_email_error = 'The confirmation email was requested 3 times and never confirmed as sent.'
   where b.id in (
     select id from public.bookings
      where confirmation_email_sent_at is null
        and confirmation_email_attempts >= 3
        and confirmation_email_error is null
        and confirmation_email_queued_at < now() - interval '15 minutes'
      limit 50
   );

  with due as (
    select id
      from public.bookings
     where confirmation_email_sent_at is null
       and confirmation_email_attempts between 1 and 2
       and confirmation_email_queued_at < now() - (confirmation_email_attempts * interval '5 minutes')
       and confirmation_email_queued_at > now() - interval '2 days'
       and status not in ('on_hold', 'cancelled', 'declined', 'rejected')
       and coalesce(customer_email, '') <> ''
       and booking_date::date >= current_date
     order by confirmation_email_queued_at
     limit 50
       for update skip locked
  ),
  requested as (
    select d.id, public.request_booking_confirmation_email(d.id) as ok
      from due d
  )
  update public.bookings b
     set confirmation_email_attempts = b.confirmation_email_attempts + 1,
         confirmation_email_queued_at = now()
    from requested r
   where b.id = r.id
     and r.ok;

  get diagnostics v_retried = row_count;
  return v_retried;
end;
$function$;

revoke all on function public.retry_unsent_booking_confirmations() from public, anon, authenticated;

create index if not exists bookings_confirmation_email_retry_idx
  on public.bookings (confirmation_email_queued_at)
  where confirmation_email_sent_at is null
    and confirmation_email_attempts between 1 and 2;

do $$
begin
  perform cron.unschedule(jobid) from cron.job where jobname = 'retry-unsent-booking-confirmations';
end $$;

select cron.schedule(
  'retry-unsent-booking-confirmations',
  '*/5 * * * *',
  $$select public.retry_unsent_booking_confirmations();$$
);
