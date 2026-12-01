import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  createComment,
  deleteComment,
  getAllComments,
  getCommentsByPostSlug,
  moderateComment,
} from '../controllers/commentController.js';

const router = Router();

router.get('/post/:slug', getCommentsByPostSlug);
router.post(
  '/',
  optionalAuthenticate,
  body('postSlug').isString().trim().notEmpty().isLength({ max: 200 }),
  body('content').isString().trim().notEmpty().isLength({ max: 1000 }),
  body('name').optional().isString().trim().isLength({ max: 100 }),
  body('email').optional({ checkFalsy: true }).isString().trim().isEmail().isLength({ max: 254 }),
  validateRequest,
  createComment
);

router.get('/', authenticate, requireRole('admin'), getAllComments);
router.delete('/:id', authenticate, deleteComment);
router.patch(
  '/:id/moderate',
  authenticate,
  requireRole('admin'),
  body('status').isIn(['Approved', 'Pending', 'Flagged']),
  body('flagReason').optional().isString().trim().isLength({ max: 300 }),
  validateRequest,
  moderateComment
);

export default router;
