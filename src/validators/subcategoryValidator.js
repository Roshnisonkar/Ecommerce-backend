import { z } from 'zod';
import { zBoolean } from './zodHelpers.js';

const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid id');

const createSubcategory = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().max(1000).optional(),
  parent: objectId,
  isActive: zBoolean.optional(),
  sortOrder: z.coerce.number().optional(),
});

const updateSubcategory = createSubcategory.partial();

export { createSubcategory, updateSubcategory };
