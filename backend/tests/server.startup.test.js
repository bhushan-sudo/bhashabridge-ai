import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const serverPath = fileURLToPath(new URL('../src/server.js', import.meta.url));
const PORT = 5199;

test('server.js starts, answers /health and shuts down on SIGTERM', async () => {
  const child = spawn(process.execPath, [serverPath], {
    env: {
      ...process.env,
      NODE_ENV: 'test',
      PORT: String(PORT),
      SUPABASE_URL: 'https://example.supabase.co',
      SUPABASE_ANON_KEY: 'test-anon-key',
      SUPABASE_SERVICE_ROLE_KEY: 'test-service-key',
      SARVAM_API_KEY: 'test-sarvam-key',
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let output = '';
  child.stdout.on('data', (chunk) => { output += chunk; });
  child.stderr.on('data', (chunk) => { output += chunk; });

  let res = null;
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try { res = await fetch(`http://127.0.0.1:${PORT}/api/v1/health`); break; } catch { /* not up yet */ }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }

  assert.ok(res, `server did not start within 8s. Output: ${output}`);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.status, 'ok');

  const exitCode = await new Promise((resolve) => {
    child.on('exit', (code) => resolve(code));
    child.kill('SIGTERM');
  });
  assert.equal(exitCode, 0, 'graceful shutdown should exit with code 0');
});
