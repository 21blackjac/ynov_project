/**
 * Double-submit cookie CSRF: GET /api/auth/csrf-token sets a readable csrf_token cookie;
 * mutating requests must send the same value in X-CSRF-Token.
 * Skips auth endpoints that establish a session (no CSRF cookie yet).
 */
const CSRF_SKIP = new Set([
  'POST /api/auth/login',
  'POST /api/auth/register',
  'POST /api/auth/refresh',
  'POST /api/auth/forgot-password',
  'POST /api/auth/reset-password',
  'POST /api/auth/admin-login',
  'POST /api/auth/login/mfa',
  'POST /api/auth/admin-login/mfa',
  'POST /api/auth/clerk-login',
]);

function csrfProtection(req, res, next) {
  const unsafe = ['POST', 'PUT', 'PATCH', 'DELETE'];
  if (!unsafe.includes(req.method)) {
    return next();
  }
  const path = req.originalUrl.split('?')[0];
  const key = `${req.method} ${path}`;
  if (CSRF_SKIP.has(key)) {
    return next();
  }
  const token = req.cookies?.csrf_token;
  const header = req.headers['x-csrf-token'];
  if (!token || typeof header !== 'string' || header !== token) {
    return res.status(403).json({ message: 'Invalid or missing CSRF token' });
  }
  return next();
}

module.exports = { csrfProtection };
