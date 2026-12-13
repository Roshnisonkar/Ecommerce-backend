import express from 'express';
import * as adminController from '../controllers/adminController.js';
import { protect, restrictTo } from '../middleware/auth.js';

const router = express.Router();

// Admin
router.use(protect, restrictTo('admin', 'manager'));

router.get('/dashboard', adminController.getDashboardOverview);

export default router;
