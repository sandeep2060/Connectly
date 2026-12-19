import rateLimit from 'express-rate-limit';

export function createAuthRateLimiters({ isTest = false } = {}) {
  const noop = (_req, _res, next) => next();
  if (isTest) {
    return {
      loginLimiter: noop,
      registerLimiter: noop,
      refreshLimiter: noop,
      uploadLimiter: noop,
    };
  }

  const handler = (_req, res) => {
    res.status(429).json({
      message: 'Too many requests from this IP. Please wait a moment and try again.',
      code: 'RATE_LIMIT_EXCEEDED',
    });
  };

  const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    handler,
  });

  const registerLimiter = rateLimit({
    windowMs: 60 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    handler,
  });

  const refreshLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 60,
    standardHeaders: true,
    legacyHeaders: false,
    handler,
  });

  const uploadLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 25,
    standardHeaders: true,
    legacyHeaders: false,
    handler,
  });

  return {
    loginLimiter,
    registerLimiter,
    refreshLimiter,
    uploadLimiter,
  };
}
