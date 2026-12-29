# Translation history & saved phrases (Phase 10)

## Translation history — `GET/POST/DELETE /api/v1/history`

`GET /api/v1/history` query parameters:

| Parameter | Values | Meaning |
| --- | --- | --- |
| `q` | text | search in the original **and** translated text (`ilike`) |
| `sourceLanguage` | BCP-47 | filter on the source language |
| `targetLanguage` | BCP-47 | filter on the target language |
| `inputType` | `text` · `voice` · `voice_to_voice` | filter by translation type |
| `sort` | `newest` (default) · `oldest` | date order |
| `limit` | 1–50 (default 20) | page size |
| `cursor` | ISO timestamp | the `createdAt` of the last row of the previous page |

Response: `{ items: [...], nextCursor }`. Each item carries
`id, originalText, translatedText, sourceLanguage, targetLanguage, mode,
perspective, modelUsed, inputType, createdAt`.

`GET /api/v1/history/:id` — one translation. `DELETE /api/v1/history/:id` — delete.

## Saved phrases — `/api/v1/saved-phrases`

| Method | Path | Body | Notes |
| --- | --- | --- | --- |
| GET | `/saved-phrases?q=&limit=` | — | `q` searches the note **or** the translation text |
| POST | `/saved-phrases` | `{ translationId, note? }` | 409 when already saved, 403 when the translation is not yours |
| PATCH | `/saved-phrases/:id` | `{ note }` | personal note, up to 500 chars |
| DELETE | `/saved-phrases/:id` | — | removes the saved phrase, the translation stays in history |

A saved phrase returns `{ id, translationId, note, createdAt, translation: { originalText, translatedText, sourceLanguage, targetLanguage, modelUsed } }`.

## Security / ownership

- Every query runs through `createUserClient(accessToken)` — the caller's own
  Supabase JWT — so **Row Level Security** (owner = `auth.uid()`) filters the rows.
- As a second guard every query also filters on `user_id = <authenticated user id>`.
- The user id always comes from the verified token. A `userId` in the query
  string is stripped by the validator; in a body it is rejected by `.strict()`.
- Delete/update return **404** when the row is not the caller's (RLS hides it).
- Search terms are sanitised (`utils/search.js`) before they reach a PostgREST
  filter expression.

## Frontend

| File | Role |
| --- | --- |
| `pages/History.jsx` | filters, list, details dialog, delete confirmation, "use again", load more, `?translation=<id>` deep link |
| `components/history/HistoryFilters.jsx` | search box, source/target language, type, sort, clear |
| `components/history/TranslationHistoryCard.jsx` | one row: languages, date, mode, perspective, model, type, texts, actions |
| `pages/SavedPhrases.jsx` | search, list, note editing, delete confirmation |
| `components/phrases/SavedPhraseCard.jsx` | one saved phrase with note, edit, "open original translation", delete |
| `components/ui/ConfirmDialog.jsx` | confirmation dialog for deletions |

"Open original translation" navigates to `/app/history?translation=<translationId>`,
which fetches the translation and opens the details dialog.

## Tests

`backend/tests/history.search.test.js` (12 tests):

- two users: each sees only their own translations;
- user B cannot open or delete user A's translation (404, nothing deleted);
- user B cannot delete user A's saved phrase; own phrase can be deleted;
- a `userId` in the query string is ignored, in a body it is rejected (400);
- unauthenticated → 401; invalid filter value → 400;
- filters/sort are passed from the query string to the repository;
- the query builder: `user_id`, `ilike` on both texts, source/target/type
  filters, `gt`/`lt` cursor for oldest/newest, `limit + 1`, cursor returned;
- saved-phrase search matches the note or the translation text;
- search-term sanitising.

The suite runs against an in-memory store that mimics the RLS-protected
tables plus a fake Supabase query builder. The real database behaviour (RLS,
FKs, unique constraints) is covered by the SQL suite from Phase 2
(`supabase/tests/database_test.sql`).
