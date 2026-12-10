import dotenv from 'dotenv';
import { fileURLToPath } from 'node:url';

dotenv.config({
  path: fileURLToPath(new URL('../../.env', import.meta.url)),
});

const parseBoolean = (value, defaultValue) => {
  if (value === undefined || value === '') return defaultValue;
  const normalized = value.toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  throw new Error('COOKIE_SECURE must be true or false.');
};

const normalizeOrigin = (value) => value.trim().replace(/\/+$/, '');

const port = Number(process.env.PORT) || 4000;
const frontendOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map(normalizeOrigin)
  .filter(Boolean);

export const config = {
  port,
  mongodbUri: (process.env.MONGODB_URI || '').trim(),
  googleClientId: (process.env.GOOGLE_CLIENT_ID || '').trim(),
  googleClientSecret: (process.env.GOOGLE_CLIENT_SECRET || '').trim(),
  googleCallbackUrl: (
    process.env.GOOGLE_CALLBACK_URL ||
    `http://localhost:${port}/api/auth/google/callback`
  ).trim(),
  jwtSecret: (process.env.JWT_SECRET || '').trim(),
  frontendOrigins,
  primaryFrontendUrl: frontendOrigins[0] || 'http://localhost:5173',
  cookieName: 'inkspace_session',
  oauthStateCookieName: 'inkspace_oauth_state',
  cookieSecure: parseBoolean(
    process.env.COOKIE_SECURE,
    process.env.NODE_ENV === 'production'
  ),
  cookieSameSite: (process.env.COOKIE_SAME_SITE || 'lax').toLowerCase(),
  nodeEnv: process.env.NODE_ENV || 'development',
};

export function assertRuntimeConfig() {
  if (!config.mongodbUri) {
    throw new Error('MONGODB_URI is required to start the backend.');
  }
  if (!/^mongodb(\+srv)?:\/\//i.test(config.mongodbUri)) {
    throw new Error('MONGODB_URI must start with mongodb:// or mongodb+srv://.');
  }
  if (config.jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must contain at least 32 characters.');
  }
  if (config.frontendOrigins.length === 0) {
    throw new Error('Set FRONTEND_URL to at least one trusted frontend origin.');
  }
  if (!['lax', 'strict', 'none'].includes(config.cookieSameSite)) {
    throw new Error('COOKIE_SAME_SITE must be lax, strict, or none.');
  }
  if (config.cookieSameSite === 'none' && !config.cookieSecure) {
    throw new Error('COOKIE_SECURE must be true when COOKIE_SAME_SITE=none.');
  }
  if (config.nodeEnv === 'production' && !config.cookieSecure) {
    throw new Error('COOKIE_SECURE must be true in production.');
  }
}
