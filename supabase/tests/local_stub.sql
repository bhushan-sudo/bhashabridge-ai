-- ============================================================================
-- LOCAL TEST ONLY — a minimal stand-in for the parts of Supabase that the
-- migrations touch: the anon / authenticated / service_role roles, the auth
-- schema, auth.users and auth.uid().
--
-- Never run this against a Supabase project: those objects already exist there.
-- Used by tests/run_db_tests.py to run the migrations on a plain PostgreSQL.
-- ============================================================================

create schema if not exists auth;

create table if not exists auth.users (
  instance_id        uuid        default '00000000-0000-0000-0000-000000000000',
  id                 uuid        primary key,
  aud                varchar(255),
  role               varchar(255),
  email              varchar(255),
  encrypted_password varchar(255),
  email_confirmed_at timestamptz,
  raw_app_meta_data  jsonb,
  raw_user_meta_data jsonb,
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);

-- Same definition as Supabase's helper: the "sub" claim of the request JWT.
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant usage on schema public to anon, authenticated, service_role;
