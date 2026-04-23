import { googleCallback, me, logout } from '../controllers/auth.controller.js';
import { requireAuth } from '../middleware/auth.middleware.js';

export default async function authRoutes(app) {
  // Note: @fastify/oauth2 has already registered GET /api/auth/google
  // (the redirect start path) at server boot. We only need to handle the
  // callback URL plus the session helpers.
  app.get('/google/callback', googleCallback);
  app.get('/me', { preHandler: requireAuth }, me);
  app.post('/logout', logout);
}
