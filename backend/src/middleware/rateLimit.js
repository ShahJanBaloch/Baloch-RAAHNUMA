// src/middleware/rateLimit.js
const rateLimit = require('express-rate-limit');
const env = require('../config/env');

// Applied to register/login/password routes only, so normal browsing is never
// throttled by authentication attempts.
const authLimiter = rateLimit({
  windowMs: env.AUTH_RATE_LIMIT_WINDOW_MS,
  limit: env.AUTH_RATE_LIMIT_MAX,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  handler: (req, res) => {
    const message = 'Too many authentication attempts. Please wait and try again.';
    res.status(429).json({
      success: false,
      message,
      error: { code: 'RATE_LIMITED', message },
    });
  },
});

module.exports = { authLimiter };
