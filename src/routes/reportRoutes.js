import express from 'express';
import * as reportController from '../controllers/reportController.js';
import { protect, restrictTo } from '../middleware/auth.js';

const router = express.Router();

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/revenue', reportController.revenueReport);
router.get('/sales', reportController.salesReport);
router.get('/orders', reportController.ordersReport);
router.get('/customers', reportController.customersReport);
router.get('/products', reportController.productsReport);
router.get('/categories', reportController.categoriesReport);

export default router;
