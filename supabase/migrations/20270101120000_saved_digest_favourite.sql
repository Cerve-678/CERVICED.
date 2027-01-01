-- A provider's daily saves notice keeps its title ("1 person saved you today",
-- "3 people saved you today") and takes the owner's words as its second line
-- (2027-01-01):
--   one save:  "Wooo, you're someone's favourite! They can find you and book you easily."
--   several:   "Wooo, you're their favourite! They can find you and book you easily."
--
-- process_provider_saved_digest() redefined from live (pg_get_functiondef,
-- md5 e8607e1503376cc1470d8588309b1417 read 2027-01-01, i.e. as left by
-- 20261231130000): only the message changes. Notices already sent are
-- reworded from their stored count, so the list reads the same throughout.
BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.process_provider_saved_digest()'::regprocedure))
     <> 'e8607e1503376cc1470d8588309b1417' THEN
    RAISE EXCEPTION 'process_provider_saved_digest changed on live since 2027-01-01: redefine from the new version';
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
    case when pp.n = 1
         then 'Wooo, you''re someone''s favourite! They can find you and book you easily.'
         else 'Wooo, you''re their favourite! They can find you and book you easily.' end,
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
   SET message = CASE WHEN (metadata->>'count')::int = 1
                      THEN 'Wooo, you''re someone''s favourite! They can find you and book you easily.'
                      ELSE 'Wooo, you''re their favourite! They can find you and book you easily.' END
 WHERE type = 'provider_saved'
   AND metadata->>'kind' = 'saved_digest'
   AND (metadata->>'count') ~ '^[0-9]+$';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20270101120000', 'saved_digest_favourite')
ON CONFLICT (version) DO NOTHING;

COMMIT;
