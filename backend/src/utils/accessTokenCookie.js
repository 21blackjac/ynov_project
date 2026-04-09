/**
 * Short-lived access JWT in httpOnly cookie (path /api). Used with CSRF double-submit for mutating requests.
 */
const ACCESS_TOKEN_COOKIE = 'access_token';

function parseJwtExpiresMs() {
  const v = process.env.JWT_EXPIRES_IN || '15m';
  const m = /^(\d+)(m|h|d|s)$/i.exec(String(v).trim());
  if (!m) return 15 * 60 * 1000;
  const n = Number(m[1]);
  const u = m[2].toLowerCase();
  if (u === 's') return n * 1000;
  if (u === 'm') return n * 60 * 1000;
  if (u === 'h') return n * 60 * 60 * 1000;
  if (u === 'd') return n * 24 * 60 * 60 * 1000;
  return 15 * 60 * 1000;
}

function getAccessTokenCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api',
    maxAge: parseJwtExpiresMs(),
  };
}

function setAccessTokenCookie(res, jwtString) {
  res.cookie(ACCESS_TOKEN_COOKIE, jwtString, getAccessTokenCookieOptions());
}

function clearAccessTokenCookie(res) {
  res.clearCookie(ACCESS_TOKEN_COOKIE, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
  });
}

module.exports = {
  ACCESS_TOKEN_COOKIE,
  setAccessTokenCookie,
  clearAccessTokenCookie,
  parseJwtExpiresMs,
};
