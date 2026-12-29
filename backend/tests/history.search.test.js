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
const { sanitizeSearchTerm } = await import('../src/utils/search.js');
const { createApp } = await import('../src/app.js');

// keep the real query builders - the API tests below replace them with an in-memory store
const realTranslationsList = translationsRepository.list;
const realSavedPhrasesList = savedPhrasesRepository.list;

// ------------------------------------------------------------------ two users
const USER_A = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
const USER_B = { id: '22222222-2222-4222-8222-222222222222', email: 'ravi@example.com', role: 'authenticated' };
const TOKEN_A = 'token-asha';
const TOKEN_B = 'token-ravi';

authGateway.getUser = async (token) => {
  if (token === TOKEN_A) return { data: { user: USER_A }, error: null };
  if (token === TOKEN_B) return { data: { user: USER_B }, error: null };
  return { data: { user: null }, error: { code: 'bad_jwt', message: 'invalid JWT' } };
};

const A_TRANSLATION = {
  id: 'aaaaaaaa-0001-4000-8000-000000000001', userId: USER_A.id,
  originalText: 'तुम्ही कसे आहात?', translatedText: 'आप कैसे हैं?',
  sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', mode: 'modern-colloquial',
  perspective: 'neutral', modelUsed: 'mayura:v1', inputType: 'text', createdAt: '2026-12-27T10:00:00.000Z',
};
const B_TRANSLATION = {
  id: 'bbbbbbbb-0001-4000-8000-000000000001', userId: USER_B.id,
  originalText: 'नमस्ते', translatedText: 'வணக்கம்',
  sourceLanguage: 'hi-IN', targetLanguage: 'ta-IN', mode: 'formal',
  perspective: 'neutral', modelUsed: 'mayura:v1', inputType: 'voice', createdAt: '2026-12-26T10:00:00.000Z',
};

// in-memory store that behaves like the RLS-protected tables: every query is
// scoped to the authenticated user's id (the service must always pass it).
let store = [];
let lastListParams = null;

translationsRepository.list = async (client, params) => {
  lastListParams = params;
  return { items: store.filter((t) => t.userId === params.userId), nextCursor: null };
};
translationsRepository.findById = async (client, id, userId) =>
  store.find((t) => t.id === id && t.userId === userId) ?? null;
translationsRepository.remove = async (client, id, userId) => {
  const index = store.findIndex((t) => t.id === id && t.userId === userId);
  if (index === -1) return false;
  store.splice(index, 1);
  return true;
};

let phrases = [];
savedPhrasesRepository.list = async (client, params) => ({ items: phrases.filter((p) => p.userId === params.userId) });
savedPhrasesRepository.remove = async (client, id, userId) => {
  const index = phrases.findIndex((p) => p.id === id && p.userId === userId);
  if (index === -1) return false;
  phrases.splice(index, 1);
  return true;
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
  store = [{ ...A_TRANSLATION }, { ...B_TRANSLATION }];
  phrases = [
    { id: 'cccccccc-0001-4000-8000-000000000001', userId: USER_A.id, note: 'shop', translationId: A_TRANSLATION.id },
    { id: 'cccccccc-0002-4000-8000-000000000002', userId: USER_B.id, note: 'hello', translationId: B_TRANSLATION.id },
  ];
  lastListParams = null;
});

const call = (method, path, token, body) => fetch(base + path, {
  method,
  headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: body ? JSON.stringify(body) : undefined,
});

// ------------------------------------------------------------------ ownership tests
test('each user sees only their own translations', async () => {
  const a = await (await call('GET', '/api/v1/history', TOKEN_A)).json();
  const b = await (await call('GET', '/api/v1/history', TOKEN_B)).json();

  assert.deepEqual(a.data.items.map((i) => i.id), [A_TRANSLATION.id]);
  assert.deepEqual(b.data.items.map((i) => i.id), [B_TRANSLATION.id]);
  assert.equal(lastListParams.userId, USER_B.id, 'the service passes the authenticated user id');
});

test('a user cannot open or delete another user\'s translation', async () => {
  const open = await call('GET', `/api/v1/history/${A_TRANSLATION.id}`, TOKEN_B);
  assert.equal(open.status, 404);

  const del = await call('DELETE', `/api/v1/history/${A_TRANSLATION.id}`, TOKEN_B);
  assert.equal(del.status, 404);

  assert.equal(store.length, 2, 'nothing was deleted');
  assert.ok(store.some((t) => t.id === A_TRANSLATION.id));
});

test('a user can delete their own translation', async () => {
  const res = await call('DELETE', `/api/v1/history/${A_TRANSLATION.id}`, TOKEN_A);
  assert.equal(res.status, 200);
  assert.deepEqual(store.map((t) => t.id), [B_TRANSLATION.id]);
});

test('a user cannot delete another user\'s saved phrase; own phrase can be deleted', async () => {
  const foreign = await call('DELETE', '/api/v1/saved-phrases/cccccccc-0001-4000-8000-000000000001', TOKEN_B);
  assert.equal(foreign.status, 404);
  assert.equal(phrases.length, 2);

  const own = await call('DELETE', '/api/v1/saved-phrases/cccccccc-0002-4000-8000-000000000002', TOKEN_B);
  assert.equal(own.status, 200);
  assert.deepEqual(phrases.map((p) => p.id), ['cccccccc-0001-4000-8000-000000000001']);
});

test('a userId in the query string or body is never trusted', async () => {
  // the query string is stripped by the validator; the body is rejected by .strict()
  const list = await (await call('GET', `/api/v1/history?userId=${USER_B.id}`, TOKEN_A)).json();
  assert.deepEqual(list.data.items.map((i) => i.id), [A_TRANSLATION.id]);
  assert.equal(lastListParams.userId, USER_A.id);

  const create = await call('POST', '/api/v1/saved-phrases', TOKEN_A, {
    translationId: A_TRANSLATION.id, userId: USER_B.id,
  });
  assert.equal(create.status, 400, 'unknown field userId is rejected');
});

test('history endpoints need a signed-in user', async () => {
  assert.equal((await call('GET', '/api/v1/history')).status, 401);
  assert.equal((await call('GET', `/api/v1/history/${A_TRANSLATION.id}`)).status, 401);
  assert.equal((await call('DELETE', `/api/v1/history/${A_TRANSLATION.id}`)).status, 401);
});

test('filters and sort are passed from the query string to the repository', async () => {
  await call('GET', '/api/v1/history?q=नमस्ते&sourceLanguage=hi-IN&targetLanguage=ta-IN&inputType=voice&sort=oldest&limit=10', TOKEN_A);
  assert.equal(lastListParams.q, 'नमस्ते');
  assert.equal(lastListParams.sourceLanguage, 'hi-IN');
  assert.equal(lastListParams.targetLanguage, 'ta-IN');
  assert.equal(lastListParams.inputType, 'voice');
  assert.equal(lastListParams.sort, 'oldest');
  assert.equal(lastListParams.limit, 10);
});

test('an invalid filter value is rejected with 400', async () => {
  const res = await call('GET', '/api/v1/history?sourceLanguage=xx-XX', TOKEN_A);
  assert.equal(res.status, 400);
});

// ------------------------------------------------------------------ query builder
function fakeClient(resultByTable) {
  const queries = [];

  const makeQuery = (table) => {
    const ops = [];
    const result = resultByTable[table] ?? { data: [], error: null };
    const q = {
      ops,
      select: (cols) => { ops.push(['select', cols]); return q; },
      eq: (col, val) => { ops.push(['eq', col, val]); return q; },
      lt: (col, val) => { ops.push(['lt', col, val]); return q; },
      gt: (col, val) => { ops.push(['gt', col, val]); return q; },
      or: (expr) => { ops.push(['or', expr]); return q; },
      order: (col, opts) => { ops.push(['order', col, opts]); return q; },
      limit: (n) => { ops.push(['limit', n]); return q; },
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject),
    };
    return q;
  };

  return {
    queries,
    from(table) {
      const q = makeQuery(table);
      queries.push({ table, q });
      return q;
    },
  };
}

test('history query: filters, search, sort and cursor are built correctly', async () => {
  const rows = [
    { id: 'r1', source_text: 'a', translated_text: 'b', source_language: 'hi-IN', target_language: 'ta-IN', translation_mode: 'formal', perspective: 'neutral', model_used: 'mayura:v1', input_type: 'text', created_at: '2026-12-27T10:00:00Z' },
    { id: 'r2', source_text: 'c', translated_text: 'd', source_language: 'hi-IN', target_language: 'ta-IN', translation_mode: 'formal', perspective: 'neutral', model_used: 'mayura:v1', input_type: 'text', created_at: '2026-12-26T10:00:00Z' },
    { id: 'r3', source_text: 'e', translated_text: 'f', source_language: 'hi-IN', target_language: 'ta-IN', translation_mode: 'formal', perspective: 'neutral', model_used: 'mayura:v1', input_type: 'text', created_at: '2026-12-25T10:00:00Z' },
  ];
  const client = fakeClient({ translations: { data: rows, error: null } });

  const page = await realTranslationsList(client, {
    userId: USER_A.id, limit: 2, cursor: '2026-12-28T00:00:00Z', q: 'नमस्ते',
    sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', inputType: 'text', sort: 'oldest',
  });

  const ops = client.queries[0].q.ops;
  assert.deepEqual(ops.find((o) => o[0] === 'eq' && o[1] === 'user_id'), ['eq', 'user_id', USER_A.id]);
  assert.ok(ops.some((o) => o[0] === 'or' && o[1].includes('source_text.ilike.%नमस्ते%')));
  assert.ok(ops.some((o) => o[0] === 'or' && o[1].includes('translated_text.ilike.%नमस्ते%')));
  assert.deepEqual(ops.find((o) => o[0] === 'eq' && o[1] === 'source_language'), ['eq', 'source_language', 'mr-IN']);
  assert.deepEqual(ops.find((o) => o[0] === 'eq' && o[1] === 'target_language'), ['eq', 'target_language', 'hi-IN']);
  assert.deepEqual(ops.find((o) => o[0] === 'eq' && o[1] === 'input_type'), ['eq', 'input_type', 'text']);
  assert.deepEqual(ops.find((o) => o[0] === 'gt'), ['gt', 'created_at', '2026-12-28T00:00:00Z']);
  assert.deepEqual(ops.find((o) => o[0] === 'order'), ['order', 'created_at', { ascending: true }]);
  assert.deepEqual(ops.find((o) => o[0] === 'limit'), ['limit', 3]); // limit + 1 to detect more pages

  // 3 rows returned for limit 2 → a full page and a cursor for the next one
  assert.equal(page.items.length, 2);
  assert.equal(page.nextCursor, '2026-12-26T10:00:00Z');
  assert.equal(page.items[0].originalText, 'a');
  assert.equal(page.items[0].mode, 'formal');
  assert.equal(page.items[0].perspective, 'neutral');
  assert.equal(page.items[0].modelUsed, 'mayura:v1');
});

test('history query: newest first by default and lt cursor', async () => {
  const client = fakeClient({ translations: { data: [], error: null } });
  await realTranslationsList(client, { userId: USER_A.id, cursor: '2026-12-20T00:00:00Z' });
  const ops = client.queries[0].q.ops;
  assert.deepEqual(ops.find((o) => o[0] === 'order'), ['order', 'created_at', { ascending: false }]);
  assert.deepEqual(ops.find((o) => o[0] === 'lt'), ['lt', 'created_at', '2026-12-20T00:00:00Z']);
});

test('saved phrase search: matches the note or the translation text', async () => {
  const client = fakeClient({
    translations: { data: [{ id: 'tr-1' }, { id: 'tr-2' }], error: null },
    saved_phrases: { data: [], error: null },
  });

  await realSavedPhrasesList(client, { userId: USER_A.id, q: 'greeting' });

  const translationQuery = client.queries.find((entry) => entry.table === 'translations');
  const phraseQuery = client.queries.find((entry) => entry.table === 'saved_phrases');

  assert.ok(translationQuery.q.ops.some((o) => o[0] === 'or' && o[1].includes('source_text.ilike.%greeting%')));

  const phraseOps = phraseQuery.q.ops;
  const orExpr = phraseOps.find((o) => o[0] === 'or')[1];
  assert.ok(orExpr.includes('note.ilike.%greeting%'));
  assert.ok(orExpr.includes('translation_id.in.(tr-1,tr-2)'));
  assert.deepEqual(phraseOps.find((o) => o[0] === 'eq' && o[1] === 'user_id'), ['eq', 'user_id', USER_A.id]);
});

test('search terms are sanitised for PostgREST filter syntax', () => {
  assert.equal(sanitizeSearchTerm('hello, (world)%'), 'hello world');
  assert.equal(sanitizeSearchTerm('  नमस्ते   दुनिया '), 'नमस्ते दुनिया');
  assert.equal(sanitizeSearchTerm('a*b'), 'a b');
});
