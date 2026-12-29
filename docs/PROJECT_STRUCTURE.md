# Project structure — BhashaBridge AI

State after Phase 10 (history & saved phrase management). Modules marked "scaffold" have routes,
validators, controllers and services wired; the service throws 501 until its
development phase fills it in.

```
bhashabridge-ai/
├── package.json                     npm workspaces root + scripts
├── README.md
├── client/                          React + Vite + Tailwind
│   └── src/                         pages/, components/, services/, context/, hooks/, lib/
├── backend/                         Node.js + Express, ES modules
│   ├── package.json                 type: module, scripts dev/start/test
│   ├── nodemon.json
│   ├── .env.example
│   ├── src/
│   │   ├── server.js                listener, graceful shutdown
│   │   ├── app.js                   helmet, cors, json, request id, rate limit, routes, errors
│   │   ├── config/
│   │   │   ├── env.js               zod-validated environment (fails fast at boot)
│   │   │   ├── supabase.js          supabaseAuth (token check) + supabaseAdmin (service role)
│   │   │   ├── sarvam.js            axios instance + endpoint paths + api-subscription-key
│   │   │   └── constants.js         models, limits, languages, speakers, audio mime types
│   │   ├── middleware/
│   │   │   ├── authMiddleware.js    requireAuth + optionalAuth (supabase.auth.getUser)
│   │   │   ├── validate.js          zod schema runner → VALIDATION_ERROR details
│   │   │   ├── rateLimit.js         apiLimiter, authLimiter
│   │   │   ├── upload.js            multer memory storage + mime/size/duration checks
│   │   │   ├── requestContext.js    X-Request-Id
│   │   │   ├── notFound.js          404 → AppError
│   │   │   └── errorHandler.js      centralized error handler
│   │   ├── validators/              zod schemas: auth, translate, speech, tts, ai, history, savedPhrases
│   │   ├── routes/                  index.js mounts the 8 modules under /api/v1
│   │   ├── controllers/             thin: read request → call service → sendSuccess (authController.js, …)
│   │   ├── services/                authGateway.js (Supabase Auth) · mayuraService · saarasService ·
│   │   │                            bulbulService · sarvamLLMService · translationOrchestrator
│   │   ├── repositories/            Supabase queries (profiles.repository.js now; more with the data modules)
│   │   └── utils/                   AppError, apiResponse, asyncHandler, logger
│   └── tests/                       app.test.js, errorHandler.test.js, server.startup.test.js
├── supabase/
│   ├── migrations/                  0001_schema … 0004_rls_policies
│   ├── seed.sql
│   └── tests/                       database_test.sql, local_stub.sql, run_db_tests.py
└── docs/
    ├── PROJECT_STRUCTURE.md
    ├── SARVAM_API_NOTES.md
    ├── DATABASE_DESIGN.md
    └── er-diagram.png
```

## API surface (/api/v1)

| Method | Path | Auth | State |
| --- | --- | --- | --- |
| GET | `/health` | public | live |
| GET | `/` | public | live — module list |
| GET | `/languages` | public | live — 23 languages |
| POST | `/auth/register` | public (rate limited) | live — creates the Supabase Auth user |
| POST | `/auth/login` | public (rate limited) | live — returns the session tokens |
| POST | `/auth/logout` | required | live — revokes the refresh token |
| POST | `/auth/forgot-password` | public (rate limited) | live — sends the reset email |
| POST | `/auth/reset-password` | recovery token | live — sets the new password |
| GET | `/auth/me` | required | live — profile from the verified token |
| PATCH | `/auth/me` | required | live — updates fullName / avatarUrl |
| POST | `/translate` | optional | live — Mayura translation, saves history for signed-in users |
| POST | `/speech/transcribe` | optional + audio | live — Saaras v4 (mode=transcribe) |
| POST | `/speech/translate` | optional + audio | live — Saaras → Mayura → Bulbul (temp file removed after the request) |
| POST | `/tts` | required | live — Bulbul v3 |
| POST | `/ai/explain` | required | live — meaning, tone, culture, idioms, alternatives (sarvam-105b) |
| POST | `/ai/rephrase` | required | live — rewrite in a perspective (sarvam-105b) |
| POST | `/ai/compare` | required | live — original vs primary vs alternative + tone comparison |
| GET | `/history` | required | live — paginated list: q, sourceLanguage, targetLanguage, inputType, sort, limit, cursor |
| GET | `/history/:id` | required | live |
| DELETE | `/history/:id` | required | live |
| GET | `/saved-phrases` | required | live — phrase book, q searches note + translation text |
| POST | `/saved-phrases` | required | live — save a translation to the phrase book |
| PATCH | `/saved-phrases/:id` | required | live — edit the note |
| DELETE | `/saved-phrases/:id` | required | live |

"scaffold" = the route, its zod validator, its controller and its service exist
and the request is rejected with `501 NOT_IMPLEMENTED` by the service.
Text translations are saved to history for signed-in users (list/delete endpoints come with the history module).

## Response envelope

```json
{ "success": true,  "message": "Operation completed", "data": {} }
{ "success": false, "message": "Request validation failed",
  "error": { "code": "VALIDATION_ERROR", "details": [{ "field": "body.text", "message": "…" }] } }
```
