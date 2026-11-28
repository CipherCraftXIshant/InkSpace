import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';

const SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;

export function createSessionToken(userId) {
  return jwt.sign({ sub: userId }, config.jwtSecret, {
    expiresIn: SESSION_TTL_SECONDS,
    issuer: 'inkspace',
  });
}

export function verifySessionToken(token) {
  return jwt.verify(token, config.jwtSecret, { issuer: 'inkspace' });
}

export function setSessionCookie(response, token) {
  response.cookie(config.cookieName, token, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    maxAge: SESSION_TTL_SECONDS * 1000,
    path: '/',
  });
}

export function clearSessionCookie(response) {
  response.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
  });
}
