import logger from '../config/logger.js';
import ApiError from '../utils/ApiError.js';

/**
 * Converts known error types (Mongoose, JWT, Multer, Zod) into ApiError
 * instances so the final handler can respond consistently.
 */
const normalizeError = (err) => {
  if (err instanceof ApiError) return err;

  // Mongoose invalid ObjectId
  if (err.name === 'CastError') {
    return ApiError.badRequest(`Invalid value for field '${err.path}'.`);
  }

  // Mongoose validation error
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return ApiError.badRequest('Validation failed.', errors);
  }

  // Mongoose duplicate key
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0];
    return ApiError.conflict(
      field ? `${field} '${err.keyValue[field]}' already exists.` : 'Duplicate value.'
    );
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return ApiError.unauthorized('Invalid token. Please log in again.');
  }
  if (err.name === 'TokenExpiredError') {
    return ApiError.unauthorized('Session expired. Please log in again.');
  }

  // Multer errors
  if (err.name === 'MulterError') {
    return ApiError.badRequest(`Upload error: ${err.message}`);
  }

  // Zod validation errors
  if (err.name === 'ZodError') {
    const errors = err.errors.map((e) => `${e.path.join('.')}: ${e.message}`);
    return ApiError.badRequest('Validation failed.', errors);
  }

  return new ApiError(err.statusCode || 500, err.message || 'Something went wrong', [], false, err.stack);
};

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  const apiError = normalizeError(err);

  const logPayload = {
    statusCode: apiError.statusCode,
    path: req.originalUrl,
    method: req.method,
    userId: req.user ? req.user._id : undefined,
  };

  if (apiError.statusCode >= 500) {
    logger.error({ ...logPayload, err }, apiError.message);
  } else {
    logger.warn(logPayload, apiError.message);
  }

  res.status(apiError.statusCode).json({
    success: false,
    statusCode: apiError.statusCode,
    message: apiError.isOperational ? apiError.message : 'Internal server error',
    errors: apiError.errors || [],
    ...(process.env.NODE_ENV !== 'production' && apiError.isOperational === false
      ? { stack: err.stack }
      : {}),
  });
};

export default errorHandler;
