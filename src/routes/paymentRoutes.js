import express from 'express';
import * as paymentController from '../controllers/paymentController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import * as paymentValidator from '../validators/paymentValidator.js';

const router = express.Router();

// User (requires login)
router.use(protect);

router.post(
  '/razorpay/order',
  validate({ body: paymentValidator.createRazorpayOrder }),
  paymentController.createRazorpayOrder
);
router.post(
  '/confirm',
  validate({ body: paymentValidator.confirmPayment }),
  paymentController.confirmPayment
);
router.post(
  '/failed',
  validate({ body: paymentValidator.markPaymentFailed }),
  paymentController.markPaymentFailed
);
router.get('/order/:orderId', paymentController.getMyPaymentForOrder);

// Admin
router.get('/', restrictTo('admin', 'manager'), paymentController.adminListPayments);
router.post('/:id/refund', restrictTo('admin', 'manager'), paymentController.adminRefundPayment);

export default router;
