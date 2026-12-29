# BhashaBridge AI

AI-powered multilingual Indian language translation platform. Translates text and
voice between Indian languages with attention to tone, context and cultural nuance.

**Stack:** React + Vite + Tailwind (client) · Node.js + Express ES modules (backend) ·
Supabase PostgreSQL, Auth and RLS · Sarvam AI (Mayura translation, Saaras v4 speech
recognition, Bulbul speech generation, Sarvam 105B context).

## Current status

| Phase | Scope | State |
| --- | --- | --- |
| 1 | Project structure (workspaces, health endpoint, client placeholder) | done |
| 2 | Supabase database: schema, RLS, triggers, seed, tests | done |
| 3 | Backend foundation: Express app, config, middleware, route skeletons | done |
| 4 | Authentication: Supabase Auth, JWT middleware, login/register/profile UI | done |
| 5 | Sarvam AI services: Mayura, Saaras v4, Bulbul v3, Sarvam 105B + orchestrator | done |
| 6 | Text-to-text translation: /translate API, history save, Translator UI | done |
| 7 | Voice translation: recorder UI, upload pipeline, Saaras → Mayura → Bulbul | done |
| 8 | Contextual translation: /ai/explain, /ai/rephrase, /ai/compare + ExplanationPanel | done |
| 9 | Frontend: app shell, dashboard, history, phrases, settings, AI assistant, new design | done |
| 10 | History search/filters/sort/details + saved phrase search, notes, ownership tests | done |
| 11 | QA pass: API/UI/security/performance checks, 4 fixes, QA report | done |
| next | Deployment, live integration test with real Sarvam + Supabase keys | pending |

## Setup

Requirements: Node.js 20+.

```bash
npm install                           # installs client + backend workspaces
cp backend/.env.example backend/.env  # fill in Supabase and Sarvam keys
cp client/.env.example client/.env    # optional, defaults are fine in dev
```

## Run in development

```bash
npm run dev:backend   # http://localhost:5000  (API, nodemon)
npm run dev:client    # http://localhost:5173  (UI, proxies /api to the backend)
```

## Other commands

```bash
npm run build         # production build of the client -> client/dist
npm run start         # run the API (node backend/src/server.js)
npm test              # backend + client tests (node --test)
npm run test:integration --workspace backend   # live Sarvam calls (needs a real SARVAM_API_KEY)
```

## Backend (backend/)

```
backend/src/
├── app.js            Express app: helmet, cors, json, request id, rate limit, routes, errors
├── server.js         listener + graceful shutdown
├── config/           env.js (zod), supabase.js, sarvam.js, constants.js
├── middleware/       requireAuth, validate, rateLimit, upload, notFound, errorHandler
├── validators/       zod schemas per module
├── routes/           /api/v1/<module> route declarations
├── controllers/      request → service → response envelope
├── services/         business logic + sarvam.service.js (the only Sarvam caller)
├── repositories/     Supabase queries (added with the data modules)
└── utils/            AppError, apiResponse, asyncHandler, logger
```

Every response uses one envelope:

```json
{ "success": true, "message": "Operation completed", "data": {} }
```

## Database (Supabase PostgreSQL)

```bash
# Supabase dashboard -> SQL Editor: run in order
#   supabase/migrations/0001_schema.sql ... 0004_rls_policies.sql
#   supabase/seed.sql            (optional, development only)
#   supabase/tests/database_test.sql   (prints PASS notices, rolls itself back)

# or with the Supabase CLI
supabase link --project-ref <project-ref>
supabase db push
```

Tables: profiles, translations, saved_phrases, user_preferences, usage_logs —
all protected by Row Level Security (owner-only policies). Details in
`docs/DATABASE_DESIGN.md`.

## Authentication

- Sign-up, sign-in, sign-out, password reset and profile live under `/api/v1/auth`.
- The API verifies every Supabase access token (`supabase.auth.getUser`); the user id
  always comes from the verified token, never from the request body.
- The browser keeps the session with supabase-js (`setSession`, auto-refresh) - the
  app never writes a token to localStorage itself.
- `ProtectedRoute` guards private pages and redirects to `/login` when there is no session.

## Docs

- `docs/PROJECT_STRUCTURE.md` — folder layout and what each file is for
- `docs/SARVAM_API_NOTES.md` — verified Sarvam endpoints, models, limits
- `docs/DATABASE_DESIGN.md` — schema, RLS policies, triggers, test results
- `docs/SARVAM_SERVICES.md` — the four model services, error codes, integration tests
- `docs/TRANSLATION_MODULE.md` — the text translator: request/response contract, UI, tests
- `docs/VOICE_MODULE.md` — voice translation: upload rules, pipeline, privacy, tests
- `docs/AI_CONTEXT_MODULE.md` — contextual explanation: prompts, perspectives, endpoints, tests
- `docs/UI.md` — pages, layout, API layer, accessibility
- `docs/HISTORY_PHRASES.md` — history filters/search, saved phrases, ownership rules
- `docs/QA_REPORT.md` — full QA report: results, fixes, remaining issues, deployment checklist
- `qa/` — portable QA scripts (`npm run qa:api`, `qa:ui`, `qa:perf`, `qa:ratelimit`)
- `docs/er-diagram.png` — entity-relationship diagram

## Environment variables (backend/.env)

| Variable | Purpose |
| --- | --- |
| `PORT` | API port (default 5000) |
| `CLIENT_ORIGIN` | Allowed CORS origin(s), comma separated (default http://localhost:5173) |
| `SUPABASE_URL` | Supabase project URL |
| `SUPABASE_ANON_KEY` | Supabase anon key (token verification) |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server only) |
| `SARVAM_API_KEY` | Sarvam API subscription key (server only) |
| `SARVAM_API_BASE_URL` | Sarvam API base URL (default https://api.sarvam.ai) |
| `SARVAM_TIMEOUT_MS` | Sarvam request timeout (default 30000) |
| `RATE_LIMIT_WINDOW_MS` / `RATE_LIMIT_MAX` | API rate limit (default 15 min / 300 requests) |
| `MAX_AUDIO_SIZE_MB` | Upload cap for audio (default 10) |
| `LOG_LEVEL` | error · warn · info · debug |
