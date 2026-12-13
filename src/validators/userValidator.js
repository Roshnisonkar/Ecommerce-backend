import { z } from 'zod';

const updateProfile = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().optional(),
});

const updateUserStatus = z.object({
  status: z.enum(['active', 'suspended', 'banned']),
});

const updateUserRole = z.object({
  role: z.enum(['customer', 'admin', 'manager']),
});

export { updateProfile, updateUserStatus, updateUserRole };
