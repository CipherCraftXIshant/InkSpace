import { OAuth2Client } from 'google-auth-library';
import { config } from '../config/env.js';
import { AppError } from '../utils/errors.js';

const googleClient = new OAuth2Client();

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

  const fullName = (payload?.name || `${payload?.given_name || ''} ${payload?.family_name || ''}`).trim();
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
