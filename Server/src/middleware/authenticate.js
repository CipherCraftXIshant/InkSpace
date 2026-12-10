import { User } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { config } from '../config/env.js';
import {
  clearSessionCookie,
  findActiveSession,
  verifySessionToken,
} from '../utils/session.js';

export function extractToken(request) {
  const cookieToken = request.cookies?.[config.cookieName];
  if (cookieToken) return { token: cookieToken, fromCookie: true };

  const authHeader = request.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return { token: bearer, fromCookie: false };
  }

  return { token: null, fromCookie: false };
}

async function resolveAuthenticatedUser(token, fromCookie) {
  const payload = verifySessionToken(token);

  // Any cookie session or token containing a session ID must exist in MongoDB Session store
  if (fromCookie || payload.sid) {
    const activeSession = await findActiveSession(token, payload);
    if (!activeSession) {
      return { user: null, session: null };
    }
    const user = await User.findById(payload.sub);
    if (!user || user.status !== 'Active') {
      return { user: null, session: null };
    }
    return { user, session: activeSession };
  }

  const user = await User.findById(payload.sub);
  if (!user || user.status !== 'Active') {
    return { user: null, session: null };
  }
  return { user, session: null };
}

export async function authenticate(request, response, next) {
  const { token, fromCookie } = extractToken(request);
  if (!token) return next(new AppError(401, 'Authentication required.'));

  let resolved;
  try {
    resolved = await resolveAuthenticatedUser(token, fromCookie);
  } catch {
    if (fromCookie) {
      clearSessionCookie(response);
    }
    return next(new AppError(401, 'Session is invalid or expired.'));
  }

  if (!resolved.user) {
    if (fromCookie) {
      clearSessionCookie(response);
    }
    return next(new AppError(401, 'Session is invalid or expired.'));
  }

  request.user = resolved.user;
  request.session = resolved.session;
  request.sessionToken = token;
  return next();
}

export async function optionalAuthenticate(request, response, next) {
  const { token, fromCookie } = extractToken(request);
  if (!token) {
    request.user = null;
    request.session = null;
    return next();
  }

  try {
    const resolved = await resolveAuthenticatedUser(token, fromCookie);
    request.user = resolved.user;
    request.session = resolved.session;
  } catch {
    request.user = null;
    request.session = null;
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
