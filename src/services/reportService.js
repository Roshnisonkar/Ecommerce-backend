import mongoose from 'mongoose';
import Order from '../models/Order.js';
import OrderItem from '../models/OrderItem.js';
import User from '../models/User.js';
import Product from '../models/Product.js';

const buildDateMatch = (from, to) => {
  const match = {};
  if (from || to) {
    match.createdAt = {};
    if (from) match.createdAt.$gte = new Date(from);
    if (to) match.createdAt.$lte = new Date(to);
  }
  return match;
};

const PAID_OR_DELIVERED = { status: { $ne: 'cancelled' } };

const getDashboardSummary = async () => {
  const [revenueAgg, orderCount, customerCount, productCount] = await Promise.all([
    Order.aggregate([
      { $match: PAID_OR_DELIVERED },
      { $group: { _id: null, total: { $sum: '$pricing.total' } } },
    ]),
    Order.countDocuments(PAID_OR_DELIVERED),
    User.countDocuments({ role: 'customer' }),
    Product.countDocuments({ isActive: true }),
  ]);

  return {
    totalRevenue: revenueAgg[0]?.total || 0,
    totalOrders: orderCount,
    totalCustomers: customerCount,
    totalProducts: productCount,
  };
};

const getRevenueTrend = async ({ from, to, granularity = 'day' }) => {
  const dateFormat = granularity === 'month' ? '%Y-%m' : granularity === 'year' ? '%Y' : '%Y-%m-%d';
  return Order.aggregate([
    { $match: { ...buildDateMatch(from, to), ...PAID_OR_DELIVERED } },
    {
      $group: {
        _id: { $dateToString: { format: dateFormat, date: '$createdAt' } },
        revenue: { $sum: '$pricing.total' },
        orders: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, date: '$_id', revenue: 1, orders: 1 } },
  ]);
};

const getBestSellingProducts = async ({ from, to, limit = 10 }) =>
  OrderItem.aggregate([
    {
      $lookup: {
        from: 'orders',
        localField: 'order',
        foreignField: '_id',
        as: 'orderInfo',
      },
    },
    { $unwind: '$orderInfo' },
    { $match: { 'orderInfo.status': { $ne: 'cancelled' }, ...buildDateMatch(from, to) } },
    {
      $group: {
        _id: '$product',
        unitsSold: { $sum: '$quantity' },
        revenue: { $sum: '$subtotal' },
      },
    },
    { $sort: { unitsSold: -1 } },
    { $limit: Number(limit) },
    {
      $lookup: {
        from: 'products',
        localField: '_id',
        foreignField: '_id',
        as: 'product',
      },
    },
    { $unwind: '$product' },
    {
      $project: {
        _id: 0,
        productId: '$_id',
        name: '$product.name',
        image: { $arrayElemAt: ['$product.images.url', 0] },
        unitsSold: 1,
        revenue: 1,
      },
    },
  ]);

const getOrdersByStatus = async ({ from, to }) =>
  Order.aggregate([
    { $match: buildDateMatch(from, to) },
    { $group: { _id: '$status', count: { $sum: 1 } } },
    { $project: { _id: 0, status: '$_id', count: 1 } },
  ]);

const getCustomerGrowth = async ({ from, to, granularity = 'month' }) => {
  const dateFormat = granularity === 'day' ? '%Y-%m-%d' : '%Y-%m';
  return User.aggregate([
    { $match: { role: 'customer', ...buildDateMatch(from, to) } },
    {
      $group: {
        _id: { $dateToString: { format: dateFormat, date: '$createdAt' } },
        newCustomers: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, date: '$_id', newCustomers: 1 } },
  ]);
};

const getCategoryPerformance = async ({ from, to }) =>
  OrderItem.aggregate([
    {
      $lookup: { from: 'orders', localField: 'order', foreignField: '_id', as: 'orderInfo' },
    },
    { $unwind: '$orderInfo' },
    { $match: { 'orderInfo.status': { $ne: 'cancelled' }, ...buildDateMatch(from, to) } },
    {
      $lookup: { from: 'products', localField: 'product', foreignField: '_id', as: 'product' },
    },
    { $unwind: '$product' },
    {
      $group: {
        _id: '$product.category',
        revenue: { $sum: '$subtotal' },
        unitsSold: { $sum: '$quantity' },
      },
    },
    {
      // Products may be assigned to a top-level category or a subcategory,
      // so check both collections for a name match.
      $lookup: { from: 'categories', localField: '_id', foreignField: '_id', as: 'categoryMatch' },
    },
    {
      $lookup: { from: 'subcategories', localField: '_id', foreignField: '_id', as: 'subcategoryMatch' },
    },
    {
      $addFields: {
        category: {
          $ifNull: [{ $arrayElemAt: ['$categoryMatch', 0] }, { $arrayElemAt: ['$subcategoryMatch', 0] }],
        },
      },
    },
    { $match: { category: { $ne: null } } },
    {
      $project: {
        _id: 0,
        categoryId: '$_id',
        name: '$category.name',
        revenue: 1,
        unitsSold: 1,
      },
    },
    { $sort: { revenue: -1 } },
  ]);

export {
  getDashboardSummary,
  getRevenueTrend,
  getBestSellingProducts,
  getOrdersByStatus,
  getCustomerGrowth,
  getCategoryPerformance,
};
