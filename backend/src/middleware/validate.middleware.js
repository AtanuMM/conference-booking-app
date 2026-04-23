import { ApiError } from '../utils/response.js';

/**
 * Factory that returns a Fastify preHandler which validates the request parts
 * against the supplied zod schemas and replaces the request object values with
 * the parsed (coerced) results.
 *
 *   fastify.post('/x', { preHandler: validate({ body: zSchema }) }, handler)
 */
export function validate(schemas) {
  return async function validateHandler(request) {
    for (const key of ['body', 'query', 'params']) {
      const schema = schemas[key];
      if (!schema) continue;
      const result = schema.safeParse(request[key]);
      if (!result.success) {
        throw new ApiError(
          400,
          'VALIDATION_ERROR',
          `Invalid ${key}`,
          result.error.issues.map((i) => ({
            path: i.path.join('.'),
            message: i.message,
          })),
        );
      }
      request[key] = result.data;
    }
  };
}
