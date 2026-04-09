const express = require('express');
const { db } = require('../db');
const { hashPassword, verifyPassword } = require('../utils/password');
const { isWeakPassword } = require('../utils/passwordPolicy');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { auditLog } = require('../utils/audit');
const { escapeLike } = require('../utils/escapeLike');

const router = express.Router();

const PUBLIC_FIELDS = ['id', 'email', 'name', 'is_admin', 'created_at'];
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;

function normalizeEmail(email) {
  return typeof email === 'string' ? email.trim().toLowerCase() : '';
}

function validateEmail(email) {
  const normalized = normalizeEmail(email);
  return normalized.length >= 5 && normalized.length <= 255 && EMAIL_REGEX.test(normalized);
}

function validatePassword(password) {
  return typeof password === 'string' && password.length >= 6 && password.length <= 72;
}

function validateName(name) {
  if (typeof name !== 'string') return false;
  const normalized = name.trim();
  if (normalized.length < 2 || normalized.length > 255) return false;
  return /[A-Za-z]/.test(normalized);
}

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);
    const rawSearch = (req.query.search || '').toString().trim();
    const search = rawSearch.length > 200 ? rawSearch.slice(0, 200) : rawSearch;

    /** Never list the signed-in admin (cannot self-delete; avoids confusing UI). */
    const query = db('users').select(PUBLIC_FIELDS).whereNot('id', req.user.id);

    if (search) {
      const safePattern = `%${escapeLike(search)}%`;
      query.where(function () {
      this.whereRaw("email LIKE ? ESCAPE '\\\\'", [safePattern]).orWhereRaw(
        "name LIKE ? ESCAPE '\\\\'",
        [safePattern]
      );
      });
    }

    const [{ count }] = await query.clone().clearSelect().count({ count: '*' });

    const items = await query
      .offset((page - 1) * pageSize)
      .limit(pageSize)
      .orderBy('created_at', 'desc');

    res.json({
      items,
      total: Number(count) || 0,
      page,
      pageSize
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/purchased-products', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await db('users').select('id').where({ id }).first();
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    const rows = await db('orders')
      .select(
        'products.id as product_id',
        'products.name as product_name',
        db.raw('SUM(order_items.quantity) as total_quantity'),
        db.raw('MAX(orders.created_at) as last_ordered_at')
      )
      .join('order_items', 'orders.id', 'order_items.order_id')
      .join('products', 'order_items.product_id', 'products.id')
      .where('orders.user_id', id)
      .groupBy('products.id', 'products.name')
      .orderBy('total_quantity', 'desc');

    const purchasedProducts = rows.map((r) => ({
      product_id: r.product_id,
      product_name: r.product_name,
      total_quantity: Number(r.total_quantity ?? 0),
      last_ordered_at: r.last_ordered_at ? String(r.last_ordered_at).slice(0, 19).replace('T', ' ') : null,
    }));

    res.json({ purchasedProducts });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const user = await db('users').select(PUBLIC_FIELDS).where({ id }).first();

    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { email, password, name, is_admin } = req.body || {};
    const normalizedEmail = normalizeEmail(email);
    const normalizedName = typeof name === 'string' ? name.trim() : name;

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
      return res.status(400).json({ message: 'Name must be at least 2 characters' });
    }

    const existing = await db('users').where({ email: normalizedEmail }).first();
    if (existing) {
      return res.status(409).json({ message: 'Email is already registered' });
    }

    const password_hash = await hashPassword(password);

    const [id] = await db('users').insert({
      email: normalizedEmail,
      password_hash,
      name: normalizedName,
      is_admin: is_admin ? 1 : 0
    });

    const user = await db('users').select(PUBLIC_FIELDS).where({ id }).first();

    await auditLog(req, {
      action: 'user.create',
      resourceType: 'user',
      resourceId: id,
      metadata: { email: normalizedEmail, is_admin: !!is_admin },
    });

    res.status(201).json({ user });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    const { name, email, is_admin, newPassword } = req.body || {};
    const existing = await db('users').where({ id }).first();

    if (!existing) {
      return res.status(404).json({ message: 'User not found' });
    }

    const updates = {};

    if (name != null) {
      if (!validateName(name)) {
        return res.status(400).json({ message: 'Name must be at least 2 characters' });
      }
      updates.name = name.trim();
    }

    if (email != null) {
      const normalizedEmail = normalizeEmail(email);
      if (!validateEmail(normalizedEmail)) {
        return res.status(400).json({ message: 'Invalid email' });
      }
      const duplicate = await db('users').where({ email: normalizedEmail }).first();
      if (duplicate && duplicate.id !== id) {
        return res.status(409).json({ message: 'Email is already in use' });
      }
      updates.email = normalizedEmail;
    }

    if (typeof is_admin === 'boolean') {
      updates.is_admin = is_admin ? 1 : 0;
    }

    if (newPassword != null && newPassword !== '') {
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
      updates.password_hash = await hashPassword(newPassword);
    }

    if (Object.keys(updates).length === 0) {
      const user = await db('users').select(PUBLIC_FIELDS).where({ id }).first();
      return res.json({ user });
    }

    const prevAdmin = !!existing.is_admin;
    await db('users').where({ id }).update(updates);

    const user = await db('users').select(PUBLIC_FIELDS).where({ id }).first();

    await auditLog(req, {
      action: 'user.update',
      resourceType: 'user',
      resourceId: id,
      metadata: {
        updates: Object.keys(updates),
        is_admin_before: prevAdmin,
        is_admin_after: !!user.is_admin,
      },
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid user id' });
    }

    if (req.user.id === id) {
      return res.status(403).json({ message: 'You cannot delete your own account' });
    }

    const existing = await db('users').where({ id }).first();
    if (!existing) {
      return res.status(404).json({ message: 'User not found' });
    }

    await db('users').where({ id }).del();

    await auditLog(req, {
      action: 'user.delete',
      resourceType: 'user',
      resourceId: id,
      metadata: { email: existing.email },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
