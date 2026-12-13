import { z } from 'zod';

const createRazorpayOrder = z.object({
  orderId: z.string().trim().min(1),
});

const confirmPayment = z.object({
  orderId: z.string().trim().min(1),
  razorpayOrderId: z.string().trim().min(1),
  razorpayPaymentId: z.string().trim().min(1),
  razorpaySignature: z.string().trim().min(1),
});

const markPaymentFailed = z.object({
  orderId: z.string().trim().min(1),
  reason: z.string().trim().max(300).optional(),
});

export { createRazorpayOrder, confirmPayment, markPaymentFailed };
