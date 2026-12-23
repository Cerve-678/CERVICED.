-- Aggregate before returning results so the API row limit never truncates a menu.
create function public.search_service_counts(p_phrases jsonb, p_ceiling numeric default null)
returns jsonb language sql stable security invoker set search_path = public, pg_temp as $$
  with phrases as materialized (
    select array_agg(token order by n) as words, string_agg(token, '' order by n) as flat
    from jsonb_array_elements(case when jsonb_typeof(p_phrases) = 'array' then p_phrases else '[]' end)
      with ordinality as ph(value, ord)
    cross join lateral jsonb_array_elements_text(case when jsonb_typeof(ph.value) = 'array' then ph.value else '[]' end)
      with ordinality as w(token, n)
    where ord <= 20 and n <= 6 and token ~ '^[a-z0-9]{1,40}$'
    group by ord
  ), menu as (
    select s.provider_id, s.name, s.section, s.price
    from public.listing_services s join public.providers p on p.id = s.provider_id
    where p.is_active and not p.is_claimed and p.source = 'scraped'
    union all
    select s.provider_id, s.name, s.category_name, s.price
    from public.services s join public.providers p on p.id = s.provider_id
    where s.is_active and p.is_active and p.has_gone_live and p.is_claimed
  ), counts as (
    select m.provider_id, count(distinct lower(trim(m.name))) as qty
    from menu m
    where (p_ceiling is null or (m.price > 0 and m.price <= p_ceiling))
      and exists (
        select from phrases f where case
          -- Prefix matching "loc" would include "local", "location" and "locks".
          when f.words = array['loc'] then
            lower(m.name || ' ' || coalesce(m.section,'')) ~ '\m((micro|sister|dread|inter)?locs?|dreadlocks?|sisterlocks?|retwists?|locticians?)\M'
          else regexp_replace(lower(m.name), '[^a-z0-9]', '', 'g') like '%' || f.flat || '%'
            or not exists (
              select from unnest(f.words) t(word)
              where lower(m.name || ' ' || coalesce(m.section,'')) !~ ('\m' || t.word)
            )
          end
      )
    group by m.provider_id
  )
  select coalesce(jsonb_object_agg(provider_id, qty), '{}'::jsonb) from counts
$$;
revoke all on function public.search_service_counts(jsonb,numeric) from public;
grant execute on function public.search_service_counts(jsonb,numeric) to anon, authenticated;
