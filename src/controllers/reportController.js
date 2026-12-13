import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as reportService from '../services/reportService.js';

// ---------- Admin ----------

const revenueReport = asyncHandler(async (req, res) => {
  const { from, to, granularity } = req.query;
  const data = await reportService.getRevenueTrend({ from, to, granularity });
  return new ApiResponse(200, { data }).send(res);
});

const salesReport = asyncHandler(async (req, res) => {
  const { from, to, limit } = req.query;
  const data = await reportService.getBestSellingProducts({ from, to, limit });
  return new ApiResponse(200, { data }).send(res);
});

const ordersReport = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const data = await reportService.getOrdersByStatus({ from, to });
  return new ApiResponse(200, { data }).send(res);
});

const customersReport = asyncHandler(async (req, res) => {
  const { from, to, granularity } = req.query;
  const data = await reportService.getCustomerGrowth({ from, to, granularity });
  return new ApiResponse(200, { data }).send(res);
});

const productsReport = asyncHandler(async (req, res) => {
  const { from, to, limit } = req.query;
  const data = await reportService.getBestSellingProducts({ from, to, limit: limit || 50 });
  return new ApiResponse(200, { data }).send(res);
});

const categoriesReport = asyncHandler(async (req, res) => {
  const { from, to } = req.query;
  const data = await reportService.getCategoryPerformance({ from, to });
  return new ApiResponse(200, { data }).send(res);
});

export {
  revenueReport,
  salesReport,
  ordersReport,
  customersReport,
  productsReport,
  categoriesReport,
};
