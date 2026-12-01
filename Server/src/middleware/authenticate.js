import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { config } from '../config/env.js';
import { clearSessionCookie, verifySessionToken } from '../utils/session.js';

function extractToken(request) {
  const cookieToken = request.cookies?.[config.cookieName];
  if (cookieToken) return cookieToken;

  const authHeader = request.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }

  return null;
}

export async function authenticate(request, response, next) {
  const token = extractToken(request);
  if (!token) return next(new AppError(401, 'Authentication required.'));

  let payload;
  try {
    payload = verifySessionToken(token);
  } catch {
    if (request.cookies?.[config.cookieName]) {
      clearSessionCookie(response);
    }
    return next(new AppError(401, 'Session is invalid or expired.'));
  }

  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'Active') {
    if (request.cookies?.[config.cookieName]) {
      clearSessionCookie(response);
    }
    return next(new AppError(401, 'Session is invalid or expired.'));
  }

  request.user = user;
  return next();
}

export async function optionalAuthenticate(request, response, next) {
  const token = extractToken(request);
  if (!token) {
    request.user = null;
    return next();
  }

  try {
    const payload = verifySessionToken(token);
    const user = await User.findById(payload.sub);
    request.user = user && user.status === 'Active' ? user : null;
  } catch {
    request.user = null;
  }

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
