import ApiError from '../utils/ApiError.js';

/**
 * Shortcut middleware restricting a route to admin or manager roles.
 * Must be used after `protect`.
 */
const requireAdmin = (req, res, next) => {
  if (!req.user || !['admin', 'manager'].includes(req.user.role)) {
    return next(ApiError.forbidden('Admin access required.'));
  }
  next();
};

export default requireAdmin;
