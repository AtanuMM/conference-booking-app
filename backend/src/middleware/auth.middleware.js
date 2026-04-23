import { ApiError } from '../utils/response.js';
import User from '../models/User.js';

/**
 * preHandler that verifies the JWT cookie and attaches `request.user`
 * (the full Mongo document) to the request. Throws 401 if invalid.
 */
export async function requireAuth(request) {
  try {
    await request.jwtVerify({ onlyCookie: true });
  } catch (err) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Authentication required');
  }
  const userId = request.user?.sub;
  if (!userId) {
    throw new ApiError(401, 'UNAUTHORIZED', 'Invalid session');
  }
  const user = await User.findById(userId);
  if (!user) {
    throw new ApiError(401, 'UNAUTHORIZED', 'User no longer exists');
  }
  request.user = user;
}
