import Inventory from '../models/Inventory.js';
import InventoryTransaction from '../models/InventoryTransaction.js';
import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import ApiError from '../utils/ApiError.js';

/**
 * Fetches (or lazily creates) the inventory record for a product/variant pair.
 */
const getOrCreateInventory = async (productId, variantId = null, session = null) => {
  let inventory = await Inventory.findOne({ product: productId, variant: variantId }).session(session);
  if (!inventory) {
    const [record] = await Inventory.create(
      [{ product: productId, variant: variantId, quantityOnHand: 0, quantityReserved: 0 }],
      { session }
    );
    inventory = record;
  }
  return inventory;
};

/**
 * Verifies sufficient available stock exists for an item, throwing an
 * ApiError otherwise. Uses the live Product/ProductVariant stock field
 * as the source of truth (simplified single-warehouse model), while
 * still writing to the Inventory ledger for reporting.
 */
const checkStockAvailability = async (productId, variantId, quantity, session = null) => {
  if (variantId) {
    const variant = await ProductVariant.findById(variantId).session(session);
    if (!variant || !variant.isActive) throw ApiError.badRequest('This product variant is unavailable.');
    if (variant.stock < quantity) {
      throw ApiError.badRequest(`Only ${variant.stock} unit(s) left in stock.`);
    }
    return variant;
  }

  const product = await Product.findById(productId).session(session);
  if (!product || !product.isActive) throw ApiError.badRequest('This product is unavailable.');
  if (product.hasVariants) throw ApiError.badRequest('Please select a product variant.');
  if (product.stock < quantity) {
    throw ApiError.badRequest(`Only ${product.stock} unit(s) left in stock.`);
  }
  return product;
};

/**
 * Deducts stock at checkout time (sale). Must be called within a
 * MongoDB session/transaction from the order creation flow.
 */
const deductStock = async ({ productId, variantId, quantity, orderId, userId, session }) => {
  if (variantId) {
    const updated = await ProductVariant.findOneAndUpdate(
      { _id: variantId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity } },
      { new: true, session }
    );
    if (!updated) throw ApiError.conflict('Stock changed before checkout could complete. Please retry.');
  } else {
    const updated = await Product.findOneAndUpdate(
      { _id: productId, stock: { $gte: quantity } },
      { $inc: { stock: -quantity, totalSold: quantity } },
      { new: true, session }
    );
    if (!updated) throw ApiError.conflict('Stock changed before checkout could complete. Please retry.');
  }

  const inventory = await getOrCreateInventory(productId, variantId, session);
  inventory.quantityOnHand = Math.max(inventory.quantityOnHand - quantity, 0);
  await inventory.save({ session });

  await InventoryTransaction.create(
    [
      {
        product: productId,
        variant: variantId,
        type: 'sale',
        quantityChange: -quantity,
        order: orderId,
        performedBy: userId,
        balanceAfter: inventory.quantityOnHand,
      },
    ],
    { session }
  );
};

/**
 * Restores stock (order cancellation / return).
 */
const restockItem = async ({ productId, variantId, quantity, orderId, userId, reason, session }) => {
  if (variantId) {
    await ProductVariant.findByIdAndUpdate(variantId, { $inc: { stock: quantity } }, { session });
  } else {
    await Product.findByIdAndUpdate(
      productId,
      { $inc: { stock: quantity, totalSold: -quantity } },
      { session }
    );
  }

  const inventory = await getOrCreateInventory(productId, variantId, session);
  inventory.quantityOnHand += quantity;
  await inventory.save({ session });

  await InventoryTransaction.create(
    [
      {
        product: productId,
        variant: variantId,
        type: 'return',
        quantityChange: quantity,
        order: orderId,
        performedBy: userId,
        reason,
        balanceAfter: inventory.quantityOnHand,
      },
    ],
    { session }
  );
};

/**
 * Manual admin stock adjustment (restock from supplier, correction, etc.)
 */
const adjustStock = async ({ productId, variantId, quantityChange, reason, userId }) => {
  if (variantId) {
    const variant = await ProductVariant.findById(variantId);
    if (!variant) throw ApiError.notFound('Variant not found.');
    variant.stock = Math.max(variant.stock + quantityChange, 0);
    await variant.save();
  } else {
    const product = await Product.findById(productId);
    if (!product) throw ApiError.notFound('Product not found.');
    product.stock = Math.max(product.stock + quantityChange, 0);
    await product.save();
  }

  const inventory = await getOrCreateInventory(productId, variantId);
  inventory.quantityOnHand = Math.max(inventory.quantityOnHand + quantityChange, 0);
  await inventory.save();

  return InventoryTransaction.create({
    product: productId,
    variant: variantId,
    type: quantityChange >= 0 ? 'restock' : 'adjustment',
    quantityChange,
    reason,
    performedBy: userId,
    balanceAfter: inventory.quantityOnHand,
  });
};

export {
  getOrCreateInventory,
  checkStockAvailability,
  deductStock,
  restockItem,
  adjustStock,
};
