import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const createOrder = z.object({
  addressId: objectId,
  paymentMethod: z.enum(['card', 'upi', 'netbanking', 'wallet', 'cod']),
  deliveryMethod: z.enum(['standard', 'express']).optional(),
  notes: z.string().trim().max(500).optional(),
});

const updateOrderStatus = z.object({
  status: z.enum([
    'placed',
    'confirmed',
    'processing',
    'shipped',
    'out_for_delivery',
    'delivered',
    'cancelled',
    'returned',
  ]),
  note: z.string().trim().max(300).optional(),
  trackingNumber: z.string().trim().optional(),
  carrier: z.string().trim().optional(),
});

const cancelOrder = z.object({
  reason: z.string().trim().min(2).max(300),
});

export { createOrder, updateOrderStatus, cancelOrder };
