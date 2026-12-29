# BhashaBridge AI — QA Report

**Date:** 27 December 2026
**Build under test:** Phase 10 codebase (`backend` 126 tests, `client` 17 tests) + fixes from this QA pass
**Environment:** Debian 12, Node 20.20, PostgreSQL 16 (local, via pgserver), headless Chromium 130

## What could and could not be verified

| Area | Verified here? | How |
| --- | --- | --- |
| Express API (all routes) | Yes | real app, stubbed Supabase stores + stubbed Sarvam HTTP |
| Client UI (all pages) | Yes | built bundle in headless Chromium, mocked `/api/v1` responses |
| Database schema, RLS, constraints | Yes | `supabase/tests/database_test.sql` on a real local PostgreSQL 16 |
| **Live Sarvam models** | **No** | no Sarvam API key in this environment — every Sarvam call in this report is a stub. `npm run test:integration -w backend` runs the real checks when `SARVAM_API_KEY=sk_…` is set; all 15 are **skipped** here |
| **Live Supabase Auth / PostgREST** | **No** | no Supabase project credentials — auth gateway and repositories are stubbed at the module boundary; SQL suite covers RLS on local Postgres |

Nothing below is reported as a "real integration success" where a stub was used.

---

## 1. Test suites — final result

| Suite | Checks | Result |
| --- | --- | --- |
| `npm test` → backend (`node --test`) | 126 | **126 pass, 0 fail** |
| `npm test` → client | 17 | **17 pass, 0 fail** |
| `supabase/tests/database_test.sql` (PostgreSQL 16) | 24 | **24 pass, 0 fail** |
| `qa/qa_api.mjs` (API sweep) | 23 | **23 pass, 0 fail** |
| `qa/qa_ui.mjs` (browser sweep) | 13 | **13 pass, 0 fail** |
| `qa/qa_ratelimit.mjs` | 1 | **pass** (200, 200, 200, 429, 429 with `RATE_LIMIT_MAX=3`) |
| `qa/qa_session_expiry.mjs` | 1 | **pass** |
| Secrets scan (client source + built bundle) | 3 greps | **clean** — no `SARVAM`, `api-subscription-key` or service-role key in client code or bundle; no `.env` files in the archive |
| `npm run test:integration -w backend` (live Sarvam) | 15 | **skipped — no API key** |
| `npm run build` (client) | — | passes, 1.6 s |

---

## 2. Phase 1 — Frontend (headless Chromium, 13 checks)

| Check | Result |
| --- | --- |
| Landing page renders with the tagline | PASS |
| Protected route without a session → `/login` | PASS |
| Login: client validation message, wrong-password server message, success → app | PASS |
| Registration page renders and submits | PASS |
| Dashboard: welcome, recent translations, saved phrases, preferred languages | PASS |
| Text translator: language selectors, translate, result, copy/listen/save | PASS |
| Contextual explanation panel: explain + "Rewrite as …" alternative | PASS |
| Voice translator: record (fake mic) → timer runs → stop → preview → translate → audio player | PASS |
| History: cards, filters, details dialog | PASS |
| Saved phrases: card + note | PASS |
| Settings loads preferences | PASS |
| Mobile 390 px: sidebar becomes a drawer with all nav items | PASS |
| Logout → `/login`, session removed from localStorage, protected route blocked again | PASS (after fix QA-01) |
| Console / page errors during the whole run | none |

Also verified earlier in the phase 9/10 browser runs (same mocked API): translate → Listen (TTS) → Save, history search/filter requests carry `q`, `sourceLanguage`, `sort`, delete → confirm → `DELETE`, phrase search, "Open original translation" deep link.

**Not verified in the browser:** real audio capture from a physical microphone (Chromium's fake device was used) and real playback of Sarvam audio (the `data:` URI was a 4-byte stub — the `<audio>` element and player controls rendered).

---

## 3. Phase 2 — Backend endpoints

| Endpoint | Auth | Verified |
| --- | --- | --- |
| `GET /api/v1/health` | public | 200 envelope, `X-Request-Id`, `X-Content-Type-Options: nosniff`, CSP header (helmet), no `X-Powered-By` |
| `GET /api/v1` | public | 200 module list (9 modules) |
| `GET /api/v1/languages` | public | 23 languages, per-model capability flags |
| `POST /api/v1/auth/register` | public | 400 invalid email/password; 409 duplicate email |
| `POST /api/v1/auth/login` | public | 401 wrong password; 200 + session on success |
| `GET /api/v1/auth/me` | JWT | 401 missing / garbage / expired (`TOKEN_EXPIRED`); 200 with valid token |
| `POST /api/v1/translate` | optional | 201 signed-in (saved), 200 guest, 400 validation (empty, wrong type, unknown field, >2000 chars, same language) |
| `POST /api/v1/speech/transcribe`, `/speech/translate` | optional | 201; 400 no file; 422 text/plain; 413 11 MB; temp file deleted after request |
| `POST /api/v1/tts` | JWT | 401 anonymous |
| `POST /api/v1/ai/explain` · `/rephrase` · `/compare` | JWT | 401 anonymous; 200 with structured answer; 502 on malformed model JSON |
| `GET /api/v1/history` (+ `?q`, `sourceLanguage`, `targetLanguage`, `inputType`, `sort`, `limit`, `cursor`) | JWT | 200; 400 on `limit=999`, `sort=weird`, `sourceLanguage=xx-XX`; filters and sort applied |
| `GET /api/v1/history/:id` · `DELETE /api/v1/history/:id` | JWT | 200 own; 404 other user's or unknown |
| `GET/POST /api/v1/saved-phrases`, `PATCH/DELETE /api/v1/saved-phrases/:id` | JWT | 201 save; 400 unknown field (`userId`); 404 foreign row |
| `GET/PUT /api/v1/preferences` | JWT | 200; 400 empty body |
| Unknown path | — | 404 `NOT_FOUND` envelope |
| Malformed JSON body | — | 400 `INVALID_JSON`, no stack in the body |

Error envelope is uniform: `{ success: false, message, error: { code, details? } }`.
Upstream Sarvam failure → `502 SARVAM_UPSTREAM_ERROR`; bad model JSON → `502 SARVAM_BAD_RESPONSE`; nothing leaks the key or a stack.

**Rate limiting:** confirmed (`RATE_LIMITED`, 429, `RateLimit` headers present).
**Timeouts:** client axios timeout 60 s; server has no request timeout set (Node default). Not a failure, noted below.

---

## 4. Phase 3 — Sarvam AI models

**Status: NOT VERIFIED with real credentials.** No Sarvam key exists in this
environment. The following is what *is* verified:

| Model | Endpoint used | Verified with a stub | Live |
| --- | --- | --- | --- |
| Mayura `mayura:v1` | `POST /translate` | request shape (`model`, `target_language_code`, `mode`, `enable_…`), response mapping, 11-language capability gating, 1000-char cap | **not run** |
| Saaras `saaras:v4` | `POST /speech-to-text` (multipart, `language_code`, `model`) | multipart field, transcript mapping, auto-detect path, 30 s cap | **not run** |
| Bulbul `bulbul:v3` | `POST /text-to-speech` (`target_language_code`, `speaker`, `text`, `pace`) | `audios[0]` → `data:audio/wav;base64`, speaker default per language, 2500-char cap | **not run** |
| Sarvam 105B `sarvam-105b` | `POST /v2/chat/completions` (`response_format: json_schema`, `reasoning_effort: none`) | schema names `context_explanation` / `translation_rephrase` / `translation_compare`, zod validation, 502 on bad JSON | **not run** |

To verify for real:
```bash
SARVAM_API_KEY=sk_... npm run test:integration --workspace backend
```
15 integration tests cover the four models, the language-pair matrix and the
voice pipeline; they skip (not pass) without a key.

---

## 5. Phase 4 — End-to-end workflows (API level, Sarvam stubbed)

| Workflow | Result |
| --- | --- |
| A. Marathi text → Hindi text | PASS — 201, `translatedText` from Mayura stub, saved to history |
| B. Hindi text → Marathi text | PASS — 201, target `mr-IN`, formal mode |
| C. Marathi speech → transcript → Hindi translation → Hindi speech | PASS — 201, transcript, translation, `data:audio/wav;base64`, **saved to history as `voice`** (after fix QA-03), temp file removed |
| D. Original → primary translation → explanation → alternative phrasing | PASS — `/ai/explain`, `/ai/rephrase` (perspective), `/ai/compare` echoes the primary translation unchanged |
| E. Translate → save → history → reopen → saved phrase | PASS — 201 save, listed in history, `GET /history/:id` 200, phrase found by search |

---

## 6. Phase 5 — Database (local PostgreSQL 16)

24 SQL checks pass (`supabase/tests/database_test.sql`):

- sign-up trigger creates `profiles` + `user_preferences`;
- RLS enabled on all five tables; RLS SELECT/INSERT/DELETE isolation between two users; anon denied;
- `saved_phrases` — cannot save another user's translation (42501), `UNIQUE(user_id, translation_id)` (23505), ON DELETE CASCADE with the translation;
- `user_preferences` duplicate row rejected; `updated_at` trigger;
- CHECK constraints: `target_language` format, `translation_mode` allow-list, non-empty `source_text`, length caps, `processing_time_ms >= 0`;
- `usage_logs` cannot be updated/deleted by end users; service_role bypass;
- `auth.users` email change synced to `profiles`; deleting the auth user cascades to profile, preferences, translations, phrases, logs;
- migrations are re-runnable (idempotent).

Indexes present: `translations(user_id, created_at desc)`, `saved_phrases(user_id, created_at desc)`, unique `(user_id, translation_id)` — the history list query (user_id + order by created_at) is index-backed.

**Not verified:** RLS behaviour on the hosted Supabase project itself (same SQL, but the hosted auth schema differs slightly). Run `supabase db reset` + the SQL test against the project before go-live.

---

## 7. Phase 6 — Security

| Check | Result |
| --- | --- |
| API key exposure | PASS — no Sarvam key, service-role key or `api-subscription-key` in client source or bundle; only `VITE_` variables are exposed; `.env` files are not in the archive |
| Unauthorized requests | PASS — every protected route → 401; anonymous voice/text translation allowed by design, but nothing is saved |
| JWT verification | PASS — missing, malformed (`Basic …`), garbage and expired tokens rejected; user id always taken from the verified token, never from the body/query (`userId` in a body → 400) |
| XSS | PASS — React escapes output; the API returns `application/json`; an `<img onerror>` payload round-trips as plain text; no `dangerouslySetInnerHTML` in the client |
| SQL / PostgREST injection | PASS — all DB access goes through the parameterised supabase-js builder; search terms are sanitised (`utils/search.js`) before entering an `or()` filter; `'); drop table…` returns 200 with data intact |
| File upload validation | PASS — missing file 400, wrong MIME 422, >10 MB 413; stored in a temp dir, deleted in `finally` after every request (verified 0 files left) |
| CORS | PASS — allowed origin echoed, unknown origin gets no `Access-Control-Allow-Origin` |
| Rate limiting | PASS — global `/api/v1` limiter + stricter auth limiter; 429 after the configured max |
| Sensitive data logging | PASS with a note — logs carry request id, method, URL, status and error code; no tokens, keys or request bodies. The URL includes query strings (e.g. a history search term) — see remaining issues |
| Error leakage | PASS — 5xx bodies are generic, no stack traces, no upstream response bodies |
| Security headers | PASS — helmet defaults (CSP, nosniff, frame options), `X-Powered-By` disabled |
| Session expiry | PASS — a `401 TOKEN_EXPIRED` clears the local session and returns to `/login` (after fix QA-02) |

---

## 8. Phase 7 — Performance (local, stubs — no network latency)

| Probe | p50 | p95 |
| --- | --- | --- |
| `GET /health` | 2–3 ms | 13–14 ms |
| `GET /languages` | 1.1 ms | 5.6 ms |
| `POST /translate` (20 chars) | 2.3 ms | 14 ms |
| `POST /translate` (2000 chars) | 2.0 ms | 5 ms |
| `GET /history` | 1.2 ms | 3 ms |
| `POST /ai/explain` | 1.2 ms | 4.7 ms |
| `POST /speech/translate` (32 KB wav) | 4.2 ms | 11 ms |
| `POST /speech/translate` (9 MB wav) | 92 ms | 114 ms |

- 20 concurrent `/translate` → 67 ms total; 50 concurrent → 114 ms; no 5xx, all 201.
- Process RSS after the run: ~123 MB.
- Real latency is dominated by Sarvam (typically 0.3–3 s per call) and Supabase round-trips; the Express layer adds single-digit milliseconds.
- Loading states exist on every async action (translate loader, voice pipeline loader, button spinners, "Loading…" list states).

---

## 9. Phase 8 — Issues found and fixed

| ID | Severity | Problem | Root cause | Fix | Re-test |
| --- | --- | --- | --- | --- | --- |
| QA-01 | Medium | After "Log out" the user landed on `/login`, but the next sign-in returned to the landing page instead of the dashboard | `AppLayout` called `navigate('/')`; `ProtectedRoute` then redirected to `/login` with `state.from = '/'`, so `Login` used `/` as the return target | `AppLayout` logout now calls `navigate('/login', { replace: true })` | `qa_ui.mjs` logout check PASS |
| QA-02 | Medium | When the access token expired mid-session the app stayed "signed in" and every action showed an error until a manual logout | No handling of `401 TOKEN_EXPIRED` in the axios layer | `api.js` response interceptor clears the local session (`supabase.auth.signOut({ scope: 'local' })`) on 401 `TOKEN_EXPIRED`/`UNAUTHORIZED`; login failures (`INVALID_CREDENTIALS`) unaffected | `qa_session_expiry.mjs` PASS (URL → `/login`, 0 auth keys in localStorage) |
| QA-03 | Medium | Voice translations were never recorded in history — the History page's "Voice" filter could never match anything, and the landing page claim "every translation is kept" was false for voice | `speechController.translateVoice` never wrote a history row (`input_type` only ever `text`) | `translationService.saveVoiceTranslation()` + call from `speechController`; response now carries `saved`, `id`, `createdAt`; history row has `input_type = 'voice'` | new test in `speech.api.test.js` PASS; `qa_api.mjs` Workflow C asserts `saved === true` and `inputType=voice` returns it |
| QA-04 | Low | Deprecation warning on startup: default export of `express-rate-limit` | `import rateLimit from 'express-rate-limit'` | named import `{ rateLimit }` | `qa_ratelimit.mjs` PASS, warning gone |

Harness-only fixes (not application bugs): the QA browser mock needed a
JWT-shaped access token and a CORS preflight answer for the mocked Supabase
`/auth/v1/user` endpoint; the QA LLM stub had to return the rephrase/compare
shapes for those schemas.

---

## 10. Remaining issues and limitations (not fixed in this pass)

1. **Live Sarvam integration is unverified** — needs `SARVAM_API_KEY`; run `npm run test:integration --workspace backend`.
2. **Live Supabase project is unverified** — run the SQL suite against the hosted database and try register/login with a real project.
3. **Rate limiter and AI response cache are in-memory per process** — with more than one backend instance each has its own counters/cache. Use a shared store (e.g. Redis) if you scale horizontally.
4. **No server-side request timeout** — a hung upstream call is bounded by the 60 s axios timeout, not by an Express-level timeout.
5. **Search terms appear in access logs** because the logged URL includes the query string. Redact `q` if that matters for your deployment.
6. **Saved phrases list is capped at 50** with no pagination in the UI (history has cursor pagination).
7. **No automatic token refresh + retry** on 401 — the session is cleared and the user signs in again (by design after QA-02).
8. **Voice recordings are limited to 30 s** and are not stored anywhere (by design).
9. **The AI explanation is not persisted** — it is regenerated per request (cached 10 minutes in memory).

---

## 11. Deployment readiness

**Ready for a staging deploy with real credentials; not yet proven against live Sarvam/Supabase.**

Before go-live:
1. Set backend env: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SARVAM_API_KEY`, `CLIENT_ORIGIN` (production origin), optional `PORT`, `RATE_LIMIT_*`, `MAX_AUDIO_SIZE_MB`.
2. Set client env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_API_BASE_URL` (or serve the API behind the same origin as `/api/v1`).
3. Apply the migrations to the Supabase project and run `supabase/tests/database_test.sql`.
4. Run `SARVAM_API_KEY=sk_… npm run test:integration --workspace backend` and confirm 15/15 pass.
5. Put the API behind HTTPS (the rate limiter trusts one proxy hop: `trust proxy = 1`).
6. `npm run build -w client` and serve `client/dist`; make sure `CLIENT_ORIGIN` matches it.

Known-good on this machine: `npm test` (126 + 17), `npm run build`, the SQL
suite (24), and the QA scripts in `qa/` (23 + 13 + 2).
