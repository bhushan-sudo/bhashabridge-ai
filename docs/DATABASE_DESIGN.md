# BhashaBridge AI — Database design (Prompt 02)

Supabase PostgreSQL schema for BhashaBridge AI: five tables, Row Level Security,
triggers, indexes, a development seed and a test suite.

![ER diagram](er-diagram.png)

## Files

| File | Purpose |
| --- | --- |
| `supabase/migrations/0001_schema.sql` | Tables, primary keys, foreign keys, CHECK constraints, comments |
| `supabase/migrations/0002_indexes.sql` | Indexes for history, filters, cascades and usage reports |
| `supabase/migrations/0003_functions_triggers.sql` | `set_updated_at`, `handle_new_user`, `handle_user_updated` |
| `supabase/migrations/0004_rls_policies.sql` | Enables RLS, creates 17 owner-only policies, grants privileges |
| `supabase/seed.sql` | Two demo users + demo rows (development only) |
| `supabase/tests/database_test.sql` | 20 checks (RLS, constraints, triggers, cascades, privileges) |
| `supabase/tests/local_stub.sql` | Local-only stand-in for the Supabase auth schema and roles |
| `supabase/tests/run_db_tests.py` | Runs migrations + seed + tests on a local PostgreSQL |

## Tables

| Table | Rows belong to | Key rules |
| --- | --- | --- |
| `profiles` | one auth user (1:1) | `id` = `auth.users.id`, cascade delete; created by trigger on sign-up |
| `translations` | one user (1:N) | text length limits, BCP-47 language format, mode / model allow-lists |
| `saved_phrases` | one user (1:N) | `translation_id` NOT NULL, `UNIQUE (user_id, translation_id)`, cascade from translations |
| `user_preferences` | one user (1:1) | `UNIQUE (user_id)` — one row per user |
| `usage_logs` | one user (1:N) | append-only, no text or audio stored |

## Relationships

```
auth.users 1───1 profiles
profiles   1───N translations
profiles   1───1 user_preferences   (UNIQUE user_id)
profiles   1───N saved_phrases
profiles   1───N usage_logs
translations 1───N saved_phrases    (ON DELETE CASCADE)
```

Every foreign key is `ON DELETE CASCADE`: the data is private to one user, so
removing the auth user removes the whole tree.

## RLS at a glance

| Table | SELECT | INSERT | UPDATE | DELETE |
| --- | --- | --- | --- | --- |
| profiles | own | own | own | — (auth cascade only) |
| translations | own | own | own | own |
| saved_phrases | own | own + translation must be own | own | own |
| user_preferences | own | own | own | own |
| usage_logs | own | own | — | — |

`anon` has no privilege on any table. `authenticated` is limited by the policies.
`service_role` (server key) bypasses RLS.

## Applying

Supabase dashboard → SQL Editor → run in order:

```
0001_schema.sql
0002_indexes.sql
0003_functions_triggers.sql
0004_rls_policies.sql
seed.sql            -- optional, development only
database_test.sql   -- prints PASS notices, rolls itself back
```

Or with the CLI: `supabase db push` after linking the project.

## Local test run

```bash
python supabase/tests/run_db_tests.py   # needs pgserver + a local PostgreSQL
```

Result on PostgreSQL 16 with the Supabase-compatible stub: all 20 checks PASS,
migrations idempotent (a second run changes nothing).
