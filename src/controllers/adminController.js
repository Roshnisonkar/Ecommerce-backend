import Product from '../models/Product.js';
import Order from '../models/Order.js';
import User from '../models/User.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as reportService from '../services/reportService.js';

// ---------- Admin ----------

const getDashboardOverview = asyncHandler(async (req, res) => {
  const [summary, revenueTrend, bestSellers, recentOrders, lowStockProducts, recentCustomers] =
    await Promise.all([
      reportService.getDashboardSummary(),
      reportService.getRevenueTrend({ granularity: 'day' }),
      reportService.getBestSellingProducts({ limit: 5 }),
      Order.find().populate('user', 'name email').sort({ createdAt: -1 }).limit(8),
      Product.find({ isActive: true, hasVariants: false, stock: { $lte: 10 } })
        .select('name slug stock images')
        .sort({ stock: 1 })
        .limit(8),
      User.find({ role: 'customer' }).sort({ createdAt: -1 }).limit(8).select('name email createdAt'),
    ]);

  return new ApiResponse(200, {
    summary,
    revenueTrend,
    bestSellers,
    recentOrders,
    lowStockProducts,
    recentCustomers,
  }).send(res);
});

export { getDashboardOverview };
