/**
 * Operational error: carries the HTTP status, a machine-readable code and
 * optional field details. Anything thrown as AppError is safe to show to the
 * client; anything else is treated as an unexpected failure by the handler.
 */
export class AppError extends Error {
  constructor(message, statusCode = 500, code = 'INTERNAL_ERROR', details = undefined) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
  }

  static badRequest(message = 'Bad request', details) {
    return new AppError(message, 400, 'BAD_REQUEST', details);
  }

  static validation(details, message = 'Request validation failed') {
    return new AppError(message, 400, 'VALIDATION_ERROR', details);
  }

  static unauthorized(message = 'Authentication required') {
    return new AppError(message, 401, 'UNAUTHORIZED');
  }

  static forbidden(message = 'Not allowed') {
    return new AppError(message, 403, 'FORBIDDEN');
  }

  static notFound(message = 'Resource not found') {
    return new AppError(message, 404, 'NOT_FOUND');
  }

  static conflict(message = 'Resource already exists') {
    return new AppError(message, 409, 'CONFLICT');
  }

  static payloadTooLarge(message = 'Payload too large') {
    return new AppError(message, 413, 'PAYLOAD_TOO_LARGE');
  }

  static unprocessable(message = 'Unprocessable request') {
    return new AppError(message, 422, 'UNPROCESSABLE_ENTITY');
  }

  static tooManyRequests(message = 'Too many requests') {
    return new AppError(message, 429, 'RATE_LIMITED');
  }

  static notImplemented(feature) {
    return new AppError(
      `${feature} is not implemented yet — it arrives in a later development phase.`,
      501,
      'NOT_IMPLEMENTED',
    );
  }

  static badGateway(code, message, details) {
    return new AppError(message, 502, code, details);
  }

  static gatewayTimeout(code, message) {
    return new AppError(message, 504, code);
  }
}
