import { listRooms } from '../controllers/room.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export default async function roomRoutes(app) {
  app.get('/', { preHandler: requireAuth }, listRooms);
}
