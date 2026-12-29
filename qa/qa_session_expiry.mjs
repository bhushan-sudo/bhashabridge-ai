// Session expiry: a 401 TOKEN_EXPIRED from the API must clear the local session and land on /login.
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';

const PORT = 4182;
const STATIC_SERVER = new URL('./static_server.mjs', import.meta.url).pathname;
const server = spawn(process.execPath, [STATIC_SERVER], { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, PORT: String(PORT) } });
server.stdout.on('data', () => {});
const waitFor = async (u, ms = 15000) => { const end = Date.now() + ms; while (Date.now() < end) { try { const r = await fetch(u); if (r.ok) return true; } catch {} await new Promise(r => setTimeout(r, 200)); } return false; };
await waitFor(`http://127.0.0.1:${PORT}/`);

const browser = await puppeteer.launch({ executablePath: '/usr/local/bin/chromium', headless: 'new', args: ['--no-sandbox', '--disable-dev-shm-usage'] });
const page = await browser.newPage();
await page.evaluateOnNewDocument(() => {
  localStorage.setItem('sb-example-auth-token', JSON.stringify({
    access_token: 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1MSIsImV4cCI6OTk5OTk5OTk5OX0.sig', refresh_token: 'r', token_type: 'bearer', expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: { id: 'u1', email: 'asha@example.com', aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
  }));
});
await page.setRequestInterception(true);
let historyStatus = 200;
page.on('request', (req) => {
  const url = new URL(req.url());
  if (url.hostname === 'example.supabase.co') return req.respond({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify({ id: 'u1', email: 'asha@example.com' }) });
  if (url.pathname === '/api/v1/auth/me') return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { user: { id: 'u1', fullName: 'Asha Rao', email: 'asha@example.com' } } }) });
  if (url.pathname === '/api/v1/history') {
    if (historyStatus === 401) return req.respond({ status: 401, contentType: 'application/json', body: JSON.stringify({ success: false, message: 'Your session has expired — please sign in again', error: { code: 'TOKEN_EXPIRED' } }) });
    return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { items: [], nextCursor: null } }) });
  }
  if (url.pathname === '/api/v1/preferences') return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { preferredLanguage: 'mr-IN', defaultTargetLanguage: 'hi-IN', preferredVoice: 'priya' } }) });
  if (url.pathname === '/api/v1/saved-phrases') return req.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, data: { items: [] } }) });
  return req.continue();
});

await page.setViewport({ width: 1280, height: 900 });
await page.goto(`http://127.0.0.1:${PORT}/app`, { waitUntil: 'networkidle0' });
console.log('signed in on dashboard:', (await page.evaluate(() => document.body.innerText)).includes('Welcome back'));

historyStatus = 401;
await page.goto(`http://127.0.0.1:${PORT}/app/history`, { waitUntil: 'networkidle0' });
await new Promise((r) => setTimeout(r, 900));
const url = page.url();
const keys = await page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('auth-token')).length);
console.log('url after expired 401:', url);
console.log('session keys left:', keys);
const pass = url.includes('/login') && keys === 0;
console.log(pass ? 'PASS session expiry → /login' : 'FAIL session expiry');
await browser.close();
server.kill('SIGTERM');
process.exit(pass ? 0 : 1);
