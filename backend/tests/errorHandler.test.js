import { test } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_ANON_KEY = 'test-anon-key';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-key';
process.env.SARVAM_API_KEY = 'test-sarvam-key';

const { errorHandler } = await import('../src/middleware/errorHandler.js');
const { AppError } = await import('../src/utils/AppError.js');

function mockRes() {
  return {
    headersSent: false,
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.body = payload; return this; },
  };
}

test('unexpected error → 500 INTERNAL_ERROR without leaking the message', () => {
  const res = mockRes();
  errorHandler(new Error('secret database detail'), { id: 't1', method: 'GET', originalUrl: '/x' }, res, () => {});
  assert.equal(res.statusCode, 500);
  assert.equal(res.body.success, false);
  assert.equal(res.body.error.code, 'INTERNAL_ERROR');
  assert.equal(res.body.message, 'Something went wrong');
  assert.ok(!JSON.stringify(res.body).includes('secret database detail'));
});

test('AppError keeps its status, code and details', () => {
  const res = mockRes();
  const error = AppError.validation([{ field: 'body.text', message: 'Required' }]);
  errorHandler(error, { id: 't2', method: 'POST', originalUrl: '/api/v1/translate' }, res, () => {});
  assert.equal(res.statusCode, 400);
  assert.equal(res.body.error.code, 'VALIDATION_ERROR');
  assert.equal(res.body.error.details[0].field, 'body.text');
});

test('Multer LIMIT_FILE_SIZE → 413 PAYLOAD_TOO_LARGE', () => {
  const res = mockRes();
  const error = Object.assign(new Error('File too large'), { name: 'MulterError', code: 'LIMIT_FILE_SIZE' });
  errorHandler(error, { id: 't3', method: 'POST', originalUrl: '/api/v1/speech/translate' }, res, () => {});
  assert.equal(res.statusCode, 413);
  assert.equal(res.body.error.code, 'PAYLOAD_TOO_LARGE');
});
