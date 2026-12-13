import { z } from 'zod';
import { zBoolean } from './zodHelpers.js';

const createCategory = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
  isActive: zBoolean.optional(),
  sortOrder: z.coerce.number().optional(),
});

const updateCategory = createCategory.partial();

export { createCategory, updateCategory };
