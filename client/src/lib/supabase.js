import { createClient } from '@supabase/supabase-js';

/**
 * supabase-js is used in the browser for ONE job: keeping the session.
 * setSession() stores the tokens in the SDK's own storage, refreshes them
 * before they expire and keeps the axios interceptor fed with a fresh token.
 * The app never writes a token to localStorage itself.
 */
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && anonKey);

export const supabase = isSupabaseConfigured
  ? createClient(url, anonKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true, // handles the password-reset redirect
    },
  })
  : null;
