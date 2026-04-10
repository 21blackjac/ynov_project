const jwt = require('jsonwebtoken');
const { db } = require('../db');
const { ACCESS_TOKEN_COOKIE } = require('../utils/accessTokenCookie');

function getTokenFromHeader(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return null;
  return authHeader.slice('Bearer '.length).trim();
}

function getTokenFromRequest(req) {
  const fromCookie = req.cookies?.[ACCESS_TOKEN_COOKIE];
  if (fromCookie && typeof fromCookie === 'string' && fromCookie.trim()) {
    return fromCookie.trim();
  }
  return getTokenFromHeader(req);
}

function authOptional(req, res, next) {
  const token = getTokenFromRequest(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: payload.id,
      email: payload.email,
      is_admin: !!payload.is_admin
    };
  } catch (err) {
    // Invalid token: treat as unauthenticated for optional auth
    req.user = null;
  }
  next();
}

function requireAuth(req, res, next) {
  const token = getTokenFromRequest(req);
  if (!token) {
    return res.status(401).json({ message: 'Authentication required' });
  }

  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    req.user = {
      id: payload.id,
      email: payload.email,
      is_admin: !!payload.is_admin
    };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired token' });
  }
}

function isMissingMfaColumn(err) {
  const msg = `${err.message || ''} ${err.sqlMessage || ''}`;
  return (
    err.errno === 1054 ||
    /Unknown column ['"]?mfa_(enabled|secret|temp_secret|backup_codes)/i.test(msg) ||
    /ER_BAD_FIELD_ERROR/i.test(String(err.code || ''))
  );
}

/**
 * Authorize admin routes using the database, not only the JWT claim.
 * Stale tokens after demotion, or a compromised signing key alone, still fail here if the row is not admin.
 * When `ADMIN_MFA_REQUIRED` is not `false`, administrators must have MFA enabled (`mfa_enabled` + `mfa_secret`).
 */
async function requireAdmin(req, res, next) {
  if (!req.user || !req.user.id) {
    return res.status(403).json({ message: 'Admin access required' });
  }
  try {
    let row;
    try {
      row = await db('users')
        .where({ id: req.user.id })
        .select('is_admin', 'mfa_enabled', 'mfa_secret')
        .first();
    } catch (err) {
      if (isMissingMfaColumn(err)) {
        row = await db('users').where({ id: req.user.id }).select('is_admin').first();
        if (!row || !row.is_admin) {
          return res.status(403).json({ message: 'Admin access required' });
        }
        req.user.is_admin = true;
        return next();
      }
      throw err;
    }

    if (!row || !row.is_admin) {
      return res.status(403).json({ message: 'Admin access required' });
    }
    req.user.is_admin = true;

    if (process.env.ADMIN_MFA_REQUIRED === 'false') {
      return next();
    }

    const mfaReady = !!row.mfa_enabled && !!row.mfa_secret;
    if (!mfaReady) {
      return res.status(403).json({
        message:
          'Administrators must enable multi-factor authentication before using the admin console. Open Profile to set up MFA.',
      });
    }

    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  authOptional,
  requireAuth,
  requireAdmin,
  getTokenFromRequest,
};

