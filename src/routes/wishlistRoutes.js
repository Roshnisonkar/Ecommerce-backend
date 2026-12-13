import express from 'express';
import * as wishlistController from '../controllers/wishlistController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// User (requires login)
router.use(protect);

router.get('/', wishlistController.getWishlist);
router.post('/', wishlistController.addToWishlist);
router.delete('/:productId', wishlistController.removeFromWishlist);

export default router;
