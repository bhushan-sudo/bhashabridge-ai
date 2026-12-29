import { AppError } from '../utils/AppError.js';

/** Anything that reached this point matched no route. */
export function notFound(req, res, next) {
  next(AppError.notFound(`Route ${req.method} ${req.originalUrl} not found`));
}
