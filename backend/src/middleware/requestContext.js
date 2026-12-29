import { randomUUID } from 'node:crypto';

/**
 * Gives every request an id, echoes it back in the X-Request-Id header and
 * puts it on req.id so log lines and error responses can be correlated.
 */
export function requestContext(req, res, next) {
  req.id = req.headers['x-request-id'] || randomUUID();
  res.setHeader('X-Request-Id', req.id);
  next();
}
