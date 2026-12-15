const rateLimit = require("express-rate-limit");

/**
 * Strict rate limiter for authentication endpoints (brute-force protection).
 * 20 attempts per 15 minutes per IP.
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again after 15 minutes.",
  },
});

/**
 * Rate limiter for public consignment tracking (prevents LR enumeration/scraping).
 * 30 requests per minute per IP.
 */
const publicTrackingLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many tracking requests. Please wait a minute and try again.",
  },
});

/**
 * General API rate limiter across all /api/v1 routes.
 * 600 requests per 15 minutes per IP.
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many API requests from this IP. Please slow down.",
  },
});

module.exports = {
  authLimiter,
  publicTrackingLimiter,
  apiLimiter,
};

