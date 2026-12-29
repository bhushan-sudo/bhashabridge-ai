-- ============================================================================
-- BhashaBridge AI  ·  Migration 0003  ·  Functions and triggers
--
--  1. set_updated_at()      — keeps updated_at honest on every UPDATE
--  2. handle_new_user()     — creates profiles + user_preferences on sign-up
--  3. handle_user_updated() — mirrors an email change from auth.users
--
-- The two auth triggers are the bridge between Supabase Auth and this schema.
-- All three functions are SECURITY DEFINER with an empty search_path so they
-- run with owner rights (needed to write public tables during a sign-up) and
-- cannot be hijacked through a search_path swap.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. updated_at trigger function
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists saved_phrases_set_updated_at on public.saved_phrases;
create trigger saved_phrases_set_updated_at
  before update on public.saved_phrases
  for each row execute function public.set_updated_at();

drop trigger if exists user_preferences_set_updated_at on public.user_preferences;
create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 2. New auth user → profile row + default preferences row
-- ---------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, full_name, email, avatar_url)
  values (
    new.id,
    left(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'full_name', '')), ''), 120),
    new.email,
    left(nullif(btrim(coalesce(new.raw_user_meta_data ->> 'avatar_url', '')), ''), 2048)
  )
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 3. Email change in auth.users → keep profiles.email in sync
-- ---------------------------------------------------------------------------
create or replace function public.handle_user_updated()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.email is distinct from old.email then
    update public.profiles set email = new.email where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_updated on auth.users;
create trigger on_auth_user_updated
  after update of email on auth.users
  for each row execute function public.handle_user_updated();

-- ---------------------------------------------------------------------------
-- Trigger functions are not RPC endpoints: nobody may call them directly.
-- ---------------------------------------------------------------------------
revoke all on function public.handle_new_user()     from public, anon, authenticated;
revoke all on function public.handle_user_updated() from public, anon, authenticated;
revoke all on function public.set_updated_at()      from public, anon, authenticated;
