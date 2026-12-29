-- ============================================================================
-- BhashaBridge AI  ·  Migration 0002  ·  Indexes
--
-- Every index below backs a query the application actually makes. Unique
-- constraints in 0001 already create indexes for saved_phrases(user_id,
-- translation_id) and user_preferences(user_id); they are not repeated here.
-- ============================================================================

-- History page: newest first, per user (also serves the cursor pagination).
create index if not exists translations_user_created_idx
  on public.translations (user_id, created_at desc);

-- History filters: "show me translations into Tamil".
create index if not exists translations_user_target_language_idx
  on public.translations (user_id, target_language);

-- Saved phrases page: newest first, per user.
create index if not exists saved_phrases_user_created_idx
  on public.saved_phrases (user_id, created_at desc);

-- Cascade deletes and "is this translation saved?" lookups.
create index if not exists saved_phrases_translation_id_idx
  on public.saved_phrases (translation_id);

-- Usage dashboard: per user over time.
create index if not exists usage_logs_user_created_idx
  on public.usage_logs (user_id, created_at desc);

-- Usage dashboard: success / error rate per operation.
create index if not exists usage_logs_operation_status_idx
  on public.usage_logs (operation_type, status);

-- Recent activity across all users (support / admin queries).
create index if not exists usage_logs_created_idx
  on public.usage_logs (created_at desc);

-- Optional, only when phrase search becomes a feature:
-- create index if not exists translations_source_text_trgm_idx
--   on public.translations using gin (source_text gin_trgm_ops);  -- needs pg_trgm
