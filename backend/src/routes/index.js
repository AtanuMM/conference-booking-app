import authRoutes from './auth.routes.js';
import roomRoutes from './room.routes.js';
import slotRoutes from './slot.routes.js';
import bookingRoutes from './booking.routes.js';

export default async function registerRoutes(app) {
  await app.register(authRoutes, { prefix: '/auth' });
  await app.register(roomRoutes, { prefix: '/rooms' });
  await app.register(slotRoutes, { prefix: '/slots' });
  await app.register(bookingRoutes, { prefix: '/bookings' });
}
