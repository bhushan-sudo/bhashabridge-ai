-- ============================================================================
-- BhashaBridge AI  ·  Migration 0001  ·  Schema, constraints and comments
-- Target: Supabase PostgreSQL 15+ (also runs on plain PostgreSQL 15/16)
--
-- Tables: profiles, translations, saved_phrases, user_preferences, usage_logs
-- Identity is owned by Supabase Auth (auth.users); no passwords are stored here.
-- Safe to re-run: every object is created with IF NOT EXISTS.
-- ============================================================================

-- gen_random_uuid() is built into PostgreSQL 13+ (no extension needed).

-- ---------------------------------------------------------------------------
-- 1. profiles — one row per auth user (1:1 with auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid        primary key references auth.users (id) on delete cascade,
  full_name   text,
  email       text,
  avatar_url  text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),

  constraint profiles_full_name_len   check (full_name is null or char_length(full_name) between 1 and 120),
  constraint profiles_email_format    check (email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  constraint profiles_avatar_url_len  check (avatar_url is null or char_length(avatar_url) <= 2048)
);

comment on table  public.profiles is 'Application profile for a Supabase Auth user. id = auth.users.id (1:1). Row is created by the on_auth_user_created trigger.';
comment on column public.profiles.email is 'Copy of auth.users.email, kept in sync by trigger on_auth_user_updated. Never used for authentication.';
comment on column public.profiles.updated_at is 'Maintained by the set_updated_at trigger.';

-- ---------------------------------------------------------------------------
-- 2. translations — one row per successful translation (text or voice)
-- ---------------------------------------------------------------------------
create table if not exists public.translations (
  id                uuid        primary key default gen_random_uuid(),
  user_id           uuid        not null references public.profiles (id) on delete cascade,
  source_text       text        not null,
  translated_text   text        not null,
  source_language   text        not null,
  target_language   text        not null,
  translation_mode  text        not null default 'formal',
  perspective       text        not null default 'neutral',
  model_used        text        not null,
  input_type        text        not null default 'text',
  created_at        timestamptz not null default now(),

  constraint translations_source_text_len      check (char_length(source_text) between 1 and 2000),
  constraint translations_translated_text_len  check (char_length(translated_text) between 1 and 4000),
  constraint translations_source_language_fmt  check (source_language = 'auto' or source_language ~ '^[a-z]{2,3}-[A-Z]{2}$'),
  constraint translations_target_language_fmt  check (target_language ~ '^[a-z]{2,3}-[A-Z]{2}$'),
  constraint translations_mode_allowed         check (translation_mode in ('formal', 'modern-colloquial', 'classic-colloquial', 'code-mixed')),
  constraint translations_model_allowed        check (model_used in ('mayura:v1', 'sarvam-translate:v1')),
  constraint translations_perspective_len      check (char_length(perspective) between 1 and 40),
  constraint translations_input_type_allowed   check (input_type in ('text', 'voice', 'voice_to_voice'))
);

comment on table  public.translations is 'Translation history: one row per successful translation, owned by one user.';
comment on column public.translations.translation_mode is 'Sarvam tone: formal | modern-colloquial | classic-colloquial | code-mixed.';
comment on column public.translations.perspective is 'Point of view used for the translation (free label, e.g. neutral, speaker, listener).';
comment on column public.translations.model_used is 'Sarvam translation model that produced the result (mayura:v1 or sarvam-translate:v1).';
comment on column public.translations.input_type is 'How the text arrived: text (typed), voice (speech-to-text) or voice_to_voice.';
comment on column public.translations.source_language is 'Detected or chosen source language (BCP-47, e.g. hi-IN); "auto" only if detection was not resolved.';

-- ---------------------------------------------------------------------------
-- 3. saved_phrases — a starred translation with an optional personal note
-- ---------------------------------------------------------------------------
create table if not exists public.saved_phrases (
  id              uuid        primary key default gen_random_uuid(),
  user_id         uuid        not null references public.profiles (id) on delete cascade,
  translation_id  uuid        not null references public.translations (id) on delete cascade,
  note            text,
  created_at      timestamptz not null default now(),
  updated_at      timestamptz not null default now(),

  constraint saved_phrases_unique_per_translation unique (user_id, translation_id),
  constraint saved_phrases_note_len check (note is null or char_length(note) <= 500)
);

comment on table  public.saved_phrases is 'Phrases the user saved. The phrase text lives in translations; this table stores the link and the note. Deleting the translation deletes the saved phrase (cascade).';
comment on column public.saved_phrases.updated_at is 'Maintained by the set_updated_at trigger (the note can be edited).';

-- ---------------------------------------------------------------------------
-- 4. user_preferences — exactly one row per user
-- ---------------------------------------------------------------------------
create table if not exists public.user_preferences (
  id                      uuid        primary key default gen_random_uuid(),
  user_id                 uuid        not null references public.profiles (id) on delete cascade,
  preferred_language      text        not null default 'hi-IN',
  default_target_language text        not null default 'en-IN',
  preferred_voice         text        not null default 'shubh',
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint user_preferences_one_row_per_user unique (user_id),
  constraint user_preferences_preferred_language_fmt check (preferred_language ~ '^[a-z]{2,3}-[A-Z]{2}$'),
  constraint user_preferences_target_language_fmt    check (default_target_language ~ '^[a-z]{2,3}-[A-Z]{2}$'),
  constraint user_preferences_voice_len              check (char_length(preferred_voice) between 1 and 40)
);

comment on table  public.user_preferences is 'Per-user defaults. UNIQUE(user_id) guarantees at most one row per user.';
comment on column public.user_preferences.preferred_voice is 'Sarvam Bulbul speaker name (e.g. shubh, priya, neha).';

-- ---------------------------------------------------------------------------
-- 5. usage_logs — append-only log of Sarvam calls (no message content)
-- ---------------------------------------------------------------------------
create table if not exists public.usage_logs (
  id                  uuid        primary key default gen_random_uuid(),
  user_id             uuid        not null references public.profiles (id) on delete cascade,
  model_name          text        not null,
  operation_type      text        not null,
  status              text        not null,
  processing_time_ms  integer,
  created_at          timestamptz not null default now(),

  constraint usage_logs_model_name_len    check (char_length(model_name) between 1 and 60),
  constraint usage_logs_operation_allowed check (operation_type in ('translation', 'speech_to_text', 'text_to_speech', 'context_insight')),
  constraint usage_logs_status_allowed    check (status in ('success', 'error', 'timeout')),
  constraint usage_logs_time_nonneg       check (processing_time_ms is null or processing_time_ms >= 0)
);

comment on table  public.usage_logs is 'Append-only record of AI calls: model, operation, status and duration. Never stores text, audio or tokens.';
comment on column public.usage_logs.processing_time_ms is 'Wall-clock duration of the Sarvam call in milliseconds.';
