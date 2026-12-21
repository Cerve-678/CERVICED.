// pglite is installed into a throwaway folder at run time (see docs/marketplace-search.md), never into this repo.
/* eslint-disable import/no-unresolved */
import { PGlite } from '@electric-sql/pglite';
import { pg_trgm } from '@electric-sql/pglite/contrib/pg_trgm';
import fs from 'node:fs';
const db = new PGlite({ extensions: { pg_trgm } });
try {
  await db.exec(`create schema extensions;create extension pg_trgm with schema extensions;create role authenticated; create role anon;create role service_role;create schema auth;create table auth.users(id uuid primary key);create function auth.uid() returns uuid language sql as 'select null::uuid';
create table providers(id uuid primary key default gen_random_uuid(),is_active boolean default true,is_claimed boolean default false,source text default 'scraped',has_gone_live boolean default false,display_name text, slug text,instagram text,tiktok text,location_text text,custom_service_type text,about_text text,external_booking_url text,website text,source_url text,hair_types_catered text[],style_tags text[],expertise_tags text[],service_category text,service_categories text[]);
create table services(provider_id uuid,name text,category_name text,description text,tags text[],hair_types_suitable text[],is_active boolean,price numeric);
create table listing_services(provider_id uuid,name text,section text,description text,price numeric);
create table listing_details(provider_id uuid,postcode_district text,hair_types text);
create table listing_menus(provider_id uuid,source_url text,about text);
create table bookings(id uuid,user_id uuid,provider_id uuid,created_at timestamptz,status text);
create table search_events(query text,results_count integer,created_at timestamptz);
grant select on all tables in schema public to authenticated,anon;`);
  await db.exec(fs.readFileSync(process.argv[2], 'utf8'));
  await db.exec(
    `insert into providers(display_name,location_text) values('Hair By Simmi','London'); insert into listing_services select id,'Chrome','Nails','pink glitter',35 from providers;update providers set display_name='Simmi'; set role authenticated;`,
  );
  for (const [query, limit, expected] of [
    ['pink glitter', 40, 1],
    ['pink glitter', 30, 0],
    ['hair by simmi', null, 1],
    ['simmi', null, 1],
    ['%', null, 0],
  ]) {
    const r = await db.query("select * from search_discovery(array[$1],array['London'],null,$2)", [
      query,
      limit,
    ]);
    console.log(query, r.rows.length);
    if (r.rows.length !== expected) throw Error('unexpected matches');
  }
  await db.exec(
    "reset role; insert into providers(display_name,is_claimed,has_gone_live,location_text) values('Studio',true,true,'Manchester'),('Draft',true,false,'Manchester');insert into services(provider_id,name,is_active,price) select id,'Russian volume',true,40 from providers where is_claimed; set role anon",
  );
  const live = await db.query(
    "select * from search_discovery(array['russian volume'],array['Manchester'],null,40)",
  );
  if (live.rows.length !== 1 || live.rows[0].match_kind !== 'service') throw Error('live profile visibility');
  await db.exec(
    "reset role; delete from providers where is_claimed; insert into auth.users select gen_random_uuid() from generate_series(1,5); insert into discovery_actions(actor,term,provider_id) select u.id,'simmy',p.id from auth.users u cross join providers p limit 4; set role authenticated",
  );
  const popular = "select * from search_discovery(array['simmy'],null,null,null)";
  if ((await db.query(popular)).rows.length) throw Error('boost below threshold');
  await db.exec(
    "reset role; insert into discovery_actions(actor,term,provider_id) select u.id,'simmy',p.id from auth.users u cross join providers p where not exists(select 1 from discovery_actions where actor=u.id); insert into bookings select gen_random_uuid(),actor,provider_id,now(),'confirmed' from discovery_actions limit 1",
  );
  if (
    Number(
      (await db.query("select bookings from discovery_private.discovery_report where term='simmy'")).rows[0]
        ?.bookings,
    ) !== 1
  )
    throw Error('attribution');
  await db.exec('set role authenticated');
  if (!(await db.query(popular)).rows[0]?.boost) throw Error('missing boost');
  await db.exec('reset role; update providers set is_active=false; set role anon');
  if ((await db.query("select * from search_discovery(array['chrome'],null,null,null)")).rows.length)
    throw Error('hidden');
  console.log('pass');
} catch (e) {
  console.error(e.message, e.position, e.where);
  process.exitCode = 1;
}
await db.close();
