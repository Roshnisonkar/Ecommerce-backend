import { z } from 'zod';
import { zBoolean } from './zodHelpers.js';

const createJob = z.object({
  title: z.string().trim().min(2).max(150),
  department: z.string().trim().min(2).max(80),
  location: z.string().trim().min(2).max(120).default('Remote'),
  type: z.enum(['full-time', 'part-time', 'contract', 'internship']).default('full-time'),
  description: z.string().trim().min(10),
  requirements: z.array(z.string().trim().min(1)).optional(),
  isActive: zBoolean.optional(),
});

const updateJob = createJob.partial();

export { createJob, updateJob };
