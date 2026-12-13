import Order from '../models/Order.js';
import OrderItem from '../models/OrderItem.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';
import { getPagination } from '../utils/pagination.js';
import * as orderService from '../services/orderService.js';
import { sendEmail, templates } from '../services/emailService.js';

// ---------- User (requires login) ----------

const checkout = asyncHandler(async (req, res) => {
  const { addressId, paymentMethod, deliveryMethod, notes } = req.body;

  const order = await orderService.placeOrderFromCart({
    userId: req.user._id,
    addressId,
    paymentMethod,
    deliveryMethod,
    notes,
  });

  const { subject, html } = templates.orderConfirmation(req.user.name, order);
  sendEmail({ to: req.user.email, subject, html });

  return new ApiResponse(201, { order }, 'Order placed successfully.').send(res);
});

const getMyOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = { user: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('items'),
    Order.countDocuments(filter),
  ]);

  return new ApiResponse(200, { orders }, 'Orders fetched.', buildMeta(total)).send(res);
});

const getMyOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw ApiError.notFound('Order not found.');
  const items = await OrderItem.find({ order: order._id });
  return new ApiResponse(200, { order, items }).send(res);
});

const trackOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id }).select(
    'orderNumber status timeline trackingNumber carrier estimatedDeliveryDate deliveredAt'
  );
  if (!order) throw ApiError.notFound('Order not found.');
  return new ApiResponse(200, { order }).send(res);
});

const cancelMyOrder = asyncHandler(async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw ApiError.notFound('Order not found.');

  if (!['placed', 'confirmed', 'processing'].includes(order.status)) {
    throw ApiError.badRequest('This order can no longer be cancelled. Please contact support.');
  }

  const updated = await orderService.updateOrderStatus({
    orderId: order._id,
    status: 'cancelled',
    note: req.body.reason,
    actingUserId: req.user._id,
  });

  return new ApiResponse(200, { order: updated }, 'Order cancelled successfully.').send(res);
});

// ---------- Admin ----------

const adminListOrders = asyncHandler(async (req, res) => {
  const { page, limit, skip, buildMeta } = getPagination(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.paymentStatus) filter.paymentStatus = req.query.paymentStatus;
  if (req.query.from || req.query.to) {
    filter.createdAt = {};
    if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
    if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
  }
  if (req.query.search) filter.orderNumber = { $regex: req.query.search, $options: 'i' };

  const [orders, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);

  return new ApiResponse(200, { orders }, 'Orders fetched.', buildMeta(total)).send(res);
});

const adminGetOrderById = asyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).populate('user', 'name email phone');
  if (!order) throw ApiError.notFound('Order not found.');
  const items = await OrderItem.find({ order: order._id });
  return new ApiResponse(200, { order, items }).send(res);
});

const adminUpdateOrderStatus = asyncHandler(async (req, res) => {
  const { status, note, trackingNumber, carrier } = req.body;

  const order = await orderService.updateOrderStatus({
    orderId: req.params.id,
    status,
    note,
    trackingNumber,
    carrier,
    actingUserId: req.user._id,
  });

  const owner = await order.populate('user', 'name email');
  const { subject, html } = templates.orderStatusUpdate(owner.user.name, order);
  sendEmail({ to: owner.user.email, subject, html });

  return new ApiResponse(200, { order }, 'Order status updated.').send(res);
});

const adminUpdatePaymentStatus = asyncHandler(async (req, res) => {
  const { paymentStatus } = req.body;
  const order = await Order.findByIdAndUpdate(req.params.id, { paymentStatus }, { new: true });
  if (!order) throw ApiError.notFound('Order not found.');
  return new ApiResponse(200, { order }, 'Payment status updated.').send(res);
});

export {
  checkout,
  getMyOrders,
  getMyOrderById,
  trackOrder,
  cancelMyOrder,
  adminListOrders,
  adminGetOrderById,
  adminUpdateOrderStatus,
  adminUpdatePaymentStatus,
};
