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
const { sarvamHttp } = await import('../src/config/sarvam.js');
const { createApp } = await import('../src/app.js');

// ------------------------------------------------------------------ fakes
const USER = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
const TOKEN = 'token-asha';

authGateway.getUser = async (token) => (token === TOKEN
  ? { data: { user: USER }, error: null }
  : { data: { user: null }, error: { code: 'bad_jwt', message: 'invalid JWT' } });

let insertedRows = [];
let insertShouldFail = false;
translationsRepository.insert = async (client, row) => {
  if (insertShouldFail) throw new Error('database is down');
  insertedRows.push(row);
  return { id: 'tr-0001', createdAt: '2026-12-26T10:00:00.000Z' };
};

let savedPhrases = [];
savedPhrasesRepository.insert = async (client, row) => {
  savedPhrases.push(row);
  return { id: 'ph-0001', translationId: row.translationId, note: row.note ?? null, createdAt: '2026-12-26T10:01:00.000Z' };
};

// Sarvam is replaced at the axios adapter: request building still runs for real.
let sarvamReply = async () => ({ data: { translated_text: 'आप कैसे हैं?', source_language_code: 'mr-IN', request_id: 'req-1' } });
const sarvamCalls = [];
sarvamHttp.defaults.adapter = async (config) => {
  sarvamCalls.push(JSON.parse(config.data));
  const reply = await sarvamReply(config);
  if (reply.error) throw reply.error;
  return { data: reply.data, status: 200, statusText: 'OK', headers: {}, config };
};

// ------------------------------------------------------------------ server
let server;
let base;

before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});
after(() => new Promise((resolve) => server.close(resolve)));

beforeEach(() => {
  insertedRows = [];
  savedPhrases = [];
  sarvamCalls.length = 0;
  insertShouldFail = false;
  sarvamReply = async () => ({ data: { translated_text: 'आप कैसे हैं?', source_language_code: 'mr-IN', request_id: 'req-1' } });
});

const translate = (body, token) => fetch(`${base}/api/v1/translate`, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body),
});

// ------------------------------------------------------------------ tests
test('Marathi → Hindi: returns the contract and saves one history row', async () => {
  const res = await translate({
    text: 'तुम्ही कसे आहात?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', mode: 'modern-colloquial',
  }, TOKEN);

  assert.equal(res.status, 201);
  const body = await res.json();

  assert.equal(body.success, true);
  assert.equal(body.data.originalText, 'तुम्ही कसे आहात?');
  assert.equal(body.data.translatedText, 'आप कैसे हैं?');
  assert.equal(body.data.sourceLanguage, 'mr-IN');
  assert.equal(body.data.targetLanguage, 'hi-IN');
  assert.equal(body.data.modelUsed, 'mayura:v1');
  assert.equal(body.data.saved, true);
  assert.equal(body.data.id, 'tr-0001');

  // the Sarvam call used the real parameters
  assert.equal(sarvamCalls.length, 1);
  assert.equal(sarvamCalls[0].model, 'mayura:v1');
  assert.equal(sarvamCalls[0].source_language_code, 'mr-IN');
  assert.equal(sarvamCalls[0].target_language_code, 'hi-IN');
  assert.equal(sarvamCalls[0].mode, 'modern-colloquial');

  // the history row carries the authenticated user's id, never one from the body
  assert.equal(insertedRows.length, 1);
  assert.equal(insertedRows[0].userId, USER.id);
  assert.equal(insertedRows[0].originalText, 'तुम्ही कसे आहात?');
  assert.equal(insertedRows[0].translatedText, 'आप कैसे हैं?');
  assert.equal(insertedRows[0].sourceLanguage, 'mr-IN');
  assert.equal(insertedRows[0].targetLanguage, 'hi-IN');
  assert.equal(insertedRows[0].translationMode, 'modern-colloquial');
  assert.equal(insertedRows[0].modelUsed, 'mayura:v1');
  assert.equal(insertedRows[0].inputType, 'text');
});

test('Hindi → Marathi, English → Marathi, Hindi → Tamil all go through Mayura', async () => {
  const pairs = [
    { text: 'आप कैसे हैं?', sourceLanguage: 'hi-IN', targetLanguage: 'mr-IN', reply: 'तुम्ही कसे आहात?' },
    { text: 'Where is the station?', sourceLanguage: 'en-IN', targetLanguage: 'mr-IN', reply: 'स्टेशन कुठे आहे?' },
    { text: 'नमस्ते', sourceLanguage: 'hi-IN', targetLanguage: 'ta-IN', reply: 'வணக்கம்' },
  ];

  for (const pair of pairs) {
    sarvamReply = async () => ({ data: { translated_text: pair.reply, source_language_code: pair.sourceLanguage } });
    const res = await translate({ text: pair.text, sourceLanguage: pair.sourceLanguage, targetLanguage: pair.targetLanguage, mode: 'formal' }, TOKEN);
    assert.equal(res.status, 201, `${pair.sourceLanguage} → ${pair.targetLanguage}`);
    const body = await res.json();
    assert.equal(body.data.translatedText, pair.reply);
    assert.equal(body.data.sourceLanguage, pair.sourceLanguage);
    assert.equal(body.data.targetLanguage, pair.targetLanguage);
  }
  assert.equal(sarvamCalls.length, 3);
});

test('source "auto": the detected language comes back as sourceLanguage', async () => {
  const res = await translate({ text: 'तुम्ही कसे आहात?', sourceLanguage: 'auto', targetLanguage: 'hi-IN', mode: 'formal' }, TOKEN);
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.data.sourceLanguage, 'mr-IN');
  assert.equal(sarvamCalls[0].source_language_code, 'auto');
});

test('mode "natural" is accepted and sent to Sarvam as modern-colloquial', async () => {
  const res = await translate({ text: 'तुम्ही कसे आहात?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', mode: 'natural' }, TOKEN);
  assert.equal(res.status, 201);
  assert.equal(sarvamCalls[0].mode, 'modern-colloquial');
  assert.equal((await res.json()).data.mode, 'modern-colloquial');
});

test('a guest gets the translation but nothing is saved (200)', async () => {
  const res = await translate({ text: 'तुम्ही कसे आहात?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', mode: 'formal' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.translatedText, 'आप कैसे हैं?');
  assert.equal(body.data.saved, false);
  assert.equal(body.data.id, null);
  assert.equal(insertedRows.length, 0);
});

test('an expired token is rejected before any translation happens', async () => {
  const res = await translate({ text: 'नमस्ते', targetLanguage: 'hi-IN' }, 'token-expired');
  assert.equal(res.status, 401);
  assert.equal(sarvamCalls.length, 0);
  assert.equal(insertedRows.length, 0);
});

test('empty text is rejected with 400 and no Sarvam call', async () => {
  const res = await translate({ text: '   ', targetLanguage: 'hi-IN' }, TOKEN);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.ok(body.error.details.some((d) => d.field === 'body.text'));
  assert.equal(sarvamCalls.length, 0);
});

test('the same source and target language is rejected', async () => {
  const res = await translate({ text: 'नमस्ते', sourceLanguage: 'hi-IN', targetLanguage: 'hi-IN' }, TOKEN);
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.ok(body.error.details.some((d) => d.field === 'body.targetLanguage' && /different/i.test(d.message)));
  assert.equal(sarvamCalls.length, 0);
});

test('an unsupported language is rejected', async () => {
  const res = await translate({ text: 'hello', targetLanguage: 'xx-XX' }, TOKEN);
  assert.equal(res.status, 400);
  assert.equal(sarvamCalls.length, 0);
});

test('a colloquial mode is refused for the 12 non-Mayura languages, formal works via sarvam-translate:v1', async () => {
  const colloquial = await translate({ text: 'नमस्ते', targetLanguage: 'as-IN', mode: 'modern-colloquial' }, TOKEN);
  assert.equal(colloquial.status, 400);
  const body = await colloquial.json();
  assert.ok(body.error.details.some((d) => d.field === 'body.mode'));
  assert.equal(sarvamCalls.length, 0);

  sarvamReply = async () => ({ data: { translated_text: 'নমস্কাৰ', source_language_code: 'hi-IN' } });
  const formal = await translate({ text: 'नमस्ते', targetLanguage: 'as-IN', mode: 'formal' }, TOKEN);
  assert.equal(formal.status, 201);
  assert.equal(sarvamCalls[0].model, 'sarvam-translate:v1');
  assert.equal((await formal.json()).data.modelUsed, 'sarvam-translate:v1');
});

test('text longer than 2,000 characters is rejected', async () => {
  const res = await translate({ text: 'क'.repeat(2001), targetLanguage: 'hi-IN' }, TOKEN);
  assert.equal(res.status, 400);
  assert.equal(sarvamCalls.length, 0);
});

test('Unicode survives untouched: Devanagari, matras, ZWJ and emoji', async () => {
  const text = 'तुम्ही कसे आहात? 🙏 क्षमा करा — "अवतरण"';
  sarvamReply = async () => ({ data: { translated_text: 'आप कैसे हैं? 🙏', source_language_code: 'mr-IN' } });
  const res = await translate({ text, sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN' }, TOKEN);
  const body = await res.json();
  assert.equal(body.data.originalText, text);
  assert.equal(body.data.translatedText, 'आप कैसे हैं? 🙏');
  assert.equal(sarvamCalls[0].input, text);
});

test('a Sarvam rate limit returns 429 and saves nothing', async () => {
  sarvamReply = async () => {
    const error = new Error('Request failed with status code 429');
    error.isAxiosError = true;
    error.response = { status: 429, data: { error: { message: 'Rate limit exceeded', code: 'rate_limit_exceeded_error' } } };
    return { error };
  };
  const res = await translate({ text: 'नमस्ते', targetLanguage: 'hi-IN' }, TOKEN);
  assert.equal(res.status, 429);
  assert.equal((await res.json()).error.code, 'SARVAM_RATE_LIMITED');
  assert.equal(insertedRows.length, 0);
});

test('a failed history write still returns the translation, flagged as not saved', async () => {
  insertShouldFail = true;
  const res = await translate({ text: 'तुम्ही कसे आहात?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN' }, TOKEN);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.translatedText, 'आप कैसे हैं?');
  assert.equal(body.data.saved, false);
  assert.match(body.data.notice, /could not be saved/i);
});

test('POST /saved-phrases saves a translation for its owner', async () => {
  const res = await fetch(`${base}/api/v1/saved-phrases`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ translationId: 'aaaaaaaa-0001-4000-8000-000000000001' }),
  });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.data.id, 'ph-0001');
  assert.equal(savedPhrases[0].userId, USER.id);
  assert.equal(savedPhrases[0].translationId, 'aaaaaaaa-0001-4000-8000-000000000001');
});

test('POST /saved-phrases needs a signed-in user', async () => {
  const res = await fetch(`${base}/api/v1/saved-phrases`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ translationId: 'tr-0001' }),
  });
  assert.equal(res.status, 401);
});
