-- Live search documents, backed by expression indexes on the source rows.
-- No refresh jobs or duplicate copies of contact details.
create table public.discovery_aliases (
  provider_id uuid references public.providers(id) on delete cascade,
  label text check (length(trim(label)) between 2 and 100),
  primary key(provider_id,label)
);
alter table public.discovery_aliases enable row level security;
revoke all on public.discovery_aliases from public, anon, authenticated;
grant select on public.discovery_aliases to authenticated, anon;
grant all on public.discovery_aliases to service_role;
create policy visible_aliases on public.discovery_aliases for select to authenticated, anon
using (exists(select 1 from public.providers p where p.id=provider_id and p.is_active
  and (p.has_gone_live or (not p.is_claimed and p.source='scraped'))));

-- Only public trading names are retained. Operations can correct/remove these.
create function public.keep_trading_name() returns trigger language plpgsql
security definer set search_path='' as $$
begin
  if old.is_active and (old.has_gone_live or (not old.is_claimed and old.source='scraped'))
    and old.display_name is distinct from new.display_name and length(trim(old.display_name)) between 2 and 100 then
    insert into public.discovery_aliases values(old.id,old.display_name) on conflict do nothing;
  end if;
  return new;
end $$;
revoke all on function public.keep_trading_name() from public,anon,authenticated;
create trigger keep_trading_name after update of display_name on public.providers
for each row execute function public.keep_trading_name();

create table public.discovery_actions (
  id bigint generated always as identity primary key,
  actor uuid not null default auth.uid() references auth.users(id) on delete cascade,
  term text not null check (length(term) between 2 and 120),
  provider_id uuid references public.providers(id) on delete cascade,
  revised_to text check (length(revised_to) between 2 and 120),
  happened_at timestamptz not null default now(),
  check (num_nonnulls(provider_id,revised_to)=1)
);
alter table public.discovery_actions enable row level security;
revoke all on public.discovery_actions from public,anon,authenticated;
grant insert(term,provider_id,revised_to) on public.discovery_actions to authenticated;
grant select,delete on public.discovery_actions to service_role;
create policy own_discovery_actions on public.discovery_actions for insert to authenticated
with check (actor=(select auth.uid()));
create index discovery_actions_lookup on public.discovery_actions(term,happened_at desc);

-- No raw searches or user identities leave this aggregate.
create schema if not exists discovery_private;
grant usage on schema discovery_private to authenticated,anon,service_role;
create function discovery_private.popular(q text) returns table(id uuid)
language sql stable security definer set search_path='' as $$
 select provider_id from public.discovery_actions where term=q and provider_id is not null
 and happened_at>now()-interval '60 days' group by provider_id having count(distinct actor)>=5
 order by count(distinct actor) desc limit 3
$$;
revoke all on function discovery_private.popular(text) from public;
grant execute on function discovery_private.popular(text) to authenticated,anon,service_role;

create function public.discovery_text(variadic parts text[]) returns text
language sql immutable parallel safe set search_path='' as $$
 select lower(array_to_string(parts,' '))
$$;
revoke all on function public.discovery_text(text[]) from public;
grant execute on function public.discovery_text(text[]) to authenticated,anon,service_role;

create index discovery_providers_gin on public.providers using gin (public.discovery_text(display_name,slug,instagram,tiktok,location_text,custom_service_type,about_text,external_booking_url,website,source_url,public.discovery_text(variadic hair_types_catered),public.discovery_text(variadic style_tags),public.discovery_text(variadic expertise_tags)) extensions.gin_trgm_ops) where is_active;
create index discovery_discovery_aliases_gin on public.discovery_aliases using gin (public.discovery_text(label) extensions.gin_trgm_ops) where true;
create index discovery_services_gin on public.services using gin (public.discovery_text(name,category_name,description,public.discovery_text(variadic tags),public.discovery_text(variadic hair_types_suitable)) extensions.gin_trgm_ops) where is_active;
create index discovery_listing_services_gin on public.listing_services using gin (public.discovery_text(name,section,description) extensions.gin_trgm_ops) where true;
create index discovery_listing_details_gin on public.listing_details using gin (public.discovery_text(postcode_district,hair_types) extensions.gin_trgm_ops) where true;
create index discovery_listing_menus_gin on public.listing_menus using gin (public.discovery_text(source_url,about) extensions.gin_trgm_ops) where true;

create function public.search_discovery(p_terms text[], p_locations text[], p_category text, p_ceiling numeric)
returns table(provider_id uuid, match_kind text, match_label text, amount numeric, boost boolean)
language sql stable security invoker set search_path=public,extensions,pg_temp as $$
with docs as (
 select id as pid,'profile'::text as kind,null::text as label,null::numeric as amount, public.discovery_text(display_name,slug,instagram,tiktok,location_text,custom_service_type,about_text,external_booking_url,website,source_url,public.discovery_text(variadic hair_types_catered),public.discovery_text(variadic style_tags),public.discovery_text(variadic expertise_tags)) as body
 from public.providers where is_active
 union all
 select provider_id as pid,'alias'::text as kind,label::text as label,null::numeric as amount, public.discovery_text(label) as body
 from public.discovery_aliases where true
 union all
 select provider_id as pid,'service'::text as kind,name::text as label,price::numeric as amount, public.discovery_text(name,category_name,description,public.discovery_text(variadic tags),public.discovery_text(variadic hair_types_suitable)) as body
 from public.services where is_active
 union all
 select provider_id as pid,'menu'::text as kind,name::text as label,price::numeric as amount, public.discovery_text(name,section,description) as body
 from public.listing_services where true
 union all
 select provider_id as pid,'area'::text as kind,postcode_district::text as label,null::numeric as amount, public.discovery_text(postcode_district,hair_types) as body
 from public.listing_details where true
 union all
 select provider_id as pid,'link'::text as kind,null::text as label,null::numeric as amount, public.discovery_text(source_url,about) as body
 from public.listing_menus where true
), words as (
 select lower(trim(term)) as q from unnest(p_terms[1:8]) term
 where length(trim(term)) between 2 and 120 and term ~ '[[:alnum:]]'
), matches as (
 select d.pid,d.kind,d.label,d.amount,case when d.kind='alias' and lower(d.label)=w.q then 4
   when d.kind in ('menu','service') then 3 when d.kind='alias' then 2 else 1 end as score
 from words w join docs d on d.body like '%' || replace(replace(replace(w.q,chr(92),chr(92)||chr(92)),'%',chr(92)||'%'),'_',chr(92)||'_') || '%'
 where p_ceiling is null or d.amount between 0.01 and p_ceiling
), learned as (
 select id from discovery_private.popular(lower(trim(p_terms[1]))) where p_ceiling is null
), eligible as (
 select distinct on (p.id) p.id,m.kind,m.label,m.amount,l.id is not null as boosted,m.score
 from (select * from matches union all select id,'popular',null,null,0 from learned) m
 join public.providers p on p.id=m.pid left join learned l on l.id=p.id
 where p.is_active and (p.has_gone_live or (not p.is_claimed and p.source='scraped'))
 and (p.has_gone_live or m.kind<>'service')
 and (not p.is_claimed or m.kind not in ('menu','area','link'))
 and (p_category is null or p_category=p.service_category or p_category=any(p.service_categories))
 and (coalesce(cardinality(p_locations),0)=0 or exists(select 1 from unnest(p_locations[1:100]) loc
   where position(lower(loc) in lower(p.location_text))>0 or exists (
    select 1 from public.listing_details ld where ld.provider_id=p.id and lower(ld.postcode_district)=lower(loc))))
 order by p.id,m.score desc,m.amount,m.label
)
select id,kind,label,amount,boosted from eligible order by score desc,boosted desc,id limit 150
$$;
revoke all on function public.search_discovery(text[],text[],text,numeric) from public;
grant execute on function public.search_discovery(text[],text[],text,numeric) to anon,authenticated,service_role;

-- Restricted reporting for missing businesses, rewording and attributed bookings.
create view discovery_private.discovery_report with (security_invoker=true) as
with searches as (
 select lower(trim(query)) term,count(*) searches,count(*) filter(where results_count=0) misses
 from public.search_events where created_at>=now()-interval '30 days' group by 1
), actions as (
 select term,count(provider_id) opens,count(revised_to) rewords,
 count(distinct b.id) bookings from public.discovery_actions a
 left join lateral (select id from public.bookings b where b.user_id=a.actor and b.provider_id=a.provider_id
   and b.created_at between a.happened_at and a.happened_at+interval '24 hours'
   and b.status in ('confirmed','completed') order by b.created_at limit 1) b on true
 where happened_at>=now()-interval '30 days' group by 1
)
select * from searches full join actions using(term);
grant usage on schema discovery_private to service_role;
grant select on discovery_private.discovery_report to service_role;

