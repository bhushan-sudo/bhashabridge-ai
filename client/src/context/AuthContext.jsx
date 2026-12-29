import { createContext, useCallback, useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase.js';
import { authService } from '../services/authService.js';
import { getApiError } from '../lib/api.js';

export const AuthContext = createContext(null);

/**
 * Owns the session: restores it on load, signs in, registers, signs out and
 * exposes the signed-in user's profile (from GET /auth/me).
 */
export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);       // profile returned by the API
  const [session, setSession] = useState(null);  // Supabase session (tokens)
  const [loading, setLoading] = useState(true);  // true while the session is restored

  const loadProfile = useCallback(async () => {
    try {
      const profile = await authService.getMe();
      setUser(profile);
      return profile;
    } catch (error) {
      if (getApiError(error).status === 401) setUser(null);
      return null;
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setLoading(false);
      return undefined;
    }

    let active = true;

    supabase.auth.getSession().then(async ({ data }) => {
      if (!active) return;
      setSession(data.session ?? null);
      if (data.session) await loadProfile();
      if (active) setLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
      if (!nextSession) setUser(null);
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadProfile]);

  /** Store the tokens in supabase-js (it persists and refreshes them). */
  const adoptSession = useCallback(async (nextSession) => {
    const { error } = await supabase.auth.setSession({
      access_token: nextSession.accessToken,
      refresh_token: nextSession.refreshToken,
    });
    if (error) throw error;
    await loadProfile();
  }, [loadProfile]);

  const login = useCallback(async ({ email, password }) => {
    const result = await authService.login({ email, password });
    await adoptSession(result.session);
    return result;
  }, [adoptSession]);

  const register = useCallback(async ({ email, password, fullName }) => {
    const result = await authService.register({ email, password, fullName });
    // When the project requires email confirmation there is no session yet.
    if (result.session) await adoptSession(result.session);
    return result;
  }, [adoptSession]);

  const logout = useCallback(async () => {
    try {
      await authService.logout(); // revokes the refresh token on the auth server
    } catch {
      // the local session is cleared below even if the call fails
    }
    if (supabase) await supabase.auth.signOut();
    setUser(null);
    setSession(null);
  }, []);

  const forgotPassword = useCallback((email, redirectTo) => authService.forgotPassword(email, redirectTo), []);

  const resetPassword = useCallback(async (password) => {
    const { data } = await supabase.auth.getSession();
    const accessToken = data.session?.access_token;
    if (!accessToken) {
      throw new Error('The reset link is invalid or has expired. Please request a new one.');
    }
    return authService.resetPassword({ accessToken, password });
  }, []);

  const updateProfile = useCallback(async (patch) => {
    const updated = await authService.updateMe(patch);
    setUser(updated);
    return updated;
  }, []);

  const value = useMemo(() => ({
    user, session, loading, isSupabaseConfigured,
    login, register, logout, forgotPassword, resetPassword, updateProfile, refreshProfile: loadProfile,
  }), [user, session, loading, login, register, logout, forgotPassword, resetPassword, updateProfile, loadProfile]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
