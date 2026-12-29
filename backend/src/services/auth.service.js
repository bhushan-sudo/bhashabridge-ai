import { authGateway } from './authGateway.js';
import { profilesRepository } from '../repositories/profiles.repository.js';
import { createUserClient } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

/**
 * Translates a Supabase Auth error into the API's own AppError, so the client
 * gets one stable code per situation and never a raw provider message.
 */
function mapAuthError(error) {
  const code = String(error?.code ?? error?.error_code ?? '');
  const message = String(error?.message ?? '');
  const lower = message.toLowerCase();

  if (code === 'invalid_credentials' || lower.includes('invalid login credentials')) {
    return new AppError('Incorrect email or password.', 401, 'INVALID_CREDENTIALS');
  }
  if (code === 'user_already_exists' || code === 'email_exists' || lower.includes('already registered')) {
    return new AppError('An account with this email address already exists.', 409, 'EMAIL_ALREADY_REGISTERED');
  }
  if (code === 'weak_password' || lower.includes('password should be')) {
    return new AppError('Password does not meet the requirements (at least 8 characters, letters and numbers).', 400, 'WEAK_PASSWORD');
  }
  if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return new AppError('Please confirm your email address before signing in.', 403, 'EMAIL_NOT_CONFIRMED');
  }
  if (code === 'email_address_invalid' || lower.includes('unable to validate email')) {
    return new AppError('That email address is not valid.', 400, 'INVALID_EMAIL');
  }
  if (code === 'over_request_rate_limit' || code === 'over_email_send_rate_limit' || error?.status === 429) {
    return new AppError('Too many attempts — please try again in a few minutes.', 429, 'RATE_LIMITED');
  }
  if (code === 'session_expired' || /expired/i.test(lower) || error?.status === 401) {
    return new AppError('Your session has expired — please sign in again.', 401, 'TOKEN_EXPIRED');
  }
  return AppError.badGateway('AUTH_UPSTREAM_ERROR', 'The authentication service could not complete the request.');
}

/** Supabase session → the camelCase shape the API returns. */
function toSession(session) {
  if (!session) return null;
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token ?? null,
    tokenType: session.token_type ?? 'bearer',
    expiresAt: session.expires_at ?? null,
    expiresIn: session.expires_in ?? null,
  };
}

function toUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    email: user.email ?? null,
    emailConfirmed: Boolean(user.email_confirmed_at ?? user.confirmed_at),
  };
}

export const authService = {
  /** POST /auth/register — creates the auth user; the DB trigger creates the profile. */
  async register({ email, password, fullName }) {
    const { data, error } = await authGateway.signUp({ email, password, fullName });
    if (error) throw mapAuthError(error);
    return {
      user: toUser(data.user),
      session: toSession(data.session),
      // true when the project requires email confirmation before sign-in
      needsEmailConfirmation: !data.session,
    };
  },

  /** POST /auth/login — returns the session tokens; the browser hands them to supabase-js. */
  async login({ email, password }) {
    const { data, error } = await authGateway.signInWithPassword({ email, password });
    if (error) throw mapAuthError(error);
    return { user: toUser(data.user), session: toSession(data.session) };
  },

  /** POST /auth/logout — revokes the refresh token server-side. */
  async logout({ accessToken }) {
    const { error } = await authGateway.signOut(accessToken);
    if (error) throw mapAuthError(error);
    return { signedOut: true };
  },

  /**
   * POST /auth/forgot-password — always answers the same way, so the endpoint
   * cannot be used to discover which email addresses have accounts.
   */
  async forgotPassword({ email, redirectTo }) {
    const { error } = await authGateway.resetPasswordForEmail(email, redirectTo ? { redirectTo } : undefined);
    if (error) throw mapAuthError(error);
    return { message: 'If that email address has an account, a password reset link is on its way.' };
  },

  /** POST /auth/reset-password — the user proves identity with the recovery access token. */
  async resetPassword({ accessToken, password }) {
    const { error } = await authGateway.updateUser(accessToken, { password });
    if (error) throw mapAuthError(error);
    return { updated: true };
  },

  /**
   * GET /auth/me — the profile is read with the caller's own token, so Row
   * Level Security is what guarantees the row belongs to them.
   */
  async getMe({ user, accessToken }) {
    const client = createUserClient(accessToken);
    const profile = await profilesRepository.findById(client, user.id);
    return profile ?? {
      id: user.id, fullName: null, email: user.email, avatarUrl: null, createdAt: null, updatedAt: null,
    };
  },

  /** PATCH /auth/me — only fullName and avatarUrl; the id always comes from the token. */
  async updateProfile({ user, accessToken, fullName, avatarUrl }) {
    const client = createUserClient(accessToken);
    const profile = await profilesRepository.updateById(client, user.id, { fullName, avatarUrl });
    if (!profile) throw AppError.notFound('Profile not found');
    return profile;
  },
};
