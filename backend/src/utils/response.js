export function ok(data) {
  return { success: true, data };
}

export function fail(code, message, details) {
  const payload = { success: false, error: { code, message } };
  if (details !== undefined) payload.error.details = details;
  return payload;
}

export class ApiError extends Error {
  constructor(statusCode, code, message, details) {
    super(message);
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
  }
}
