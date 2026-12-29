/**
 * QA — API sweep for BhashaBridge AI.
 * Runs the real Express app against in-memory stores and a canned Sarvam adapter.
 * Every check prints PASS/FAIL; the process exits 1 if anything failed.
 */
process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '100000';
process.env.CLIENT_ORIGIN = 'http://localhost:5173';

const BASE = new URL('../backend/src', import.meta.url).pathname;
const { createApp } = await import(`${BASE}/app.js`);
const { AppError } = await import(`${BASE}/utils/AppError.js`);
const { authGateway } = await import(`${BASE}/services/authGateway.js`);
const { sarvamHttp, sarvamLlmHttp } = await import(`${BASE}/config/sarvam.js`);
const { translationsRepository } = await import(`${BASE}/repositories/translations.repository.js`);
const { savedPhrasesRepository } = await import(`${BASE}/repositories/savedPhrases.repository.js`);
const { preferencesRepository } = await import(`${BASE}/repositories/preferences.repository.js`);
const { profilesRepository } = await import(`${BASE}/repositories/profiles.repository.js`);
const { TEMP_AUDIO_DIR } = await import(`${BASE}/utils/audioUtils.js`);
const fs = await import('node:fs');

// ------------------------------------------------------------------ fakes
const USER_A = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
const USER_B = { id: '22222222-2222-4222-8222-222222222222', email: 'ravi@example.com', role: 'authenticated' };

authGateway.getUser = async (token) => {
  if (token === 'token-a') return { data: { user: USER_A }, error: null };
  if (token === 'token-b') return { data: { user: USER_B }, error: null };
  if (token === 'token-expired') return { data: { user: null }, error: { code: 'bad_jwt', message: 'invalid JWT: token is expired' } };
  return { data: { user: null }, error: { code: 'bad_jwt', message: 'invalid JWT' } };
};
authGateway.signUp = async ({ email }) => (email === 'taken@example.com'
  ? { data: { user: null, session: null }, error: { code: 'user_already_exists', message: 'User already registered' } }
  : { data: { user: { id: USER_A.id, email }, session: null }, error: null });
authGateway.signInWithPassword = async ({ email, password }) => (password === 'Password123'
  ? { data: { user: USER_A, session: { access_token: 'token-a', refresh_token: 'r', expires_in: 3600, expires_at: 9999999999, token_type: 'bearer' } }, error: null }
  : { data: { user: null, session: null }, error: { code: 'invalid_credentials', message: 'Invalid login credentials' } });
authGateway.signOut = async () => ({ error: null });

let db = { translations: [], phrases: [], preferences: new Map() };
let seq = 0;
const now = () => new Date(Date.UTC(2026, 11, 27, 10, 0, seq++)).toISOString();

translationsRepository.insert = async (client, row) => {
  const item = {
    id: `aaaaaaaa-0000-4000-8000-${String(seq).padStart(12, '0')}`,
    userId: row.userId,
    originalText: row.originalText, translatedText: row.translatedText,
    sourceLanguage: row.sourceLanguage, targetLanguage: row.targetLanguage,
    mode: row.translationMode, perspective: row.perspective ?? 'neutral',
    modelUsed: row.modelUsed, inputType: row.inputType ?? 'text', createdAt: now(),
  };
  db.translations.push(item);
  return { id: item.id, createdAt: item.createdAt };
};
translationsRepository.list = async (client, { userId, limit = 20, q, sourceLanguage, targetLanguage, inputType, sort = 'newest' }) => {
  let rows = db.translations.filter((t) => t.userId === userId);
  if (q) rows = rows.filter((t) => t.originalText.includes(q) || t.translatedText.includes(q));
  if (sourceLanguage) rows = rows.filter((t) => t.sourceLanguage === sourceLanguage);
  if (targetLanguage) rows = rows.filter((t) => t.targetLanguage === targetLanguage);
  if (inputType) rows = rows.filter((t) => t.inputType === inputType);
  rows = [...rows].sort((a, b) => (sort === 'oldest' ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt)));
  return { items: rows.slice(0, limit), nextCursor: rows.length > limit ? rows[limit - 1].createdAt : null };
};
translationsRepository.findById = async (client, id, userId) => db.translations.find((t) => t.id === id && t.userId === userId) ?? null;
translationsRepository.remove = async (client, id, userId) => {
  const i = db.translations.findIndex((t) => t.id === id && t.userId === userId);
  if (i === -1) return false;
  db.translations.splice(i, 1);
  db.phrases = db.phrases.filter((p) => p.translationId !== id);
  return true;
};

const toPhrase = (p) => {
  const t = db.translations.find((x) => x.id === p.translationId) ?? {};
  return { id: p.id, translationId: p.translationId, note: p.note, createdAt: p.createdAt, translation: { originalText: t.originalText, translatedText: t.translatedText, sourceLanguage: t.sourceLanguage, targetLanguage: t.targetLanguage, modelUsed: t.modelUsed } };
};
savedPhrasesRepository.insert = async (client, { userId, translationId, note }) => {
  const t = db.translations.find((x) => x.id === translationId && x.userId === userId);
  if (!t) throw AppError.forbidden('You can only save your own translations.');
  if (db.phrases.some((p) => p.userId === userId && p.translationId === translationId)) throw AppError.conflict('This translation is already saved.');
  const phrase = { id: `bbbbbbbb-0000-4000-8000-${String(seq).padStart(12, '0')}`, userId, translationId, note: note ?? null, createdAt: now() };
  db.phrases.push(phrase);
  return { id: phrase.id, translationId, note: phrase.note, createdAt: phrase.createdAt };
};
savedPhrasesRepository.list = async (client, { userId, q }) => {
  let rows = db.phrases.filter((p) => p.userId === userId).map(toPhrase);
  if (q) rows = rows.filter((p) => (p.note ?? '').includes(q) || (p.translation.originalText ?? '').includes(q) || (p.translation.translatedText ?? '').includes(q));
  return { items: rows };
};
savedPhrasesRepository.updateNote = async (client, id, note, userId) => {
  const p = db.phrases.find((x) => x.id === id && x.userId === userId);
  if (!p) return null;
  p.note = note;
  return toPhrase(p);
};
savedPhrasesRepository.remove = async (client, id, userId) => {
  const i = db.phrases.findIndex((x) => x.id === id && x.userId === userId);
  if (i === -1) return false;
  db.phrases.splice(i, 1);
  return true;
};
preferencesRepository.get = async () => ({ preferredLanguage: 'mr-IN', defaultTargetLanguage: 'hi-IN', preferredVoice: 'priya' });
preferencesRepository.upsert = async (client, userId, patch) => ({ preferredLanguage: 'mr-IN', defaultTargetLanguage: 'hi-IN', preferredVoice: 'priya', ...patch });
profilesRepository.findById = async (client, id) => ({ id, fullName: 'Asha Rao', email: 'asha@example.com', avatarUrl: null });

// canned Sarvam
let sarvamMode = 'ok';
const sarvamCalls = [];
sarvamHttp.defaults.adapter = async (config) => {
  sarvamCalls.push(config.url);
  if (sarvamMode === 'error') {
    const e = new Error('Request failed with status code 500');
    e.isAxiosError = true;
    e.response = { status: 500, data: { error: { message: 'boom' } } };
    throw e;
  }
  if (config.url === '/translate') return { data: { translated_text: 'आप कैसे हैं?', source_language_code: 'mr-IN', request_id: 'r1' }, status: 200, config };
  if (config.url === '/speech-to-text') return { data: { transcript: 'तुम्ही कसे आहात?', language_code: 'mr-IN', language_probability: 0.95 }, status: 200, config };
  if (config.url === '/text-to-speech') return { data: { audios: ['UklGRg=='], request_id: 'r2' }, status: 200, config };
  throw new Error(`unexpected ${config.url}`);
};
const EXPLANATION = {
  literalMeaning: 'You how are?', naturalMeaning: 'How are you?', conversationalMeaning: 'A friendly greeting.',
  tone: { label: 'informal', formality: 'informal', description: 'Everyday words.' },
  culturalContext: { relevant: false, notes: [], caveat: 'Nothing specific.' },
  idioms: [], alternatives: { simple: 'a', natural: 'b', formal: 'c', casual: 'd' },
  confidence: 'high', ambiguity: '',
};

sarvamLlmHttp.defaults.adapter = async (config) => {
  sarvamCalls.push(config.url);
  const schemaName = JSON.parse(config.data).response_format?.json_schema?.name;
  let payload = EXPLANATION;
  if (schemaName === 'translation_rephrase') {
    payload = { alternative: 'कैसे हो, तुम्ही?', note: 'Casual wording.', tone: { label: 'casual', description: 'Relaxed.' } };
  } else if (schemaName === 'translation_compare') {
    payload = { explanation: EXPLANATION, alternative: 'कृपया बताइए, आप कैसे हैं?', toneComparison: { original: 'informal', primary: 'neutral', alternative: 'respectful', summary: 'More formal.' } };
  }
  return { data: { id: 'chat-1', model: 'sarvam-105b', choices: [{ message: { content: JSON.stringify(payload) } }] }, status: 200, config };
};

// ------------------------------------------------------------------ server
const app = createApp();
const server = await new Promise((resolve) => { const s = app.listen(0, () => resolve(s)); });
const base = `http://127.0.0.1:${server.address().port}`;

const results = [];
async function check(name, fn) {
  try { await fn(); results.push([name, 'PASS']); console.log('PASS', name); }
  catch (error) { results.push([name, 'FAIL']); console.log('FAIL', name, '→', error.message); }
}
const req = (method, path, { token, body, headers = {} } = {}) => fetch(base + path, {
  method,
  headers: { ...(body ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
  body: body ? JSON.stringify(body) : undefined,
});

// ------------------------------------------------------------------ Phase 2: public + validation + auth
await check('GET /health → 200 envelope + security headers', async () => {
  const res = await req('GET', '/api/v1/health');
  const body = await res.json();
  if (res.status !== 200 || body.success !== true || body.data.status !== 'ok') throw new Error(`status ${res.status}`);
  if (!res.headers.get('x-request-id')) throw new Error('missing X-Request-Id');
  if (res.headers.get('x-content-type-options') !== 'nosniff') throw new Error('missing nosniff');
  if (!res.headers.get('content-security-policy')) throw new Error('missing CSP (helmet)');
  if (res.headers.get('x-powered-by')) throw new Error('x-powered-by leaked');
});

await check('unknown route → 404 NOT_FOUND envelope', async () => {
  const res = await req('GET', '/api/v1/nope');
  const body = await res.json();
  if (res.status !== 404 || body.success !== false || body.error.code !== 'NOT_FOUND') throw new Error(`status ${res.status}`);
});

await check('GET /languages → 23 languages with per-model capability', async () => {
  const body = await (await req('GET', '/api/v1/languages')).json();
  if (body.data.languages.length !== 23) throw new Error('expected 23');
  const ta = body.data.languages.find((l) => l.code === 'ta-IN');
  if (!ta.supports.mayura || !ta.supports.bulbul) throw new Error('capability flags wrong');
});

await check('malformed JSON → 400 INVALID_JSON (no stack in body)', async () => {
  const res = await fetch(`${base}/api/v1/translate`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{bad' });
  const body = await res.json();
  if (res.status !== 400 || body.error.code !== 'INVALID_JSON') throw new Error(`status ${res.status}`);
  if (JSON.stringify(body).includes('stack')) throw new Error('stack leaked');
});

await check('auth: no token → 401; garbage token → 401; expired → 401 TOKEN_EXPIRED', async () => {
  if ((await req('GET', '/api/v1/auth/me')).status !== 401) throw new Error('no token not 401');
  if ((await req('GET', '/api/v1/auth/me', { token: 'garbage' })).status !== 401) throw new Error('garbage not 401');
  const expired = await req('GET', '/api/v1/auth/me', { token: 'token-expired' });
  if (expired.status !== 401 || (await expired.json()).error.code !== 'TOKEN_EXPIRED') throw new Error('expired not TOKEN_EXPIRED');
  const malformed = await req('GET', '/api/v1/auth/me', { headers: { authorization: 'Basic abc' } });
  if (malformed.status !== 401) throw new Error('malformed header not 401');
});

await check('auth: valid token → 200 profile; register/login validation', async () => {
  const me = await req('GET', '/api/v1/auth/me', { token: 'token-a' });
  if (me.status !== 200 || (await me.json()).data.user.email !== 'asha@example.com') throw new Error('me failed');
  const bad = await req('POST', '/api/v1/auth/register', { body: { email: 'nope', password: '123' } });
  if (bad.status !== 400) throw new Error('bad register not 400');
  const taken = await req('POST', '/api/v1/auth/register', { body: { email: 'taken@example.com', password: 'Password123' } });
  if (taken.status !== 409) throw new Error(`duplicate email → ${taken.status}`);
  const login = await req('POST', '/api/v1/auth/login', { body: { email: 'asha@example.com', password: 'wrong' } });
  if (login.status !== 401) throw new Error('wrong password not 401');
});

await check('validation: empty body, wrong type, unknown field, over-long text → 400', async () => {
  const cases = [
    [{}, '/api/v1/translate'],
    [{ text: 123, targetLanguage: 'hi-IN' }, '/api/v1/translate'],
    [{ text: 'hi', targetLanguage: 'hi-IN', evil: 'x' }, '/api/v1/translate'],
    [{ text: 'क'.repeat(2001), targetLanguage: 'hi-IN' }, '/api/v1/translate'],
    [{ text: 'hi', sourceLanguage: 'hi-IN', targetLanguage: 'hi-IN' }, '/api/v1/translate'],
  ];
  for (const [body, path] of cases) {
    const res = await req('POST', path, { body });
    const json = await res.json();
    if (res.status !== 400 || json.error.code !== 'VALIDATION_ERROR' || !Array.isArray(json.error.details)) {
      throw new Error(`${JSON.stringify(body).slice(0, 40)} → ${res.status}`);
    }
  }
});

await check('validation: history query params (limit, sort, language) → 400 on bad values', async () => {
  for (const qs of ['limit=999', 'sort=weird', 'sourceLanguage=xx-XX']) {
    const res = await req('GET', `/api/v1/history?${qs}`, { token: 'token-a' });
    if (res.status !== 400) throw new Error(`${qs} → ${res.status}`);
  }
});

await check('protected endpoints refuse anonymous access', async () => {
  const paths = ['/api/v1/history', '/api/v1/saved-phrases', '/api/v1/preferences', '/api/v1/auth/me'];
  for (const p of paths) {
    if ((await req('GET', p)).status !== 401) throw new Error(`${p} not 401`);
  }
  for (const p of ['/api/v1/tts', '/api/v1/ai/explain', '/api/v1/ai/rephrase', '/api/v1/ai/compare']) {
    if ((await req('POST', p, { body: {} })).status !== 401) throw new Error(`${p} not 401`);
  }
});

// ------------------------------------------------------------------ Phase 4: workflows A–E
let workflowTranslationId = null;

await check('Workflow A: Marathi → Hindi text translation', async () => {
  const res = await req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'तुम्ही कसे आहात?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', mode: 'modern-colloquial' } });
  const body = await res.json();
  if (res.status !== 201 || body.data.translatedText !== 'आप कैसे हैं?' || body.data.sourceLanguage !== 'mr-IN') throw new Error(`status ${res.status}`);
  if (!body.data.saved || !body.data.id) throw new Error('not saved to history');
  workflowTranslationId = body.data.id;
});

await check('Workflow B: Hindi → Marathi text translation', async () => {
  const res = await req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'आप कैसे हैं?', sourceLanguage: 'hi-IN', targetLanguage: 'mr-IN', mode: 'formal' } });
  const body = await res.json();
  if (res.status !== 201 || body.data.targetLanguage !== 'mr-IN') throw new Error(`status ${res.status}`);
});

await check('Workflow C: Marathi speech → transcript → Hindi translation → Hindi speech', async () => {
  const wav = Buffer.alloc(44 + 32000);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + 32000, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(32000, 40);

  const form = new FormData();
  form.append('audio', new Blob([wav], { type: 'audio/wav' }), 'clip.wav');
  form.append('targetLanguage', 'hi-IN');
  form.append('durationMs', '1000');

  const res = await fetch(`${base}/api/v1/speech/translate`, { method: 'POST', headers: { authorization: 'Bearer token-a' }, body: form });
  const body = await res.json();
  if (res.status !== 201) throw new Error(`status ${res.status}`);
  if (body.data.saved !== true) throw new Error('voice translation not saved to history');
  if (body.data.transcript !== 'तुम्ही कसे आहात?') throw new Error('transcript wrong');
  if (body.data.translation.translatedText !== 'आप कैसे हैं?') throw new Error('translation wrong');
  if (!body.data.audio.dataUri.startsWith('data:audio/wav;base64,')) throw new Error('no audio');
  // temp file removed after the request
  await new Promise((r) => setTimeout(r, 150));
  const left = fs.existsSync(TEMP_AUDIO_DIR) ? fs.readdirSync(TEMP_AUDIO_DIR).length : 0;
  if (left !== 0) throw new Error(`${left} temp audio files left behind`);
});

await check('Workflow D: primary translation → explanation → alternative phrasing', async () => {
  const explain = await req('POST', '/api/v1/ai/explain', { token: 'token-a', body: { sourceText: 'तुम्ही कसे आहात?', translatedText: 'आप कैसे हैं?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN' } });
  const e = await explain.json();
  if (explain.status !== 200 || !e.data.literalMeaning || !e.data.alternatives) throw new Error(`explain ${explain.status}`);

  const rephrase = await req('POST', '/api/v1/ai/rephrase', { token: 'token-a', body: { sourceText: 'तुम्ही कसे आहात?', translatedText: 'आप कैसे हैं?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', perspective: 'casual' } });
  if (rephrase.status !== 200) throw new Error(`rephrase ${rephrase.status}`);

  const compare = await req('POST', '/api/v1/ai/compare', { token: 'token-a', body: { sourceText: 'तुम्ही कसे आहात?', translatedText: 'आप कैसे हैं?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', perspective: 'respectful', primaryModel: 'mayura:v1' } });
  const c = await compare.json();
  if (compare.status !== 200 || c.data.primaryTranslation.text !== 'आप कैसे हैं?') throw new Error('primary translation not echoed');
});

await check('Workflow E: translate → save → history → reopen → saved phrase', async () => {
  if (!workflowTranslationId) throw new Error('no translation id from workflow A');

  const save = await req('POST', '/api/v1/saved-phrases', { token: 'token-a', body: { translationId: workflowTranslationId, note: 'shop greeting' } });
  if (save.status !== 201) throw new Error(`save ${save.status}`);

  const history = await (await req('GET', '/api/v1/history', { token: 'token-a' })).json();
  if (!history.data.items.some((i) => i.id === workflowTranslationId)) throw new Error('translation missing from history');

  const reopen = await req('GET', `/api/v1/history/${workflowTranslationId}`, { token: 'token-a' });
  if (reopen.status !== 200) throw new Error(`reopen ${reopen.status}`);

  const phrases = await (await req('GET', '/api/v1/saved-phrases?q=shop', { token: 'token-a' })).json();
  if (!phrases.data.items.some((p) => p.translationId === workflowTranslationId)) throw new Error('phrase not found by search');
});

await check('history filters work: q, sourceLanguage, sort, inputType', async () => {
  const byLang = await (await req('GET', '/api/v1/history?sourceLanguage=hi-IN', { token: 'token-a' })).json();
  if (!byLang.data.items.every((i) => i.sourceLanguage === 'hi-IN')) throw new Error('sourceLanguage filter ignored');

  const bySearch = await (await req('GET', `/api/v1/history?q=${encodeURIComponent('आप कैसे')}`, { token: 'token-a' })).json();
  if (bySearch.data.items.length === 0) throw new Error('search returned nothing');

  const voice = await (await req('GET', '/api/v1/history?inputType=voice', { token: 'token-a' })).json();
  if (voice.data.items.length === 0 || !voice.data.items.every((i) => i.inputType === 'voice')) throw new Error('voice translations missing from history');

  const oldest = await (await req('GET', '/api/v1/history?sort=oldest', { token: 'token-a' })).json();
  const newest = await (await req('GET', '/api/v1/history?sort=newest', { token: 'token-a' })).json();
  if (oldest.data.items[0].id === newest.data.items[0].id && oldest.data.items.length > 1) throw new Error('sort ignored');
});

// ------------------------------------------------------------------ isolation
await check('user isolation: B cannot see/open/delete A\'s translation or phrase', async () => {
  const listB = await (await req('GET', '/api/v1/history', { token: 'token-b' })).json();
  if (listB.data.items.length !== 0) throw new Error('B sees A\'s history');

  if ((await req('GET', `/api/v1/history/${workflowTranslationId}`, { token: 'token-b' })).status !== 404) throw new Error('B opened A\'s translation');
  if ((await req('DELETE', `/api/v1/history/${workflowTranslationId}`, { token: 'token-b' })).status !== 404) throw new Error('B deleted A\'s translation');

  const phrasesA = await (await req('GET', '/api/v1/saved-phrases', { token: 'token-a' })).json();
  const phraseId = phrasesA.data.items[0].id;
  if ((await req('DELETE', `/api/v1/saved-phrases/${phraseId}`, { token: 'token-b' })).status !== 404) throw new Error('B deleted A\'s phrase');
  if ((await req('PATCH', `/api/v1/saved-phrases/${phraseId}`, { token: 'token-b', body: { note: 'hacked' } })).status !== 404) throw new Error('B edited A\'s phrase');
});

// ------------------------------------------------------------------ security
await check('CORS: allowed origin echoed, unknown origin not allowed', async () => {
  const ok = await req('GET', '/api/v1/health', { headers: { origin: 'http://localhost:5173' } });
  if (ok.headers.get('access-control-allow-origin') !== 'http://localhost:5173') throw new Error('allowed origin missing');

  const bad = await req('GET', '/api/v1/health', { headers: { origin: 'http://evil.example' } });
  if (bad.headers.get('access-control-allow-origin') === 'http://evil.example') throw new Error('evil origin allowed');
});

await check('responses never contain the Sarvam key or upstream error internals', async () => {
  const res = await req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'नमस्ते', targetLanguage: 'hi-IN' } });
  const text = await res.text();
  if (text.includes('test-sarvam-key') || text.includes('api-subscription-key')) throw new Error('key leaked');

  sarvamMode = 'error';
  const failed = await req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'नमस्ते', targetLanguage: 'hi-IN' } });
  sarvamMode = 'ok';
  const failedText = await failed.text();
  if (failed.status !== 502) throw new Error(`upstream failure → ${failed.status}`);
  if (failedText.includes('test-sarvam-key') || failedText.includes('stack')) throw new Error('leak on error');
});

await check('SQL/PostgREST injection in the search term is neutralised', async () => {
  const term = encodeURIComponent("x'); drop table translations;--");
  const res = await req('GET', `/api/v1/history?q=${term}`, { token: 'token-a' });
  if (res.status !== 200) throw new Error(`status ${res.status}`);
  // the stored data is still intact
  const after = await (await req('GET', '/api/v1/history', { token: 'token-a' })).json();
  if (after.data.items.length === 0) throw new Error('data gone');
});

await check('XSS payload is stored as plain text in a JSON response (no HTML)', async () => {
  const payload = '<img src=x onerror=alert(1)>';
  const res = await req('POST', '/api/v1/translate', { token: 'token-a', body: { text: payload, targetLanguage: 'hi-IN' } });
  const body = await res.json();
  if (!res.headers.get('content-type').includes('application/json')) throw new Error('not json');
  if (body.data.originalText !== payload) throw new Error('payload altered');
});

await check('upload validation: missing file 400, wrong type 422, oversize 413', async () => {
  const noFile = new FormData();
  noFile.append('targetLanguage', 'hi-IN');
  if ((await fetch(`${base}/api/v1/speech/translate`, { method: 'POST', headers: { authorization: 'Bearer token-a' }, body: noFile })).status !== 400) throw new Error('missing file not 400');

  const badType = new FormData();
  badType.append('audio', new Blob(['hello'], { type: 'text/plain' }), 'a.txt');
  badType.append('targetLanguage', 'hi-IN');
  if ((await fetch(`${base}/api/v1/speech/translate`, { method: 'POST', headers: { authorization: 'Bearer token-a' }, body: badType })).status !== 422) throw new Error('bad type not 422');

  const big = new FormData();
  big.append('audio', new Blob([Buffer.alloc(11 * 1024 * 1024)], { type: 'audio/webm' }), 'big.webm');
  big.append('targetLanguage', 'hi-IN');
  if ((await fetch(`${base}/api/v1/speech/translate`, { method: 'POST', headers: { authorization: 'Bearer token-a' }, body: big })).status !== 413) throw new Error('oversize not 413');
});

await check('preferences: GET returns defaults, PUT validates', async () => {
  const get = await req('GET', '/api/v1/preferences', { token: 'token-a' });
  if (get.status !== 200) throw new Error(`get ${get.status}`);
  const put = await req('PUT', '/api/v1/preferences', { token: 'token-a', body: { preferredVoice: 'neha' } });
  if (put.status !== 200) throw new Error(`put ${put.status}`);
  if ((await req('PUT', '/api/v1/preferences', { token: 'token-a', body: {} })).status !== 400) throw new Error('empty put not 400');
});

// ------------------------------------------------------------------ performance
await check('performance: health < 100 ms, translate < 300 ms, 30 concurrent requests OK', async () => {
  const time = async (fn) => { const t = process.hrtime.bigint(); await fn(); return Number(process.hrtime.bigint() - t) / 1e6; };

  const health = await time(() => req('GET', '/api/v1/health'));
  if (health > 100) throw new Error(`health ${health.toFixed(1)} ms`);

  const translate = await time(() => req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'नमस्ते', targetLanguage: 'hi-IN' } }));
  if (translate > 300) throw new Error(`translate ${translate.toFixed(1)} ms`);

  const started = Date.now();
  const responses = await Promise.all(Array.from({ length: 30 }, (_, i) => (i % 2 === 0
    ? req('GET', '/api/v1/health')
    : req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'नमस्ते', targetLanguage: 'hi-IN' } }))));
  const elapsed = Date.now() - started;
  if (responses.some((r) => r.status >= 500)) throw new Error('5xx under concurrency');
  console.log(`     30 concurrent requests in ${elapsed} ms`);
});

server.close();

const failed = results.filter(([, s]) => s === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} checks passed`);
process.exit(failed.length ? 1 : 0);
