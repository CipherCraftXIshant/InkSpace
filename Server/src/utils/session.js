import { createHash, randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { Session } from '../models/Session.js';

const DEFAULT_SESSION_TTL_SECONDS = 7 * 24 * 60 * 60;
const REMEMBER_ME_TTL_SECONDS = 30 * 24 * 60 * 60;
const SHORT_SESSION_TTL_SECONDS = 24 * 60 * 60;

export function hashSessionToken(token) {
  return createHash('sha256').update(String(token)).digest('hex');
}

export function createSessionToken(userId, options = {}) {
  const {
    sessionId = randomUUID(),
    ttlSeconds = DEFAULT_SESSION_TTL_SECONDS,
  } = options;

  return jwt.sign({ sub: String(userId), sid: sessionId }, config.jwtSecret, {
    expiresIn: ttlSeconds,
    issuer: 'inkspace',
  });
}

export function verifySessionToken(token) {
  return jwt.verify(token, config.jwtSecret, { issuer: 'inkspace' });
}

export async function createServerSession(userId, metadata = {}) {
  const rememberMe = metadata.rememberMe !== false;
  const ttlSeconds = rememberMe ? REMEMBER_ME_TTL_SECONDS : SHORT_SESSION_TTL_SECONDS;
  const sessionId = randomUUID();
  const token = createSessionToken(userId, { sessionId, ttlSeconds });
  const tokenHash = hashSessionToken(token);
  const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

  await Session.create({
    sessionId,
    tokenHash,
    userId,
    rememberMe,
    userAgent: String(metadata.userAgent || '').slice(0, 500),
    ipAddress: String(metadata.ipAddress || '').slice(0, 100),
    lastAccessedAt: new Date(),
    expiresAt,
  });

  return { token, sessionId, ttlSeconds, rememberMe, expiresAt };
}

export async function findActiveSession(token, payload) {
  if (!payload?.sid) return null;
  const tokenHash = hashSessionToken(token);
  const session = await Session.findOne({
    sessionId: payload.sid,
    tokenHash,
    expiresAt: { $gt: new Date() },
  });
  return session;
}

export async function revokeServerSession(token) {
  if (!token) return;
  const tokenHash = hashSessionToken(token);
  await Session.deleteOne({ tokenHash });
}

export async function revokeAllUserSessions(userObjectId) {
  if (!userObjectId) return;
  await Session.deleteMany({ userId: userObjectId });
}

export function setSessionCookie(response, token, options = {}) {
  const rememberMe = options.rememberMe !== false;
  const ttlSeconds = options.ttlSeconds || DEFAULT_SESSION_TTL_SECONDS;
  const cookieOptions = {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
  };

  if (rememberMe) {
    cookieOptions.maxAge = ttlSeconds * 1000;
  }

  response.cookie(config.cookieName, token, cookieOptions);
}

export function clearSessionCookie(response) {
  response.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.cookieSecure,
    sameSite: config.cookieSameSite,
    path: '/',
  });
}
