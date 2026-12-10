import { randomBytes } from 'node:crypto';
import { config } from '../config/env.js';
import { User, serializeUser } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/passwords.js';
import {
  clearSessionCookie,
  createServerSession,
  revokeAllUserSessions,
  revokeServerSession,
  setSessionCookie,
} from '../utils/session.js';
import { extractToken } from '../middleware/authenticate.js';
import {
  buildGoogleAuthUrl,
  exchangeGoogleCodeForIdentity,
  isGoogleOAuthRedirectConfigured,
  isGoogleOneTapConfigured,
  verifyGoogleIdToken,
} from '../services/googleAuth.js';

function sanitizeRedirectPath(rawPath) {
  if (typeof rawPath !== 'string') return '/dashboard';
  const trimmed = rawPath.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) {
    return '/dashboard';
  }
  return trimmed;
}

function buildFrontendRedirect(path, params = {}) {
  const base = config.primaryFrontendUrl;
  const normalizedPath = sanitizeRedirectPath(path);
  const url = new URL(`${base}${normalizedPath}`);
  for (const [key, value] of Object.entries(params)) {
    if (value) url.searchParams.set(key, value);
  }
  return url.toString();
}

async function upsertGoogleUser(identity) {
  let user = await User.findOne({ googleId: identity.googleId }).select('+salt +passwordHash');

  if (!user) {
    user = await User.findOne({ email: identity.email }).select('+salt +passwordHash');
    if (user?.googleId && user.googleId !== identity.googleId) {
      throw new AppError(409, 'This email is already linked to another Google account.');
    }
  }

  if (!user) {
    user = new User({
      id: `user-${randomBytes(12).toString('hex')}`,
      fullName: identity.fullName,
      email: identity.email,
      googleId: identity.googleId,
      profilePicture: identity.profilePicture,
      authProvider: 'google',
      role: 'author',
      status: 'Active',
      createdAt: new Date(),
    });
  } else {
    if (user.status !== 'Active') {
      throw new AppError(403, 'This account is suspended. Please contact an administrator.');
    }
    user.googleId = identity.googleId;
    user.fullName = identity.fullName;
    if (identity.profilePicture) {
      user.profilePicture = identity.profilePicture;
    }
    user.authProvider = user.salt && user.passwordHash ? 'password+google' : 'google';
  }

  user.lastLoginDate = new Date();
  try {
    await user.save();
  } catch (error) {
    if (error.code === 11000) {
      throw new AppError(409, 'This Google account is already linked to another user.');
    }
    throw error;
  }

  return user;
}

async function completeLogin(request, response, user, statusCode = 200, options = {}) {
  const rememberMe = options.rememberMe !== false;
  const { token, ttlSeconds } = await createServerSession(user._id, {
    rememberMe,
    userAgent: request.get('user-agent') || '',
    ipAddress: request.ip || '',
  });
  setSessionCookie(response, token, { rememberMe, ttlSeconds });
  return response.status(statusCode).json({
    success: true,
    message: statusCode === 201 ? 'Account created successfully.' : 'Login successful.',
    user: serializeUser(user),
  });
}

export function createAuthController(options = {}) {
  const verifyGoogleToken =
    typeof options === 'function'
      ? options
      : options.verifyGoogleToken || verifyGoogleIdToken;
  const exchangeGoogleCode =
    typeof options === 'object' && options.exchangeGoogleCode
      ? options.exchangeGoogleCode
      : exchangeGoogleCodeForIdentity;

  return {
    providers: async (request, response) =>
      response.json({
        success: true,
        providers: {
          password: true,
          googleOneTap: isGoogleOneTapConfigured(),
          googleOAuthRedirect:
            isGoogleOAuthRedirectConfigured() ||
            Boolean(typeof options === 'object' && options.exchangeGoogleCode),
        },
      }),

    register: async (request, response) => {
      const { fullName, email, password } = request.body;
      const normalizedEmail = email.trim().toLowerCase();
      const existingUser = await User.findOne({ email: normalizedEmail });
      if (existingUser) {
        throw new AppError(409, 'An account with this email already exists.');
      }

      const { salt, passwordHash } = await hashPassword(password);
      const user = new User({
        id: `user-${randomBytes(12).toString('hex')}`,
        fullName: fullName.trim(),
        email: normalizedEmail,
        salt,
        passwordHash,
        authProvider: 'password',
        role: 'author',
        status: 'Active',
        createdAt: new Date(),
        lastLoginDate: new Date(),
      });

      try {
        await user.save();
      } catch (error) {
        if (error.code === 11000) {
          throw new AppError(409, 'An account with this email already exists.');
        }
        throw error;
      }

      return completeLogin(request, response, user, 201, { rememberMe: true });
    },

    login: async (request, response) => {
      const email = request.body.email.trim().toLowerCase();
      const rememberMe = request.body.rememberMe !== false;
      const user = await User.findOne({ email }).select('+salt +passwordHash');
      if (
        !user ||
        !user.salt ||
        !user.passwordHash ||
        !(await verifyPassword(request.body.password, user.salt, user.passwordHash))
      ) {
        throw new AppError(401, 'Invalid email or password.');
      }

      if (user.status !== 'Active') {
        throw new AppError(403, 'This account is suspended. Please contact an administrator.');
      }

      user.lastLoginDate = new Date();
      await user.save();
      return completeLogin(request, response, user, 200, { rememberMe });
    },

    google: async (request, response) => {
      const identity = await verifyGoogleToken(request.body.credential);
      const user = await upsertGoogleUser(identity);
      return completeLogin(request, response, user, 200, { rememberMe: true });
    },

    googleStart: async (request, response) => {
      const redirectPath = sanitizeRedirectPath(request.query.redirect);
      const state = randomBytes(24).toString('hex');
      const statePayload = JSON.stringify({ state, redirectPath });

      response.cookie(config.oauthStateCookieName, statePayload, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: config.cookieSameSite === 'strict' ? 'lax' : config.cookieSameSite,
        maxAge: 10 * 60 * 1000,
        path: '/',
      });

      const authUrl = buildGoogleAuthUrl(state);
      return response.redirect(authUrl);
    },

    googleCallback: async (request, response) => {
      const rawCookie = request.cookies?.[config.oauthStateCookieName];
      response.clearCookie(config.oauthStateCookieName, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: config.cookieSameSite === 'strict' ? 'lax' : config.cookieSameSite,
        path: '/',
      });

      let expectedState = '';
      let redirectPath = '/dashboard';
      if (rawCookie) {
        try {
          const parsed = JSON.parse(rawCookie);
          expectedState = parsed.state || '';
          redirectPath = sanitizeRedirectPath(parsed.redirectPath);
        } catch {
          expectedState = '';
        }
      }

      if (request.query.error) {
        return response.redirect(
          buildFrontendRedirect('/login', {
            oauthError: 'Google sign-in was cancelled or denied.',
          })
        );
      }

      const code = typeof request.query.code === 'string' ? request.query.code : '';
      const returnedState = typeof request.query.state === 'string' ? request.query.state : '';

      if (!code || !expectedState || returnedState !== expectedState) {
        return response.redirect(
          buildFrontendRedirect('/login', {
            oauthError: 'Google OAuth state verification failed. Please try again.',
          })
        );
      }

      try {
        const identity = await exchangeGoogleCode(code);
        const user = await upsertGoogleUser(identity);
        const { token, ttlSeconds } = await createServerSession(user._id, {
          rememberMe: true,
          userAgent: request.get('user-agent') || '',
          ipAddress: request.ip || '',
        });
        setSessionCookie(response, token, { rememberMe: true, ttlSeconds });
        return response.redirect(buildFrontendRedirect(redirectPath));
      } catch (error) {
        return response.redirect(
          buildFrontendRedirect('/login', {
            oauthError: error.message || 'Google sign-in failed. Please try again.',
          })
        );
      }
    },

    session: async (request, response) =>
      response.json({
        success: true,
        user: serializeUser(request.user),
      }),

    updateProfile: async (request, response) => {
      const { fullName, profilePicture, headline, bio } = request.body || {};
      const updates = {
        ...(fullName !== undefined ? { fullName: fullName.trim() } : {}),
        ...(profilePicture !== undefined ? { profilePicture: profilePicture.trim() } : {}),
        ...(headline !== undefined ? { headline: headline.trim() } : {}),
        ...(bio !== undefined ? { bio: bio.trim() } : {}),
      };

      if (Object.keys(updates).length === 0) {
        throw new AppError(400, 'Provide at least one profile field to update.');
      }

      Object.assign(request.user, updates);
      await request.user.save();
      return response.json({ success: true, user: serializeUser(request.user) });
    },

    logout: async (request, response) => {
      const { token } = extractToken(request);
      if (token) {
        await revokeServerSession(token);
      }
      clearSessionCookie(response);
      return response.json({ success: true, message: 'Logged out successfully.' });
    },

    logoutAll: async (request, response) => {
      await revokeAllUserSessions(request.user._id);
      clearSessionCookie(response);
      return response.json({ success: true, message: 'All active sessions revoked.' });
    },
  };
}
