import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const googleClient = new OAuth2Client();

function createOAuthClient() {
  return new OAuth2Client(
    config.googleClientId,
    config.googleClientSecret,
    config.googleCallbackUrl
  );
}

export function isGoogleOneTapConfigured() {
  return Boolean(config.googleClientId);
}

export function isGoogleOAuthRedirectConfigured() {
  return Boolean(config.googleClientId && config.googleClientSecret);
}

function normalizeGooglePayload(payload) {
  const fullName = (
    payload?.name ||
    `${payload?.given_name || ''} ${payload?.family_name || ''}`
  ).trim();

  if (
    !payload?.sub ||
    !payload.email ||
    payload.email_verified !== true ||
    !fullName
  ) {
    throw new AppError(401, 'Google account did not provide a verified name and email.');
  }

  return {
    googleId: payload.sub,
    fullName,
    email: payload.email.trim().toLowerCase(),
    profilePicture: payload.picture || '',
  };
}

export async function verifyGoogleIdToken(idToken) {
  if (!config.googleClientId) {
    throw new AppError(503, 'Google sign-in is not configured on this server.');
  }

  let payload;
  try {
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: config.googleClientId,
    });
    payload = ticket.getPayload();
  } catch (error) {
    if (['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN'].includes(error.code)) {
      throw new AppError(503, 'Google token verification is temporarily unavailable.');
    }
    throw new AppError(401, 'Google ID token is invalid or expired.');
  }

  return normalizeGooglePayload(payload);
}

export function buildGoogleAuthUrl(state) {
  if (!isGoogleOAuthRedirectConfigured()) {
    throw new AppError(503, 'Google OAuth 2.0 redirect sign-in is not configured on this server.');
  }

  const client = createOAuthClient();
  return client.generateAuthUrl({
    access_type: 'online',
    scope: ['openid', 'email', 'profile'],
    state,
    prompt: 'select_account',
  });
}

export async function exchangeGoogleCodeForIdentity(code) {
  if (!isGoogleOAuthRedirectConfigured()) {
    throw new AppError(503, 'Google OAuth 2.0 redirect sign-in is not configured on this server.');
  }

  const client = createOAuthClient();
  let tokens;
  try {
    const tokenResponse = await client.getToken(code);
    tokens = tokenResponse.tokens;
  } catch (error) {
    if (['ENOTFOUND', 'ECONNREFUSED', 'ETIMEDOUT', 'ECONNRESET', 'EAI_AGAIN'].includes(error.code)) {
      throw new AppError(503, 'Google OAuth service is temporarily unavailable.');
    }
    throw new AppError(401, 'Google authorization code is invalid or expired.');
  }

  if (!tokens?.id_token) {
    throw new AppError(401, 'Google did not return a valid ID token.');
  }

  return verifyGoogleIdToken(tokens.id_token);
}
