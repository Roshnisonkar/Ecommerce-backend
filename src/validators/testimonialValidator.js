import { z } from 'zod';
import { zBoolean } from './zodHelpers.js';

const createTestimonial = z.object({
  customerName: z.string().trim().min(2).max(100),
  customerTitle: z.string().trim().max(150).optional(),
  quote: z.string().trim().min(2).max(600),
  rating: z.coerce.number().min(1).max(5).optional(),
  isActive: zBoolean.optional(),
  sortOrder: z.coerce.number().optional(),
});

const updateTestimonial = createTestimonial.partial();

export { createTestimonial, updateTestimonial };
