-- A provider's daily "N people saved you today" notice ends "They can find you
-- again." — no longer "…in Your Providers.", which is the client's list and
-- reads to a provider as if it were their own (owner, 2026-12-31).
--
-- process_provider_saved_digest() redefined from live (pg_get_functiondef,
-- md5 faf67dd486b787df4549c79f7642e410 read 2026-12-31): only the message
-- literal changes. Notices already sent with the old line are reworded too, so
-- the provider's list reads the same top to bottom.
BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.process_provider_saved_digest()'::regprocedure))
     <> 'faf67dd486b787df4549c79f7642e410' THEN
    RAISE EXCEPTION 'process_provider_saved_digest changed on live since 2026-12-31: redefine from the new version';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.process_provider_saved_digest()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
declare
  v_sent integer;
begin
  with fresh as (
    select distinct b.provider_id, b.user_id
      from public.bookmarks b
      join public.providers p on p.id = b.provider_id
     where b.created_at > now() - interval '24 hours'
       and b.user_id <> p.user_id
       and p.is_active = true
       and p.has_gone_live = true
       and not exists (
         select 1 from public.provider_saver_digest_counted c
          where c.provider_id = b.provider_id and c.user_id = b.user_id
       )
       -- A second run on the same day (a manual call, a retried job) must
       -- not send a second digest.
       and not exists (
         select 1 from public.notifications n
          where n.user_id = p.user_id
            and n.provider_id = p.id
            and n.type = 'provider_saved'
            and n.created_at > now() - interval '20 hours'
       )
  ), counted as (
    insert into public.provider_saver_digest_counted (provider_id, user_id)
    select provider_id, user_id from fresh
    on conflict do nothing
    returning provider_id
  ), per_provider as (
    select provider_id, count(*)::int as n
      from counted
     group by provider_id
  )
  insert into public.notifications
    (user_id, type, title, message, priority, is_actionable, provider_id, recipient_role, metadata)
  select
    p.user_id,
    'provider_saved',
    case when pp.n = 1 then '1 person saved you today'
         else pp.n || ' people saved you today' end,
    'They can find you again.',
    'low', true, pp.provider_id, 'provider',
    jsonb_build_object('kind', 'saved_digest', 'count', pp.n)
  from per_provider pp
  join public.providers p on p.id = pp.provider_id;

  get diagnostics v_sent = row_count;
  return v_sent;
end;
$function$;

REVOKE ALL ON FUNCTION public.process_provider_saved_digest() FROM PUBLIC, anon, authenticated;

UPDATE public.notifications
   SET message = 'They can find you again.'
 WHERE type = 'provider_saved'
   AND message = 'They can find you again in Your Providers.';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261231130000', 'saved_digest_drops_your_providers')
ON CONFLICT (version) DO NOTHING;

COMMIT;
