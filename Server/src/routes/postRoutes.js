import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate, optionalAuthenticate, requireRole } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  createPost,
  deletePost,
  getAllPostsAdmin,
  getMyPosts,
  getPostById,
  getPostBySlug,
  getPosts,
  toggleFeaturePost,
  toggleLikePost,
  updatePost,
} from '../controllers/postController.js';

const router = Router();

const postFieldValidations = [
  body('subtitle').optional().isString().trim().isLength({ max: 300 }),
  body('excerpt').optional().isString().trim().isLength({ max: 1000 }),
  body('category').optional().isString().trim().isLength({ max: 100 }),
  body('tags').optional().isArray({ max: 20 }),
  body('tags.*').optional().isString().trim().isLength({ max: 50 }),
  body('status').optional().isIn(['Draft', 'Published', 'Scheduled', 'draft', 'published', 'scheduled']),
  body('coverImage')
    .optional({ checkFalsy: true })
    .isURL({ protocols: ['https'], require_protocol: true })
    .withMessage('Cover image must be an HTTPS URL.'),
  body('readingTime').optional({ checkFalsy: true }).isString().trim().isLength({ max: 50 }),
];

router.get('/', getPosts);
router.get('/my/posts', authenticate, requireRole('author', 'admin'), getMyPosts);
router.get('/admin/all', authenticate, requireRole('admin'), getAllPostsAdmin);
router.get('/id/:id', authenticate, requireRole('author', 'admin'), getPostById);
router.get('/:slug', optionalAuthenticate, getPostBySlug);
router.post('/:id/like', optionalAuthenticate, toggleLikePost);
router.patch('/:id/feature', authenticate, requireRole('admin'), toggleFeaturePost);

router.post(
  '/',
  authenticate,
  requireRole('author', 'admin'),
  body('title').isString().trim().notEmpty().isLength({ max: 200 }),
  body('content').isString().trim().notEmpty().isLength({ max: 100000 }),
  ...postFieldValidations,
  validateRequest,
  createPost
);

router.put(
  '/:id',
  authenticate,
  requireRole('author', 'admin'),
  body('title').optional().isString().trim().notEmpty().isLength({ max: 200 }),
  body('content').optional().isString().trim().notEmpty().isLength({ max: 100000 }),
  ...postFieldValidations,
  validateRequest,
  updatePost
);

router.delete('/:id', authenticate, requireRole('author', 'admin'), deletePost);

export default router;
