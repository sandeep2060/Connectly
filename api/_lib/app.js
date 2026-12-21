import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { createTokenService } from './services/tokenService.js';
import { createAuthService } from './services/authService.js';
import { createAuthController } from './controllers/authController.js';
import { createProfileService } from './services/profileService.js';
import { createProfileController } from './controllers/profileController.js';
import { createDiscoverService } from './services/discoverService.js';
import { createDiscoverController } from './controllers/discoverController.js';
import { createPostService } from './services/postService.js';
import { createPostController } from './controllers/postController.js';
import { createMessageService } from './services/messageService.js';
import { createMessageController } from './controllers/messageController.js';
import { createPhotoStorage } from './services/photoStorageService.js';
import { createRequireAuth } from './middleware/authMiddleware.js';
import { createAuthRateLimiters } from './middleware/rateLimiter.js';
import { createAuthRouter } from './routes/authRoutes.js';
import { createProfileRouter } from './routes/profileRoutes.js';
import { createDiscoverRouter } from './routes/discoverRoutes.js';
import { createPostRouter } from './routes/postRoutes.js';
import { createMessageRouter } from './routes/messageRoutes.js';
import { createErrorHandler, notFoundHandler } from './middleware/errorHandler.js';

export function createApp({
  config,
  authRepo,
  profileRepo,
  discoverRepo,
  postRepo,
  messageRepo,
  photoStorage,
  ensureReady,
}) {
  const app = express();

  app.set('trust proxy', 1);

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    })
  );

  const allowedOrigins = new Set(config.clientOrigins);
  app.use(
    cors((req, callback) => {
      const origin = req.headers.origin;
      const forwardedHost = req.headers['x-forwarded-host'] || req.headers.host;
      const forwardedProto = req.headers['x-forwarded-proto'] || (req.secure ? 'https' : 'http');
      const requestOrigin = forwardedHost ? `${forwardedProto}://${forwardedHost}` : null;
      const isAllowed =
        !origin ||
        allowedOrigins.has(origin) ||
        (requestOrigin && origin === requestOrigin);

      if (isAllowed) {
        return callback(null, {
          origin: true,
          credentials: true,
          methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
          allowedHeaders: ['Content-Type', 'Authorization'],
        });
      }
      return callback(new Error('Origin not allowed by CORS'));
    })
  );

  app.use((req, _res, next) => {
    if (req.body !== undefined && req._body === undefined && req.readableEnded) {
      req._body = true;
    }
    next();
  });

  app.use(express.json({ limit: '64kb' }));
  app.use(cookieParser());

  app.get('/api/health', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'connectly-api',
    });
  });

  if (ensureReady) {
    app.use('/api', async (req, _res, next) => {
      if (req.path === '/health') {
        return next();
      }
      await ensureReady();
      return next();
    });
  }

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

  const resolvedPhotoStorage =
    photoStorage || createPhotoStorage(config.cloudinary);

  if (profileRepo) {
    const profileService = createProfileService({
      profileRepo,
      photoStorage: resolvedPhotoStorage,
    });
    const profileController = createProfileController({ profileService });

    app.get('/api/interests', profileController.listInterests);
    app.get('/api/intentions', profileController.listIntentions);

    app.use(
      '/api/profile',
      createProfileRouter({
        profileController,
        requireAuth,
        uploadLimiter: rateLimiters.uploadLimiter,
      })
    );
  }

  if (discoverRepo) {
    const discoverService = createDiscoverService({ discoverRepo });
    const discoverController = createDiscoverController({ discoverService });

    app.use(
      '/api/discover',
      createDiscoverRouter({
        discoverController,
        requireAuth,
      })
    );
  }

  if (postRepo) {
    const postService = createPostService({
      postRepo,
      photoStorage: resolvedPhotoStorage,
    });
    const postController = createPostController({ postService });

    app.use(
      '/api/posts',
      createPostRouter({
        postController,
        requireAuth,
        uploadLimiter: rateLimiters.uploadLimiter,
      })
    );
  }

  if (messageRepo) {
    const messageService = createMessageService({
      messageRepo,
      photoStorage: resolvedPhotoStorage,
    });
    const messageController = createMessageController({ messageService });

    app.use(
      '/api/messages',
      createMessageRouter({
        messageController,
        requireAuth,
      })
    );
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler({ isProduction: config.isProduction }));

  return app;
}
