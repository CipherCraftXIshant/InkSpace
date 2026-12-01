import { randomBytes } from 'node:crypto';
import { User, serializeUser } from '../models/User.js';
import { AppError } from '../utils/errors.js';
import { hashPassword, verifyPassword } from '../utils/passwords.js';
import { clearSessionCookie, createSessionToken, setSessionCookie } from '../utils/session.js';
import { verifyGoogleIdToken } from '../services/googleAuth.js';

function completeLogin(response, user, statusCode = 200) {
  const token = createSessionToken(user._id.toString());
  setSessionCookie(response, token);
  return response.status(statusCode).json({
    success: true,
    message: statusCode === 201 ? 'Account created successfully.' : 'Login successful.',
    user: serializeUser(user),
  });
}

export function createAuthController(verifyGoogleToken = verifyGoogleIdToken) {
  return {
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

      return completeLogin(response, user, 201);
    },

    login: async (request, response) => {
      const email = request.body.email.trim().toLowerCase();
      const user = await User.findOne({ email }).select('+salt +passwordHash');
      if (
        !user ||
        !user.salt ||
        !user.passwordHash ||
        !(await verifyPassword(request.body.password, user.salt, user.passwordHash))
      ) {
        throw new AppError(401, 'Invalid email or password.');
      }

      user.lastLoginDate = new Date();
      await user.save();
      return completeLogin(response, user);
    },

    google: async (request, response) => {
      const identity = await verifyGoogleToken(request.body.credential);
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
        user.googleId = identity.googleId;
        user.fullName = identity.fullName;
        user.profilePicture = identity.profilePicture;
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

      return completeLogin(response, user);
    },

    session: async (request, response) => response.json({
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
      clearSessionCookie(response);
      return response.json({ success: true, message: 'Logged out successfully.' });
    },
  };
}
