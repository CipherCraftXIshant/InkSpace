import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate, requireRole } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import { createPost, getPostBySlug, getPosts } from '../controllers/postController.js';

const router = Router();

router.get('/', getPosts);
router.get('/:slug', getPostBySlug);
router.post(
  '/',
  authenticate,
  requireRole('author', 'admin'),
  body('title').isString().trim().notEmpty().isLength({ max: 200 }),
  body('content').isString().trim().notEmpty().isLength({ max: 100000 }),
  body('subtitle').optional().isString().trim().isLength({ max: 300 }),
  body('excerpt').optional().isString().trim().isLength({ max: 1000 }),
  body('category').optional().isString().trim().isLength({ max: 100 }),
  body('tags').optional().isArray({ max: 20 }),
  body('tags.*').optional().isString().trim().isLength({ max: 50 }),
  body('status').optional().isIn(['Draft', 'Published', 'draft', 'published']),
  body('coverImage')
    .optional({ checkFalsy: true })
    .isURL({ protocols: ['https'], require_protocol: true })
    .withMessage('Cover image must be an HTTPS URL.'),
  body('readingTime').optional({ checkFalsy: true }).isString().trim().isLength({ max: 50 }),
  validateRequest,
  createPost
);

export default router;
