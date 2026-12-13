import crypto from 'crypto';
import mongoose from 'mongoose';
import getRazorpayClient from '../config/razorpay.js';
import Payment from '../models/Payment.js';
import Order from '../models/Order.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

// ---------- User (requires login) ----------

/**
 * Creates a Razorpay order for an existing (already-placed) Order and
 * links it to that Order's pending Payment record. The frontend uses the
 * returned razorpayOrderId + keyId to open Razorpay's Checkout widget.
 */
const createRazorpayOrder = asyncHandler(async (req, res) => {
  const { orderId } = req.body;

  const order = await Order.findOne({ _id: orderId, user: req.user._id });
  if (!order) throw ApiError.notFound('Order not found.');
  if (order.paymentMethod === 'cod') {
    throw ApiError.badRequest('This order is cash on delivery and does not require online payment.');
  }
  if (order.paymentStatus === 'paid') {
    throw ApiError.badRequest('This order has already been paid.');
  }

  const payment = await Payment.findOne({ order: order._id });
  if (!payment) throw ApiError.notFound('Payment record not found for this order.');

  const razorpayOrder = await getRazorpayClient().orders.create({
    amount: Math.round(order.pricing.total * 100),
    currency: 'INR',
    receipt: order.orderNumber,
    notes: { orderId: String(order._id) },
  });

  payment.provider = 'razorpay';
  payment.providerOrderId = razorpayOrder.id;
  payment.status = 'created';
  await payment.save();

  return new ApiResponse(200, {
    keyId: process.env.RAZORPAY_KEY_ID,
    razorpayOrderId: razorpayOrder.id,
    amount: razorpayOrder.amount,
    currency: razorpayOrder.currency,
    orderNumber: order.orderNumber,
  }).send(res);
});

/**
 * Verifies a completed Razorpay Checkout payment using HMAC-SHA256 over
 * `${razorpayOrderId}|${razorpayPaymentId}` with the account's key secret —
 * the standard signature check recommended by Razorpay so a client cannot
 * simply claim success without ever having captured payment.
 */
const confirmPayment = asyncHandler(async (req, res) => {
  const { orderId, razorpayOrderId, razorpayPaymentId, razorpaySignature } = req.body;

  const payment = await Payment.findOne({ order: orderId, user: req.user._id });
  if (!payment) throw ApiError.notFound('Payment record not found for this order.');

  const expectedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(`${razorpayOrderId}|${razorpayPaymentId}`)
    .digest('hex');

  const isValid =
    expectedSignature.length === razorpaySignature.length &&
    crypto.timingSafeEqual(Buffer.from(expectedSignature), Buffer.from(razorpaySignature));

  if (!isValid) {
    payment.status = 'failed';
    payment.failureReason = 'Signature verification failed.';
    await payment.save();
    await Order.findByIdAndUpdate(orderId, { paymentStatus: 'failed' });
    throw ApiError.badRequest('Payment verification failed.');
  }

  payment.status = 'captured';
  payment.providerOrderId = razorpayOrderId;
  payment.providerPaymentId = razorpayPaymentId;
  await payment.save();

  const order = await Order.findByIdAndUpdate(orderId, { paymentStatus: 'paid' }, { new: true });

  return new ApiResponse(200, { payment, order }, 'Payment confirmed successfully.').send(res);
});

/**
 * Called when the Razorpay Checkout widget reports a failure or the user
 * dismisses it before completing payment. Leaves the order intact (stock
 * was already deducted at checkout) so the customer can retry payment
 * from their order page instead of losing the order entirely.
 */
const markPaymentFailed = asyncHandler(async (req, res) => {
  const { orderId, reason } = req.body;

  const payment = await Payment.findOne({ order: orderId, user: req.user._id });
  if (!payment) throw ApiError.notFound('Payment record not found for this order.');

  payment.status = 'failed';
  payment.failureReason = reason || 'Payment was not completed.';
  await payment.save();

  await Order.findByIdAndUpdate(orderId, { paymentStatus: 'failed' });

  return new ApiResponse(200, null, 'Payment marked as failed.').send(res);
});

const getMyPaymentForOrder = asyncHandler(async (req, res) => {
  const payment = await Payment.findOne({ order: req.params.orderId, user: req.user._id });
  if (!payment) throw ApiError.notFound('Payment record not found.');
  return new ApiResponse(200, { payment }).send(res);
});

// ---------- Admin ----------

const adminListPayments = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const payments = await Payment.find(filter)
    .populate('order', 'orderNumber pricing')
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .limit(200);
  return new ApiResponse(200, { payments }).send(res);
});

const adminRefundPayment = asyncHandler(async (req, res) => {
  const { amount, reason } = req.body;
  const payment = await Payment.findById(req.params.id);
  if (!payment) throw ApiError.notFound('Payment not found.');
  if (!['captured', 'partially_refunded'].includes(payment.status)) {
    throw ApiError.badRequest('Only captured payments can be refunded.');
  }

  const refundAmount = Number(amount) || payment.amount;
  if (payment.refundedAmount + refundAmount > payment.amount) {
    throw ApiError.badRequest('Refund amount exceeds the payment amount.');
  }

  if (payment.provider === 'razorpay' && payment.providerPaymentId) {
    await getRazorpayClient().payments.refund(payment.providerPaymentId, {
      amount: Math.round(refundAmount * 100),
      notes: { reason: reason || 'Refund issued by admin' },
    });
  }

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      payment.refundedAmount += refundAmount;
      payment.status = payment.refundedAmount >= payment.amount ? 'refunded' : 'partially_refunded';
      await payment.save({ session });

      await Order.findByIdAndUpdate(
        payment.order,
        {
          paymentStatus: payment.status === 'refunded' ? 'refunded' : 'partially_refunded',
        },
        { session }
      );
    });
  } finally {
    session.endSession();
  }

  return new ApiResponse(200, { payment }, `Refund of ${refundAmount} processed.`).send(res);
});

export {
  createRazorpayOrder,
  confirmPayment,
  markPaymentFailed,
  getMyPaymentForOrder,
  adminListPayments,
  adminRefundPayment,
};
