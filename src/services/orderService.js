import mongoose from 'mongoose';
import Cart from '../models/Cart.js';
import Order from '../models/Order.js';
import OrderItem from '../models/OrderItem.js';
import Address from '../models/Address.js';
import Product from '../models/Product.js';
import ProductVariant from '../models/ProductVariant.js';
import Payment from '../models/Payment.js';
import Notification from '../models/Notification.js';
import ApiError from '../utils/ApiError.js';
import * as inventoryService from './inventoryService.js';
import * as couponService from './couponService.js';
import { sendEmail, templates } from './emailService.js';

const SHIPPING_FEE_STANDARD = 49;
const SHIPPING_FEE_EXPRESS = 149;
const FREE_SHIPPING_THRESHOLD = 999;
const TAX_RATE = 0.05; // 5% flat tax — replace with a real tax engine as needed

const generateOrderNumber = () => {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
};

/**
 * Places an order from the user's current cart inside a MongoDB
 * transaction: validates stock, snapshots item data, deducts stock,
 * applies the coupon (if any), creates the order + order items +
 * a pending payment record, and clears the cart.
 */
const placeOrderFromCart = async ({ userId, addressId, paymentMethod, deliveryMethod = 'standard', notes }) => {
  const session = await mongoose.startSession();
  let createdOrder;

  try {
    await session.withTransaction(async () => {
      const cart = await Cart.findOne({ user: userId }).session(session);
      if (!cart || cart.items.length === 0) {
        throw ApiError.badRequest('Your cart is empty.');
      }

      const address = await Address.findOne({ _id: addressId, user: userId }).session(session);
      if (!address) throw ApiError.notFound('Shipping address not found.');

      let subtotal = 0;
      const itemsToCreate = [];

      // Validate stock & build snapshots
      for (const item of cart.items) {
        let unitPrice;
        let nameSnapshot;
        let imageSnapshot;
        let attributesSnapshot = {};

        if (item.variant) {
          const variant = await inventoryService.checkStockAvailability(
            item.product,
            item.variant,
            item.quantity,
            session
          );
          const product = await Product.findById(item.product).session(session);
          unitPrice = variant.price;
          nameSnapshot = product ? product.name : 'Product';
          imageSnapshot = variant.images?.[0]?.url || product?.images?.[0]?.url;
          attributesSnapshot = variant.attributes ? Object.fromEntries(variant.attributes) : {};
        } else {
          const product = await inventoryService.checkStockAvailability(
            item.product,
            null,
            item.quantity,
            session
          );
          unitPrice = product.price;
          nameSnapshot = product.name;
          imageSnapshot = product.images?.[0]?.url;
        }

        const lineSubtotal = unitPrice * item.quantity;
        subtotal += lineSubtotal;

        itemsToCreate.push({
          product: item.product,
          variant: item.variant,
          nameSnapshot,
          imageSnapshot,
          attributesSnapshot,
          priceAtPurchase: unitPrice,
          quantity: item.quantity,
          subtotal: lineSubtotal,
        });
      }

      // Coupon
      let discount = 0;
      let couponSnapshot = { code: null, discountAmount: 0 };
      if (cart.coupon && cart.coupon.code) {
        const { coupon, discountAmount } = await couponService.validateAndCalculateDiscount({
          code: cart.coupon.code,
          subtotal,
          userId,
        });
        discount = discountAmount;
        couponSnapshot = { code: coupon.code, discountAmount };
      }

      const shippingFee =
        subtotal - discount >= FREE_SHIPPING_THRESHOLD
          ? 0
          : deliveryMethod === 'express'
          ? SHIPPING_FEE_EXPRESS
          : SHIPPING_FEE_STANDARD;

      const taxableAmount = Math.max(subtotal - discount, 0);
      const tax = Math.round(taxableAmount * TAX_RATE * 100) / 100;
      const total = Math.round((taxableAmount + shippingFee + tax) * 100) / 100;

      const estimatedDeliveryDate = new Date();
      estimatedDeliveryDate.setDate(
        estimatedDeliveryDate.getDate() + (deliveryMethod === 'express' ? 2 : 6)
      );

      const [order] = await Order.create(
        [
          {
            orderNumber: generateOrderNumber(),
            user: userId,
            shippingAddress: {
              fullName: address.fullName,
              phone: address.phone,
              line1: address.line1,
              line2: address.line2,
              city: address.city,
              state: address.state,
              postalCode: address.postalCode,
              country: address.country,
            },
            pricing: { subtotal, discount, shippingFee, tax, total },
            coupon: couponSnapshot,
            paymentMethod,
            paymentStatus: paymentMethod === 'cod' ? 'pending' : 'pending',
            status: 'placed',
            timeline: [{ status: 'placed', note: 'Order placed by customer' }],
            deliveryMethod,
            estimatedDeliveryDate,
            notes,
          },
        ],
        { session }
      );

      // Create order items + deduct stock
      for (const itemData of itemsToCreate) {
        // eslint-disable-next-line no-await-in-loop
        await OrderItem.create([{ ...itemData, order: order._id }], { session });
        // eslint-disable-next-line no-await-in-loop
        await inventoryService.deductStock({
          productId: itemData.product,
          variantId: itemData.variant,
          quantity: itemData.quantity,
          orderId: order._id,
          userId,
          session,
        });
      }

      if (couponSnapshot.code) {
        await couponService.incrementCouponUsage(couponSnapshot.code, session);
      }

      await Payment.create(
        [
          {
            order: order._id,
            user: userId,
            provider: paymentMethod === 'cod' ? 'cod' : 'manual',
            method: paymentMethod,
            amount: total,
            status: paymentMethod === 'cod' ? 'created' : 'created',
          },
        ],
        { session }
      );

      // Clear the cart
      cart.items = [];
      cart.coupon = { code: null, discountAmount: 0 };
      await cart.save({ session });

      createdOrder = order;
    });
  } finally {
    session.endSession();
  }

  // Post-transaction side effects (non-critical, do not roll back the order)
  try {
    await Notification.create({
      user: userId,
      type: 'order_placed',
      title: 'Order placed successfully',
      message: `Your order #${createdOrder.orderNumber} has been placed.`,
      link: `/account/orders/${createdOrder._id}`,
    });
  } catch (err) {
    // notification failures should never break checkout
  }

  return createdOrder;
};

/**
 * Updates an order's status, appends a timeline entry, and triggers any
 * side effects (delivery timestamp, stock restoration on cancellation).
 */
const updateOrderStatus = async ({ orderId, status, note, trackingNumber, carrier, actingUserId }) => {
  const order = await Order.findById(orderId);
  if (!order) throw ApiError.notFound('Order not found.');

  const terminalStatuses = ['delivered', 'cancelled', 'returned'];
  if (terminalStatuses.includes(order.status)) {
    throw ApiError.badRequest(`Order is already ${order.status} and cannot be updated further.`);
  }

  if (status === 'cancelled' && order.status !== 'cancelled') {
    const items = await OrderItem.find({ order: order._id });
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        for (const item of items) {
          // eslint-disable-next-line no-await-in-loop
          await inventoryService.restockItem({
            productId: item.product,
            variantId: item.variant,
            quantity: item.quantity,
            orderId: order._id,
            userId: actingUserId,
            reason: 'Order cancelled',
            session,
          });
        }
      });
    } finally {
      session.endSession();
    }
    order.cancelledAt = new Date();
    order.cancellationReason = note;
  }

  if (status === 'delivered') {
    order.deliveredAt = new Date();
  }

  order.status = status;
  if (trackingNumber) order.trackingNumber = trackingNumber;
  if (carrier) order.carrier = carrier;
  order.timeline.push({ status, note });
  await order.save();

  try {
    await Notification.create({
      user: order.user,
      type: 'order_status_update',
      title: `Order #${order.orderNumber} update`,
      message: `Your order status is now "${status}".`,
      link: `/account/orders/${order._id}`,
    });
  } catch (err) {
    // ignore notification errors
  }

  return order;
};

export { placeOrderFromCart, updateOrderStatus, generateOrderNumber };
