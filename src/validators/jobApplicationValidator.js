import { z } from 'zod';

const createApplication = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(150),
  phone: z.string().trim().max(30).optional(),
  coverNote: z.string().trim().max(2000).optional(),
});

const updateApplicationStatus = z.object({
  status: z.enum(['new', 'reviewed', 'shortlisted', 'rejected', 'hired']),
});

export { createApplication, updateApplicationStatus };
