/**
 * The one response shape of the API.
 *
 *   success: { success: true,  message: "...", data: { ... } }
 *   failure: { success: false, message: "...", error: { code, details? } }
 */
export function sendSuccess(res, data = {}, message = 'Operation completed', statusCode = 200) {
  return res.status(statusCode).json({ success: true, message, data });
}

export function sendError(res, { statusCode = 500, code = 'INTERNAL_ERROR', message = 'Something went wrong', details } = {}) {
  return res.status(statusCode).json({
    success: false,
    message,
    error: { code, ...(details ? { details } : {}) },
  });
}
