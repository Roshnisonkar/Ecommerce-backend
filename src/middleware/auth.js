import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';
import { verifyAccessToken } from '../utils/generateTokens.js';
import User from '../models/User.js';

/**
 * Requires a valid access token (Authorization header: Bearer <token>).
 * Attaches req.user (lean document without password) on success.
 */
const protect = asyncHandler(async (req, res, next) => {
  let token;
  const authHeader = req.headers.authorization;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  }

  if (!token) {
    throw ApiError.unauthorized('You are not logged in. Please log in to continue.');
  }

  let decoded;
  try {
    decoded = verifyAccessToken(token);
  } catch (err) {
    throw ApiError.unauthorized('Invalid or expired session. Please log in again.');
  }

  const user = await User.findById(decoded.sub).select('-password');
  if (!user) {
    throw ApiError.unauthorized('The user belonging to this session no longer exists.');
  }

  if (user.status === 'banned' || user.status === 'suspended') {
    throw ApiError.forbidden('Your account has been suspended. Contact support.');
  }

  if (user.passwordChangedAfter(decoded.iat)) {
    throw ApiError.unauthorized('Password was recently changed. Please log in again.');
  }

  req.user = user;
  next();
});

/**
 * Attaches req.user if a valid token is present, but does not fail
 * the request when no token / an invalid token is provided. Useful for
 * public endpoints that behave slightly differently for logged-in users.
 */
const optionalAuth = asyncHandler(async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) return next();

  try {
    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);
    const user = await User.findById(decoded.sub).select('-password');
    if (user) req.user = user;
  } catch (err) {
    // ignore invalid token for optional auth
  }
  next();
});

/**
 * Restricts access to specific roles. Use after `protect`.
 * Example: restrictTo('admin', 'manager')
 */
const restrictTo = (...roles) => (req, res, next) => {
  if (!req.user || !roles.includes(req.user.role)) {
    return next(ApiError.forbidden('You do not have permission to perform this action.'));
  }
  next();
};

export { protect, optionalAuth, restrictTo };
