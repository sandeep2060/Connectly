export const REFRESH_COOKIE_NAME = 'connectly_refresh_token';

export function getRefreshCookieOptions({ isProduction, useSecureCookies, maxAgeMs }) {
  const secure = useSecureCookies !== undefined ? Boolean(useSecureCookies) : Boolean(isProduction);
  return {
    httpOnly: true,
    secure,
    sameSite: 'lax',
    path: '/api/auth',
    ...(typeof maxAgeMs === 'number' ? { maxAge: maxAgeMs } : {}),
  };
}

export function setRefreshTokenCookie(
  res,
  token,
  { isProduction, useSecureCookies, maxAgeMs }
) {
  res.cookie(
    REFRESH_COOKIE_NAME,
    token,
    getRefreshCookieOptions({ isProduction, useSecureCookies, maxAgeMs })
  );
}

export function clearRefreshTokenCookie(res, { isProduction, useSecureCookies }) {
  res.clearCookie(
    REFRESH_COOKIE_NAME,
    getRefreshCookieOptions({ isProduction, useSecureCookies })
  );
}
