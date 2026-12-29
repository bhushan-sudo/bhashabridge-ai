/**
 * Client-side form rules. They mirror backend/src/validators/auth.schema.js so
 * the user sees the same message before and after the request.
 * Pure functions - no React, no DOM - so they are unit tested directly.
 */
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateEmail(value) {
  const email = String(value ?? '').trim();
  if (!email) return 'Email is required';
  if (email.length > 254) return 'Email is too long';
  if (!EMAIL_PATTERN.test(email)) return 'Enter a valid email address';
  return null;
}

export function validatePassword(value) {
  const password = String(value ?? '');
  if (!password) return 'Password is required';
  if (password.length < 8) return 'Password must be at least 8 characters';
  if (password.length > 72) return 'Password must be at most 72 characters';
  if (!/[A-Za-z]/.test(password)) return 'Password must contain a letter';
  if (!/[0-9]/.test(password)) return 'Password must contain a number';
  return null;
}

export function validatePasswordPresence(value) {
  const password = String(value ?? '');
  if (!password) return 'Password is required';
  if (password.length > 72) return 'Password is too long';
  return null;
}

export function validateConfirmPassword(password, confirmation) {
  if (!confirmation) return 'Please confirm your password';
  if (password !== confirmation) return 'Passwords do not match';
  return null;
}

export function validateFullName(value) {
  const name = String(value ?? '').trim();
  if (name.length > 120) return 'Name must be at most 120 characters';
  return null;
}

/** Validates a whole form and returns { fieldName: message } for the bad fields. */
export function validateForm(fields, rules) {
  const errors = {};
  for (const [field, check] of Object.entries(rules)) {
    const message = check(fields[field], fields);
    if (message) errors[field] = message;
  }
  return errors;
}
