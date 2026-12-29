import { AppError } from '../lib/AppError.js';
import { env } from '../config/env.js';

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  const isOperational = err instanceof AppError;
  const statusCode = isOperational ? err.statusCode : 500;

  if (!isOperational) {
    console.error('[unhandled error]', err);
  }

  res.status(statusCode).json({
    success: false,
    error: {
      code: isOperational ? err.code : 'INTERNAL_ERROR',
      message: isOperational ? err.message : 'Something went wrong',
      ...(isOperational && err.details ? { details: err.details } : {}),
      ...(env.NODE_ENV === 'development' && !isOperational ? { stack: err.stack } : {}),
    },
  });
}
