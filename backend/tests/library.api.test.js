import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '10000';

const { authGateway } = await import('../src/services/authGateway.js');
const { translationsRepository } = await import('../src/repositories/translations.repository.js');
const { savedPhrasesRepository } = await import('../src/repositories/savedPhrases.repository.js');
const { preferencesRepository } = await import('../src/repositories/preferences.repository.js');
const { createApp } = await import('../src/app.js');

const USER = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
const TOKEN = 'token-asha';
authGateway.getUser = async (token) => (token === TOKEN
  ? { data: { user: USER }, error: null }
  : { data: { user: null }, error: { code: 'bad_jwt', message: 'invalid JWT' } });

const TRANSLATION = {
  id: 'aaaaaaaa-0001-4000-8000-000000000001',
  originalText: 'तुम्ही कसे आहात?',
  translatedText: 'आप कैसे हैं?',
  sourceLanguage: 'mr-IN',
  targetLanguage: 'hi-IN',
  mode: 'modern-colloquial',
  modelUsed: 'mayura:v1',
  inputType: 'text',
  createdAt: '2026-12-27T10:00:00.000Z',
};

let calls = [];
translationsRepository.list = async (client, params) => { calls.push(['history.list', params]); return { items: [TRANSLATION], nextCursor: null }; };
translationsRepository.findById = async (client, id) => (id === TRANSLATION.id ? TRANSLATION : null);
translationsRepository.remove = async (client, id) => id === TRANSLATION.id;

const PHRASE_ID = 'cccccccc-0001-4000-8000-000000000001';

savedPhrasesRepository.list = async (client, params) => { calls.push(['phrases.list', params]); return { items: [{ id: PHRASE_ID, translationId: TRANSLATION.id, note: 'greeting', translation: { originalText: 'a', translatedText: 'b' } }] }; };
savedPhrasesRepository.updateNote = async (client, id, note) => (id === PHRASE_ID ? { id, translationId: TRANSLATION.id, note } : null);
savedPhrasesRepository.remove = async (client, id) => id === PHRASE_ID;

preferencesRepository.get = async () => ({ id: 'pref-1', preferredLanguage: 'mr-IN', defaultTargetLanguage: 'hi-IN', preferredVoice: 'priya', updatedAt: '2026-12-27T10:00:00Z' });
preferencesRepository.upsert = async (client, userId, patch) => { calls.push(['prefs.upsert', { userId, patch }]); return { preferredLanguage: 'mr-IN', defaultTargetLanguage: 'hi-IN', preferredVoice: 'priya', ...patch }; };

let server;
let base;
before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));
beforeEach(() => { calls = []; });

const api = (method, path, body) => fetch(base + path, {
  method,
  headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` },
  body: body ? JSON.stringify(body) : undefined,
});

test('GET /history lists the signed-in user\'s translations with a cursor', async () => {
  const res = await api('GET', '/api/v1/history?limit=5');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.items[0].originalText, 'तुम्ही कसे आहात?');
  assert.equal(body.data.items[0].translatedText, 'आप कैसे हैं?');
  assert.equal(body.data.nextCursor, null);
  assert.equal(calls[0][1].userId, USER.id);
  assert.equal(calls[0][1].limit, 5);
});

test('GET /history/:id returns one translation and 404 for an unknown id', async () => {
  const ok = await api('GET', `/api/v1/history/${TRANSLATION.id}`);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).data.id, TRANSLATION.id);

  const missing = await api('GET', '/api/v1/history/bbbbbbbb-0001-4000-8000-000000000009');
  assert.equal(missing.status, 404);
  assert.equal((await missing.json()).error.code, 'NOT_FOUND');
});

test('DELETE /history/:id deletes and reports a missing row', async () => {
  const ok = await api('DELETE', `/api/v1/history/${TRANSLATION.id}`);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).data.deleted, true);

  const missing = await api('DELETE', '/api/v1/history/bbbbbbbb-0001-4000-8000-000000000009');
  assert.equal(missing.status, 404);
});

test('GET /saved-phrases lists the phrase book', async () => {
  const res = await api('GET', '/api/v1/saved-phrases?limit=10');
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.items[0].note, 'greeting');
  assert.equal(body.data.items[0].translation.translatedText, 'b');
});

test('PATCH /saved-phrases/:id updates the note, 404 when missing', async () => {
  const ok = await api('PATCH', `/api/v1/saved-phrases/${PHRASE_ID}`, { note: 'new note' });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).data.note, 'new note');

  const missing = await api('PATCH', '/api/v1/saved-phrases/cccccccc-0002-4000-8000-000000000002', { note: 'x' });
  assert.equal(missing.status, 404);
});

test('DELETE /saved-phrases/:id removes a phrase', async () => {
  const ok = await api('DELETE', `/api/v1/saved-phrases/${PHRASE_ID}`);
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).data.deleted, true);
});

test('GET /preferences returns the user defaults, PUT updates them', async () => {
  const get = await api('GET', '/api/v1/preferences');
  assert.equal(get.status, 200);
  const current = await get.json();
  assert.equal(current.data.preferredLanguage, 'mr-IN');

  const put = await api('PUT', '/api/v1/preferences', { preferredLanguage: 'ta-IN', preferredVoice: 'neha' });
  assert.equal(put.status, 200);
  assert.equal((await put.json()).data.preferredLanguage, 'ta-IN');
  assert.equal(calls[0][1].userId, USER.id);
});

test('PUT /preferences rejects an empty body and an unknown field', async () => {
  const empty = await api('PUT', '/api/v1/preferences', {});
  assert.equal(empty.status, 400);

  const unknown = await api('PUT', '/api/v1/preferences', { theme: 'dark' });
  assert.equal(unknown.status, 400);
});

test('the library endpoints need a signed-in user', async () => {
  for (const path of ['/api/v1/history', '/api/v1/saved-phrases', '/api/v1/preferences']) {
    const res = await fetch(base + path);
    assert.equal(res.status, 401, path);
  }
});
