const express = require('express');
const jwt = require('jsonwebtoken');
const { hashPassword, verifyPassword, shouldUpgradeHash } = require('../utils/password');
const { isWeakPassword } = require('../utils/passwordPolicy');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { decryptOrderRow, decryptContactRow } = require('../utils/orderContactCrypto');
const { sendPasswordResetEmail } = require('../email');
const { verifyToken, createClerkClient } = require('@clerk/backend');
const {
  hashToken,
  generateRawToken,
  setRefreshCookie,
  clearRefreshCookie,
  COOKIE_NAME,
  REFRESH_MAX_AGE_MS,
} = require('../utils/refreshTokens');
const { setAccessTokenCookie, clearAccessTokenCookie } = require('../utils/accessTokenCookie');
const logger = require('../utils/logger');
const { generateSecret, verifyTotp, buildOtpAuthUrl } = require('../utils/totp');
const { hashBackupCode, tryConsumeBackupCode, verifyMfaStepUp } = require('../utils/mfaUser');

const router = express.Router();

/**
 * Reads public user fields; falls back if DB migration for privacy_consent_at was not applied yet.
 */
function isMissingPrivacyConsentColumn(err) {
  const msg = `${err.message || ''} ${err.sqlMessage || ''}`;
  return (
    err.errno === 1054 ||
    /Unknown column ['"]?privacy_consent_at/i.test(msg) ||
    /ER_BAD_FIELD_ERROR/i.test(String(err.code || ''))
  );
}

async function fetchUserProfileRow(userId) {
  try {
    return await db('users')
      .select('id', 'email', 'name', 'is_admin', 'privacy_consent_at')
      .where({ id: userId })
      .first();
  } catch (err) {
    if (isMissingPrivacyConsentColumn(err)) {
      return await db('users')
        .select('id', 'email', 'name', 'is_admin')
        .where({ id: userId })
        .first();
    }
    throw err;
  }
}

/** Insert user row; retries without privacy_consent_at if migration not applied. */
async function insertUserRow(row) {
  try {
    const [id] = await db('users').insert(row);
    return id;
  } catch (err) {
    if (isMissingPrivacyConsentColumn(err) && row.privacy_consent_at != null) {
      const { privacy_consent_at: _pc, ...rest } = row;
      const [id] = await db('users').insert(rest);
      return id;
    }
    throw err;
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

/** Short-lived access JWT (Bearer). Refresh uses httpOnly cookie + DB. */
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '15m';
const MFA_LOGIN_EXPIRES_IN = '5m';

async function issueAuthSession(res, user) {
  const accessToken = jwt.sign(
    {
      id: user.id,
      email: user.email,
      is_admin: !!user.is_admin,
    },
    process.env.JWT_SECRET,
    { expiresIn: JWT_EXPIRES_IN }
  );
  const raw = generateRawToken();
  const tokenHash = hashToken(raw);
  const expiresAt = new Date(Date.now() + REFRESH_MAX_AGE_MS);
  await db('refresh_tokens').insert({
    user_id: user.id,
    token_hash: tokenHash,
    expires_at: expiresAt,
  });
  setRefreshCookie(res, raw);
  setAccessTokenCookie(res, accessToken);
  return accessToken;
}

async function revokeAllRefreshTokensForUser(userId) {
  await db('refresh_tokens').where({ user_id: userId }).del();
}

function issueMfaLoginToken(user) {
  return jwt.sign(
    {
      type: 'mfa_login',
      id: user.id,
      email: user.email,
      is_admin: !!user.is_admin,
    },
    process.env.JWT_SECRET,
    { expiresIn: MFA_LOGIN_EXPIRES_IN }
  );
}

function parseMfaToken(token) {
  try {
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    if (!payload || payload.type !== 'mfa_login' || !payload.id) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}

function generateBackupCodes(count = 8) {
  const codes = [];
  for (let i = 0; i < count; i += 1) {
    const raw = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(`${raw.slice(0, 4)}-${raw.slice(4, 8)}`);
  }
  return codes;
}

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many login attempts, please try again later'
  }
});

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many admin login attempts, please try again later'
  }
});

const refreshEndpointLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many session refresh attempts, please try again later'
  }
});

/** Limit export / account deletion (sensitive personal-data operations). */
const sensitiveDataLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    message: 'Too many data requests, please try again later'
  }
});

/** Readable cookie + JSON body for double-submit CSRF on mutating /api/* requests. */
router.get('/csrf-token', (req, res) => {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie('csrf_token', token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
    maxAge: 24 * 60 * 60 * 1000,
  });
  res.json({ csrfToken: token });
});

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;
const DANGEROUS_CHARS_REGEX = /[<>"'`]/;

function normalizeText(value) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : '';
}

function normalizeEmail(email) {
  return normalizeText(email).toLowerCase();
}

function validateEmail(email) {
  const normalized = normalizeEmail(email);
  return (
    normalized.length >= 5 &&
    normalized.length <= 255 &&
    EMAIL_REGEX.test(normalized) &&
    !DANGEROUS_CHARS_REGEX.test(normalized)
  );
}

function validatePassword(password) {
  return typeof password === 'string' && password.length >= 6 && password.length <= 72;
}

function validateName(name) {
  const normalized = normalizeText(name);
  if (normalized.length < 2 || normalized.length > 255) return false;
  if (DANGEROUS_CHARS_REGEX.test(normalized)) return false;
  // Reject names that are only numbers/symbols (e.g. "728638271")
  return NAME_REGEX.test(normalized);
}

router.post('/register', async (req, res, next) => {
  try {
    const { email, password, name } = req.body || {};
    const normalizedEmail = normalizeEmail(email);
    const normalizedName = normalizeText(name);

    if (!validateEmail(normalizedEmail)) {
      return res.status(400).json({ message: 'Invalid email' });
    }
    if (!validatePassword(password)) {
      return res
        .status(400)
        .json({ message: 'Password must be at least 6 characters' });
    }
    if (isWeakPassword(password)) {
      return res.status(400).json({
        message: 'Password is too weak. Use at least a medium strength password'
      });
    }
    if (!validateName(normalizedName)) {
      return res.status(400).json({ message: 'Name is required' });
    }

    const acceptPrivacyPolicy = req.body && req.body.acceptPrivacyPolicy === true;
    if (!acceptPrivacyPolicy) {
      return res.status(400).json({
        message: 'Privacy policy acceptance is required'
      });
    }

    const existing = await db('users').where({ email: normalizedEmail }).first();
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const password_hash = await hashPassword(password);

    const id = await insertUserRow({
      email: normalizedEmail,
      password_hash,
      name: normalizedName,
      is_admin: 0,
      privacy_consent_at: db.fn.now()
    });

    const user = await fetchUserProfileRow(id);
    if (!user) {
      return res.status(500).json({ message: 'User creation failed' });
    }

    // No session here — frontend sends users to /login after register.
    res.status(201).json({
      user
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = normalizeEmail(email);

    if (!validateEmail(normalizedEmail) || !validatePassword(password)) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    const user = await db('users').where({ email: normalizedEmail }).first();
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (shouldUpgradeHash(user.password_hash)) {
      const newHash = await hashPassword(password);
      await db('users').where({ id: user.id }).update({ password_hash: newHash });
    }

    // Force admins to use the dedicated admin login endpoint.
    if (user.is_admin) {
      return res.status(403).json({ message: 'Invalid credentials' });
    }

    if (user.mfa_enabled && user.mfa_secret) {
      return res.status(200).json({
        mfaRequired: true,
        mfaToken: issueMfaLoginToken(user),
      });
    }

    await issueAuthSession(res, {
      id: user.id,
      email: user.email,
      is_admin: false
    });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: false
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/login/mfa', loginLimiter, async (req, res, next) => {
  try {
    const { mfaToken, code } = req.body || {};
    if (typeof mfaToken !== 'string' || typeof code !== 'string') {
      return res.status(400).json({ message: 'Invalid MFA request' });
    }

    const payload = parseMfaToken(mfaToken);
    if (!payload || payload.is_admin) {
      return res.status(401).json({ message: 'Invalid or expired MFA session' });
    }

    const user = await db('users')
      .where({ id: payload.id })
      .select('id', 'email', 'name', 'is_admin', 'mfa_enabled', 'mfa_secret', 'mfa_backup_codes')
      .first();
    if (!user) {
      return res.status(401).json({ message: 'Invalid or expired MFA session' });
    }
    if (!user.mfa_enabled || !user.mfa_secret) {
      return res.status(400).json({ message: 'MFA is not enabled for this account' });
    }
    if (!verifyTotp(user.mfa_secret, code)) {
      const consumed = await tryConsumeBackupCode(db, user.id, code, user.mfa_backup_codes);
      if (!consumed) {
        return res.status(401).json({ message: 'Invalid authentication or backup code' });
      }
    }

    await issueAuthSession(res, {
      id: user.id,
      email: user.email,
      is_admin: false,
    });
    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: false,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.post('/forgot-password', async (req, res, next) => {
  try {
    const { email } = req.body || {};
    const normalizedEmail = normalizeEmail(email);

    if (!validateEmail(normalizedEmail)) {
      // Do not reveal whether email exists
      return res
        .status(200)
        .json({ message: 'If an account exists for that email, a reset link has been sent.' });
    }

    const user = await db('users').where({ email: normalizedEmail }).first();
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const hashedToken = crypto
        .createHash('sha256')
        .update(rawToken)
        .digest('hex');
      const expiresAt = new Date(Date.now() + 60 * 60 * 1000); // 1 hour

      await db('users')
        .where({ id: user.id })
        .update({
          password_reset_token: hashedToken,
          password_reset_expires_at: expiresAt
        });

      const baseUrl = process.env.FRONTEND_BASE_URL || 'http://localhost:5173';
      const resetUrl = `${baseUrl}/reset-password?token=${rawToken}`;

      try {
        await sendPasswordResetEmail(user.email, resetUrl);
      } catch (sendErr) {
        console.error('Failed to send password reset email', sendErr);
        // Do not leak email failures to client; still respond generically.
      }

      return res.status(200).json({
        message: 'If an account exists for that email, a reset link has been sent.'
      });
    }

    return res
      .status(200)
      .json({ message: 'If an account exists for that email, a reset link has been sent.' });
  } catch (err) {
    next(err);
  }
});

router.post('/reset-password', async (req, res, next) => {
  try {
    const { token, password } = req.body || {};

    if (typeof token !== 'string' || token.length > 500 || !validatePassword(password)) {
      return res.status(400).json({ message: 'Invalid token or password' });
    }
    if (isWeakPassword(password)) {
      return res.status(400).json({
        message: 'Password is too weak. Use at least a medium strength password'
      });
    }

    const hashedToken = crypto
      .createHash('sha256')
      .update(token)
      .digest('hex');

    const user = await db('users')
      .where('password_reset_token', hashedToken)
      .andWhere('password_reset_expires_at', '>', new Date())
      .first();

    if (!user) {
      return res.status(400).json({ message: 'Invalid or expired reset token' });
    }

    const password_hash = await hashPassword(password);

    await db('users')
      .where({ id: user.id })
      .update({
        password_hash,
        password_reset_token: null,
        password_reset_expires_at: null
      });

    await revokeAllRefreshTokensForUser(user.id);

    return res.status(200).json({ message: 'Password has been reset successfully' });
  } catch (err) {
    next(err);
  }
});

router.post('/refresh', refreshEndpointLimiter, async (req, res, next) => {
  try {
    const raw = req.cookies?.[COOKIE_NAME];
    if (!raw || typeof raw !== 'string') {
      clearAccessTokenCookie(res);
      return res.status(401).json({ message: 'No refresh session' });
    }
    const tokenHash = hashToken(raw);
    const row = await db('refresh_tokens').where({ token_hash: tokenHash }).first();
    if (!row) {
      clearRefreshCookie(res);
      clearAccessTokenCookie(res);
      return res.status(401).json({ message: 'Invalid or expired session' });
    }
    if (new Date(row.expires_at) < new Date()) {
      await db('refresh_tokens').where({ id: row.id }).del();
      clearRefreshCookie(res);
      clearAccessTokenCookie(res);
      return res.status(401).json({ message: 'Invalid or expired session' });
    }
    const user = await db('users')
      .where({ id: row.user_id })
      .select('id', 'email', 'name', 'is_admin')
      .first();
    if (!user) {
      await db('refresh_tokens').where({ id: row.id }).del();
      clearRefreshCookie(res);
      clearAccessTokenCookie(res);
      return res.status(401).json({ message: 'User not found' });
    }
    await db('refresh_tokens').where({ id: row.id }).del();
    await issueAuthSession(res, user);
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/logout', async (req, res, next) => {
  try {
    const raw = req.cookies?.[COOKIE_NAME];
    if (raw && typeof raw === 'string') {
      await db('refresh_tokens').where({ token_hash: hashToken(raw) }).del();
    }
    clearRefreshCookie(res);
    clearAccessTokenCookie(res);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.post('/admin-login', adminLoginLimiter, async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    const normalizedEmail = normalizeEmail(email);

    if (!validateEmail(normalizedEmail) || !validatePassword(password)) {
      return res.status(400).json({ message: 'Invalid email or password' });
    }

    const user = await db('users').where({ email: normalizedEmail }).first();
    if (!user) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Invalid credentials' });
    }

    if (shouldUpgradeHash(user.password_hash)) {
      const newHash = await hashPassword(password);
      await db('users').where({ id: user.id }).update({ password_hash: newHash });
    }

    if (!user.is_admin) {
      logger.warn({ userId: user.id }, 'Admin login rejected: non-admin user');
      return res.status(403).json({ message: 'Admin access only' });
    }

    if (user.mfa_enabled && user.mfa_secret) {
      return res.status(200).json({
        mfaRequired: true,
        mfaToken: issueMfaLoginToken(user),
      });
    }

    await issueAuthSession(res, {
      id: user.id,
      email: user.email,
      is_admin: true
    });

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: true
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/admin-login/mfa', adminLoginLimiter, async (req, res, next) => {
  try {
    const { mfaToken, code } = req.body || {};
    if (typeof mfaToken !== 'string' || typeof code !== 'string') {
      return res.status(400).json({ message: 'Invalid MFA request' });
    }

    const payload = parseMfaToken(mfaToken);
    if (!payload || !payload.is_admin) {
      return res.status(401).json({ message: 'Invalid or expired MFA session' });
    }

    const user = await db('users')
      .where({ id: payload.id })
      .select('id', 'email', 'name', 'is_admin', 'mfa_enabled', 'mfa_secret', 'mfa_backup_codes')
      .first();
    if (!user || !user.is_admin) {
      return res.status(401).json({ message: 'Invalid or expired MFA session' });
    }
    if (!user.mfa_enabled || !user.mfa_secret) {
      return res.status(400).json({ message: 'MFA is not enabled for this account' });
    }
    if (!verifyTotp(user.mfa_secret, code)) {
      const consumed = await tryConsumeBackupCode(db, user.id, code, user.mfa_backup_codes);
      if (!consumed) {
        return res.status(401).json({ message: 'Invalid authentication or backup code' });
      }
    }

    await issueAuthSession(res, {
      id: user.id,
      email: user.email,
      is_admin: true,
    });
    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: true,
      },
    });
  } catch (err) {
    return next(err);
  }
});

router.get('/me', requireAuth, async (req, res, next) => {
  try {
    const user = await fetchUserProfileRow(req.user.id);

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.get('/mfa/status', requireAuth, async (req, res, next) => {
  try {
    const user = await db('users')
      .where({ id: req.user.id })
      .select('mfa_enabled')
      .first();
    return res.json({ enabled: !!user?.mfa_enabled });
  } catch (err) {
    if (isMissingMfaColumn(err)) {
      return res.json({ enabled: false });
    }
    return next(err);
  }
});

router.post('/mfa/setup', requireAuth, async (req, res, next) => {
  try {
    const user = await db('users').where({ id: req.user.id }).select('id', 'email').first();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    const secret = generateSecret();
    await db('users').where({ id: req.user.id }).update({
      mfa_temp_secret: secret,
    });
    return res.json({
      secret,
      otpAuthUrl: buildOtpAuthUrl({
        secretBase32: secret,
        accountName: user.email,
        issuer: process.env.MFA_ISSUER || 'Ynov Shop',
      }),
    });
  } catch (err) {
    if (isMissingMfaColumn(err)) {
      return res.status(400).json({ message: 'MFA is not available yet on this server' });
    }
    return next(err);
  }
});

router.post('/mfa/enable', requireAuth, async (req, res, next) => {
  try {
    const { code } = req.body || {};
    if (typeof code !== 'string') {
      return res.status(400).json({ message: 'Authentication code is required' });
    }
    const user = await db('users')
      .where({ id: req.user.id })
      .select('id', 'mfa_temp_secret')
      .first();
    if (!user || !user.mfa_temp_secret) {
      return res.status(400).json({ message: 'MFA setup has not been started' });
    }
    if (!verifyTotp(user.mfa_temp_secret, code)) {
      return res.status(401).json({ message: 'Invalid authentication code' });
    }
    const backupCodes = generateBackupCodes();
    const backupCodeHashes = backupCodes.map((c) => hashBackupCode(c));
    await db('users').where({ id: req.user.id }).update({
      mfa_enabled: 1,
      mfa_secret: user.mfa_temp_secret,
      mfa_temp_secret: null,
      mfa_backup_codes: JSON.stringify(backupCodeHashes),
    });
    await revokeAllRefreshTokensForUser(req.user.id);
    clearRefreshCookie(res);
    clearAccessTokenCookie(res);
    return res.json({ enabled: true, backupCodes });
  } catch (err) {
    if (isMissingMfaColumn(err)) {
      return res.status(400).json({ message: 'MFA is not available yet on this server' });
    }
    return next(err);
  }
});

router.post('/mfa/disable', requireAuth, async (req, res, next) => {
  try {
    const { code, currentPassword } = req.body || {};
    if (typeof code !== 'string') {
      return res.status(400).json({ message: 'Authentication code is required' });
    }
    if (!validatePassword(currentPassword)) {
      return res.status(400).json({ message: 'Current password is required to disable MFA' });
    }
    const user = await db('users')
      .where({ id: req.user.id })
      .select('id', 'mfa_enabled', 'mfa_secret', 'password_hash')
      .first();
    if (!user?.mfa_enabled || !user?.mfa_secret) {
      return res.status(400).json({ message: 'MFA is not enabled for this account' });
    }
    const ok = await verifyPassword(currentPassword, user.password_hash);
    if (!ok) {
      return res.status(401).json({ message: 'Current password is incorrect' });
    }
    if (!verifyTotp(user.mfa_secret, code)) {
      return res.status(401).json({ message: 'Invalid authentication code' });
    }
    await db('users').where({ id: req.user.id }).update({
      mfa_enabled: 0,
      mfa_secret: null,
      mfa_temp_secret: null,
      mfa_backup_codes: null,
    });
    await revokeAllRefreshTokensForUser(req.user.id);
    clearRefreshCookie(res);
    clearAccessTokenCookie(res);
    return res.json({ enabled: false });
  } catch (err) {
    if (isMissingMfaColumn(err)) {
      return res.status(400).json({ message: 'MFA is not available yet on this server' });
    }
    return next(err);
  }
});

/**
 * GDPR Art. 15 / Loi 09-08 — copy of personal data (structured JSON).
 */
router.get('/me/data-export', requireAuth, sensitiveDataLimiter, async (req, res, next) => {
  try {
    const user = await db('users').where({ id: req.user.id }).first();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const email = user.email.toLowerCase();
    const orders = await db('orders')
      .where({ user_id: user.id })
      .orWhereRaw('LOWER(customer_email) = ?', [email])
      .select('*')
      .orderBy('id', 'desc');

    const orderIds = orders.map((o) => o.id);
    let orderItems = [];
    if (orderIds.length) {
      orderItems = await db('order_items').whereIn('order_id', orderIds).select('*');
    }

    const contacts = await db('contacts')
      .whereRaw('LOWER(email) = ?', [email])
      .select('*')
      .orderBy('id', 'desc');

    const payload = {
      exportedAt: new Date().toISOString(),
      legalBasis:
        'RGPD art. 15 (droit d’accès) / Loi 09-08 (Maroc) — copie des données',
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: !!user.is_admin,
        clerk_id: user.clerk_id || null,
        created_at: user.created_at,
        privacy_consent_at: user.privacy_consent_at || null
      },
      orders: orders.map(decryptOrderRow),
      order_items: orderItems,
      contacts: contacts.map(decryptContactRow)
    };

    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="my-data-export-${user.id}.json"`
    );
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

/**
 * GDPR Art. 17 / Loi 09-08 — erase personal data (non-admin accounts).
 * Orders are anonymized where required for accounting traceability.
 */
router.post('/me/delete-account', requireAuth, sensitiveDataLimiter, async (req, res, next) => {
  try {
    const { confirmEmail } = req.body || {};
    const normalized = normalizeEmail(confirmEmail);
    const user = await db('users').where({ id: req.user.id }).first();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    if (user.is_admin) {
      return res.status(403).json({
        message: 'Admin accounts cannot be deleted through this interface'
      });
    }
    if (normalized !== user.email) {
      return res.status(400).json({
        message: 'Confirmation email does not match account email'
      });
    }

    const email = user.email.toLowerCase();
    const ghostEmail = `deleted_${user.id}_${Date.now()}@invalid.local`;

    await db.transaction(async (trx) => {
      await trx('orders')
        .where({ user_id: user.id })
        .orWhereRaw('LOWER(customer_email) = ?', [email])
        .update({
          user_id: null,
          customer_name: '[Deleted]',
          customer_email: ghostEmail,
          customer_address: '[Deleted]'
        });
      await trx('contacts').whereRaw('LOWER(email) = ?', [email]).del();
      await trx('users').where({ id: user.id }).del();
    });

    res.json({
      message:
        'Account closed; personal data in orders and messages have been deleted or anonymized'
    });
  } catch (err) {
    next(err);
  }
});

// Exchange a Clerk session for a local JWT + user record
router.post('/clerk-login', loginLimiter, async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization || '';
    const token = authHeader.startsWith('Bearer ')
      ? authHeader.slice('Bearer '.length)
      : null;

    if (!token) {
      return res.status(401).json({ message: 'Missing Clerk session token' });
    }

    if (!process.env.CLERK_SECRET_KEY) {
      return res.status(500).json({ message: 'Clerk secret key is not configured' });
    }

    // Verify Clerk session token
    const claims = await verifyToken(token, {
      secretKey: process.env.CLERK_SECRET_KEY,
    });

    if (!claims || !claims.sub) {
      return res.status(401).json({ message: 'Invalid Clerk session token' });
    }

    const clerkId = claims.sub;

    let email =
      claims.email ||
      (Array.isArray(claims.email_addresses) &&
        claims.email_addresses[0]?.email_address) ||
      null;

    let name =
      [claims.first_name, claims.last_name].filter(Boolean).join(' ') || null;

    // If email missing from token, fetch user from Clerk
    if (!email) {
      const clerk = createClerkClient({ secretKey: process.env.CLERK_SECRET_KEY });
      const clerkUser = await clerk.users.getUser(clerkId);

      const primaryEmail = clerkUser.emailAddresses?.find(
        (e) => e.id === clerkUser.primaryEmailAddressId
      );

      // 🔒 Ensure email is verified
      if (!primaryEmail || primaryEmail.verification?.status !== 'verified') {
        return res.status(400).json({ message: 'Email must be verified with provider' });
      }

      email = primaryEmail.emailAddress;

      if (!name && (clerkUser.firstName || clerkUser.lastName)) {
        name = [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(' ');
      }
    }

    if (!email) {
      return res.status(400).json({ message: 'Clerk token does not contain an email' });
    }

    email = email.toLowerCase();
    if (!name) name = email.split('@')[0];

    let user = null;

    // 1️⃣ First try matching by Clerk ID
    user = await db('users').where({ clerk_id: clerkId }).first();

    // 2️⃣ If no Clerk link, check email
    if (!user) {
      const emailUser = await db('users')
        .whereRaw('LOWER(email) = ?', [email])
        .first();

      if (emailUser) {
        // 🔒 Prevent account takeover if account already exists with password login
        if (emailUser.clerk_id && emailUser.clerk_id !== clerkId) {
          return res.status(403).json({
            message: 'Account already linked to another identity provider',
          });
        }

        // Link Clerk account safely
        const linkUpdates = { clerk_id: clerkId };
        if (!emailUser.privacy_consent_at) {
          linkUpdates.privacy_consent_at = db.fn.now();
        }
        try {
          await db('users').where({ id: emailUser.id }).update(linkUpdates);
        } catch (linkErr) {
          if (isMissingPrivacyConsentColumn(linkErr)) {
            await db('users')
              .where({ id: emailUser.id })
              .update({ clerk_id: clerkId });
          } else {
            throw linkErr;
          }
        }

        user = await db('users')
          .select('id', 'email', 'name', 'is_admin')
          .where({ id: emailUser.id })
          .first();
      }
    }

    // 3️⃣ Create user if none exists
    if (!user) {
      const id = await insertUserRow({
        email,
        clerk_id: clerkId,
        password_hash: await hashPassword(
          crypto.randomBytes(32).toString('hex')
        ),
        name,
        is_admin: 0,
        privacy_consent_at: db.fn.now()
      });

      user = await db('users')
        .select('id', 'email', 'name', 'is_admin')
        .where({ id })
        .first();
    }

    await issueAuthSession(res, user);

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: !!user.is_admin,
      },
      clerkToken: token,
    });

  } catch (err) {
    // Better token verification handling
    if (err?.name === 'TokenVerificationError') {
      return res.status(401).json({ message: 'Invalid Clerk session token' });
    }

    return next(err);
  }
});

router.put('/me', requireAuth, async (req, res, next) => {
  try {
    const { name, currentPassword, newPassword, mfaCode } = req.body || {};

    if (name != null && !validateName(name)) {
      return res.status(400).json({ message: 'Name must be at least 2 characters' });
    }

    if (newPassword != null) {
      if (!validatePassword(newPassword)) {
        return res
          .status(400)
          .json({ message: 'New password must be at least 6 characters' });
      }
      if (isWeakPassword(newPassword)) {
        return res.status(400).json({
          message: 'Password is too weak. Use at least a medium strength password'
        });
      }
      if (!currentPassword) {
        return res
          .status(400)
          .json({ message: 'Current password is required to change password' });
      }
    }

    let user;
    try {
      user = await db('users')
        .where({ id: req.user.id })
        .select('id', 'password_hash', 'mfa_enabled', 'mfa_secret', 'mfa_backup_codes')
        .first();
    } catch (err) {
      if (isMissingMfaColumn(err)) {
        user = await db('users').where({ id: req.user.id }).select('id', 'password_hash').first();
      } else {
        throw err;
      }
    }
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const updates = {};

    if (typeof name === 'string' && validateName(name)) {
      updates.name = normalizeText(name);
    }

    if (newPassword != null) {
      const ok = await verifyPassword(currentPassword, user.password_hash);
      if (!ok) {
        return res.status(401).json({ message: 'Current password is incorrect' });
      }
      const mfaCheck = await verifyMfaStepUp(db, user, mfaCode);
      if (!mfaCheck.ok) {
        return res.status(403).json({ message: mfaCheck.message });
      }
      updates.password_hash = await hashPassword(newPassword);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    await db('users').where({ id: req.user.id }).update(updates);

    if (updates.password_hash) {
      await revokeAllRefreshTokensForUser(user.id);
      clearRefreshCookie(res);
      clearAccessTokenCookie(res);
    }

    const updatedUser = await fetchUserProfileRow(req.user.id);

    res.json({ user: updatedUser });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
