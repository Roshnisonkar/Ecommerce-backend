import { z } from 'zod';

const createReview = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  title: z.string().trim().max(120).optional(),
  comment: z.string().trim().max(2000).optional(),
});

const updateReview = createReview.partial();

const adminReply = z.object({
  message: z.string().trim().min(1).max(1000),
});

export { createReview, updateReview, adminReply };
