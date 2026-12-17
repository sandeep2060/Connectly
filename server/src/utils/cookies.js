export const REFRESH_COOKIE_NAME = 'connectly_refresh_token';

export function getRefreshCookieOptions({ isProduction, maxAgeMs }) {
  return {
    httpOnly: true,
    secure: Boolean(isProduction),
    sameSite: isProduction ? 'strict' : 'lax',
    path: '/api/auth',
    ...(typeof maxAgeMs === 'number' ? { maxAge: maxAgeMs } : {}),
  };
}

export function setRefreshTokenCookie(res, token, { isProduction, maxAgeMs }) {
  res.cookie(
    REFRESH_COOKIE_NAME,
    token,
    getRefreshCookieOptions({ isProduction, maxAgeMs })
  );
}

export function clearRefreshTokenCookie(res, { isProduction }) {
  res.clearCookie(
    REFRESH_COOKIE_NAME,
    getRefreshCookieOptions({ isProduction })
  );
}
