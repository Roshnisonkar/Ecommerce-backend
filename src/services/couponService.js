import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';

/**
 * Validates a coupon code against a cart subtotal and the requesting
 * user's usage history, returning the coupon doc and computed discount.
 */
const validateAndCalculateDiscount = async ({ code, subtotal, userId }) => {
  const coupon = await Coupon.findOne({ code: code.toUpperCase().trim() });

  if (!coupon) throw ApiError.notFound('Invalid coupon code.');
  if (!coupon.isCurrentlyValid()) throw ApiError.badRequest('This coupon has expired or is no longer active.');
  if (subtotal < coupon.minOrderAmount) {
    throw ApiError.badRequest(`Minimum order amount of ${coupon.minOrderAmount} required for this coupon.`);
  }

  if (coupon.usageLimitPerUser) {
    const userUsageCount = await Order.countDocuments({
      user: userId,
      'coupon.code': coupon.code,
      status: { $ne: 'cancelled' },
    });
    if (userUsageCount >= coupon.usageLimitPerUser) {
      throw ApiError.badRequest('You have already used this coupon the maximum number of times.');
    }
  }

  let discountAmount = 0;
  if (coupon.discountType === 'percentage') {
    discountAmount = (subtotal * coupon.discountValue) / 100;
    if (coupon.maxDiscountAmount) {
      discountAmount = Math.min(discountAmount, coupon.maxDiscountAmount);
    }
  } else {
    discountAmount = coupon.discountValue;
  }

  discountAmount = Math.min(discountAmount, subtotal);

  return { coupon, discountAmount: Math.round(discountAmount * 100) / 100 };
};

const incrementCouponUsage = async (code, session = null) =>
  Coupon.updateOne({ code: code.toUpperCase() }, { $inc: { usedCount: 1 } }, { session });

export { validateAndCalculateDiscount, incrementCouponUsage };
