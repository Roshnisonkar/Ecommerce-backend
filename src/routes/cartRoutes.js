import express from 'express';
import * as cartController from '../controllers/cartController.js';
import { protect } from '../middleware/auth.js';
import validate from '../middleware/validate.js';
import * as cartValidator from '../validators/cartValidator.js';

const router = express.Router();

// User (requires login)
router.use(protect);

router.get('/', cartController.getCart);
router.post('/items', validate({ body: cartValidator.addItem }), cartController.addItemToCart);
router.patch(
  '/items/:itemId',
  validate({ body: cartValidator.updateItem }),
  cartController.updateCartItem
);
router.delete('/items/:itemId', cartController.removeCartItem);
router.delete('/', cartController.clearCart);
router.post('/coupon', validate({ body: cartValidator.applyCoupon }), cartController.applyCoupon);
router.delete('/coupon', cartController.removeCoupon);

export default router;
