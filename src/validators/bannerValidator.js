import { z } from 'zod';
import { zBoolean } from './zodHelpers.js';

const createBanner = z.object({
  title: z.string().trim().min(2).max(150),
  subtitle: z.string().trim().max(300).optional(),
  link: z.string().trim().max(500).optional(),
  buttonText: z.string().trim().max(50).optional(),
  isActive: zBoolean.optional(),
  sortOrder: z.coerce.number().optional(),
});

const updateBanner = createBanner.partial();

export { createBanner, updateBanner };
