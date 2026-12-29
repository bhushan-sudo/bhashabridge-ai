import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';

// Environment must exist before the app modules are imported (env.js validates it).
process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '10000';

const { createApp } = await import('../src/app.js');

let server;
let base;

before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const postJson = (path, body) => fetch(base + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: typeof body === 'string' ? body : JSON.stringify(body),
});

test('GET /api/v1/health returns the standard envelope', async () => {
  const res = await fetch(`${base}/api/v1/health`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(typeof body.message, 'string');
  assert.equal(body.data.status, 'ok');
  assert.equal(body.data.service, 'bhashabridge-ai-api');
  assert.ok(res.headers.get('x-request-id'), 'X-Request-Id header is set');
});

test('GET /api/v1 lists the mounted modules', async () => {
  const res = await fetch(`${base}/api/v1`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.data.modules, ['auth', 'translate', 'speech', 'tts', 'ai', 'history', 'saved-phrases', 'preferences', 'languages']);
});

test('all nine module prefixes are registered (none returns 404)', async () => {
  const calls = [
    ['GET', '/api/v1/languages'],
    ['GET', '/api/v1/auth/me'],
    ['POST', '/api/v1/translate'],
    ['POST', '/api/v1/speech/transcribe'],
    ['POST', '/api/v1/tts'],
    ['POST', '/api/v1/ai/explain'],
    ['GET', '/api/v1/history'],
    ['GET', '/api/v1/saved-phrases'],
    ['GET', '/api/v1/preferences'],
  ];
  for (const [method, path] of calls) {
    const res = await fetch(base + path, { method, headers: { 'content-type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
    assert.notEqual(res.status, 404, `${method} ${path} should be registered`);
    const body = await res.json();
    assert.equal(typeof body.success, 'boolean');
  }
});

test('GET /api/v1/languages returns the 23 supported languages', async () => {
  const res = await fetch(`${base}/api/v1/languages`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.languages.length, 23);
  assert.ok(body.data.languages.some((l) => l.code === 'hi-IN'));
});

test('validation error: empty body → 400 VALIDATION_ERROR with field details', async () => {
  const res = await postJson('/api/v1/translate', {});
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.ok(Array.isArray(body.error.details));
  const fields = body.error.details.map((d) => d.field);
  assert.ok(fields.includes('body.text'));
  assert.ok(fields.includes('body.targetLanguage'));
});

test('validation error: unsupported target language → 400', async () => {
  const res = await postJson('/api/v1/translate', { text: 'नमस्ते', targetLanguage: 'xx-XX' });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.ok(body.error.details.some((d) => d.field === 'body.targetLanguage'));
});

test('validation error: text over 2000 characters → 400', async () => {
  const res = await postJson('/api/v1/translate', { text: 'x'.repeat(2001), targetLanguage: 'ta-IN' });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.ok(body.error.details.some((d) => d.field === 'body.text'));
});

test('unknown route → 404 NOT_FOUND envelope', async () => {
  const res = await fetch(`${base}/api/v1/does-not-exist`);
  assert.equal(res.status, 404);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'NOT_FOUND');
});

test('protected route without a token → 401 UNAUTHORIZED', async () => {
  const res = await fetch(`${base}/api/v1/history`);
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error.code, 'UNAUTHORIZED');
});

test('malformed JSON body → 400 INVALID_JSON (centralized error handler)', async () => {
  const res = await postJson('/api/v1/translate', '{"text": "hi"');
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'INVALID_JSON');
});

test('POST /translate calls the Mayura service and returns the translation contract', async () => {
  const { sarvamHttp } = await import('../src/config/sarvam.js');
  sarvamHttp.defaults.adapter = async (config) => ({
    data: { request_id: 'req-1', translated_text: 'வணக்கம்', source_language_code: 'hi-IN' },
    status: 200, statusText: 'OK', headers: {}, config,
  });

  // no token: guest translation, not saved to history → 200
  const res = await postJson('/api/v1/translate', { text: 'नमस्ते', targetLanguage: 'ta-IN' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.originalText, 'नमस्ते');
  assert.equal(body.data.translatedText, 'வணக்கம்');
  assert.equal(body.data.sourceLanguage, 'hi-IN');
  assert.equal(body.data.targetLanguage, 'ta-IN');
  assert.equal(body.data.modelUsed, 'mayura:v1');
  assert.equal(body.data.saved, false);
});

test('a Sarvam rate limit is surfaced as 429 SARVAM_RATE_LIMITED', async () => {
  const { sarvamHttp } = await import('../src/config/sarvam.js');
  sarvamHttp.defaults.adapter = async (config) => {
    const error = new Error('Request failed with status code 429');
    error.isAxiosError = true;
    error.response = { status: 429, data: { error: { message: 'Rate limit exceeded', code: 'rate_limit_exceeded_error' } }, headers: {}, config };
    throw error;
  };

  const res = await postJson('/api/v1/translate', { text: 'नमस्ते', targetLanguage: 'ta-IN' });
  assert.equal(res.status, 429);
  const body = await res.json();
  assert.equal(body.success, false);
  assert.equal(body.error.code, 'SARVAM_RATE_LIMITED');
});

test('speech route without a file → 400 BAD_REQUEST', async () => {
  const form = new FormData();
  form.append('targetLanguage', 'ta-IN');
  const res = await fetch(`${base}/api/v1/speech/translate`, { method: 'POST', body: form });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.code, 'BAD_REQUEST');
});

test('speech route with a non-audio file → 422 UNPROCESSABLE_ENTITY', async () => {
  const form = new FormData();
  form.append('audio', new Blob(['not audio'], { type: 'text/plain' }), 'note.txt');
  form.append('targetLanguage', 'ta-IN');
  const res = await fetch(`${base}/api/v1/speech/translate`, { method: 'POST', body: form });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.equal(body.error.code, 'UNPROCESSABLE_ENTITY');
});

test('speech route rejects a clip longer than 30 seconds', async () => {
  const form = new FormData();
  form.append('audio', new Blob([new Uint8Array(1024)], { type: 'audio/webm' }), 'clip.webm');
  form.append('targetLanguage', 'ta-IN');
  form.append('durationMs', '31000');
  const res = await fetch(`${base}/api/v1/speech/translate`, { method: 'POST', body: form });
  assert.equal(res.status, 422);
  const body = await res.json();
  assert.match(body.message, /maximum is 30 seconds/i);
});
