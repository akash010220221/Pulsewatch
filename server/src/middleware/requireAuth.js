import { verifyToken } from '../services/authService.js';
import { httpError } from '../utils/httpError.js';

export const AUTH_COOKIE = 'pulsewatch_session';

// Sets req.userId. Every query for user data must be scoped to it.
export function requireAuth(req, res, next) {
  try {
    req.userId = verifyToken(req.cookies[AUTH_COOKIE]);
  } catch {
    return next(httpError(401, 'Please log in'));
  }
  next();
}
