-- ============================================================================
-- BhashaBridge AI  ·  Migration 0004  ·  Row Level Security policies
--
-- Rule for every table: a row belongs to auth.uid().
--   · SELECT  — you see only your rows
--   · INSERT  — you may only create rows that carry your own user id
--   · UPDATE  — you may change only your rows, and cannot re-assign them
--   · DELETE  — you may delete only your rows (except the append-only log)
--
-- auth.uid() reads the "sub" claim of the JWT Supabase puts in the request,
-- so the database enforces ownership even if the API forgets to filter.
-- ============================================================================

alter table public.profiles         enable row level security;
alter table public.translations     enable row level security;
alter table public.saved_phrases    enable row level security;
alter table public.user_preferences enable row level security;
alter table public.usage_logs       enable row level security;

-- ---------------------------------------------------------------------------
-- profiles  (key column is id, not user_id)
-- ---------------------------------------------------------------------------
drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = auth.uid());

drop policy if exists profiles_insert_own on public.profiles;
create policy profiles_insert_own on public.profiles
  for insert to authenticated
  with check (id = auth.uid());

drop policy if exists profiles_update_own on public.profiles;
create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- No DELETE policy on purpose: a profile disappears only when its auth user
-- is deleted (ON DELETE CASCADE), never through the public API.

-- ---------------------------------------------------------------------------
-- translations
-- ---------------------------------------------------------------------------
drop policy if exists translations_select_own on public.translations;
create policy translations_select_own on public.translations
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists translations_insert_own on public.translations;
create policy translations_insert_own on public.translations
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists translations_update_own on public.translations;
create policy translations_update_own on public.translations
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists translations_delete_own on public.translations;
create policy translations_delete_own on public.translations
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- saved_phrases — you can only save a translation that is yours
-- ---------------------------------------------------------------------------
drop policy if exists saved_phrases_select_own on public.saved_phrases;
create policy saved_phrases_select_own on public.saved_phrases
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists saved_phrases_insert_own on public.saved_phrases;
create policy saved_phrases_insert_own on public.saved_phrases
  for insert to authenticated
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.translations t
      where t.id = translation_id and t.user_id = auth.uid()
    )
  );

drop policy if exists saved_phrases_update_own on public.saved_phrases;
create policy saved_phrases_update_own on public.saved_phrases
  for update to authenticated
  using (user_id = auth.uid())
  with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.translations t
      where t.id = translation_id and t.user_id = auth.uid()
    )
  );

drop policy if exists saved_phrases_delete_own on public.saved_phrases;
create policy saved_phrases_delete_own on public.saved_phrases
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- user_preferences — one row per user, owned by that user
-- ---------------------------------------------------------------------------
drop policy if exists user_preferences_select_own on public.user_preferences;
create policy user_preferences_select_own on public.user_preferences
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists user_preferences_insert_own on public.user_preferences;
create policy user_preferences_insert_own on public.user_preferences
  for insert to authenticated
  with check (user_id = auth.uid());

drop policy if exists user_preferences_update_own on public.user_preferences;
create policy user_preferences_update_own on public.user_preferences
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

drop policy if exists user_preferences_delete_own on public.user_preferences;
create policy user_preferences_delete_own on public.user_preferences
  for delete to authenticated
  using (user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- usage_logs — append-only: a user may read and add their own rows
-- ---------------------------------------------------------------------------
drop policy if exists usage_logs_select_own on public.usage_logs;
create policy usage_logs_select_own on public.usage_logs
  for select to authenticated
  using (user_id = auth.uid());

drop policy if exists usage_logs_insert_own on public.usage_logs;
create policy usage_logs_insert_own on public.usage_logs
  for insert to authenticated
  with check (user_id = auth.uid());

-- No UPDATE and no DELETE policy: the log is immutable for end users.
-- The service role (server-side API key) bypasses RLS and can still maintain it.

-- ---------------------------------------------------------------------------
-- Table privileges. RLS decides which rows; GRANT decides whether the role may
-- touch the table at all. anon gets nothing here — every route needs a user.
-- ---------------------------------------------------------------------------
revoke all on table
  public.profiles,
  public.translations,
  public.saved_phrases,
  public.user_preferences,
  public.usage_logs
from anon;

grant select, insert, update, delete on table
  public.profiles,
  public.translations,
  public.saved_phrases,
  public.user_preferences
to authenticated;

grant select, insert on table public.usage_logs to authenticated;

grant all on table
  public.profiles,
  public.translations,
  public.saved_phrases,
  public.user_preferences,
  public.usage_logs
to service_role;
