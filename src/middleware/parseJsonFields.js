/**
 * Multipart/form-data requests (Multer) only ever produce flat string
 * fields on req.body. When a JSON-shaped field (an array or object, e.g.
 * a product's `tags`/`specifications`/`seo`) is sent alongside a file
 * upload, the client must stringify it — this middleware parses it back
 * before the Zod validator runs, so complex fields keep working through
 * a multipart request. Fields that are already parsed (JSON requests) or
 * absent are left untouched.
 */
const parseJsonFields = (fields) => (req, res, next) => {
  fields.forEach((field) => {
    const value = req.body?.[field];
    if (typeof value === 'string' && value.trim() !== '') {
      try {
        req.body[field] = JSON.parse(value);
      } catch (err) {
        // leave as-is — the Zod validator will reject it with a clear message
      }
    }
  });
  next();
};

export default parseJsonFields;
