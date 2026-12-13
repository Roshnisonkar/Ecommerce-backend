import express from 'express';
import * as authController from '../controllers/authController.js';
import validate from '../middleware/validate.js';
import { protect } from '../middleware/auth.js';
import upload from '../middleware/upload.js';
import { authLimiter, sensitiveActionLimiter } from '../middleware/rateLimiter.js';
import * as authValidator from '../validators/authValidator.js';

const router = express.Router();

// Public
router.post('/register', authLimiter, validate({ body: authValidator.register }), authController.register);
router.post('/login', authLimiter, validate({ body: authValidator.login }), authController.login);
router.post('/refresh', authController.refresh);
router.post('/logout', authController.logout);

// User (requires login)
router.post('/logout-all', protect, authController.logoutAllDevices);
router.get('/me', protect, authController.getMe);
router.patch(
  '/me',
  protect,
  upload.single('avatar'),
  validate({ body: authValidator.updateProfile }),
  authController.updateMe
);

// Public
router.post(
  '/forgot-password',
  sensitiveActionLimiter,
  validate({ body: authValidator.forgotPassword }),
  authController.forgotPassword
);
router.post(
  '/reset-password',
  sensitiveActionLimiter,
  validate({ body: authValidator.resetPassword }),
  authController.resetPassword
);

// User (requires login)
router.post(
  '/change-password',
  protect,
  validate({ body: authValidator.changePassword }),
  authController.changePassword
);

// Public
router.post(
  '/verify-email',
  validate({ body: authValidator.verifyEmail }),
  authController.verifyEmail
);

// User (requires login)
router.post(
  '/resend-verification',
  protect,
  sensitiveActionLimiter,
  authController.resendVerificationEmail
);

export default router;
