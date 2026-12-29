import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';
process.env.RATE_LIMIT_MAX = '10000';

const { authGateway } = await import('../src/services/authGateway.js');
const { translationsRepository } = await import('../src/repositories/translations.repository.js');

translationsRepository.list = async () => ({ items: [], nextCursor: null });
const { profilesRepository } = await import('../src/repositories/profiles.repository.js');
const { createApp } = await import('../src/app.js');

// ---------------------------------------------------------------- fakes
const USER_A = { id: '11111111-1111-4111-8111-111111111111', email: 'asha@example.com', role: 'authenticated' };
const USER_B = { id: '22222222-2222-4222-8222-222222222222', email: 'ravi@example.com', role: 'authenticated' };

const TOKEN_A = 'token-asha';
const TOKEN_B = 'token-ravi';
const TOKEN_EXPIRED = 'token-expired';

const accounts = new Map([
  [USER_A.email, { user: USER_A, password: 'Password123' }],
  [USER_B.email, { user: USER_B, password: 'RaviPass123' }],
]);

const profiles = new Map([
  [USER_A.id, { id: USER_A.id, fullName: 'Asha Rao', email: USER_A.email, avatarUrl: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }],
  [USER_B.id, { id: USER_B.id, fullName: 'Ravi Kumar', email: USER_B.email, avatarUrl: null, createdAt: '2026-01-01T00:00:00Z', updatedAt: '2026-01-01T00:00:00Z' }],
]);

const calls = { signOut: [], resetPasswordForEmail: [], findById: [], updateById: [] };

authGateway.signUp = async ({ email, password, fullName }) => {
  if (accounts.has(email)) {
    return { data: { user: null, session: null }, error: { code: 'user_already_exists', status: 422, message: 'User already registered' } };
  }
  const user = { id: randomUUID(), email, user_metadata: { full_name: fullName ?? null }, email_confirmed_at: null };
  accounts.set(email, { user, password });
  return { data: { user, session: null }, error: null };
};

authGateway.signInWithPassword = async ({ email, password }) => {
  const account = accounts.get(email);
  if (!account || account.password !== password) {
    return { data: { user: null, session: null }, error: { code: 'invalid_credentials', status: 400, message: 'Invalid login credentials' } };
  }
  const token = account.user.id === USER_A.id ? TOKEN_A : TOKEN_B;
  return {
    data: {
      user: account.user,
      session: { access_token: token, refresh_token: 'refresh-token', token_type: 'bearer', expires_in: 3600, expires_at: 1893456000 },
    },
    error: null,
  };
};

authGateway.getUser = async (token) => {
  if (token === TOKEN_A) return { data: { user: USER_A }, error: null };
  if (token === TOKEN_B) return { data: { user: USER_B }, error: null };
  if (token === TOKEN_EXPIRED) {
    return { data: { user: null }, error: { code: 'bad_jwt', status: 401, message: 'invalid JWT: token is expired' } };
  }
  return { data: { user: null }, error: { code: 'bad_jwt', status: 401, message: 'invalid JWT' } };
};

authGateway.signOut = async (token) => { calls.signOut.push(token); return { error: null }; };

authGateway.resetPasswordForEmail = async (email, options) => {
  calls.resetPasswordForEmail.push({ email, options });
  return { data: {}, error: null };
};

authGateway.updateUser = async (token, attributes) => {
  if (token === TOKEN_EXPIRED) return { data: { user: null }, error: { code: 'bad_jwt', status: 401, message: 'invalid JWT: token is expired' } };
  if (token === TOKEN_A || token === TOKEN_B) return { data: { user: USER_A }, error: null };
  return { data: { user: null }, error: { code: 'bad_jwt', status: 401, message: 'invalid JWT' } };
};

profilesRepository.findById = async (client, id) => { calls.findById.push(id); return profiles.get(id) ?? null; };
profilesRepository.updateById = async (client, id, patch) => {
  calls.updateById.push({ id, patch });
  const current = profiles.get(id);
  if (!current) return null;
  const next = { ...current, ...(patch.fullName !== undefined ? { fullName: patch.fullName } : {}), ...(patch.avatarUrl !== undefined ? { avatarUrl: patch.avatarUrl } : {}) };
  profiles.set(id, next);
  return next;
};

// ---------------------------------------------------------------- server
let server;
let base;

before(async () => {
  const app = createApp();
  await new Promise((resolve) => { server = app.listen(0, resolve); });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

const post = (path, body, token) => fetch(base + path, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
  body: JSON.stringify(body ?? {}),
});

const get = (path, token) => fetch(base + path, { headers: token ? { authorization: `Bearer ${token}` } : {} });

// ---------------------------------------------------------------- tests
test('valid registration → 201, user created, email confirmation flagged', async () => {
  const res = await post('/api/v1/auth/register', { email: 'new.user@example.com', password: 'StrongPass1', fullName: 'New User' });
  assert.equal(res.status, 201);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.user.email, 'new.user@example.com');
  assert.equal(body.data.needsEmailConfirmation, true);
  assert.equal(body.data.session, null);
});

test('invalid registration: bad email → 400 VALIDATION_ERROR', async () => {
  const res = await post('/api/v1/auth/register', { email: 'not-an-email', password: 'StrongPass1' });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.code, 'VALIDATION_ERROR');
  assert.ok(body.error.details.some((d) => d.field === 'body.email'));
});

test('invalid registration: weak password → 400 with a readable rule', async () => {
  const res = await post('/api/v1/auth/register', { email: 'weak@example.com', password: 'abc' });
  assert.equal(res.status, 400);
  const body = await res.json();
  const detail = body.error.details.find((d) => d.field === 'body.password');
  assert.ok(detail);
  assert.match(detail.message, /at least 8 characters/i);
});

test('invalid registration: email already registered → 409 EMAIL_ALREADY_REGISTERED', async () => {
  const res = await post('/api/v1/auth/register', { email: USER_A.email, password: 'StrongPass1' });
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.error.code, 'EMAIL_ALREADY_REGISTERED');
});

test('valid login → 200 with session tokens and user', async () => {
  const res = await post('/api/v1/auth/login', { email: USER_A.email, password: 'Password123' });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.success, true);
  assert.equal(body.data.user.id, USER_A.id);
  assert.equal(body.data.session.accessToken, TOKEN_A);
  assert.equal(body.data.session.tokenType, 'bearer');
});

test('incorrect password → 401 INVALID_CREDENTIALS', async () => {
  const res = await post('/api/v1/auth/login', { email: USER_A.email, password: 'WrongPassword1' });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error.code, 'INVALID_CREDENTIALS');
  assert.equal(body.message, 'Incorrect email or password.');
});

test('unknown email gives the same answer as a wrong password (no account enumeration)', async () => {
  const res = await post('/api/v1/auth/login', { email: 'nobody@example.com', password: 'Whatever123' });
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error.code, 'INVALID_CREDENTIALS');
});

test('unauthenticated API request → 401 UNAUTHORIZED', async () => {
  const res = await get('/api/v1/auth/me');
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error.code, 'UNAUTHORIZED');
});

test('expired token → 401 TOKEN_EXPIRED', async () => {
  const res = await get('/api/v1/auth/me', TOKEN_EXPIRED);
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error.code, 'TOKEN_EXPIRED');
});

test('garbage token → 401 UNAUTHORIZED', async () => {
  const res = await get('/api/v1/auth/me', 'not-a-real-token');
  assert.equal(res.status, 401);
  const body = await res.json();
  assert.equal(body.error.code, 'UNAUTHORIZED');
});

test('GET /auth/me with a valid token returns that user\'s profile', async () => {
  const res = await get('/api/v1/auth/me', TOKEN_A);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.user.id, USER_A.id);
  assert.equal(body.data.user.fullName, 'Asha Rao');
});

test('user cannot choose another identity: an id in the body is rejected (strict schema)', async () => {
  const res = await fetch(`${base}/api/v1/auth/me`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN_A}` },
    body: JSON.stringify({ fullName: 'Asha R.', id: USER_B.id }),
  });
  assert.equal(res.status, 400);
  const body = await res.json();
  assert.equal(body.error.code, 'VALIDATION_ERROR');
});

test('the profile lookup always uses the user id from the verified token', async () => {
  calls.findById.length = 0;
  await get('/api/v1/auth/me', TOKEN_A);
  await get('/api/v1/auth/me', TOKEN_B);
  assert.deepEqual(calls.findById, [USER_A.id, USER_B.id]);
});

test('PATCH /auth/me updates only the caller\'s own profile', async () => {
  const res = await fetch(`${base}/api/v1/auth/me`, {
    method: 'PATCH',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${TOKEN_B}` },
    body: JSON.stringify({ fullName: 'Ravi K.' }),
  });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.user.id, USER_B.id);
  assert.equal(body.data.user.fullName, 'Ravi K.');
  assert.equal(profiles.get(USER_A.id).fullName, 'Asha Rao', 'user A was not touched');
});

test('logout revokes the session of the caller\'s token', async () => {
  calls.signOut.length = 0;
  const res = await post('/api/v1/auth/logout', {}, TOKEN_A);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.data.signedOut, true);
  assert.deepEqual(calls.signOut, [TOKEN_A]);
});

test('logout without a token → 401', async () => {
  const res = await post('/api/v1/auth/logout', {});
  assert.equal(res.status, 401);
});

test('forgot-password answers the same for known and unknown emails', async () => {
  const known = await post('/api/v1/auth/forgot-password', { email: USER_A.email });
  const unknown = await post('/api/v1/auth/forgot-password', { email: 'nobody@example.com' });
  assert.equal(known.status, 200);
  assert.equal(unknown.status, 200);
  assert.deepEqual((await known.json()).data, (await unknown.json()).data);
});

test('reset-password: expired recovery token → 401 TOKEN_EXPIRED', async () => {
  const res = await post('/api/v1/auth/reset-password', { accessToken: TOKEN_EXPIRED, password: 'NewPassword1' });
  assert.equal(res.status, 401);
  assert.equal((await res.json()).error.code, 'TOKEN_EXPIRED');
});

test('reset-password: valid recovery token → 200 and weak passwords are refused', async () => {
  const weak = await post('/api/v1/auth/reset-password', { accessToken: TOKEN_A, password: 'short' });
  assert.equal(weak.status, 400);

  const ok = await post('/api/v1/auth/reset-password', { accessToken: TOKEN_A, password: 'NewPassword1' });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).data.updated, true);
});

test('other protected modules use the same token check (valid token passes, expired is rejected)', async () => {
  const withExpired = await get('/api/v1/history', TOKEN_EXPIRED);
  assert.equal(withExpired.status, 401);
  assert.equal((await withExpired.json()).error.code, 'TOKEN_EXPIRED');

  const withValid = await get('/api/v1/history', TOKEN_A);
  assert.equal(withValid.status, 200, 'authenticated request reaches the history service');
});
