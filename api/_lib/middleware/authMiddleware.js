import { AppError } from '../utils/appError.js';

export function createRequireAuth({ tokenService, authRepo }) {
  return async function requireAuth(req, _res, next) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required.', 401, {
        code: 'MISSING_ACCESS_TOKEN',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      throw new AppError('Authentication required.', 401, {
        code: 'MISSING_ACCESS_TOKEN',
      });
    }

    const payload = tokenService.verifyAccessToken(token);
    const userRow = await authRepo.findUserById(payload.sub);

    if (!userRow) {
      throw new AppError('Authentication required.', 401, {
        code: 'USER_NOT_FOUND',
      });
    }

    if (userRow.account_status !== 'active') {
      throw new AppError('Account is not active.', 403, {
        code: 'ACCOUNT_INACTIVE',
      });
    }

    req.user = {
      id: userRow.id,
      email: userRow.email,
      accountStatus: userRow.account_status,
      emailVerified: Boolean(userRow.email_verified),
    };

    next();
  };
}
