import { supabaseAuth, supabaseAdmin, createUserClient } from '../config/supabase.js';

/**
 * The single adapter over the Supabase Auth API.
 *
 * Every auth call in the backend goes through this object, so the rest of the
 * code never talks to supabase-js directly and the tests can replace these
 * functions with fakes (see tests/auth.test.js).
 *
 * Each method returns the raw Supabase shape { data, error }.
 */
export const authGateway = {
  signUp({ email, password, fullName }) {
    return supabaseAuth.auth.signUp({
      email,
      password,
      options: { data: { full_name: fullName ?? null } },
    });
  },

  signInWithPassword({ email, password }) {
    return supabaseAuth.auth.signInWithPassword({ email, password });
  },

  /** Revokes the caller's session (refresh token) on the auth server. */
  async signOut(accessToken) {
    const { error } = await supabaseAdmin.auth.admin.signOut(accessToken, 'local');
    return { error };
  },

  resetPasswordForEmail(email, options) {
    return supabaseAuth.auth.resetPasswordForEmail(email, options);
  },

  /** Sets a new password for the user the access token belongs to. */
  updateUser(accessToken, attributes) {
    return createUserClient(accessToken).auth.updateUser(attributes);
  },

  /** Verifies a JWT against Supabase Auth and returns its user. */
  getUser(accessToken) {
    return supabaseAuth.auth.getUser(accessToken);
  },
};
