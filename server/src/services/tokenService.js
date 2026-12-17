import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { AppError } from '../utils/appError.js';

export function createTokenService(config) {
  return {
    signAccessToken(user) {
      return jwt.sign(
        {
          sub: user.id,
          email: user.email,
          status: user.accountStatus,
        },
        config.jwtAccessSecret,
        {
          algorithm: 'HS256',
          expiresIn: config.jwtAccessExpiresIn,
          issuer: 'connectly-api',
          audience: 'connectly-client',
        }
      );
    },

    verifyAccessToken(token) {
      try {
        return jwt.verify(token, config.jwtAccessSecret, {
          algorithms: ['HS256'],
          issuer: 'connectly-api',
          audience: 'connectly-client',
        });
      } catch (error) {
        if (error?.name === 'TokenExpiredError') {
          throw new AppError('Access token has expired.', 401, {
            code: 'ACCESS_TOKEN_EXPIRED',
          });
        }
        throw new AppError('Invalid or unauthorized access token.', 401, {
          code: 'INVALID_ACCESS_TOKEN',
        });
      }
    },

    generateRefreshToken() {
      return crypto.randomBytes(48).toString('hex');
    },

    hashRefreshToken(rawToken) {
      return crypto.createHash('sha256').update(String(rawToken)).digest('hex');
    },
  };
}
