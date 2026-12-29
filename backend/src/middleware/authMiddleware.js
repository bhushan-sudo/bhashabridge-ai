import { authGateway } from '../services/authGateway.js';
import { AppError } from '../utils/AppError.js';

/**
 * Authentication middleware.
 *
 * The only identity the API trusts is the one inside the verified access
 * token. A user id sent in a body, query string or header is never read.
 */
function readBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  const token = header.slice('Bearer '.length).trim();
  return token || null;
}

/** Verifies a JWT through Supabase Auth and returns the user, or throws 401. */
export async function resolveUserFromToken(token) {
  const { data, error } = await authGateway.getUser(token);

  if (error || !data?.user) {
    const code = String(error?.code ?? '');
    const message = String(error?.message ?? '');
    // Supabase reports an expired JWT as code "bad_jwt" with "…token is expired"
    // in the message, so the message is the discriminator - not the code.
    const expired = code === 'session_expired' || /expired/i.test(message);
    if (expired) {
      throw new AppError('Your session has expired — please sign in again.', 401, 'TOKEN_EXPIRED');
    }
    throw AppError.unauthorized('Invalid access token');
  }

  return {
    id: data.user.id,
    email: data.user.email ?? null,
    role: data.user.role ?? null,
  };
}

/** Rejects the request with 401 when no valid token is present. */
export async function requireAuth(req, res, next) {
  try {
    const token = readBearerToken(req);
    if (!token) throw AppError.unauthorized('Missing Authorization: Bearer <token> header');

    req.user = await resolveUserFromToken(token);
    req.accessToken = token;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Lets guests through as req.user = null; a token that is present but invalid
 * or expired is still rejected with 401.
 */
export async function optionalAuth(req, res, next) {
  try {
    const token = readBearerToken(req);
    if (!token) {
      req.user = null;
      req.accessToken = null;
      return next();
    }

    req.user = await resolveUserFromToken(token);
    req.accessToken = token;
    next();
  } catch (error) {
    next(error);
  }
}
