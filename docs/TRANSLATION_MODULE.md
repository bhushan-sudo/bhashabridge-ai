# Text-to-text translation module (Phase 6)

`POST /api/v1/translate` — typed text from one Indian language to another through Sarvam Mayura.

## Request

```json
{
  "text": "तुम्ही कसे आहात?",
  "sourceLanguage": "mr-IN",
  "targetLanguage": "hi-IN",
  "mode": "natural"
}
```

- `sourceLanguage` — BCP-47 code or `"auto"` (Mayura detects it).
- `targetLanguage` — any of the 23 supported languages.
- `mode` — `formal`, `modern-colloquial`, `classic-colloquial`, `code-mixed`.
  `"natural"` is accepted as an alias of `modern-colloquial` (the UI label).
- Optional: `speakerGender`, `outputScript` (Mayura only), `numeralsFormat`.

Limits: 1,000 characters on `mayura:v1`, 2,000 on `sarvam-translate:v1`.
A colloquial mode is accepted only for the 11 Mayura languages; for the other 12
the API answers 400 — send `mode: "formal"`.

## Response

```json
{
  "success": true,
  "message": "Translation completed and saved to your history",
  "data": {
    "originalText": "तुम्ही कसे आहात?",
    "translatedText": "आप कैसे हैं?",
    "sourceLanguage": "mr-IN",
    "targetLanguage": "hi-IN",
    "mode": "modern-colloquial",
    "modelUsed": "mayura:v1",
    "notice": null,
    "saved": true,
    "id": "…",
    "createdAt": "…"
  }
}
```

- `201` when the translation was saved to the signed-in user's history, `200` for a guest.
- `sourceLanguage` is the language Sarvam detected when the request sent `auto`.
- `modelUsed` is the real model id that answered (`mayura:v1` or `sarvam-translate:v1`).
- `notice` explains any option the model could not honour (for example text longer
  than 1,000 characters is translated in formal mode).
- When the history write fails the translation is still returned, with `saved: false`
  and a notice — the translation itself is never invented or lost.

## Processing

1. `optionalAuth` — a valid token makes the request personal; a guest is allowed.
2. `validate(translationBodySchema)` — text, languages, mode, same-language pair.
3. `translationService.translateText` → `translationOrchestrator` → `mayuraService`.
4. Sarvam `POST /translate` with the real parameters.
5. For a signed-in user one row is inserted into `translations` with the caller's
   token (Row Level Security applies) — `user_id` comes from the verified token.
6. The response is built from the Sarvam answer only.

## Files

| Layer | File |
| --- | --- |
| Route | `backend/src/routes/translationRoutes.js` |
| Controller | `backend/src/controllers/translationController.js` |
| Validator | `backend/src/validators/translationValidator.js` |
| Service | `backend/src/services/translationService.js` |
| Orchestrator / model | `translationOrchestrator.js`, `mayuraService.js` |
| Repository | `backend/src/repositories/translations.repository.js` |
| Language config | `backend/src/config/languages.js`, `client/src/config/languages.js` |
| UI | `client/src/pages/Translator.jsx` + `client/src/components/translator/*` |

## Frontend

`/translate` — `Translator.jsx` composes `LanguageSelector` (from / to, with
auto-detect), `PerspectiveSelector` (natural / formal / classic / code-mixed,
unsupported modes disabled), `TextInput` (character counter + clear),
`TranslationToolbar` (translate, swap, clear), `TranslationLoader`,
`TranslationResult` (original + translation, copy, save).

Guests can translate; Save (and history) needs a signed-in user.
The Save button calls `POST /api/v1/saved-phrases` with the translation id.

## Tests

```bash
npm test                                   # unit + API tests (Sarvam mocked)
npm run test:integration --workspace backend   # real Sarvam calls (needs sk_... key)
```

`backend/tests/translation.api.test.js` — 16 tests: Marathi→Hindi, Hindi→Marathi,
English→Marathi, Hindi→Tamil, auto-detect, `natural` alias, guest vs signed-in,
same language, unsupported language, non-Mayura colloquial mode, >2,000 chars,
Unicode, 429, history-write failure, saved phrase.
`backend/tests-integration/translation.pairs.integration.test.js` — the same
language pairs against the live Sarvam API (skipped without a real key).
