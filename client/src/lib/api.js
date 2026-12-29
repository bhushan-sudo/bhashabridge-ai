import axios from 'axios';
import { supabase } from './supabase.js';

/**
 * The shared axios instance. The request interceptor attaches the current
 * Supabase access token to every call, so no page has to think about auth.
 */
export const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api/v1',
  timeout: 60000,
  headers: { 'Content-Type': 'application/json' },
});

api.interceptors.request.use(async (config) => {
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  if (session?.access_token) {
    config.headers.Authorization = `Bearer ${session.access_token}`;
  }
  return config;
});

/**
 * An expired or revoked session (401 from the API) is cleared locally, so the
 * app falls back to /login instead of showing errors on every action.
 * Login failures (INVALID_CREDENTIALS) are not affected.
 */
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const status = error?.response?.status;
    const code = error?.response?.data?.error?.code;
    if (status === 401 && (code === 'TOKEN_EXPIRED' || code === 'UNAUTHORIZED') && supabase) {
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
    }
    return Promise.reject(error);
  },
);

/**
 * Turns any axios failure into one shape the UI can show:
 * { status, code, message, details }.
 */
export function getApiError(error) {
  const status = error?.response?.status ?? 0;
  const payload = error?.response?.data;

  return {
    status,
    code: payload?.error?.code ?? (status === 0 ? 'NETWORK_ERROR' : 'UNKNOWN_ERROR'),
    message: payload?.message
      ?? (status === 0
        ? 'Could not reach the server. Check your connection and try again.'
        : 'Something went wrong. Please try again.'),
    details: payload?.error?.details ?? [],
  };
}
