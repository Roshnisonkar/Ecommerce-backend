import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const createCoupon = z.object({
  code: z.string().trim().min(3).max(30),
  description: z.string().trim().optional(),
  discountType: z.enum(['percentage', 'fixed']),
  discountValue: z.coerce.number().min(0),
  maxDiscountAmount: z.coerce.number().min(0).optional(),
  minOrderAmount: z.coerce.number().min(0).optional(),
  usageLimit: z.coerce.number().min(1).optional(),
  usageLimitPerUser: z.coerce.number().min(1).optional(),
  validFrom: z.coerce.date().optional(),
  validUntil: z.coerce.date(),
  applicableCategories: z.array(objectId).optional(),
  applicableProducts: z.array(objectId).optional(),
  isActive: z.coerce.boolean().optional(),
});

const updateCoupon = createCoupon.partial();

export { createCoupon, updateCoupon };
