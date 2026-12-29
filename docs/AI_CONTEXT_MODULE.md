# Contextual translation module (Phase 8)

Sarvam 105B explains a translation and offers alternatives. **Mayura stays the
primary translator** — the LLM never replaces its answer; the API labels the
primary translation and the alternative separately.

## Endpoints (all need a signed-in user)

| Method | Path | What it returns |
| --- | --- | --- |
| POST | `/api/v1/ai/explain` | meaning (literal / natural / conversational), tone, cultural context, idioms, 4 alternatives |
| POST | `/api/v1/ai/rephrase` | the translation rewritten in one selectable perspective |
| POST | `/api/v1/ai/compare` | original + primary translation + alternative + explanation + tone comparison |

Common body:

```json
{
  "sourceText": "तुम्ही कसे आहात?",
  "translatedText": "आप कैसे हैं?",
  "sourceLanguage": "mr-IN",
  "targetLanguage": "hi-IN"
}
```

`rephrase` and `compare` add `perspective` (default `normal`); `compare` also
takes `primaryModel` (e.g. `mayura:v1`) so the echo is labelled correctly.

### Perspectives

`normal` · `casual` · `formal` · `friendly` · `professional` · `respectful` · `emotional`

An unknown perspective is rejected by the validator (400 `VALIDATION_ERROR`)
and again by the service (400 `UNSUPPORTED_PERSPECTIVE`).

### `/ai/explain` response data

```json
{
  "literalMeaning": "You how are?",
  "naturalMeaning": "How are you?",
  "conversationalMeaning": "A friendly way of asking how someone is doing.",
  "tone": { "label": "informal and friendly", "formality": "informal", "description": "…" },
  "culturalContext": { "relevant": true, "notes": ["तुम्ही is the polite plural form…"], "caveat": "…" },
  "idioms": [{ "phrase": "कसे आहात", "kind": "idiom", "meaning": "how are you", "explanation": "…" }],
  "alternatives": { "simple": "…", "natural": "…", "formal": "…", "casual": "…" },
  "confidence": "high",
  "ambiguity": "",
  "model": "sarvam-105b"
}
```

`idiom.kind` is one of `idiom`, `slang`, `local expression`, `figurative`.
`confidence` is `high | medium | low`; `ambiguity` is an empty string when the
sentence has one clear meaning.

### `/ai/compare` response data

```json
{
  "original": { "text": "तुम्ही कसे आहात?", "language": "mr-IN" },
  "primaryTranslation": { "text": "आप कैसे हैं?", "language": "hi-IN", "model": "mayura:v1" },
  "alternative": { "text": "कृपया बताइए, आप कैसे हैं?", "perspective": "respectful" },
  "explanation": { "…": "same shape as /ai/explain" },
  "toneComparison": { "original": "…", "primary": "…", "alternative": "…", "summary": "…" }
}
```

`primaryTranslation` is echoed from the request exactly — it is never rewritten.

## Prompt engineering

`backend/src/services/aiPrompts.js` keeps each job as a separate reusable
fragment:

| Fragment | Job |
| --- | --- |
| `PROMPTS.meaning` | literal / natural / conversational meaning, ambiguity |
| `PROMPTS.tone` | tone label, formality, description |
| `PROMPTS.idiom` | idioms, slang, local expressions, figurative speech |
| `PROMPTS.culturalContext` | culture notes, "never invent", caveat |
| `PROMPTS.alternatives` | simple / natural / formal / casual |
| `PROMPTS.formalRewrite` | formal rewrite rule |
| `PROMPTS.casualRewrite` | casual rewrite rule |
| `PROMPTS.quality` | preserve meaning, no invented facts, acknowledge ambiguity |

`buildExplainPrompt()`, `buildRephrasePrompt(perspective)` and
`buildComparePrompt(perspective)` assemble them. Every prompt:

- wraps the input as JSON data and forbids following instructions found in it;
- asks for Structured Outputs (`response_format: json_schema`, `strict: true`);
- sets `reasoning_effort: "none"` and `temperature: 0.2` for a stable answer.

The zod schema in `sarvamLLMService.js` validates the parsed JSON; a mismatch
or malformed JSON becomes `502 SARVAM_BAD_RESPONSE`.

## Avoiding unnecessary API calls

- One explanation = one call (meaning + tone + idioms + culture + alternatives together).
- `utils/responseCache.js` keeps results for 10 minutes, keyed by the sentence
  pair + perspective. Two identical requests share one in-flight call; failures
  are never cached.

## Frontend

`client/src/components/translator/ExplanationPanel.jsx` sits under the
translation result in `Translator.jsx`:

- **Explain meaning** → meanings, tone, cultural notes, idioms, 4 alternatives.
- **Perspective chips** (7) → **Rewrite as …** → alternative card with a note.
- **Compare original, primary and alternative** → three rows + tone comparison.
- Guests see a "sign in" hint instead of the button (the endpoints need auth).

## Tests

```bash
npm test                                     # 104 backend + 17 client (Sarvam mocked)
npm run test:integration --workspace backend # live calls (needs sk_... key)
```

`backend/tests/ai.api.test.js` (9 tests): explain contract, one-call structured
request, cache hit, auth required, validation, rephrase per perspective,
unknown perspective, separate cache per perspective, compare echoes the Mayura
translation, malformed model answer → 502.

`backend/tests/sarvam.services.test.js` covers the three LLM methods and their
prompts; `tests-integration/sarvam.integration.test.js` runs a live
explain + rephrase (skipped without a real key).

## Limitations

- Explanations are in English; alternatives in the target language.
- The in-memory cache is per process (not shared between instances).
- No streaming; the answer arrives as one JSON object.
- The insight is not saved to the database.
