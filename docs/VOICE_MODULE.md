# Voice translation module (Phase 7)

Speak in any Indian language → transcript → translation → spoken translation.

```
microphone → MediaRecorder (webm/opus)
   → POST /api/v1/speech/translate (multipart)
   → Saaras v4   (mode = transcribe → transcript in the spoken language)
   → Mayura      (transcript → target language)
   → Bulbul v3   (translated text → WAV speech, target-language voice)
   → JSON { transcript, sourceLanguage, translation, audio }
   → browser audio player
```

## Backend

| File | Role |
| --- | --- |
| `middleware/uploadMiddleware.js` | multer disk storage (temp dir, random name), MIME allow-list, size cap, duration check, cleanup |
| `utils/audioUtils.js` | temp dir, safe delete, MIME→extension, WAV header duration probe |
| `controllers/speechController.js` | reads `req.file` + `req.body`, calls the service |
| `routes/speechRoutes.js` | `POST /speech/transcribe`, `POST /speech/translate` |
| `services/translationOrchestrator.js` | Saaras → Mayura → Bulbul order |
| `services/saarasService.js` / `mayuraService.js` / `bulbulService.js` | model calls |

### Endpoints

`POST /api/v1/speech/translate` — `multipart/form-data`

| Field | Required | Notes |
| --- | --- | --- |
| `audio` | yes | ≤ 10 MB, audio/webm, ogg, mp3, wav, m4a, flac, aac … |
| `targetLanguage` | yes | one of the 11 Bulbul languages |
| `sourceLanguage` | no | BCP-47 or `auto` (default) — Saaras gets `unknown` for auto |
| `speaker` | no | bulbul:v3 voice; default is the language's voice |
| `durationMs` | no | clip length from the browser (≤ 30 000) |
| `mode` | no | `formal` (default) … |

Response `201`:

```json
{
  "success": true,
  "message": "Voice translation completed",
  "data": {
    "transcript": "तुम्ही कसे आहात?",
    "sourceLanguage": "mr-IN",
    "sourceLanguageProbability": 0.96,
    "translation": { "translatedText": "आप कैसे हैं?", "targetLanguage": "hi-IN", "modelUsed": "mayura:v1", "modeUsed": "formal", "notice": null },
    "audio": { "audioBase64": "UklGR…", "mimeType": "audio/wav", "dataUri": "data:audio/wav;base64,…", "speaker": "priya", "languageCode": "hi-IN" }
  }
}
```

`POST /api/v1/speech/transcribe` — audio → transcript + detected language only.

### Upload rules

- multipart/form-data, one file in the field `audio`.
- MIME allow-list; anything else → `422`.
- 10 MB cap → `413 PAYLOAD_TOO_LARGE`.
- Duration ≤ 30 s: the WAV header is read when the clip is a WAV, the
  browser-reported `durationMs` otherwise — the longer of the two counts →
  `422 AUDIO_TOO_LONG`.
- The clip is written to `os.tmpdir()/bhashabridge-audio` with a random name
  and **deleted when the response ends** (success or failure).

### Saaras stays in transcribe mode

`translationOrchestrator.transcribe` always passes `mode: "transcribe"` to
Saaras — never `translate`. The transcript is in the language that was spoken;
Mayura does the translation into the target language.

### Voices

`bulbulService.defaultSpeaker(language)` picks the default voice per target
language (hi-IN priya, en-IN ishita, te-IN neha, gu-IN priya, otherwise shubh).
A caller can override it with `speaker` — any of the 37 bulbul:v3 voices.

## Frontend

| File | Role |
| --- | --- |
| `pages/VoiceTranslator.jsx` | the screen: language + voice selectors, record, translate, results |
| `components/voice/VoiceRecorder.jsx` | MediaRecorder: record / pause / resume / stop / cancel, timer, live waveform |
| `components/voice/AudioWaveform.jsx` | bar visualisation of the input levels |
| `components/voice/TranscriptionResult.jsx` | transcript + translation |
| `components/voice/AudioPlayer.jsx` | play / pause / replay / download with time display |
| `lib/audio.js` | MIME picking, time formatting, permission error messages |
| `services/speechService.js` | multipart calls to /speech/translate and /speech/transcribe |

- `pickRecordingMimeType()` checks `MediaRecorder.isTypeSupported` for
  webm/opus → webm → ogg/opus → ogg → mp4 before recording starts.
- Recording auto-stops at 30 seconds.
- The clip stays in the browser (Blob URL) until the user presses Translate;
  "Discard and record again" revokes it.
- Output: the original recording player, the transcript, the translated text
  and the translated speech player (downloadable as `translation.wav`).

## Privacy

- No audio is stored in the database.
- The temp file lives only for the duration of the request and is removed on
  response finish.
- Nothing is written to a public bucket; the audio travels back as base64 in
  the API response only.

## Errors

| Situation | What the user sees |
| --- | --- |
| Microphone permission denied | "Microphone permission was denied…" (browser) |
| No microphone / mic busy | "No microphone was found…" / "The microphone is busy…" |
| Nothing recorded | "No audio was recorded. Please try again." |
| Wrong MIME / empty file | 422 `AUDIO_INVALID` / `UNPROCESSABLE_ENTITY` |
| Clip > 30 s | 422 `AUDIO_TOO_LONG` |
| Silence / no speech | 422 `NO_SPEECH_DETECTED` |
| Language not detected | 422 `LANGUAGE_NOT_DETECTED` |
| Saaras failure | 502 `SARVAM_*` |
| Translation failure | 502 `TRANSLATION_UPSTREAM_ERROR` / `SARVAM_*` |
| Bulbul failure | 502 `TTS_UPSTREAM_ERROR` / `SARVAM_*` |
| Network down | "Could not reach the server…" |

## Tests

```bash
npm test                                     # 93 backend + 17 client, Sarvam mocked
npm run test:integration --workspace backend # live Sarvam calls (needs sk_... key)
```

`backend/tests/speech.api.test.js` (14 tests): the full pipeline with the right
parameters (Saaras `mode=transcribe`, Mayura detected source, Bulbul target
language + voice), temp-file cleanup, MIME/size/duration rejections (including a
31-second WAV rejected by its header), Saaras/Mayura/Bulbul failures, silence,
transcribe-only endpoint.

`backend/tests-integration/voice.integration.test.js` (live): Bulbul speaks a
Marathi / Hindi / English sentence, then the whole pipeline translates it —
skipped without a real key.

## Limitations

- Voice translations are not written to the history table yet.
- Pause/resume depends on the browser (Chrome, Edge, Firefox support it on MediaRecorder).
- Clips over 30 s are rejected (REST speech limit); the Batch API is not wired.
- Recording needs HTTPS (or localhost) — `getUserMedia` is unavailable on plain HTTP.
