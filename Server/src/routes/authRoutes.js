import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate } from '../middleware/authenticate.js';
import { authLimiter } from '../middleware/authLimiter.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createAuthController } from '../controllers/authController.js';

export function createAuthRoutes(authOptions) {
  const router = Router();
  const controller = createAuthController(authOptions);

  router.get('/providers', controller.providers);
  router.get('/google', authLimiter, controller.googleStart);
  router.get('/google/callback', authLimiter, controller.googleCallback);

  router.post(
    '/register',
    authLimiter,
    body('fullName').isString().trim().isLength({ min: 2, max: 100 }),
    body('email').isString().trim().isEmail().isLength({ max: 254 }),
    body('password').isString().isLength({ min: 8, max: 128 }),
    validateRequest,
    controller.register
  );
  router.post(
    '/login',
    authLimiter,
    body('email').isString().trim().isEmail().isLength({ max: 254 }),
    body('password').isString().isLength({ min: 1, max: 128 }),
    body('rememberMe').optional().isBoolean(),
    validateRequest,
    controller.login
  );
  router.post(
    '/google',
    authLimiter,
    body('credential').isString().notEmpty().isLength({ max: 8192 }),
    validateRequest,
    controller.google
  );
  router.get('/me', authenticate, controller.session);
  router.patch(
    '/profile',
    authenticate,
    body('fullName').optional().isString().trim().isLength({ min: 2, max: 100 }),
    body('profilePicture')
      .optional({ checkFalsy: true })
      .isURL({ protocols: ['https'], require_protocol: true })
      .withMessage('Profile picture must be an HTTPS URL.'),
    body('headline').optional().isString().trim().isLength({ max: 150 }),
    body('bio').optional().isString().trim().isLength({ max: 1000 }),
    validateRequest,
    controller.updateProfile
  );
  router.post('/logout', controller.logout);
  router.post('/logout-all', authenticate, controller.logoutAll);

  return router;
}
