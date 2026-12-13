import { z } from 'zod';

const subscribe = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.'),
});

export { subscribe };
