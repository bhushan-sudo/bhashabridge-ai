import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '10000';

const { authGateway } = await import('../src/services/authGateway.js');
const { sarvamLlmHttp } = await import('../src/config/sarvam.js');
const { clearCache } = await import('../src/utils/responseCache.js');
const { createApp } = await import('../src/app.js');

// ------------------------------------------------------------------ fakes
const USER = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
const TOKEN = 'token-asha';

authGateway.getUser = async (token) => (token === TOKEN
  ? { data: { user: USER }, error: null }
  : { data: { user: null }, error: { code: 'bad_jwt', message: 'invalid JWT' } });

const EXPLANATION = {
  literalMeaning: 'You how are?',
  naturalMeaning: 'How are you?',
  conversationalMeaning: 'A friendly way of asking how someone is doing.',
  tone: { label: 'informal and friendly', formality: 'informal', description: 'Everyday words and a short question.' },
  culturalContext: { relevant: false, notes: [], caveat: 'Nothing specific to this sentence.' },
  idioms: [{ phrase: 'कसे आहात', kind: 'idiom', meaning: 'how are you', explanation: 'Standard polite greeting in Marathi.' }],
  alternatives: {
    simple: 'तुम्ही कसे आहात?', natural: 'कसे आहात तुम्ही?', formal: 'आप कैसे हैं?', casual: 'काय रे, कसा आहेस?',
  },
  confidence: 'high',
  ambiguity: '',
};

const REPHRASE = {
  alternative: 'आप कृपया कैसे हैं?',
  note: 'Adds a polite request word.',
  tone: { label: 'respectful', description: 'Polite and deferential.' },
};

const COMPARE = {
  explanation: EXPLANATION,
  alternative: 'कैसे हो तुम?',
  toneComparison: {
    original: 'casual and warm',
    primary: 'neutral',
    alternative: 'casual',
    summary: 'The alternative sounds more casual than the primary translation.',
  },
};

let llmReply = () => ({ data: { id: 'chat-1', model: 'sarvam-105b', choices: [{ message: { content: JSON.stringify(EXPLANATION) } }], usage: { total_tokens: 100 } } });
const llmCalls = [];

sarvamLlmHttp.defaults.adapter = async (config) => {
  const body = JSON.parse(config.data);
  llmCalls.push({ body, schemaName: body.response_format?.json_schema?.name });
  const reply = await llmReply(body);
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
  clearCache();
  llmCalls.length = 0;
  llmReply = () => ({
    data: { id: 'chat-1', model: 'sarvam-105b', choices: [{ message: { content: JSON.stringify(EXPLANATION) } }], usage: { total_tokens: 100 } },
  });
});

const post = (path, body, token = TOKEN) => fetch(base + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body),
});

const PAIR = {
  sourceText: 'तुम्ही कसे आहात?',
  translatedText: 'आप कैसे हैं?',
  sourceLanguage: 'mr-IN',
  targetLanguage: 'hi-IN',
};

// ------------------------------------------------------------------ tests
test('POST /ai/explain returns the validated contextual explanation', async () => {
  const res = await post('/api/v1/ai/explain', PAIR);
  assert.equal(res.status, 200);

  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.literalMeaning, 'You how are?');
  assert.equal(body.data.naturalMeaning, 'How are you?');
  assert.equal(body.data.conversationalMeaning.length > 0, true);
  assert.equal(body.data.tone.formality, 'informal');
  assert.equal(body.data.culturalContext.relevant, false);
  assert.equal(body.data.idioms[0].phrase, 'कसे आहात');
  assert.equal(body.data.alternatives.formal, 'आप कैसे हैं?');
  assert.equal(body.data.confidence, 'high');
  assert.equal(body.data.model, 'sarvam-105b');

  // one Sarvam call with the structured-output schema for the explanation
  assert.equal(llmCalls.length, 1);
  assert.equal(llmCalls[0].schemaName, 'context_explanation');
  assert.equal(llmCalls[0].body.model, 'sarvam-105b');
  assert.equal(llmCalls[0].body.response_format.json_schema.strict, true);
  assert.equal(llmCalls[0].body.reasoning_effort, 'none');
  const userMessage = JSON.parse(llmCalls[0].body.messages[1].content);
  assert.equal(userMessage.sourceText, PAIR.sourceText);
  assert.equal(userMessage.translatedText, PAIR.translatedText);
});

test('the same explanation is served from the cache — one API call, not two', async () => {
  await post('/api/v1/ai/explain', PAIR);
  const second = await post('/api/v1/ai/explain', PAIR);
  assert.equal(second.status, 200);
  assert.equal(llmCalls.length, 1);
});

test('/ai/explain needs a signed-in user', async () => {
  const res = await post('/api/v1/ai/explain', PAIR, null);
  assert.equal(res.status, 401);
  assert.equal(llmCalls.length, 0);
});

test('/ai/explain validates its body', async () => {
  const res = await post('/api/v1/ai/explain', { sourceText: 'नमस्ते', sourceLanguage: 'hi-IN', targetLanguage: 'en-IN' });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.ok(body.error.details.some((d) => d.field === 'body.translatedText'));
  assert.equal(llmCalls.length, 0);
});

test('POST /ai/rephrase rewrites in the chosen perspective', async () => {
  llmReply = () => ({
    data: { id: 'chat-2', model: 'sarvam-105b', choices: [{ message: { content: JSON.stringify(REPHRASE) } }] },
  });

  const res = await post('/api/v1/ai/rephrase', { ...PAIR, perspective: 'respectful' });
  assert.equal(res.status, 200);

  const body = await res.json();
  assert.equal(body.data.perspective, 'respectful');
  assert.equal(body.data.alternative, 'आप कृपया कैसे हैं?');
  assert.equal(body.data.tone.label, 'respectful');

  assert.equal(llmCalls[0].schemaName, 'translation_rephrase');
  assert.match(llmCalls[0].body.messages[0].content, /respectful/i);
  assert.equal(JSON.parse(llmCalls[0].body.messages[1].content).perspective, 'respectful');
});

test('every perspective is accepted, and an unknown one is rejected', async () => {
  llmReply = () => ({ data: { choices: [{ message: { content: JSON.stringify(REPHRASE) } }], model: 'sarvam-105b' } });

  for (const perspective of ['normal', 'casual', 'formal', 'friendly', 'professional', 'respectful', 'emotional']) {
    const res = await post('/api/v1/ai/rephrase', { ...PAIR, perspective });
    assert.equal(res.status, 200, perspective);
  }

  const bad = await post('/api/v1/ai/rephrase', { ...PAIR, perspective: 'sarcastic' });
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'VALIDATION_ERROR');
});

test('different perspectives are cached separately', async () => {
  llmReply = () => ({ data: { choices: [{ message: { content: JSON.stringify(REPHRASE) } }], model: 'sarvam-105b' } });

  await post('/api/v1/ai/rephrase', { ...PAIR, perspective: 'formal' });
  await post('/api/v1/ai/rephrase', { ...PAIR, perspective: 'formal' });
  await post('/api/v1/ai/rephrase', { ...PAIR, perspective: 'casual' });

  assert.equal(llmCalls.length, 2);
});

test('POST /ai/compare echoes the Mayura translation and adds the alternative, explanation and tone comparison', async () => {
  llmReply = () => ({
    data: { id: 'chat-3', model: 'sarvam-105b', choices: [{ message: { content: JSON.stringify(COMPARE) } }] },
  });

  const res = await post('/api/v1/ai/compare', { ...PAIR, perspective: 'casual', primaryModel: 'mayura:v1' });
  assert.equal(res.status, 200);

  const body = await res.json();
  assert.equal(body.data.original.text, PAIR.sourceText);
  assert.equal(body.data.primaryTranslation.text, PAIR.translatedText); // exactly what Mayura returned
  assert.equal(body.data.primaryTranslation.model, 'mayura:v1');
  assert.equal(body.data.alternative.text, 'कैसे हो तुम?');
  assert.equal(body.data.alternative.perspective, 'casual');
  assert.equal(body.data.explanation.literalMeaning, 'You how are?');
  assert.equal(body.data.toneComparison.summary.length > 0, true);

  assert.equal(llmCalls[0].schemaName, 'translation_compare');
});

test('a malformed answer from the model becomes 502 SARVAM_BAD_RESPONSE', async () => {
  llmReply = () => ({ data: { choices: [{ message: { content: 'not json at all' } }], model: 'sarvam-105b' } });

  const res = await post('/api/v1/ai/explain', PAIR);
  assert.equal(res.status, 502);
  assert.equal((await res.json()).error.code, 'SARVAM_BAD_RESPONSE');
});
