-- users.role is 'user' (a client account) or 'provider'. An insert that leaves
-- it out gets 'user'; it used to get 'client', which the check then refused
-- (20261208180000). Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_id uuid := gen_random_uuid();
  v_pro uuid := tests.make_user('Pro', 'provider');
BEGIN
  INSERT INTO auth.users (id, email, aud, role) VALUES (v_id, 'no.role@test.invalid', 'authenticated', 'authenticated');
  INSERT INTO public.users (id, email, name) VALUES (v_id, 'no.role@test.invalid', 'No Role');
  PERFORM tests.is((SELECT role FROM public.users WHERE id = v_id), 'user',
    'an account created without a role is a client account (user)');

  PERFORM tests.refuses(format('UPDATE public.users SET role = %L WHERE id = %L', 'client', v_id),
    'users_role_check', '''client'' is still not a role');
  PERFORM tests.is((SELECT role FROM public.users WHERE id = v_pro), 'provider',
    'a provider account keeps its role');
END $$;

ROLLBACK;
