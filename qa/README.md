# QA scripts

Portable checks that run the real Express app (stubbed Sarvam + in-memory stores)
and the built client in headless Chromium.

```bash
npm test                              # 126 backend + 17 client tests
npm run test:integration -w backend   # live Sarvam (needs a real sk_... key)
node qa/qa_api.mjs                    # 23 API checks: auth, validation, workflows A–E, security, performance
node qa/qa_ratelimit.mjs              # 429 after RATE_LIMIT_MAX requests
node qa/qa_perf.mjs                   # latency / large payload / concurrency probe
npm run build -w client && \
  VITE_SUPABASE_URL=https://example.supabase.co VITE_SUPABASE_ANON_KEY=dummy npm run build -w client && \
  node qa/qa_ui.mjs                   # 13 browser checks (mocked API + fake microphone)
node qa/qa_session_expiry.mjs         # 401 TOKEN_EXPIRED → session cleared → /login
```

`qa_ui.mjs` and `qa_session_expiry.mjs` need Chromium (`PUPPETEER_EXECUTABLE_PATH`
or `/usr/local/bin/chromium`) and a client build made with a Supabase URL
(the value is never contacted — every request is intercepted).
