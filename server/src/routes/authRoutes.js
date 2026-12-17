import { Router } from 'express';

export function createAuthRouter({ authController, requireAuth, rateLimiters }) {
  const router = Router();

  router.post('/register', rateLimiters.registerLimiter, authController.register);
  router.post('/login', rateLimiters.loginLimiter, authController.login);
  router.post('/refresh', rateLimiters.refreshLimiter, authController.refresh);
  router.post('/logout', authController.logout);
  router.get('/me', requireAuth, authController.me);

  return router;
}
