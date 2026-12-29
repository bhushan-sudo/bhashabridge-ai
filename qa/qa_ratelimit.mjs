// Rate limit check: RATE_LIMIT_MAX=3, the 4th request in the window must be 429.
process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'k';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'k';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '3';

const { createApp } = await import(new URL('../backend/src/app.js', import.meta.url).pathname);
const app = createApp();
const server = await new Promise((r) => { const s = app.listen(0, () => r(s)); });
const base = `http://127.0.0.1:${server.address().port}`;

const statuses = [];
for (let i = 0; i < 5; i += 1) {
  const res = await fetch(`${base}/api/v1/health`);
  statuses.push(res.status);
  if (i === 3) {
    const body = await res.json();
    console.log('4th request:', res.status, JSON.stringify(body.error));
    console.log('rate-limit headers:', res.headers.get('ratelimit') ?? res.headers.get('ratelimit-limit') ?? '(none)');
  }
}
console.log('statuses:', statuses.join(', '));
const ok = statuses.slice(0, 3).every((s) => s === 200) && statuses[3] === 429 && statuses[4] === 429;
console.log(ok ? 'PASS rate limiting' : 'FAIL rate limiting');
server.close();
process.exit(ok ? 0 : 1);
