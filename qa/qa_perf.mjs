// Performance probe: latency of the main endpoints with stubbed Sarvam/DB.
process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'k';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '1000000';

const BASE = new URL('../backend/src', import.meta.url).pathname;
const { createApp } = await import(`${BASE}/app.js`);
const { authGateway } = await import(`${BASE}/services/authGateway.js`);
const { sarvamHttp, sarvamLlmHttp } = await import(`${BASE}/config/sarvam.js`);
const { translationsRepository } = await import(`${BASE}/repositories/translations.repository.js`);
const { savedPhrasesRepository } = await import(`${BASE}/repositories/savedPhrases.repository.js`);
const { preferencesRepository } = await import(`${BASE}/repositories/preferences.repository.js`);

const USER = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
authGateway.getUser = async (t) => (t === 'token-a' ? { data: { user: USER }, error: null } : { data: { user: null }, error: { code: 'bad_jwt' } });
translationsRepository.insert = async () => ({ id: 't1', createdAt: new Date().toISOString() });
translationsRepository.list = async () => ({ items: [], nextCursor: null });
savedPhrasesRepository.list = async () => ({ items: [] });
preferencesRepository.get = async () => ({ preferredLanguage: 'mr-IN', defaultTargetLanguage: 'hi-IN', preferredVoice: 'priya' });
sarvamHttp.defaults.adapter = async (config) => {
  if (config.url === '/translate') return { data: { translated_text: 'आप कैसे हैं?', source_language_code: 'mr-IN' }, status: 200, config };
  if (config.url === '/speech-to-text') return { data: { transcript: 'तुम्ही कसे आहात?', language_code: 'mr-IN', language_probability: 0.95 }, status: 200, config };
  return { data: { audios: ['UklGRg=='] }, status: 200, config };
};
sarvamLlmHttp.defaults.adapter = async (config) => ({ data: { choices: [{ message: { content: JSON.stringify({ literalMeaning: 'a', naturalMeaning: 'b', conversationalMeaning: 'c', tone: { label: 't', formality: 'informal', description: 'd' }, culturalContext: { relevant: false, notes: [], caveat: '' }, idioms: [], alternatives: { simple: 'a', natural: 'b', formal: 'c', casual: 'd' }, confidence: 'high', ambiguity: '' }) } }] }, status: 200, config });

const app = createApp();
const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
const base = `http://127.0.0.1:${server.address().port}`;

const stats = (xs) => { const a = [...xs].sort((x, y) => x - y); return { p50: a[Math.floor(a.length * 0.5)].toFixed(1), p95: a[Math.floor(a.length * 0.95)].toFixed(1) }; };
const time = async (fn) => { const t = process.hrtime.bigint(); await fn(); return Number(process.hrtime.bigint() - t) / 1e6; };

const req = (method, path, opts = {}) => fetch(base + path, { method, headers: { ...(opts.body ? { 'content-type': 'application/json' } : {}), ...(opts.token ? { authorization: `Bearer ${opts.token}` } : {}) }, body: opts.body ? JSON.stringify(opts.body) : undefined });

const bench = async (name, n, fn) => { const xs = []; for (let i = 0; i < n; i += 1) xs.push(await time(fn)); const s = stats(xs); console.log(`${name.padEnd(42)} p50 ${s.p50} ms  p95 ${s.p95} ms`); };

await bench('GET /health', 30, () => req('GET', '/api/v1/health'));
await bench('GET /languages', 30, () => req('GET', '/api/v1/languages'));
await bench('POST /translate (20 chars)', 30, () => req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'तुम्ही कसे आहात?', targetLanguage: 'hi-IN' } }));
await bench('POST /translate (2000 chars)', 30, () => req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'क'.repeat(2000), targetLanguage: 'hi-IN' } }));
await bench('GET /history', 30, () => req('GET', '/api/v1/history', { token: 'token-a' }));
await bench('POST /ai/explain', 30, () => req('POST', '/api/v1/ai/explain', { token: 'token-a', body: { sourceText: 'तुम्ही कसे आहात?', translatedText: 'आप कैसे हैं?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN' } }));

const wav = Buffer.alloc(44 + 32000);
wav.write('RIFF', 0); wav.writeUInt32LE(36 + 32000, 4); wav.write('WAVE', 8); wav.write('fmt ', 12); wav.writeUInt32LE(16, 16);
wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34);
wav.write('data', 36); wav.writeUInt32LE(32000, 40);

const upload = async (size) => {
  const form = new FormData();
  form.append('audio', new Blob([size === 'big' ? Buffer.concat([wav, Buffer.alloc(9 * 1024 * 1024)]) : wav], { type: 'audio/wav' }), 'clip.wav');
  form.append('targetLanguage', 'hi-IN');
  return fetch(`${base}/api/v1/speech/translate`, { method: 'POST', headers: { authorization: 'Bearer token-a' }, body: form });
};
await bench('POST /speech/translate (1 s wav, 32 KB)', 10, () => upload('small'));
await bench('POST /speech/translate (9 MB wav)', 5, () => upload('big'));

// concurrency
for (const n of [20, 50]) {
  const t0 = Date.now();
  const responses = await Promise.all(Array.from({ length: n }, () => req('POST', '/api/v1/translate', { token: 'token-a', body: { text: 'नमस्ते', targetLanguage: 'hi-IN' } })));
  console.log(`${n} concurrent /translate`.padEnd(42), `${Date.now() - t0} ms total`, `all 2xx: ${responses.every((r) => r.status === 201)}`);
}

const rss = process.memoryUsage().rss / 1024 / 1024;
console.log(`process RSS: ${rss.toFixed(0)} MB`);
server.close();
process.exit(0);
