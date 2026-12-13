import rateLimit from 'express-rate-limit';

const jsonRateLimitHandler = (req, res /* , next */) => {
  res.status(429).json({
    success: false,
    statusCode: 429,
    message: 'Too many requests. Please try again later.',
  });
};

// General API limiter — applied globally
const apiLimiter = rateLimit({
  windowMs: Number(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000,
  max: Number(process.env.RATE_LIMIT_MAX) || 300,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonRateLimitHandler,
});

// Strict limiter for auth endpoints (login/register/forgot-password)
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonRateLimitHandler,
  skipSuccessfulRequests: false,
});

// Very strict limiter for password reset / email verification requests
const sensitiveActionLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonRateLimitHandler,
});

// Limiter for the AI chat widget — each request costs money upstream
const chatLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  handler: jsonRateLimitHandler,
});

export { apiLimiter, authLimiter, sensitiveActionLimiter, chatLimiter };
