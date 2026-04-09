const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { auditLog } = require('../utils/audit');
const { escapeLike } = require('../utils/escapeLike');

const router = express.Router();

const MAX_NAME = 255;
const MAX_DESCRIPTION = 65535;
const MAX_IMAGE_URL = 1024;

function validateProductPayload(body) {
  const errors = [];
  const payload = {};

  if (typeof body.name !== 'string' || body.name.trim().length < 2) {
    errors.push('Name must be at least 2 characters');
  } else if (body.name.trim().length > MAX_NAME) {
    errors.push('Name is too long');
  } else {
    payload.name = body.name.trim();
  }

  if (typeof body.description !== 'string' || body.description.trim().length === 0) {
    errors.push('Description is required');
  } else if (body.description.length > MAX_DESCRIPTION) {
    errors.push('Description is too long');
  } else {
    payload.description = body.description.trim();
  }

  const priceNumber = Number(body.price);
  if (!Number.isFinite(priceNumber) || priceNumber <= 0) {
    errors.push('Price must be a positive number');
  } else {
    payload.price = Number(Number(priceNumber) % 1 === 0 ? Number(priceNumber) : Number(priceNumber).toFixed(2));
  }

  if (body.image_url != null) {
    if (typeof body.image_url !== 'string' || body.image_url.trim().length === 0) {
      errors.push('image_url, if provided, must be a non-empty string');
    } else if (body.image_url.trim().length > MAX_IMAGE_URL) {
      errors.push('image_url is too long');
    } else {
      payload.image_url = body.image_url.trim();
    }
  }

  const stockNumber = Number(
    body.stock == null || body.stock === '' ? 0 : body.stock
  );
  if (!Number.isInteger(stockNumber) || stockNumber < 0) {
    errors.push('Stock must be a non-negative integer');
  } else {
    payload.stock = stockNumber;
  }

  return { errors, payload };
}

router.get('/', async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 12, 1), 100);
    const rawSearch = (req.query.search || '').toString().trim();
    const search = rawSearch.length > 200 ? rawSearch.slice(0, 200) : rawSearch;

    const query = db('products').select(
      'id',
      'name',
      'description',
      'price',
      'image_url',
      'stock',
      'created_at',
      'updated_at'
    );

    if (search) {
      const safePattern = `%${escapeLike(search)}%`;
      query.where(function () {
        this.where('name', 'like', safePattern).orWhere(
          'description',
          'like',
          safePattern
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

router.get('/:id', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const product = await db('products')
      .select(
        'id',
        'name',
        'description',
        'price',
        'image_url',
        'stock',
        'created_at',
        'updated_at'
      )
      .where({ id })
      .first();

    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const { errors, payload } = validateProductPayload(req.body || {});
    if (errors.length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const [id] = await db('products').insert(payload);
    const product = await db('products')
      .select(
        'id',
        'name',
        'description',
        'price',
        'image_url',
        'stock',
        'created_at',
        'updated_at'
      )
      .where({ id })
      .first();

    await auditLog(req, {
      action: 'product.create',
      resourceType: 'product',
      resourceId: id,
      metadata: { name: payload.name, price: payload.price, stock: payload.stock },
    });

    res.status(201).json({ product });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const { errors, payload } = validateProductPayload(req.body || {});
    if (errors.length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const existing = await db('products').where({ id }).first();
    if (!existing) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await db('products').where({ id }).update(payload);

    const product = await db('products')
      .select(
        'id',
        'name',
        'description',
        'price',
        'image_url',
        'stock',
        'created_at',
        'updated_at'
      )
      .where({ id })
      .first();

    await auditLog(req, {
      action: 'product.update',
      resourceType: 'product',
      resourceId: id,
      metadata: {
        before: {
          name: existing.name,
          price: Number(existing.price),
          stock: existing.stock,
        },
        after: {
          name: payload.name,
          price: payload.price,
          stock: payload.stock,
        },
      },
    });

    res.json({ product });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid product id' });
    }

    const existing = await db('products').where({ id }).first();
    if (!existing) {
      return res.status(404).json({ message: 'Product not found' });
    }

    await db('products').where({ id }).del();

    await auditLog(req, {
      action: 'product.delete',
      resourceType: 'product',
      resourceId: id,
      metadata: { name: existing.name, price: Number(existing.price) },
    });

    res.status(204).send();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
