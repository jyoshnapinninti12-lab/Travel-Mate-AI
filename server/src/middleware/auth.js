import { getStore } from '../repositories/index.js';
import { AppError } from '../utils/errors.js';

export async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match || !match[1]) {
      return next(new AppError(401, 'Authentication required. Please sign in.'));
    }

    const token = match[1].trim();
    const store = getStore();
    const user = await store.getUserFromToken(token);
    if (!user) {
      return next(new AppError(401, 'Invalid or expired session token.'));
    }

    req.user = user;
    req.accessToken = token;
    return next();
  } catch (err) {
    return next(new AppError(401, 'Authentication verification failed.'));
  }
}
