/**
 * Validates req.body / req.query / req.params against a Zod schema map.
 * Usage: validate({ body: someZodSchema, query: otherZodSchema })
 */
const validate = (schemas) => (req, res, next) => {
  try {
    if (schemas.body) {
      req.body = schemas.body.parse(req.body);
    }
    if (schemas.query) {
      req.query = schemas.query.parse(req.query);
    }
    if (schemas.params) {
      req.params = schemas.params.parse(req.params);
    }
    next();
  } catch (err) {
    next(err); // ZodError normalized centrally in errorHandler
  }
};

export default validate;
