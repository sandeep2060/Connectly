import { AppError } from '../utils/appError.js';
import {
  clearRefreshTokenCookie,
  REFRESH_COOKIE_NAME,
  setRefreshTokenCookie,
} from '../utils/cookies.js';
import {
  formatZodFieldErrors,
  loginSchema,
  registerSchema,
} from '../validators/authValidators.js';

export function createAuthController({ authService, config }) {
  return {
    async register(req, res) {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('Please check your registration details.', 400, {
          code: 'VALIDATION_ERROR',
          fieldErrors: formatZodFieldErrors(parsed.error),
        });
      }

      const result = await authService.register(parsed.data);
      res.status(201).json(result);
    },

    async login(req, res) {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        throw new AppError('Please provide a valid email and password.', 400, {
          code: 'VALIDATION_ERROR',
          fieldErrors: formatZodFieldErrors(parsed.error),
        });
      }

      const result = await authService.login(parsed.data);

      setRefreshTokenCookie(res, result.rawRefreshToken, {
        isProduction: config.isProduction,
        useSecureCookies: config.useSecureCookies,
        maxAgeMs: config.refreshTokenTtlMs,
      });

      res.status(200).json({
        accessToken: result.accessToken,
        user: result.user,
      });
    },

    async refresh(req, res) {
      const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];

      try {
        const result = await authService.refreshSession(rawRefreshToken);

        setRefreshTokenCookie(res, result.rawRefreshToken, {
          isProduction: config.isProduction,
          useSecureCookies: config.useSecureCookies,
          maxAgeMs: config.refreshTokenTtlMs,
        });

        res.status(200).json({
          accessToken: result.accessToken,
          user: result.user,
        });
      } catch (error) {
        clearRefreshTokenCookie(res, {
          isProduction: config.isProduction,
          useSecureCookies: config.useSecureCookies,
        });
        throw error;
      }
    },

    async logout(req, res) {
      const rawRefreshToken = req.cookies?.[REFRESH_COOKIE_NAME];
      await authService.logout(rawRefreshToken);
      clearRefreshTokenCookie(res, {
        isProduction: config.isProduction,
        useSecureCookies: config.useSecureCookies,
      });
      res.status(200).json({ message: 'Signed out successfully.' });
    },

    async me(req, res) {
      const user = await authService.getCurrentUser(req.user.id);
      res.status(200).json({ user });
    },
  };
}
