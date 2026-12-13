import express from 'express';
import * as inventoryController from '../controllers/inventoryController.js';
import { protect, restrictTo } from '../middleware/auth.js';

const router = express.Router();

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/', inventoryController.listInventory);
router.get('/low-stock', inventoryController.getLowStockProducts);
router.post('/adjust', inventoryController.adjustStock);
router.get('/transactions/:productId', inventoryController.getProductTransactions);

export default router;
