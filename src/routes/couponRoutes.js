import express from 'express';
import * as couponController from '../controllers/couponController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import * as couponValidator from '../validators/couponValidator.js';

const router = express.Router();

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/', couponController.adminListCoupons);
router.get('/:id', couponController.adminGetCoupon);
router.post('/', validate({ body: couponValidator.createCoupon }), couponController.adminCreateCoupon);
router.patch(
  '/:id',
  validate({ body: couponValidator.updateCoupon }),
  couponController.adminUpdateCoupon
);
router.delete('/:id', couponController.adminDeleteCoupon);

export default router;
