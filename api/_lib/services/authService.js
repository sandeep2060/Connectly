import bcrypt from 'bcrypt';
import { AppError } from '../utils/appError.js';
import { toSafeUser } from '../repositories/authRepository.js';

const BCRYPT_ROUNDS = 12;
// Precomputed dummy hash to keep login verification timing consistent when user does not exist.
const DUMMY_BCRYPT_HASH =
  '$2b$12$C6UzMDM.H6dfI/f/IKxGhu5h0d6n2uR5Y8pH0C5K1Y6k5c6Z7h8aW';

export function createAuthService({ authRepo, tokenService, config }) {
  async function issueSessionTokens(userRow) {
    const safeUser = toSafeUser(userRow);
    const accessToken = tokenService.signAccessToken(safeUser);
    const rawRefreshToken = tokenService.generateRefreshToken();
    const tokenHash = tokenService.hashRefreshToken(rawRefreshToken);
    const expiresAt = new Date(Date.now() + config.refreshTokenTtlMs);

    await authRepo.createRefreshToken({
      userId: safeUser.id,
      tokenHash,
      expiresAt,
    });

    return {
      accessToken,
      rawRefreshToken,
      user: safeUser,
    };
  }

  return {
    async register({ fullName, email, password, dateOfBirth }) {
      const existing = await authRepo.findUserByEmail(email);
      if (existing) {
        throw new AppError('An account with this email address already exists.', 409, {
          code: 'EMAIL_ALREADY_EXISTS',
          fieldErrors: {
            email: 'An account with this email address already exists.',
          },
        });
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

      try {
        const created = await authRepo.createUser({
          fullName,
          email,
          passwordHash,
          dateOfBirth,
        });

        return {
          user: toSafeUser(created),
          message:
            'Account created successfully. Email verification is not yet active in this milestone.',
        };
      } catch (error) {
        if (error?.code === '23505') {
          throw new AppError('An account with this email address already exists.', 409, {
            code: 'EMAIL_ALREADY_EXISTS',
            fieldErrors: {
              email: 'An account with this email address already exists.',
            },
          });
        }
        throw error;
      }
    },

    async login({ email, password }) {
      const userRow = await authRepo.findUserByEmail(email);

      if (!userRow) {
        await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
        throw new AppError('Invalid email or password.', 401, {
          code: 'INVALID_CREDENTIALS',
        });
      }

      const passwordMatches = await bcrypt.compare(password, userRow.password_hash);
      if (!passwordMatches) {
        throw new AppError('Invalid email or password.', 401, {
          code: 'INVALID_CREDENTIALS',
        });
      }

      if (userRow.account_status !== 'active') {
        throw new AppError(
          'Your account is currently unable to sign in. Please contact support.',
          403,
          { code: 'ACCOUNT_INACTIVE' }
        );
      }

      if (config.requireEmailVerification && !userRow.email_verified) {
        throw new AppError(
          'Please verify your email address before signing in.',
          403,
          { code: 'EMAIL_NOT_VERIFIED' }
        );
      }

      const updatedUserRow = (await authRepo.updateLastLoginAt(userRow.id)) || userRow;
      return issueSessionTokens(updatedUserRow);
    },

    async refreshSession(rawRefreshToken) {
      if (!rawRefreshToken) {
        throw new AppError('Authentication required. Please sign in again.', 401, {
          code: 'MISSING_REFRESH_TOKEN',
        });
      }

      const tokenHash = tokenService.hashRefreshToken(rawRefreshToken);
      const record = await authRepo.findRefreshTokenWithUser(tokenHash);

      if (!record) {
        throw new AppError('Session is invalid or expired. Please sign in again.', 401, {
          code: 'INVALID_REFRESH_TOKEN',
        });
      }

      if (record.revoked_at) {
        // Reuse of an already-rotated token invalidates all active tokens for this user.
        await authRepo.revokeAllUserRefreshTokens(record.user_id);
        throw new AppError('Session is no longer valid. Please sign in again.', 401, {
          code: 'REFRESH_TOKEN_REUSED',
        });
      }

      if (new Date(record.expires_at).getTime() <= Date.now()) {
        await authRepo.revokeRefreshTokenByHash(tokenHash);
        throw new AppError('Session has expired. Please sign in again.', 401, {
          code: 'REFRESH_TOKEN_EXPIRED',
        });
      }

      if (record.account_status !== 'active') {
        await authRepo.revokeAllUserRefreshTokens(record.user_id);
        throw new AppError('Account is not active.', 403, {
          code: 'ACCOUNT_INACTIVE',
        });
      }

      const nextRawRefreshToken = tokenService.generateRefreshToken();
      const nextTokenHash = tokenService.hashRefreshToken(nextRawRefreshToken);
      const nextExpiresAt = new Date(Date.now() + config.refreshTokenTtlMs);

      const rotated = await authRepo.rotateRefreshToken({
        oldTokenId: record.token_id,
        userId: record.user_id,
        newTokenHash: nextTokenHash,
        newExpiresAt: nextExpiresAt,
      });

      if (!rotated) {
        await authRepo.revokeAllUserRefreshTokens(record.user_id);
        throw new AppError('Session is no longer valid. Please sign in again.', 401, {
          code: 'REFRESH_TOKEN_CONFLICT',
        });
      }

      const safeUser = toSafeUser(record);
      const accessToken = tokenService.signAccessToken(safeUser);

      return {
        accessToken,
        rawRefreshToken: nextRawRefreshToken,
        user: safeUser,
      };
    },

    async logout(rawRefreshToken) {
      if (!rawRefreshToken) return;
      const tokenHash = tokenService.hashRefreshToken(rawRefreshToken);
      await authRepo.revokeRefreshTokenByHash(tokenHash);
    },

    async getCurrentUser(userId) {
      const userRow = await authRepo.findUserById(userId);
      if (!userRow) {
        throw new AppError('User account not found.', 401, {
          code: 'USER_NOT_FOUND',
        });
      }
      if (userRow.account_status !== 'active') {
        throw new AppError('Your account is currently inactive.', 403, {
          code: 'ACCOUNT_INACTIVE',
        });
      }
      return toSafeUser(userRow);
    },
  };
}
