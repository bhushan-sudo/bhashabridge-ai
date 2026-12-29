-- ============================================================================
-- BhashaBridge AI  ·  Database test suite (Phase 2)
--
-- Run AFTER the four migrations and seed.sql:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f supabase/tests/database_test.sql
--
-- Every check prints PASS or raises an exception (which stops the run).
-- Each block is wrapped in BEGIN … ROLLBACK, so the suite leaves no data behind.
-- The suite impersonates users the way PostgREST does:
--   SET LOCAL ROLE authenticated;  +  request.jwt.claims = {"sub": "<user id>"}
-- ============================================================================

-- T01 — sign-up trigger: both demo users have a profile and one preferences row
do $$
declare p int; q int;
begin
  select count(*) into p from public.profiles where id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
  select count(*) into q from public.user_preferences where user_id in ('11111111-1111-4111-8111-111111111111','22222222-2222-4222-8222-222222222222');
  if p <> 2 or q <> 2 then
    raise exception 'T01 FAIL: expected 2 profiles and 2 preference rows, got % and %', p, q;
  end if;
  if (select full_name from public.profiles where id = '11111111-1111-4111-8111-111111111111') <> 'Asha Rao' then
    raise exception 'T01 FAIL: full_name was not copied from raw_user_meta_data';
  end if;
  raise notice 'PASS T01  sign-up trigger created profiles and preferences';
end $$;

-- T18 — RLS is enabled on all five tables
do $$
declare missing text;
begin
  select string_agg(c.relname, ', ') into missing
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public'
    and c.relname in ('profiles','translations','saved_phrases','user_preferences','usage_logs')
    and c.relrowsecurity = false;
  if missing is not null then
    raise exception 'T18 FAIL: RLS disabled on %', missing;
  end if;
  raise notice 'PASS T18  row level security is enabled on all five tables';
end $$;

-- T02 — Asha sees exactly her three translations
begin;
set local role authenticated;
do $$ begin perform set_config('request.jwt.claims', '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true); end $$;

do $$
declare n int; foreign_rows int;
begin
  select count(*) into n from public.translations;
  select count(*) into foreign_rows from public.translations where user_id <> '11111111-1111-4111-8111-111111111111';
  if n <> 3 or foreign_rows <> 0 then
    raise exception 'T02 FAIL: Asha should see 3 of her own rows, saw % (foreign %)', n, foreign_rows;
  end if;
  raise notice 'PASS T02  RLS SELECT — Asha sees only her 3 translations';
end $$;

-- T03 — Asha cannot read Ravi's translation even by id
do $$
declare n int;
begin
  select count(*) into n from public.translations where id = 'bbbbbbbb-0001-4000-8000-000000000001';
  if n <> 0 then raise exception 'T03 FAIL: Ravi''s row is visible to Asha'; end if;
  raise notice 'PASS T03  RLS SELECT by id — another user''s row returns 0 rows';
end $$;

-- T04 — Asha cannot insert a row owned by Ravi
do $$
begin
  begin
    insert into public.translations (user_id, source_text, translated_text, source_language, target_language, model_used)
    values ('22222222-2222-4222-8222-222222222222', 'hello', 'नमस्ते', 'en-IN', 'hi-IN', 'mayura:v1');
    raise exception 'T04 FAIL: inserting a row for another user was allowed';
  exception when insufficient_privilege then
    raise notice 'PASS T04  RLS INSERT — a row for another user is rejected (42501)';
  end;
end $$;

-- T05 — Asha can insert and then delete her own row
do $$
declare new_id uuid; n int;
begin
  insert into public.translations (user_id, source_text, translated_text, source_language, target_language, translation_mode, model_used)
  values ('11111111-1111-4111-8111-111111111111', 'Good morning', 'शुभ प्रभात', 'en-IN', 'hi-IN', 'formal', 'mayura:v1')
  returning id into new_id;

  select count(*) into n from public.translations;
  if n <> 4 then raise exception 'T05 FAIL: expected 4 rows after own insert, got %', n; end if;

  delete from public.translations where id = new_id;
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'T05 FAIL: own delete affected % rows', n; end if;
  raise notice 'PASS T05  own INSERT and DELETE succeed';
end $$;

-- T06 — Asha cannot delete Ravi's row
do $$
declare n int;
begin
  delete from public.translations where id = 'bbbbbbbb-0001-4000-8000-000000000001';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'T06 FAIL: Asha deleted Ravi''s translation'; end if;
  raise notice 'PASS T06  RLS DELETE — another user''s row is not deletable (0 rows)';
end $$;

-- T07 — profiles: see own, cannot update another, can update own
do $$
declare n int;
begin
  select count(*) into n from public.profiles;
  if n <> 1 then raise exception 'T07 FAIL: Asha sees % profiles', n; end if;

  update public.profiles set full_name = 'Hacked' where id = '22222222-2222-4222-8222-222222222222';
  get diagnostics n = row_count;
  if n <> 0 then raise exception 'T07 FAIL: Asha updated Ravi''s profile'; end if;

  update public.profiles set full_name = 'Asha R.' where id = '11111111-1111-4111-8111-111111111111';
  get diagnostics n = row_count;
  if n <> 1 then raise exception 'T07 FAIL: Asha could not update her own profile'; end if;
  raise notice 'PASS T07  profiles — own row only';
end $$;

-- T08 — preferences: one row per user, enforced by UNIQUE(user_id)
do $$
declare n int;
begin
  select count(*) into n from public.user_preferences;
  if n <> 1 then raise exception 'T08 FAIL: Asha sees % preference rows', n; end if;

  begin
    insert into public.user_preferences (user_id) values ('11111111-1111-4111-8111-111111111111');
    raise exception 'T08 FAIL: a second preference row was accepted';
  exception when unique_violation then
    raise notice 'PASS T08  user_preferences — duplicate row rejected (23505)';
  end;
end $$;

-- T09 — saved_phrases: only own translations, no duplicates
do $$
declare n int;
begin
  select count(*) into n from public.saved_phrases;
  if n <> 1 then raise exception 'T09 FAIL: Asha sees % saved phrases', n; end if;

  begin
    insert into public.saved_phrases (user_id, translation_id, note)
    values ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-0001-4000-8000-000000000001', 'saving someone else''s translation');
    raise exception 'T09 FAIL: saving another user''s translation was allowed';
  exception when insufficient_privilege then
    raise notice 'PASS T09a RLS — cannot save another user''s translation (42501)';
  end;

  begin
    insert into public.saved_phrases (user_id, translation_id, note)
    values ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-0001-4000-8000-000000000001', 'duplicate');
    raise exception 'T09 FAIL: the same translation was saved twice';
  exception when unique_violation then
    raise notice 'PASS T09b UNIQUE(user_id, translation_id) — duplicate save rejected (23505)';
  end;
end $$;

-- T10 — CHECK constraints reject bad data
do $$
begin
  begin
    insert into public.translations (user_id, source_text, translated_text, source_language, target_language, model_used)
    values ('11111111-1111-4111-8111-111111111111', 'hi', 'hi', 'hi-IN', 'tamil', 'mayura:v1');
    raise exception 'T10 FAIL: bad language code accepted';
  exception when check_violation then raise notice 'PASS T10a target_language format enforced (23514)'; end;

  begin
    insert into public.translations (user_id, source_text, translated_text, source_language, target_language, translation_mode, model_used)
    values ('11111111-1111-4111-8111-111111111111', 'hi', 'hi', 'hi-IN', 'ta-IN', 'poetic', 'mayura:v1');
    raise exception 'T10 FAIL: unknown translation_mode accepted';
  exception when check_violation then raise notice 'PASS T10b translation_mode allow-list enforced (23514)'; end;

  begin
    insert into public.translations (user_id, source_text, translated_text, source_language, target_language, model_used)
    values ('11111111-1111-4111-8111-111111111111', '', 'hi', 'hi-IN', 'ta-IN', 'mayura:v1');
    raise exception 'T10 FAIL: empty source_text accepted';
  exception when check_violation then raise notice 'PASS T10c empty source_text rejected (23514)'; end;

  begin
    insert into public.usage_logs (user_id, model_name, operation_type, status, processing_time_ms)
    values ('11111111-1111-4111-8111-111111111111', 'mayura:v1', 'translation', 'success', -5);
    raise exception 'T10 FAIL: negative processing time accepted';
  exception when check_violation then raise notice 'PASS T10d usage_logs.processing_time_ms >= 0 enforced (23514)'; end;

  begin
    insert into public.translations (user_id, source_text, translated_text, source_language, target_language, model_used)
    values ('11111111-1111-4111-8111-111111111111', repeat('x', 2001), 'hi', 'hi-IN', 'ta-IN', 'mayura:v1');
    raise exception 'T10 FAIL: 2001-character source_text accepted';
  exception when check_violation then raise notice 'PASS T10e source_text length cap enforced (23514)'; end;
end $$;

-- T11 — updated_at trigger fires on UPDATE, created_at does not move
do $$
declare before_ts timestamptz; after_ts timestamptz; created_ts timestamptz;
begin
  select updated_at, created_at into before_ts, created_ts from public.user_preferences;
  perform pg_sleep(0.01);
  update public.user_preferences set preferred_voice = 'neha';
  select updated_at, created_at into after_ts, created_ts from public.user_preferences;
  if after_ts <= before_ts then raise exception 'T11 FAIL: updated_at did not move'; end if;
  if created_ts <> created_ts then raise exception 'T11 FAIL: created_at changed'; end if;
  raise notice 'PASS T11  updated_at trigger moved the timestamp';
end $$;

-- T12 — deleting a translation cascades to its saved phrase
do $$
declare n int;
begin
  delete from public.translations where id = 'aaaaaaaa-0001-4000-8000-000000000001';
  select count(*) into n from public.saved_phrases where translation_id = 'aaaaaaaa-0001-4000-8000-000000000001';
  if n <> 0 then raise exception 'T12 FAIL: saved phrase survived its translation'; end if;
  raise notice 'PASS T12  ON DELETE CASCADE — saved phrase removed with its translation';
end $$;

-- T14 — usage_logs are append-only for end users
do $$
declare n int;
begin
  select count(*) into n from public.usage_logs;
  if n <> 3 then raise exception 'T14 FAIL: Asha sees % usage rows (expected 3)', n; end if;

  begin
    update public.usage_logs set status = 'success';
    raise exception 'T14 FAIL: usage_logs were updatable by an end user';
  exception when insufficient_privilege then
    raise notice 'PASS T14a usage_logs — UPDATE denied for end users (42501)';
  end;

  begin
    delete from public.usage_logs;
    raise exception 'T14 FAIL: usage_logs were deletable by an end user';
  exception when insufficient_privilege then
    raise notice 'PASS T14b usage_logs — DELETE denied for end users (42501)';
  end;
end $$;
rollback;

-- T15 — anon has no access at all
begin;
set local role anon;
do $$
begin
  begin
    perform count(*) from public.translations;
    raise exception 'T15 FAIL: anon could read translations';
  exception when insufficient_privilege then
    raise notice 'PASS T15  anon is denied on translations (42501)';
  end;
end $$;
rollback;

-- T16 — service_role bypasses RLS (server-side API key)
begin;
set local role service_role;
do $$
declare n int;
begin
  select count(*) into n from public.translations;
  if n <> 4 then raise exception 'T16 FAIL: service_role saw % rows (expected 4)', n; end if;
  raise notice 'PASS T16  service_role sees all 4 translations (RLS bypass)';
end $$;
rollback;

-- T17 — email change in auth.users is mirrored into profiles
begin;
do $$
declare e text;
begin
  update auth.users set email = 'ravi.new@example.com' where id = '22222222-2222-4222-8222-222222222222';
  select email into e from public.profiles where id = '22222222-2222-4222-8222-222222222222';
  if e <> 'ravi.new@example.com' then raise exception 'T17 FAIL: profiles.email not synced (got %)', e; end if;
  raise notice 'PASS T17  auth.users email change synced to profiles.email';
end $$;
rollback;

-- T13 — deleting the auth user removes everything that belongs to them
begin;
do $$
declare p int; t int; s int; u int; pr int;
begin
  delete from auth.users where id = '11111111-1111-4111-8111-111111111111';
  select count(*) into p  from public.profiles         where id = '11111111-1111-4111-8111-111111111111';
  select count(*) into t  from public.translations     where user_id = '11111111-1111-4111-8111-111111111111';
  select count(*) into s  from public.saved_phrases    where user_id = '11111111-1111-4111-8111-111111111111';
  select count(*) into u  from public.usage_logs       where user_id = '11111111-1111-4111-8111-111111111111';
  select count(*) into pr from public.user_preferences where user_id = '11111111-1111-4111-8111-111111111111';
  if p + t + s + u + pr <> 0 then
    raise exception 'T13 FAIL: leftover rows after auth user delete: profile %, translations %, phrases %, logs %, prefs %', p, t, s, u, pr;
  end if;
  if (select count(*) from public.translations) <> 1 then
    raise exception 'T13 FAIL: another user''s data was removed by the cascade';
  end if;
  raise notice 'PASS T13  deleting auth.users cascades to profile, preferences, translations, phrases, logs';
end $$;
rollback;

do $$ begin raise notice 'ALL TESTS PASSED'; end $$;
