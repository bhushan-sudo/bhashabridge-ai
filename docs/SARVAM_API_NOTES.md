# Sarvam API notes (verified)

Checked against the official documentation on 2026-12-25. Anything that changes
here must be re-verified at the source before use.

## Authentication

All endpoints use the header `api-subscription-key: <SARVAM_API_KEY>`.
Chat completions also accept `Authorization: Bearer <key>` (OpenAI-compatible).

## 1. Translation - `POST https://api.sarvam.ai/translate`

Source: https://docs.sarvam.ai/api-reference/text/translate-text

Request body (JSON):

| Field | Required | Notes |
| --- | --- | --- |
| `input` | yes | Max 1000 chars on `mayura:v1`, 2000 on `sarvam-translate:v1` |
| `source_language_code` | yes | BCP-47 code, or `auto` for detection (`mayura:v1` only) |
| `target_language_code` | yes | BCP-47 code |
| `model` | no | `mayura:v1` (default) or `sarvam-translate:v1` |
| `mode` | no | `formal` (default), `modern-colloquial`, `classic-colloquial`, `code-mixed` (mayura only) |
| `speaker_gender` | no | `Male` or `Female` |
| `output_script` | no | `roman`, `fully-native`, `spoken-form-in-native` (mayura only) |
| `numerals_format` | no | `international` (default) or `native` |

Response: `{ request_id, translated_text, source_language_code }`

Language support:
- `mayura:v1`: hi-IN, bn-IN, ta-IN, te-IN, gu-IN, kn-IN, ml-IN, mr-IN, pa-IN, od-IN, en-IN (11)
- `sarvam-translate:v1`: all 22 scheduled Indian languages + English, formal mode only

## 2. Speech to text - `POST https://api.sarvam.ai/speech-to-text`

Source: https://docs.sarvam.ai/api-reference/speech-to-text/transcribe

- `multipart/form-data`, field `file` (WAV, MP3, AAC, FLAC, OGG/Opus, M4A/MP4, AIFF, AMR, WMA, WebM)
- Max 30 seconds per REST request (longer audio needs the Batch API)
- `model`: `saaras:v4` (recommended; `saaras:v3` is legacy)
- `mode`: `transcribe` (default), `translate` (to English), `verbatim`, `translit`, `codemix`
- `language_code`: BCP-47 code, or `unknown` for auto-detection
- Optional: `keyterms` (JSON array string, up to 50 terms, saaras:v4 only), `timestamp_granularity`
- Response: `{ request_id, transcript, language_code, language_probability, ... }`

## 3. Text to speech - `POST https://api.sarvam.ai/text-to-speech`

Source: https://docs.sarvam.ai/api-reference/text-to-speech/convert

Request body (JSON):

| Field | Required | Notes |
| --- | --- | --- |
| `text` | yes | 1-2500 characters |
| `language_code` | yes | hi-IN, bn-IN, ta-IN, te-IN, gu-IN, kn-IN, ml-IN, mr-IN, pa-IN, od-IN, en-IN |
| `model` | no | `bulbul:v3` (API default) or `bulbul:v4-flash` |
| `speaker` | no | v3 names such as `shubh`, `priya`; v4 persona IDs are not valid on v3 |
| `pace` | no | 0.5-2.0 (default 1.0) |
| `pitch` | no | -0.5 to 0.5 (default 0.0) |
| `loudness` | no | 0.1-2.5 (default 1.0) |
| `speech_sample_rate` | no | default 22050 |
| `output_audio_codec` | no | `wav` (default), `mp3`, `aac`, `flac`, `linear16`, `mulaw`, `alaw`, `opus` |

Response: `{ request_id, audios: ["<base64 audio>"] }`

## 4. Chat completion (context, tone, alternatives) - `POST https://api.sarvam.ai/v2/chat/completions`

Source: https://docs.sarvam.ai/api/token-factory/chat-completions

- OpenAI-compatible JSON: `{ model, messages: [{ role, content }], temperature, max_tokens, ... }`
- `model`: `sarvam-105b` (128K context, reasoning on by default) or `sarvam-105b-conversations` (32K, no reasoning)
- `/v1/chat/completions` is the legacy endpoint serving the same two models; V2 is the current one
- `reasoning_effort`: `none | low | medium | high | max` (set to null to turn reasoning off)

## Rate limits (pay-as-you-go, per account - checked 26 Dec 2026)

| API | Limit |
| --- | --- |
| `POST /translate` | 60 requests / minute |
| `POST /speech-to-text` (REST) | 150 requests / minute |
| `POST /text-to-speech` (REST) | 150 requests / minute |

- 429 body: `{ "error": { "message": "Rate limit exceeded", "code": "rate_limit_exceeded_error" } }`
- `402` = the account has no credits left (no retry will help).
- `503` under load should be retried like a 429.
- Responses carry no `X-RateLimit-*` headers; the dashboard shows current limits.

## Structured outputs (chat completions)

`response_format: { type: "json_schema", json_schema: { name, schema, strict: true } }`
constrains the answer to a JSON Schema; the JSON arrives as a string in
`choices[0].message.content`. `{ type: "json_object" }` gives valid JSON without a
schema. `reasoning_effort: "none"` turns thinking off on `sarvam-105b`.

## Limits worth remembering in code

- Translation: 1000 chars (`mayura:v1`) / 2000 chars (`sarvam-translate:v1`) per request - split long text by sentence
- Speech-to-text REST: 30 seconds per file
- Text-to-speech: 2500 chars per request
