import { z } from 'zod';

/**
 * `z.coerce.boolean()` coerces via `Boolean(value)`, so the STRING "false"
 * (as sent by a multipart/form-data checkbox field) becomes `true` — the
 * opposite of what the client meant. Admin forms need to be able to send
 * an explicit `false` (e.g. unchecking "Active"), so every boolean field
 * that may arrive as a form-data string uses this instead.
 */
const zBoolean = z.preprocess((value) => {
  if (typeof value === 'string') return value === 'true' || value === '1';
  return value;
}, z.boolean());

export { zBoolean };
