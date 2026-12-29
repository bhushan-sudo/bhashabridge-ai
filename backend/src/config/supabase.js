import { createClient } from '@supabase/supabase-js';
import WebSocket from 'ws';
import { env } from './env.js';

const clientOptions = {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  // Node 20 has no global WebSocket; supabase-js needs one to build its
  // realtime client even when realtime is never used. The `ws` package fills it.
  realtime: { transport: WebSocket },
};

/**
 * Used only to verify user access tokens (auth.getUser) and for the public
 * auth calls (signUp, signInWithPassword, resetPasswordForEmail).
 * The anon key is not a secret - it is designed to be public.
 */
export const supabaseAuth = createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, clientOptions);

/**
 * Privileged client: bypasses Row Level Security.
 * Used only where the server must act outside a user's session (admin signOut).
 * It must never reach the browser or a log line.
 */
export const supabaseAdmin = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, clientOptions);

/**
 * A client that carries the caller's access token. Every query made through
 * it runs as that user, so PostgreSQL Row Level Security applies.
 * Use this for all user-owned data (profiles, translations, phrases...).
 */
export function createUserClient(accessToken) {
  return createClient(env.SUPABASE_URL, env.SUPABASE_ANON_KEY, {
    ...clientOptions,
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
  });
}
