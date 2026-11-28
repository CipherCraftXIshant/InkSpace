import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { config } from '../config/env.js';
import { clearSessionCookie, verifySessionToken } from '../utils/session.js';

export async function authenticate(request, response, next) {
  const token = request.cookies[config.cookieName];
  if (!token) return next(new AppError(401, 'Authentication required.'));

  let payload;
  try {
    payload = verifySessionToken(token);
  } catch {
    clearSessionCookie(response);
    return next(new AppError(401, 'Session is invalid or expired.'));
  }

  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'Active') {
    clearSessionCookie(response);
    return next(new AppError(401, 'Session is invalid or expired.'));
  }

  request.user = user;
  return next();
}

export function requireRole(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return next(new AppError(403, 'You do not have permission to perform this action.'));
    }
    return next();
  };
}
