import { z } from 'zod';

const createAddress = z.object({
  label: z.enum(['home', 'work', 'other']).optional(),
  fullName: z.string().trim().min(2),
  phone: z.string().trim().min(6),
  line1: z.string().trim().min(2),
  line2: z.string().trim().optional(),
  city: z.string().trim().min(1),
  state: z.string().trim().min(1),
  postalCode: z.string().trim().min(1),
  country: z.string().trim().min(1).optional(),
  isDefault: z.coerce.boolean().optional(),
});

const updateAddress = createAddress.partial();

export { createAddress, updateAddress };
