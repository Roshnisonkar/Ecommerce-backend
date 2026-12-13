import { z } from 'zod';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const addItem = z.object({
  product: objectId,
  variant: objectId.nullable().optional(),
  quantity: z.coerce.number().int().min(1).default(1),
});

const updateItem = z.object({
  quantity: z.coerce.number().int().min(1),
});

const applyCoupon = z.object({
  code: z.string().trim().min(1),
});

export { addItem, updateItem, applyCoupon };
