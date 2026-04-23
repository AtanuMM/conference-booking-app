import { listSlots, listSlotsRange } from '../controllers/slot.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';
import { validate } from '../middleware/validate.middleware.js';
import { getSlotsQuerySchema, getSlotsRangeQuerySchema } from '../schemas/slot.schemas.js';

export default async function slotRoutes(app) {
  app.get(
    '/',
    {
      preHandler: [requireAuth, validate({ query: getSlotsQuerySchema })],
    },
    listSlots,
  );
  app.get(
    '/range',
    {
      preHandler: [requireAuth, validate({ query: getSlotsRangeQuerySchema })],
    },
    listSlotsRange,
  );
}
