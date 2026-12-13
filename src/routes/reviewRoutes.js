import express from 'express';
import * as reviewController from '../controllers/reviewController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import upload from '../middleware/upload.js';
import * as reviewValidator from '../validators/reviewValidator.js';

const router = express.Router();

// Public
router.get('/top', reviewController.getTopReviews);
router.get('/product/:slug', reviewController.getProductReviews);

// User (requires login)
router.use(protect);

router.post(
  '/product/:slug',
  upload.array('images', 4),
  validate({ body: reviewValidator.createReview }),
  reviewController.createReview
);
router.patch(
  '/:id',
  validate({ body: reviewValidator.updateReview }),
  reviewController.updateMyReview
);
router.delete('/:id', reviewController.deleteMyReview);
router.post('/:id/helpful', reviewController.markHelpful);

// Admin
router.get('/admin/list', restrictTo('admin', 'manager'), reviewController.adminListReviews);
router.patch('/:id/moderate', restrictTo('admin', 'manager'), reviewController.adminModerateReview);
router.post(
  '/:id/reply',
  restrictTo('admin', 'manager'),
  validate({ body: reviewValidator.adminReply }),
  reviewController.adminReplyToReview
);

export default router;
