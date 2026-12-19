import { AppError } from '../utils/appError.js';

const PG_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED',
  'ENOTFOUND',
  'ETIMEDOUT',
  'ECONNRESET',
  '57P01',
  '57P02',
  '57P03',
  '08000',
  '08003',
  '08006',
  '28P01',
  '3D000',
]);

export function notFoundHandler(_req, res) {
  res.status(404).json({
    message: 'API endpoint not found.',
    code: 'NOT_FOUND',
  });
}

export function createErrorHandler({ isProduction = false } = {}) {
  return function errorHandler(err, _req, res, _next) {
    if (err instanceof AppError) {
      const payload = {
        message: err.message,
        code: err.code,
      };
      if (err.fieldErrors) {
        payload.fieldErrors = err.fieldErrors;
      }
      return res.status(err.statusCode).json(payload);
    }

    if (err?.name === 'MulterError') {
      const message =
        err.code === 'LIMIT_FILE_SIZE'
          ? 'Image must be 3.5 MB or smaller.'
          : 'Invalid photo upload request.';
      return res.status(400).json({
        message,
        code: err.code || 'UPLOAD_ERROR',
      });
    }

    if (err?.type === 'entity.parse.failed') {
      return res.status(400).json({
        message: 'Invalid JSON request body.',
        code: 'INVALID_JSON',
      });
    }

    if (err?.message === 'Origin not allowed by CORS') {
      return res.status(403).json({
        message: 'Origin not allowed.',
        code: 'CORS_FORBIDDEN',
      });
    }

    if (PG_UNAVAILABLE_CODES.has(err?.code)) {
      if (!isProduction) {
        console.error('Database connectivity error:', err.code);
      }
      return res.status(503).json({
        message: 'Database service is temporarily unavailable. Please try again shortly.',
        code: 'DATABASE_UNAVAILABLE',
      });
    }

    if (!isProduction) {
      console.error('Unhandled server error:', err?.message || 'Unknown error');
    }

    return res.status(500).json({
      message: 'An unexpected server error occurred. Please try again later.',
      code: 'INTERNAL_SERVER_ERROR',
    });
  };
}
