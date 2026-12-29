# Sarvam AI services (Phase 5)

The service layer that talks to Sarvam AI. Every model has its own file, its own
request builder and its own error mapping; `translationOrchestrator.js` only
decides the order of calls.

Verified against docs.sarvam.ai on 26 December 2026.

## 1. Verified API facts

| Capability | Endpoint | Model id | Auth |
| --- | --- | --- | --- |
| Text translation | `POST /translate` | `mayura:v1` (default), `sarvam-translate:v1` | `api-subscription-key` header |
| Speech to text | `POST /speech-to-text` (multipart) | `saaras:v4` | `api-subscription-key` header |
| Text to speech | `POST /text-to-speech` | `bulbul:v3` (default) | `api-subscription-key` header |
| Context / alternatives | `POST /v2/chat/completions` | `sarvam-105b` | `api-subscription-key` header |

Base URL `https://api.sarvam.ai` (override with `SARVAM_API_BASE_URL`).

### Translation (`POST /translate`)

Body: `input` (1–1,000 chars for `mayura:v1`, 1–2,000 for `sarvam-translate:v1`),
`source_language_code` (BCP-47 or `auto` — mayura only), `target_language_code`,
`model`, `mode` (`formal` default, `modern-colloquial`, `classic-colloquial`,
`code-mixed` — mayura only), `speaker_gender` (`Male`/`Female`),
`output_script` (`roman`, `fully-native`, `spoken-form-in-native` — mayura only),
`numerals_format` (`international` / `native`).
Response: `request_id`, `translated_text`, `source_language_code`.

- `mayura:v1`: 11 languages (hi, bn, ta, te, gu, kn, ml, mr, pa, od, en-IN).
- `sarvam-translate:v1`: all 22 scheduled Indian languages + English, **formal mode only**.

### Speech to text (`POST /speech-to-text`)

`multipart/form-data` with `file` (WAV, MP3, AAC, FLAC, OGG/Opus, M4A, WebM …),
`model=saaras:v4`, `mode` (`transcribe` default, `translate`, `verbatim`, `translit`,
`codemix`), `language_code` (BCP-47 or `unknown`), optional `keyterms`.
Max **30 seconds** per REST request, 16 kHz mono recommended.
Response: `transcript`, `language_code`, `language_probability`, `request_id`.

### Text to speech (`POST /text-to-speech`)

Body: `text` (1–2,500 chars), `language_code` (11 languages), `model`,
`speaker` (bulbul:v3 names: shubh, priya, neha … 37 voices), `pace` 0.5–2.0,
`speech_sample_rate` (22050 default), `output_audio_codec` (`wav` default).
Response: `request_id`, `audios` — an array of base64 audio strings.

### Chat completions (`POST /v2/chat/completions`)

OpenAI-compatible: `model=sarvam-105b`, `messages`, `temperature`, `max_tokens`,
`reasoning_effort` (`none` turns thinking off), and Structured Outputs through
`response_format: { type: "json_schema", json_schema: { name, schema, strict: true } }`.
The structured answer arrives as a JSON string in `choices[0].message.content`.
`/v1/chat/completions` is the legacy endpoint — this project uses V2.

### Rate limits (pay-as-you-go plan, per Sarvam account)

| API | Limit |
| --- | --- |
| Text translation (`/translate`) | 60 req/min |
| Speech to text (REST) | 150 req/min |
| Text to speech (REST) | 150 req/min |
| Chat completions | separate pool (see Dashboard → Rate Limits) |

`429 { "error": { "message": "Rate limit exceeded", "code": "rate_limit_exceeded_error" } }`
means back off; `402` means the account has no credits (a retry will not help);
`503` is treated like a `429`.

## 2. Service files

```
backend/src/config/sarvam.js            axios instances (sarvamHttp, sarvamLlmHttp), endpoints, model config
backend/src/utils/sarvamError.js        one error mapper for every Sarvam failure
backend/src/services/mayuraService.js   text translation
backend/src/services/saarasService.js   speech recognition
backend/src/services/bulbulService.js   text to speech
backend/src/services/sarvamLLMService.js contextual understanding (sarvam-105b)
backend/src/services/translationOrchestrator.js  the flows that combine them
```

| Service | Methods |
| --- | --- |
| `mayuraService` | `translate(input)`, `plan(input)`, `languageSupport()`, `isMayuraLanguage(code)` |
| `saarasService` | `transcribe(input)`, `validateAudio(file, { durationMs })` |
| `bulbulService` | `synthesize(input)`, `listSpeakers()`, `isLanguageSupported(code)` |
| `sarvamLLMService` | `analyzeContext(input)`, `suggestAlternatives(input)` |
| `translationOrchestrator` | `translateText`, `transcribe`, `synthesizeSpeech`, `translateVoice`, `explainContext`, `suggestAlternatives` |

### Model selection (Mayura vs Sarvam-Translate)

`mayuraService.plan()` decides:

| Situation | Model | Mode |
| --- | --- | --- |
| Target language in the 11 Mayura languages, text ≤ 1,000 chars | `mayura:v1` | the requested mode |
| Mayura language, text > 1,000 chars | `sarvam-translate:v1` | `formal` + notice |
| Target language is one of the other 12 scheduled languages | `sarvam-translate:v1` | `formal` + notice |
| Text > 2,000 chars | — | 400 `TEXT_TOO_LONG` |

The result carries `modelUsed`, `modeUsed` and a `notice` string whenever the
requested option could not be honoured.

## 3. API endpoints now wired to the services

| Method | Path | Service call |
| --- | --- | --- |
| POST | `/api/v1/translate` | `mayuraService.translate` |
| POST | `/api/v1/speech/transcribe` | `saarasService.transcribe` |
| POST | `/api/v1/speech/translate` | orchestrator: Saaras → Mayura → Bulbul |
| POST | `/api/v1/tts` | `bulbulService.synthesize` |
| POST | `/api/v1/ai/context` | `sarvamLLMService.analyzeContext` |
| POST | `/api/v1/ai/alternatives` | `sarvamLLMService.suggestAlternatives` |

### Example: translate

```bash
curl -X POST http://localhost:5000/api/v1/translate \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <supabase access token>" \
  -d '{"text":"नमस्ते, आप कैसे हैं?","sourceLanguage":"auto","targetLanguage":"ta-IN","mode":"modern-colloquial"}'
```

```json
{
  "success": true,
  "message": "Translation completed",
  "data": {
    "translatedText": "வணக்கம், நீங்கள் எப்படி இருக்கிறீர்கள்?",
    "sourceLanguageCode": "hi-IN",
    "targetLanguage": "ta-IN",
    "modelUsed": "mayura:v1",
    "modeUsed": "modern-colloquial",
    "notice": null,
    "requestId": "..."
  }
}
```

### Example: voice to voice

```bash
curl -X POST http://localhost:5000/api/v1/speech/translate \
  -F "audio=@clip.webm;type=audio/webm" \
  -F "targetLanguage=ta-IN" \
  -F "speaker=priya" \
  -F "durationMs=4200"
```

```json
{
  "success": true,
  "data": {
    "transcript": "नमस्ते, आप कैसे हैं?",
    "sourceLanguage": "hi-IN",
    "sourceLanguageProbability": 0.97,
    "translation": { "translatedText": "…", "modelUsed": "mayura:v1", "…": "…" },
    "audio": { "audioBase64": "UklGR…", "mimeType": "audio/wav", "dataUri": "data:audio/wav;base64,UklGR…" }
  }
}
```

### Calling a service directly (Node)

```js
import { mayuraService } from './src/services/mayuraService.js';
import { bulbulService } from './src/services/bulbulService.js';
import { sarvamLLMService } from './src/services/sarvamLLMService.js';

const t = await mayuraService.translate({ text: 'नमस्ते', targetLanguage: 'ta-IN' });

const speech = await bulbulService.synthesize({ text: t.translatedText, languageCode: 'ta-IN', speaker: 'priya' });
// speech.dataUri is ready for an <audio src="...">

const insight = await sarvamLLMService.analyzeContext({
  sourceText: 'नमस्ते, कैसे हो?', translatedText: 'Hello, how are you?',
  sourceLanguage: 'hi-IN', targetLanguage: 'en-IN',
});
// insight.tone, insight.idioms, insight.culturalNotes, insight.alternatives.{formal,neutral,informal}
```

## 4. Error handling

Every Sarvam failure is mapped by `utils/sarvamError.js` to one `AppError`:

| Situation | HTTP | `error.code` |
| --- | --- | --- |
| Sarvam rejects the API key (401/403) | 502 | `SARVAM_AUTH_FAILED` |
| Account out of credits (402) | 502 | `SARVAM_CREDITS_EXHAUSTED` |
| Rate limit (429 / `rate_limit_exceeded_error`) | 429 | `SARVAM_RATE_LIMITED` |
| Request rejected by Sarvam (400/422) | 422 | `SARVAM_INVALID_REQUEST` |
| Sarvam unavailable (503) or 5xx | 502 | `SARVAM_UNAVAILABLE` / `SARVAM_UPSTREAM_ERROR` |
| No answer in time | 504 | `SARVAM_TIMEOUT` |
| Network down / DNS / refused | 502 | `SARVAM_UNREACHABLE` |
| 200 but the body is not what we expect | 502 | `SARVAM_BAD_RESPONSE` |
| Unsupported language / mode / speaker | 400 | `UNSUPPORTED_LANGUAGE`, `UNSUPPORTED_TRANSLATION_MODE`, `UNSUPPORTED_SPEAKER`, … |
| Text too long | 400 | `TEXT_TOO_LONG` |
| Audio wrong type / empty | 422 | `AUDIO_INVALID` |
| Audio longer than 30 s | 422 | `AUDIO_TOO_LONG` |
| File above the size cap | 413 | `PAYLOAD_TOO_LARGE` |
| No speech recognised | 422 | `NO_SPEECH_DETECTED` |
| Language of the recording unknown | 422 | `LANGUAGE_NOT_DETECTED` |

## 5. Testing

### Unit tests (mocked Sarvam)

```bash
cd backend && npm test
```

`tests/sarvam.services.test.js` replaces the axios adapter of `sarvamHttp` /
`sarvamLlmHttp` with a fake, so the real request-building and response-parsing
code runs against canned answers. It covers: the exact request bodies, model
fallback, limit rejections, response validation, and every error mapping above.

### Integration tests (real Sarvam API)

```bash
cd backend && npm run test:integration
```

`tests-integration/sarvam.integration.test.js` calls the live API — Mayura
(hi → ta, plus the Assamese fallback), Bulbul, Saaras (transcribing the audio
Bulbul just produced), Sarvam 105B context analysis, and the full voice pipeline.

The tests run only when `backend/.env` holds a real `SARVAM_API_KEY` (the key
starts with `sk_`). Without it they are skipped, not failed.

## 6. Remaining limitations

- **No persistence yet** — a translation is returned but not written to
  `translations`; that is the history module's job.
- **No retry / backoff** on 429 or 503; the client gets the error and can retry.
- **30-second clips only** — the REST speech endpoint limit; longer audio needs
  the Sarvam Batch API.
- **Text over 2,000 characters** is rejected, not chunked by sentence.
- **Bulbul v3 only** — the newer `bulbul:v4-flash` persona voices are not wired.
- **Sarvam 105B covers 10 Indian languages + English**; for the other 12
  scheduled languages the insight is best-effort.
- **No caching** of context insights — every request calls the model again.
- **Rate limits are per Sarvam account**, not per app user; the API-level rate
  limiter is the only per-user protection.
- **Usage logs** (`usage_logs` table) are not written yet.
