import express from 'express';
import * as userController from '../controllers/userController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as userValidator from '../validators/userValidator.js';

const router = express.Router();

// User (requires login)
router.use(protect);

router.get('/dashboard', userController.getAccountDashboard);
router.patch('/profile', validate({ body: userValidator.updateProfile }), userController.updateProfile);
router.post('/avatar', upload.single('avatar'), userController.updateAvatar);

// Admin
router.get('/', restrictTo('admin', 'manager'), userController.listUsers);
router.get('/:id', restrictTo('admin', 'manager'), userController.getUserById);
router.patch(
  '/:id/status',
  restrictTo('admin', 'manager'),
  validate({ body: userValidator.updateUserStatus }),
  userController.updateUserStatus
);
router.patch(
  '/:id/role',
  restrictTo('admin'),
  validate({ body: userValidator.updateUserRole }),
  userController.updateUserRole
);

export default router;
