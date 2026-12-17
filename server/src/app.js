import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createTokenService } from './services/tokenService.js';
import { createAuthService } from './services/authService.js';
import { createAuthController } from './controllers/authController.js';
import { createRequireAuth } from './middleware/authMiddleware.js';
import { createAuthRateLimiters } from './middleware/rateLimiter.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp({ config, authRepo }) {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = new Set(config.clientOrigins);
  app.use(
    cors({
      origin(origin, callback) {
        // Allow non-browser clients (curl/Postman) and configured browser origins.
        if (!origin || allowedOrigins.has(origin)) {
          return callback(null, true);
        }
        return callback(new Error('Origin not allowed by CORS'));
      },
      credentials: true,
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    })
  );

  app.use(express.json({ limit: '16kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'connectly-api',
    });
  });

  const tokenService = createTokenService(config);
  const authService = createAuthService({ authRepo, tokenService, config });
  const authController = createAuthController({ authService, config });
  const requireAuth = createRequireAuth({ tokenService, authRepo });
  const rateLimiters = createAuthRateLimiters({
    isTest: config.nodeEnv === 'test',
  });

  app.use(
    '/api/auth',
    createAuthRouter({
      authController,
      requireAuth,
      rateLimiters,
    })
  );

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction: config.isProduction }));

  return app;
}
