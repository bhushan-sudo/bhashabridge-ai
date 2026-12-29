# BhashaBridge AI — frontend (Phase 9)

React 19 + Vite + Tailwind + React Router + Axios + lucide-react + supabase-js.

**Brand:** BhashaBridge AI — *Every Indian Language. One Connection.*
**Look:** dark navy (`navy-*`) + violet accent (`brand-*`), rounded cards, light content area,
responsive sidebar shell.

## Pages

| Route | Page | Notes |
| --- | --- | --- |
| `/` | Landing | hero, features, how it works, CTA |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | auth pages | on a navy gradient backdrop |
| `/app` | Dashboard | welcome, quick translate, shortcuts, recent translations, saved phrases, preferred languages |
| `/app/translate` | Text translator | two panels: source (language, perspective, text, counter, mic shortcut) and target (language, translation, copy / listen / save) |
| `/app/voice` | Voice translator | recorder, waveform, transcript, translation, audio player |
| `/app/assistant` | AI assistant | sentence pair → meaning, tone, culture, idioms, alternatives, comparison |
| `/app/history` | History | paginated list, type filter, delete, "use again" |
| `/app/phrases` | Saved phrases | list, edit note, delete |
| `/app/settings` | Settings | preferred language, default target language, voice |
| `/app/profile` | Profile | name, email, sign out |
| `*` | 404 | links home / dashboard |

Old links `/translate`, `/voice`, `/profile` redirect into `/app/...`.

Everything under `/app` sits behind `ProtectedRoute` (redirects to `/login` and returns
to the page afterwards) inside `AppLayout` — a dark sidebar on desktop and a
slide-over drawer on mobile.

## Components

```
components/layout/AppLayout.jsx     sidebar + mobile drawer + <Outlet/>
components/translator/*             LanguageSelector, PerspectiveSelector, TextInput,
                                    TranslationToolbar, TranslationLoader, TranslationResult,
                                    ExplanationPanel
components/voice/*                  VoiceRecorder, AudioWaveform, AudioPlayer, TranscriptionResult
components/AuthCard.jsx, FormField.jsx, ProtectedRoute.jsx
```

## API layer

- `lib/api.js` — axios instance (`VITE_API_BASE_URL`, default `/api/v1`), request
  interceptor adds `Authorization: Bearer <supabase access token>`, `getApiError()`
  normalises every error to `{ status, code, message, details }`.
- Services: `translationService`, `speechService`, `ttsService`, `aiService`,
  `historyService`, `phrasesService`, `preferencesService`, `authService`.
- The browser never calls Sarvam; every call goes through the Express API.

## Accessibility

- semantic landmarks (`header`, `nav aria-label="Main"`, `main`, `section` with `aria-label`)
- every control has a label (`label for`, `aria-label`), errors use `role="alert"`
- keyboard focus is always visible (`:focus-visible` ring in `index.css`)
- the mobile menu is a `role="dialog"` with `aria-modal` and an accessible close button
- results use `aria-live="polite"`; icon-only buttons carry `aria-label`

## Tests

`client/tests` — node:test for the pure helpers (`validation`, `languages`, `audio`).

Headless Chromium pass (mocked API): every page renders, the sidebar and mobile
drawer navigate, translate → listen (TTS) → save works, no console errors.
