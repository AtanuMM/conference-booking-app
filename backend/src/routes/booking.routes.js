import { postHold, postConfirm, deleteRelease } from '../controllers/booking.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import {
  holdBodySchema,
  confirmBodySchema,
  releaseBodySchema,
} from '../schemas/booking.schemas.js';

export default async function bookingRoutes(app) {
  app.post(
    '/hold',
    { preHandler: [requireAuth, validate({ body: holdBodySchema })] },
    postHold,
  );
  app.post(
    '/confirm',
    { preHandler: [requireAuth, validate({ body: confirmBodySchema })] },
    postConfirm,
  );
  app.delete(
    '/release',
    { preHandler: [requireAuth, validate({ body: releaseBodySchema })] },
    deleteRelease,
  );
}
