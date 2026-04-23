import { ApiError, fail } from '../utils/response.js';

export function registerErrorHandler(app) {
  app.setErrorHandler((error, request, reply) => {
    if (error instanceof ApiError) {
      return reply.code(error.statusCode).send(fail(error.code, error.message, error.details));
    }

    if (error.validation) {
      return reply
        .code(400)
        .send(fail('VALIDATION_ERROR', 'Request validation failed', error.validation));
    }

    // MongoDB duplicate key (shouldn't normally reach here — booking service
    // catches it — but we keep a safety net for unique user emails etc.).
    if (error.code === 11000) {
      return reply
        .code(409)
        .send(fail('DUPLICATE_KEY', 'A unique constraint was violated', error.keyValue));
    }

    request.log.error({ err: error }, 'Unhandled error');
    const statusCode = error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    return reply
      .code(statusCode)
      .send(fail('INTERNAL_ERROR', statusCode === 500 ? 'Internal server error' : error.message));
  });

  app.setNotFoundHandler((request, reply) => {
    reply.code(404).send(fail('NOT_FOUND', `Route ${request.method} ${request.url} not found`));
  });
}
