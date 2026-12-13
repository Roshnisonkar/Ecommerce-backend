import express from 'express';
import * as orderController from '../controllers/orderController.js';
import { protect, restrictTo } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import * as orderValidator from '../validators/orderValidator.js';

const router = express.Router();

// User (requires login)
router.use(protect);

router.post('/checkout', validate({ body: orderValidator.createOrder }), orderController.checkout);
router.get('/my-orders', orderController.getMyOrders);
router.get('/my-orders/:id', orderController.getMyOrderById);
router.get('/my-orders/:id/track', orderController.trackOrder);
router.post(
  '/my-orders/:id/cancel',
  validate({ body: orderValidator.cancelOrder }),
  orderController.cancelMyOrder
);

// Admin
router.get('/', restrictTo('admin', 'manager'), orderController.adminListOrders);
router.get('/:id', restrictTo('admin', 'manager'), orderController.adminGetOrderById);
router.patch(
  '/:id/status',
  restrictTo('admin', 'manager'),
  validate({ body: orderValidator.updateOrderStatus }),
  orderController.adminUpdateOrderStatus
);
router.patch(
  '/:id/payment-status',
  restrictTo('admin', 'manager'),
  orderController.adminUpdatePaymentStatus
);

export default router;
