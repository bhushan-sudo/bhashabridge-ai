import { supabaseAuth } from '../config/supabase.js';
import { AppError } from '../utils/AppError.js';

/**
 * Reads "Authorization: Bearer <token>", verifies the token with Supabase Auth
 * and returns the user, or null when the header is absent.
 * The user id always comes from the verified token - never from the body.
 */
async function resolveUser(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;

  const token = header.slice('Bearer '.length).trim();
  if (!token) return null;

  const { data, error } = await supabaseAuth.auth.getUser(token);
  if (error || !data?.user) {
    throw AppError.unauthorized('Invalid or expired access token');
  }

  return { id: data.user.id, email: data.user.email ?? null, role: data.user.role ?? null };
}

/** Rejects the request with 401 when no valid token is present. */
export async function requireAuth(req, res, next) {
  try {
    const user = await resolveUser(req);
    if (!user) throw AppError.unauthorized('Missing Authorization: Bearer <token> header');
    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/** Sets req.user when a valid token is sent; lets guests through as req.user = null. */
export async function optionalAuth(req, res, next) {
  try {
    req.user = await resolveUser(req);
    next();
  } catch (error) {
    next(error);
  }
}
