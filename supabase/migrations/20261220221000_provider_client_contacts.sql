-- Private address book entries. A contact is never an auth user or a message recipient.
create table public.provider_client_contacts (
  provider_id uuid not null references public.providers(id) on delete cascade,
  name text not null check (length(trim(name)) between 1 and 120),
  email text not null check (email = lower(trim(email)) and length(email) <= 254
    and email ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
  phone text not null check (phone ~ '^[+]?[0-9 ()-]{10,32}$'
    and length(regexp_replace(phone, '[^0-9]', '', 'g')) between 10 and 15),
  primary key (provider_id, email)
);

alter table public.provider_client_contacts enable row level security;
revoke all on public.provider_client_contacts from public, anon, authenticated;
grant select, insert, delete on public.provider_client_contacts to authenticated;

create policy "Providers manage their own client contacts"
on public.provider_client_contacts for all to authenticated
using (provider_id in (select id from public.providers where user_id = (select auth.uid())))
with check (provider_id in (select id from public.providers where user_id = (select auth.uid())));
