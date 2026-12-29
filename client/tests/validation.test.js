import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateEmail, validatePassword, validatePasswordPresence,
  validateConfirmPassword, validateFullName, validateForm,
} from '../src/lib/validation.js';

test('validateEmail accepts a normal address and rejects a malformed one', () => {
  assert.equal(validateEmail('user@example.com'), null);
  assert.equal(validateEmail('  user@example.com '), null);
  assert.match(validateEmail(''), /required/i);
  assert.match(validateEmail('not-an-email'), /valid email/i);
  assert.match(validateEmail('a@b'), /valid email/i);
});

test('validatePassword enforces length, a letter and a number', () => {
  assert.equal(validatePassword('Password123'), null);
  assert.match(validatePassword(''), /required/i);
  assert.match(validatePassword('short1'), /at least 8/i);
  assert.match(validatePassword('allletters'), /number/i);
  assert.match(validatePassword('12345678'), /letter/i);
  assert.match(validatePassword(`${'a'.repeat(72)}1`), /at most 72/i);
});

test('validatePasswordPresence only requires a value (login form)', () => {
  assert.equal(validatePasswordPresence('anything'), null);
  assert.match(validatePasswordPresence(''), /required/i);
});

test('validateConfirmPassword compares the two values', () => {
  assert.equal(validateConfirmPassword('Password123', 'Password123'), null);
  assert.match(validateConfirmPassword('Password123', 'Password124'), /do not match/i);
  assert.match(validateConfirmPassword('Password123', ''), /confirm/i);
});

test('validateFullName is optional but bounded', () => {
  assert.equal(validateFullName(''), null);
  assert.equal(validateFullName('Asha Rao'), null);
  assert.match(validateFullName('a'.repeat(121)), /at most 120/i);
});

test('validateForm collects one message per invalid field', () => {
  const errors = validateForm({ email: 'bad', password: '123' }, {
    email: validateEmail,
    password: validatePassword,
  });
  assert.deepEqual(Object.keys(errors).sort(), ['email', 'password']);
});
