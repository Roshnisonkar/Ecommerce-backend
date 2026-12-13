import { z } from 'zod';
import { zBoolean } from './zodHelpers.js';

const createBlog = z.object({
  title: z.string().trim().min(2).max(150),
  excerpt: z.string().trim().min(2).max(300),
  content: z.string().trim().min(10),
  category: z.string().trim().min(2).max(60),
  author: z.string().trim().min(2).max(100),
  publishedAt: z.coerce.date().optional(),
  featured: zBoolean.optional(),
  isActive: zBoolean.optional(),
});

const updateBlog = createBlog.partial();

export { createBlog, updateBlog };
