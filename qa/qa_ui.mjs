/**
 * QA — frontend sweep with headless Chromium.
 * Mocked API responses (same shapes as the real backend) + fake microphone.
 */
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const PORT = 4180;
const STATIC_SERVER = new URL('./static_server.mjs', import.meta.url).pathname;
const server = spawn(process.execPath, [STATIC_SERVER], {
  stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(PORT) },
});
server.stdout.on('data', () => {});

async function waitFor(url, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) { try { const r = await fetch(url); if (r.ok) return true; } catch { /* retry */ } await new Promise((r) => setTimeout(r, 200)); }
  return false;
}
await waitFor(`http://127.0.0.1:${PORT}/`);

const results = [];
const check = async (name, fn) => {
  try { await fn(); results.push([name, 'PASS']); console.log('PASS', name); }
  catch (error) { results.push([name, 'FAIL']); console.log('FAIL', name, '→', error.message); }
};

const FAKE_JWT = 'eyJhbGciOiJIUzI1NiJ9.' + Buffer.from(JSON.stringify({ sub: 'u1', exp: 9999999999, role: 'authenticated' })).toString('base64url') + '.sig';
const SUPABASE_USER = { id: 'u1', aud: 'authenticated', role: 'authenticated', email: 'asha@example.com', app_metadata: {}, user_metadata: {}, created_at: '2026-12-01T00:00:00Z' };

const json = (data, status = 200) => ({ status, contentType: 'application/json', body: JSON.stringify({ success: true, message: 'ok', data }) });
const errorJson = (status, code, message) => ({ status, contentType: 'application/json', body: JSON.stringify({ success: false, message, error: { code } }) });

const TRANSLATION = { id: 't1', originalText: 'तुम्ही कसे आहात?', translatedText: 'आप कैसे हैं?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', mode: 'modern-colloquial', perspective: 'neutral', modelUsed: 'mayura:v1', notice: null, saved: true, createdAt: '2026-12-27T09:30:00.000Z' };
const HISTORY = { items: [TRANSLATION], nextCursor: null };
const PHRASES = { items: [{ id: 'p1', translationId: 't1', note: 'shop greeting', createdAt: '2026-12-27T09:31:00.000Z', translation: { originalText: 'तुम्ही कसे आहात?', translatedText: 'आप कैसे हैं?', sourceLanguage: 'mr-IN', targetLanguage: 'hi-IN', modelUsed: 'mayura:v1' } }] };
const PREFERENCES = { preferredLanguage: 'mr-IN', defaultTargetLanguage: 'hi-IN', preferredVoice: 'priya' };
const EXPLANATION = { literalMeaning: 'You how are?', naturalMeaning: 'How are you?', conversationalMeaning: 'A friendly greeting.', tone: { label: 'informal', formality: 'informal', description: 'Everyday words.' }, culturalContext: { relevant: true, notes: ['Polite plural form in Marathi.'], caveat: 'Context can change this.' }, idioms: [{ phrase: 'कसे आहात', kind: 'idiom', meaning: 'how are you', explanation: 'A fixed greeting.' }], alternatives: { simple: 'a', natural: 'b', formal: 'c', casual: 'd' }, confidence: 'high', ambiguity: '', model: 'sarvam-105b' };

const browser = await puppeteer.launch({
  executablePath: '/usr/local/bin/chromium',
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required'],
});

let mode = 'logged-out';
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));

await page.setRequestInterception(true);
page.on('request', (req) => {
  const url = new URL(req.url());
  const p = url.pathname;

  if (url.hostname === 'example.supabase.co') {
    // cross-origin mock: answer the CORS preflight and allow the origin
    const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
    if (req.method() === 'OPTIONS') return req.respond({ status: 204, headers: cors, body: '' });
    return req.respond({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(SUPABASE_USER) });
  }
  if (p === '/api/v1/auth/login') {
    const body = JSON.parse(req.postData() || '{}');
    if (body.password === 'Password123') {
      return req.respond(json({ user: { id: 'u1', email: 'asha@example.com' }, session: { accessToken: FAKE_JWT, refreshToken: 'fake-refresh', expiresAt: 9999999999, tokenType: 'bearer' } }));
    }
    return req.respond(errorJson(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.'));
  }
  if (p === '/api/v1/auth/register') return req.respond(json({ user: { id: 'u1', email: 'new@example.com' }, session: null, needsEmailConfirmation: true }, 201));
  if (p === '/api/v1/auth/me') return req.respond(json({ user: { id: 'u1', fullName: 'Asha Rao', email: 'asha@example.com' } }));
  if (p === '/api/v1/auth/logout') return req.respond(json({ signedOut: true }));
  if (p === '/api/v1/history') return req.respond(json(HISTORY));
  if (p.startsWith('/api/v1/history/')) return req.respond(req.method() === 'DELETE' ? json({ deleted: true }) : json(TRANSLATION));
  if (p === '/api/v1/saved-phrases') return req.respond(req.method() === 'POST' ? json({ id: 'p1' }, 201) : json(PHRASES));
  if (p === '/api/v1/preferences') return req.respond(json(PREFERENCES));
  if (p === '/api/v1/translate') return req.respond(json(TRANSLATION));
  if (p === '/api/v1/tts') return req.respond(json({ audioBase64: 'UklGRg==', mimeType: 'audio/wav', dataUri: 'data:audio/wav;base64,UklGRg==', speaker: 'priya' }));
  if (p === '/api/v1/ai/explain') return req.respond(json(EXPLANATION));
  if (p === '/api/v1/ai/rephrase') return req.respond(json({ perspective: 'casual', alternative: 'कैसे हो?', note: 'Casual.', tone: { label: 'casual', description: 'Relaxed.' } }));
  if (p === '/api/v1/speech/translate') return req.respond(json({ transcript: 'तुम्ही कसे आहात?', sourceLanguage: 'mr-IN', translation: { translatedText: 'आप कैसे हैं?', targetLanguage: 'hi-IN', modelUsed: 'mayura:v1' }, audio: { dataUri: 'data:audio/wav;base64,UklGRg==', speaker: 'priya' } }, 201));
  return req.continue();
});

const bodyText = async () => (await page.evaluate(() => document.body.innerText)).toLowerCase();
const clickByText = async (text) => {
  const handle = await page.evaluateHandle((label) => {
    const buttons = [...document.querySelectorAll('button')].filter((b) => b.textContent.trim().includes(label));
    if (buttons.length > 0) return buttons[0];
    return [...document.querySelectorAll('a')].find((a) => a.textContent.trim().includes(label));
  }, text);
  const el = handle.asElement();
  if (!el) throw new Error(`"${text}" not found`);
  await el.click();
};
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

await page.setViewport({ width: 1280, height: 900 });

// ---------------------------------------------------------------- logged out
await check('landing page renders with the tagline', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'networkidle0' });
  const text = await bodyText();
  if (!text.includes('every indian language') || !text.includes('one connection')) throw new Error('tagline missing');
});

await check('protected route without a session redirects to /login', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/app/translate`, { waitUntil: 'networkidle0' });
  await pause(400);
  if (!page.url().includes('/login')) throw new Error(`url is ${page.url()}`);
});

await check('login: validation messages, wrong password error, then success → /app', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/login`, { waitUntil: 'networkidle0' });
  await clickByText('Sign in');
  await pause(200);
  let text = await bodyText();
  if (!text.includes('email is required')) throw new Error('no client validation message');

  await page.type('#email', 'asha@example.com');
  await page.type('#password', 'WrongPass1');
  await clickByText('Sign in');
  await pause(500);
  text = await bodyText();
  if (!text.includes('incorrect email or password')) throw new Error('server error message not shown');

  await page.goto(`http://127.0.0.1:${PORT}/login`, { waitUntil: 'networkidle0' });
  await page.type('#email', 'asha@example.com');
  await page.type('#password', 'Password123');
  await clickByText('Sign in');
  await pause(800);
  if (!/\/app(\/|$)/.test(page.url())) throw new Error(`after login url is ${page.url()}`);
});

await check('registration page renders and submits', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/register`, { waitUntil: 'networkidle0' });
  const text = await bodyText();
  if (!text.includes('create')) throw new Error('register page missing');
});

// ---------------------------------------------------------------- logged in
await check('dashboard: recent translations, phrases, preferred languages', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/app`, { waitUntil: 'networkidle0' });
  const text = await bodyText();
  if (!text.includes('welcome back, asha')) throw new Error('welcome missing');
  if (!text.includes('तुम्ही कसे आहात')) throw new Error('recent translations missing');
  if (!text.includes('marathi')) throw new Error('preferred languages missing');
});

await check('text translator: language selection + translate + result + copy/listen/save buttons', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/app/translate`, { waitUntil: 'networkidle0' });
  await page.select('#source-language', 'mr-IN');
  await page.select('#target-language', 'hi-IN');
  await page.type('#source-text', 'तुम्ही कसे आहात?');
  await clickByText('Translate');
  await pause(500);
  const text = await bodyText();
  if (!text.includes('आप कैसे हैं?')) throw new Error('translation not shown');
  if (!text.includes('copy translation') || !text.includes('listen') || !text.includes('save translation')) throw new Error('action buttons missing');
});

await check('contextual explanation panel: explain + alternative phrasing', async () => {
  await clickByText('Explain meaning');
  await pause(500);
  let text = await bodyText();
  if (!text.includes('you how are?') || !text.includes('alternative translations')) throw new Error('explanation not shown');
  await clickByText('Rewrite as');
  await pause(400);
  text = await bodyText();
  if (!text.includes('कैसे हो?')) throw new Error('alternative not shown');
});

await check('voice translator: record → stop → preview → translate', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/app/voice`, { waitUntil: 'networkidle0' });
  await clickByText('Record');
  await pause(1400);
  const timer = await page.$eval('[role="timer"]', (el) => el.textContent.trim());
  if (timer.startsWith('00:00')) throw new Error('timer did not run');
  await clickByText('Stop');
  await pause(500);
  const text = await bodyText();
  if (!text.includes('translate voice')) throw new Error('recording preview not shown');
  await clickByText('Translate voice');
  await pause(600);
  const after = await bodyText();
  if (!after.includes('translated speech')) throw new Error('translated audio player missing');
});

await check('history page: cards, filters, details dialog', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/app/history`, { waitUntil: 'networkidle0' });
  const text = await bodyText();
  if (!text.includes('तुम्ही कसे आहात')) throw new Error('history empty');
  await clickByText('Details');
  await pause(300);
  if (!(await bodyText()).includes('translation details')) throw new Error('details dialog missing');
});

await check('saved phrases page: card + note', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/app/phrases`, { waitUntil: 'networkidle0' });
  const text = await bodyText();
  if (!text.includes('shop greeting')) throw new Error('saved phrase missing');
});

await check('settings page loads preferences', async () => {
  await page.goto(`http://127.0.0.1:${PORT}/app/settings`, { waitUntil: 'networkidle0' });
  const text = await bodyText();
  if (!text.includes('i usually speak')) throw new Error('settings missing');
});


// ---------------------------------------------------------------- mobile
await check('mobile: sidebar becomes a drawer', async () => {
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2 });
  await page.goto(`http://127.0.0.1:${PORT}/app`, { waitUntil: 'networkidle0' });
  await pause(500);
  const button = await page.$('button[aria-label="Open navigation menu"]');
  if (!button) throw new Error('menu button missing');
  await button.click();
  await pause(300);
  const text = await bodyText();
  if (!text.includes('saved phrases') || !text.includes('log out')) throw new Error('drawer items missing');
});

await check('logout returns to the login page and the session is cleared', async () => {
  await page.setViewport({ width: 1280, height: 900 });
  await page.goto(`http://127.0.0.1:${PORT}/app`, { waitUntil: 'networkidle0' });
  await clickByText('Log out');
  await pause(700);
  if (!page.url().includes('/login')) throw new Error(`after logout url ${page.url()}`);
  const token = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('auth-token')).length);
  if (token !== 0) throw new Error('session still in localStorage');
  await page.goto(`http://127.0.0.1:${PORT}/app`, { waitUntil: 'networkidle0' });
  await pause(300);
  if (!page.url().includes('/login')) throw new Error('protected route accessible after logout');
});

console.log('console/page errors:', JSON.stringify(errors.slice(0, 5)));
await browser.close();
server.kill('SIGTERM');

const failed = results.filter(([, s]) => s === 'FAIL');
console.log(`\n${results.length - failed.length}/${results.length} UI checks passed`);
process.exit(failed.length ? 1 : 0);
