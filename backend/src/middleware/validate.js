import { AppError } from '../utils/AppError.js';

/**
 * validate({ body, query, params }) — runs the zod schemas for the given
 * request parts. On success the parsed (and coerced) values replace the
 * originals; on failure the handler gets one VALIDATION_ERROR with a details
 * array naming every field.
 */
function assignParsed(req, source, value) {
  // Express 5 exposes req.query as a prototype getter, so a plain assignment
  // throws. An own property on the request object shadows the getter.
  if (source === 'query') {
    Object.defineProperty(req, 'query', { value, writable: true, configurable: true, enumerable: true });
  } else {
    req[source] = value;
  }
}

export function validate(schemas = {}) {
  return (req, res, next) => {
    const details = [];

    for (const [source, schema] of Object.entries(schemas)) {
      if (!schema) continue;
      const result = schema.safeParse(req[source] ?? {});
      if (result.success) {
        assignParsed(req, source, result.data);
      } else {
        for (const issue of result.error.issues) {
          details.push({
            field: [source, ...issue.path].join('.'),
            message: issue.message,
          });
        }
      }
    }

    if (details.length > 0) return next(AppError.validation(details));
    return next();
  };
}
