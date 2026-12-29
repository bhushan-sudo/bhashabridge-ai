import { AppError } from './AppError.js';

/**
 * Turns anything axios throws (or a Sarvam error body) into one AppError with
 * a stable code, so every service reports failures the same way.
 *
 * Sarvam error shapes seen in the docs:
 *   429 { error: { message: "Rate limit exceeded", code: "rate_limit_exceeded_error" } }
 *   401/403 -> bad api-subscription-key
 *   402 -> account out of credits (no retry will help)
 *   422/400 -> request rejected (bad field, unsupported value)
 *   503 -> temporarily unavailable (retry like a 429)
 */
export function mapSarvamError(error, fallbackCode = 'SARVAM_UPSTREAM_ERROR') {
  const code = error?.code;

  if (code === 'ECONNABORTED' || code === 'ETIMEDOUT') {
    return AppError.gatewayTimeout('SARVAM_TIMEOUT', 'Sarvam AI did not answer in time. Please try again.');
  }

  const networkCodes = ['ECONNREFUSED', 'ENOTFOUND', 'EAI_AGAIN', 'ECONNRESET', 'EPIPE', 'EHOSTUNREACH', 'ERR_NETWORK'];
  if (networkCodes.includes(code) || (error?.request && !error?.response)) {
    return AppError.badGateway('SARVAM_UNREACHABLE', 'Could not reach the Sarvam AI service. Check the network and try again.');
  }

  const response = error?.response;
  if (!response) {
    return AppError.badGateway(fallbackCode, 'The Sarvam AI request failed.');
  }

  const status = response.status;
  const body = response.data;
  const sarvamCode = body?.error?.code ?? body?.code ?? '';
  const detail = body?.error?.message ?? body?.detail ?? body?.message;
  const suffix = detail ? ` — ${typeof detail === 'string' ? detail : JSON.stringify(detail)}` : '';

  if (status === 401 || status === 403) {
    return AppError.badGateway('SARVAM_AUTH_FAILED', 'Sarvam rejected the API key. Check SARVAM_API_KEY in backend/.env.');
  }
  if (status === 402) {
    return AppError.badGateway('SARVAM_CREDITS_EXHAUSTED', 'The Sarvam account has no credits left. Add credits in the Sarvam dashboard.');
  }
  if (status === 429 || sarvamCode === 'rate_limit_exceeded_error') {
    return new AppError('Sarvam rate limit reached — please try again in a moment.', 429, 'SARVAM_RATE_LIMITED');
  }
  if (status === 503) {
    return AppError.badGateway('SARVAM_UNAVAILABLE', 'Sarvam AI is temporarily unavailable. Please try again.');
  }
  if (status === 400 || status === 422) {
    return new AppError(`Sarvam rejected the request${suffix}`, 422, 'SARVAM_INVALID_REQUEST');
  }
  if (status >= 500) {
    return AppError.badGateway('SARVAM_UPSTREAM_ERROR', `Sarvam AI returned an error (${status}). Please try again.`);
  }
  return AppError.badGateway(fallbackCode, `Sarvam request failed (${status})${suffix}`);
}

/** A 200 response that does not have the shape we expect. */
export function badSarvamResponse(detail = 'Sarvam returned an unexpected response.') {
  return AppError.badGateway('SARVAM_BAD_RESPONSE', detail);
}
