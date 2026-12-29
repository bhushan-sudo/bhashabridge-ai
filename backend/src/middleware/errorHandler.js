import { AppError } from '../utils/AppError.js';
import { env } from '../config/env.js';
import { logger } from '../utils/logger.js';
import { sendError } from '../utils/apiResponse.js';

/**
 * The single exit for every error in the API.
 *
 *   AppError            → its own status, code and details
 *   MulterError         → 413 for an oversized file, 400 otherwise
 *   JSON SyntaxError    → 400 INVALID_JSON
 *   ZodError            → 400 VALIDATION_ERROR
 *   anything else       → 500 INTERNAL_ERROR, message hidden from the client
 *
 * eslint-disable-next-line no-unused-vars
 */
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof AppError) {
    logger.warn('Handled error', {
      requestId: req.id, method: req.method, url: req.originalUrl, code: err.code, status: err.statusCode,
    });
    return sendError(res, {
      statusCode: err.statusCode, code: err.code, message: err.message, details: err.details,
    });
  }

  if (err?.name === 'MulterError') {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, {
        statusCode: 413,
        code: 'PAYLOAD_TOO_LARGE',
        message: `The audio file is larger than ${env.MAX_AUDIO_SIZE_MB} MB`,
      });
    }
    return sendError(res, { statusCode: 400, code: 'UPLOAD_ERROR', message: err.message });
  }

  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, { statusCode: 400, code: 'INVALID_JSON', message: 'Request body is not valid JSON' });
  }

  if (err?.name === 'ZodError') {
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Request validation failed',
      details: (err.issues || []).map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    });
  }

  logger.error('Unhandled error', {
    requestId: req.id, method: req.method, url: req.originalUrl, error: err?.message, stack: err?.stack,
  });
  return sendError(res, { statusCode: 500, code: 'INTERNAL_ERROR', message: 'Something went wrong' });
}
