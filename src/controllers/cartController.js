import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import * as couponService from '../services/couponService.js';

/**
 * Builds a rich cart view: populates product/variant data and computes
 * pricing totals (subtotal, discount, estimated total) on the fly so the
 * frontend never has to duplicate pricing logic.
 */
const buildCartResponse = async (cart) => {
  const populated = await cart.populate([
    { path: 'items.product', select: 'name slug images price compareAtPrice stock isActive hasVariants' },
    { path: 'items.variant', select: 'attributes price compareAtPrice stock images isActive' },
  ]);

  let subtotal = 0;
  const items = populated.items.map((item) => {
    const unitPrice = item.variant ? item.variant.price : item.product?.price || 0;
    const lineTotal = unitPrice * item.quantity;
    subtotal += lineTotal;
    return {
      _id: item._id,
      product: item.product,
      variant: item.variant,
      quantity: item.quantity,
      unitPrice,
      lineTotal,
    };
  });

  const discount = populated.coupon?.discountAmount || 0;
  const total = Math.max(subtotal - discount, 0);

  return {
    _id: populated._id,
    items,
    coupon: populated.coupon,
    pricing: { subtotal, discount, total },
  };
};

const getOrCreateCart = async (userId) => {
  let cart = await Cart.findOne({ user: userId });
  if (!cart) cart = await Cart.create({ user: userId, items: [] });
  return cart;
};

// ---------- User (requires login) ----------

const getCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  return new ApiResponse(200, { cart: await buildCartResponse(cart) }).send(res);
});

const addItemToCart = asyncHandler(async (req, res) => {
  const { product: productId, variant: variantId, quantity } = req.body;

  const product = await Product.findOne({ _id: productId, isActive: true });
  if (!product) throw ApiError.notFound('Product not found.');

  let priceAtAdd = product.price;
  if (variantId) {
    const variant = await ProductVariant.findOne({ _id: variantId, product: productId, isActive: true });
    if (!variant) throw ApiError.notFound('Product variant not found.');
    if (variant.stock < quantity) throw ApiError.badRequest(`Only ${variant.stock} unit(s) available.`);
    priceAtAdd = variant.price;
  } else if (!product.hasVariants && product.stock < quantity) {
    throw ApiError.badRequest(`Only ${product.stock} unit(s) available.`);
  }

  const cart = await getOrCreateCart(req.user._id);
  const existingItem = cart.items.find(
    (item) =>
      item.product.toString() === productId &&
      ((!item.variant && !variantId) || (item.variant && item.variant.toString() === variantId))
  );

  if (existingItem) {
    existingItem.quantity += quantity;
  } else {
    cart.items.push({ product: productId, variant: variantId || null, quantity, priceAtAdd });
  }

  await cart.save();
  return new ApiResponse(200, { cart: await buildCartResponse(cart) }, 'Item added to cart.').send(res);
});

const updateCartItem = asyncHandler(async (req, res) => {
  const { quantity } = req.body;
  const cart = await getOrCreateCart(req.user._id);
  const item = cart.items.id(req.params.itemId);
  if (!item) throw ApiError.notFound('Cart item not found.');

  item.quantity = quantity;
  await cart.save();
  return new ApiResponse(200, { cart: await buildCartResponse(cart) }, 'Cart item updated.').send(res);
});

const removeCartItem = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items.pull(req.params.itemId);
  await cart.save();
  return new ApiResponse(200, { cart: await buildCartResponse(cart) }, 'Item removed from cart.').send(res);
});

const clearCart = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.items = [];
  cart.coupon = { code: null, discountAmount: 0 };
  await cart.save();
  return new ApiResponse(200, { cart: await buildCartResponse(cart) }, 'Cart cleared.').send(res);
});

const applyCoupon = asyncHandler(async (req, res) => {
  const { code } = req.body;
  const cart = await getOrCreateCart(req.user._id);

  if (!cart.items.length) throw ApiError.badRequest('Your cart is empty.');

  const built = await buildCartResponse(cart);
  const { coupon, discountAmount } = await couponService.validateAndCalculateDiscount({
    code,
    subtotal: built.pricing.subtotal,
    userId: req.user._id,
  });

  cart.coupon = { code: coupon.code, discountAmount };
  await cart.save();

  return new ApiResponse(200, { cart: await buildCartResponse(cart) }, 'Coupon applied successfully.').send(
    res
  );
});

const removeCoupon = asyncHandler(async (req, res) => {
  const cart = await getOrCreateCart(req.user._id);
  cart.coupon = { code: null, discountAmount: 0 };
  await cart.save();
  return new ApiResponse(200, { cart: await buildCartResponse(cart) }, 'Coupon removed.').send(res);
});

export {
  getCart,
  addItemToCart,
  updateCartItem,
  removeCartItem,
  clearCart,
  applyCoupon,
  removeCoupon,
};
