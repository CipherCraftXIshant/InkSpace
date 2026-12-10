import { Router } from 'express';
import { body } from 'express-validator';
import { authenticate, requireRole } from '../middleware/authenticate.js';
import { validateRequest } from '../middleware/validateRequest.js';
import {
  deleteUser,
  getAllUsers,
  getStatsOverview,
  updateUserRole,
} from '../controllers/userController.js';

const router = Router();

router.use(authenticate);
router.use(requireRole('admin'));

router.get('/', getAllUsers);
router.get('/stats/overview', getStatsOverview);
router.patch(
  '/:id/role',
  body('role').optional().isIn(['reader', 'author', 'admin']),
  body('status').optional().isIn(['Active', 'Suspended', 'Pending']),
  validateRequest,
  updateUserRole
);
router.delete('/:id', deleteUser);

export default router;
