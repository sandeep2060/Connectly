import { loadEnv, validateRequiredEnv } from './config/env.js';
import { getOrCreateDatabasePool } from './config/db.js';
import { ensureDatabaseSchema } from './config/ensureSchema.js';
import { createAuthRepository } from './repositories/authRepository.js';
import { createProfileRepository } from './repositories/profileRepository.js';
import { createDiscoverRepository } from './repositories/discoverRepository.js';
import { createPostRepository } from './repositories/postRepository.js';
import { createMessageRepository } from './repositories/messageRepository.js';
import { createPhotoStorage } from './services/photoStorageService.js';
import { createApp } from './app.js';

export function normalizeServerlessRequestUrl(req, expectedPath) {
  const rawUrl = req.url || '/';

  try {
    const parsed = new URL(rawUrl, 'http://localhost');
    const apiPathParam = parsed.searchParams.get('__apiPath');
    if (apiPathParam !== null) {
      parsed.searchParams.delete('__apiPath');
      const normalizedPath = apiPathParam.startsWith('/')
        ? apiPathParam
        : `/${apiPathParam}`;
      const remainingQuery = parsed.searchParams.toString();
      req.url = `/api${normalizedPath}${remainingQuery ? `?${remainingQuery}` : ''}`;
      return;
    }
  } catch {
    // Fall back to direct path checks below.
  }

  if (expectedPath && (!req.url || !req.url.startsWith('/api'))) {
    req.url = expectedPath;
    return;
  }

  if (!rawUrl.startsWith('/api')) {
    req.url = rawUrl.startsWith('/') ? `/api${rawUrl}` : `/api/${rawUrl}`;
  }
}

export function getServerlessApp({
  config: customConfig,
  authRepo: customAuthRepo,
  profileRepo: customProfileRepo,
  discoverRepo: customDiscoverRepo,
  postRepo: customPostRepo,
  messageRepo: customMessageRepo,
  photoStorage: customPhotoStorage,
} = {}) {
  if (customConfig && customAuthRepo) {
    return createApp({
      config: customConfig,
      authRepo: customAuthRepo,
      profileRepo: customProfileRepo,
      discoverRepo: customDiscoverRepo,
      postRepo: customPostRepo,
      messageRepo: customMessageRepo,
      photoStorage: customPhotoStorage,
    });
  }

  const config = customConfig || loadEnv();
  validateRequiredEnv(config);

  const cacheKey = `${config.databaseUrl}::${config.jwtAccessSecret}::${config.clientOrigins.join(',')}::${config.cloudinary?.cloudName || ''}`;
  if (
    globalThis.__connectlyServerlessApp &&
    globalThis.__connectlyServerlessKey === cacheKey
  ) {
    return globalThis.__connectlyServerlessApp;
  }

  const pool = getOrCreateDatabasePool(config.databaseUrl, {
    isProduction: config.isProduction,
    isServerless: true,
  });

  const authRepo = customAuthRepo || createAuthRepository(pool);
  const profileRepo = customProfileRepo || createProfileRepository(pool);
  const discoverRepo = customDiscoverRepo || createDiscoverRepository(pool);
  const postRepo = customPostRepo || createPostRepository(pool);
  const messageRepo = customMessageRepo || createMessageRepository(pool);
  const photoStorage = customPhotoStorage || createPhotoStorage(config.cloudinary);
  const ensureReady = customAuthRepo
    ? undefined
    : () => ensureDatabaseSchema(pool, config.databaseUrl);

  const app = createApp({
    config,
    authRepo,
    profileRepo,
    discoverRepo,
    postRepo,
    messageRepo,
    photoStorage,
    ensureReady,
  });

  globalThis.__connectlyServerlessApp = app;
  globalThis.__connectlyServerlessKey = cacheKey;
  return app;
}

export function createVercelHandler(expectedPath, deps) {
  return function vercelHandler(req, res) {
    try {
      const app = getServerlessApp(deps);
      normalizeServerlessRequestUrl(req, expectedPath);
      return app(req, res);
    } catch (error) {
      console.error('Serverless initialization error:', error.message);
      res.statusCode = 500;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(
        JSON.stringify({
          message: 'Server configuration error. Please check environment settings.',
          code: 'SERVER_CONFIG_ERROR',
        })
      );
      return undefined;
    }
  };
}
