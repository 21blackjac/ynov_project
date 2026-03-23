const express = require('express');
const jwt = require('jsonwebtoken');
const { hashPassword, verifyPassword, shouldUpgradeHash } = require('../utils/password');
const rateLimit = require('express-rate-limit');
const crypto = require('crypto');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sendPasswordResetEmail } = require('../email');
const { verifyToken, createClerkClient } = require('@clerk/backend');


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

/** Session length for app JWTs (jsonwebtoken string, e.g. 24h, 12h, 7d). Shorter = more secure. */
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '24h';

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

function getPasswordStrengthScore(password) {
  if (typeof password !== 'string' || password.length === 0) return 0;
  const len = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  let pts = 0;
  if (len >= 8) pts += 8;
  if (len >= 12) pts += 12;
  if (len >= 16) pts += 15;
  if (len >= 20) pts += 5;
  if (hasLower) pts += 14;
  if (hasUpper) pts += 14;
  if (hasDigit) pts += 13;
  if (hasSpecial) pts += 19;

  const percent = Math.min(100, pts);
  const strongReady = hasLower && hasUpper && hasDigit && hasSpecial && len >= 14 && percent >= 78;
  if (strongReady) return 4;
  if (percent >= 52) return 3;
  if (percent >= 24) return 2;
  return 1;
}

function isWeakPassword(password) {
  return getPasswordStrengthScore(password) < 2;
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

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        is_admin: !!user.is_admin
      },
      process.env.JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.status(201).json({
      user,
      token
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

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        is_admin: false
      },
      process.env.JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: false
      },
      token
    });
  } catch (err) {
    next(err);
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

    return res.status(200).json({ message: 'Password has been reset successfully' });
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
      console.warn('Admin login rejected: non-admin user id=', user.id);
      return res.status(403).json({ message: 'Admin access only' });
    }

    const token = jwt.sign(
      {
        id: user.id,
        email: user.email,
        is_admin: true
      },
      process.env.JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN }
    );

    res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: true
      },
      token
    });
  } catch (err) {
    next(err);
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
      orders,
      order_items: orderItems,
      contacts: contacts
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

    // 🔒 Safer JWT
    const appToken = jwt.sign(
      {
        id: user.id,
        email: user.email,
        is_admin: !!user.is_admin,
      },
      process.env.JWT_SECRET,
      {
        expiresIn: JWT_EXPIRES_IN,
        issuer: 'ecommerce-app',
      }
    );

    return res.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        is_admin: !!user.is_admin,
      },
      token: appToken,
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
    const { name, currentPassword, newPassword } = req.body || {};

    if (name != null && !validateName(name)) {
      return res.status(400).json({ message: 'Name must be at least 2 characters' });
    }

    if (newPassword != null) {
      if (!validatePassword(newPassword)) {
        return res
          .status(400)
          .json({ message: 'New password must be at least 6 characters' });
      }
      if (!currentPassword) {
        return res
          .status(400)
          .json({ message: 'Current password is required to change password' });
      }
    }

    const user = await db('users').where({ id: req.user.id }).first();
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
      updates.password_hash = await hashPassword(newPassword);
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({ message: 'No valid fields to update' });
    }

    await db('users').where({ id: req.user.id }).update(updates);

    const updatedUser = await fetchUserProfileRow(req.user.id);

    res.json({ user: updatedUser });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
