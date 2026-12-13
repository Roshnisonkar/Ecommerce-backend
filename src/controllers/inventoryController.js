import Inventory from '../models/Inventory.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import Product from '../models/Product.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPagination } from '../utils/pagination.js';
import * as inventoryService from '../services/inventoryService.js';

// ---------- Admin ----------

const listInventory = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.lowStock === 'true') {
    filter.$expr = { $lte: [{ $subtract: ['$quantityOnHand', '$quantityReserved'] }, '$lowStockThreshold'] };
  }

  const [records, total] = await Promise.all([
    Inventory.find(filter)
      .populate('product', 'name slug images')
      .populate('variant', 'attributes sku')
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit),
    Inventory.countDocuments(filter),
  ]);

  return new ApiResponse(200, { inventory: records }, 'Inventory fetched.', buildMeta(total)).send(res);
});

const getLowStockProducts = asyncHandler(async (req, res) => {
  const threshold = Number(req.query.threshold) || 10;
  const products = await Product.find({ isActive: true, hasVariants: false, stock: { $lte: threshold } })
    .select('name slug stock images')
    .sort({ stock: 1 })
    .limit(50);
  return new ApiResponse(200, { products }).send(res);
});

const adjustStock = asyncHandler(async (req, res) => {
  const { productId, variantId, quantityChange, reason } = req.body;
  if (!quantityChange) throw ApiError.badRequest('quantityChange is required and cannot be zero.');

  const transaction = await inventoryService.adjustStock({
    productId,
    variantId,
    quantityChange: Number(quantityChange),
    reason,
    userId: req.user._id,
  });

  return new ApiResponse(200, { transaction }, 'Stock adjusted successfully.').send(res);
});

const getProductTransactions = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = { product: req.params.productId };

  const [transactions, total] = await Promise.all([
    InventoryTransaction.find(filter)
      .populate('performedBy', 'name')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    InventoryTransaction.countDocuments(filter),
  ]);

  return new ApiResponse(200, { transactions }, 'Transactions fetched.', buildMeta(total)).send(res);
});

export { listInventory, getLowStockProducts, adjustStock, getProductTransactions };
