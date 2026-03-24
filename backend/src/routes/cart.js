const express = require('express');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

const MAX_ITEMS = 100;
const MAX_QUANTITY = 9999;

/**
 * Sync logged-in user's cart for admin "unpaid" (abandoned cart) metrics.
 * Body: { items: [{ productId: number, quantity: number }, ...] }
 */
router.put('/sync', requireAuth, async (req, res, next) => {
  try {
    const rawItems = req.body && Array.isArray(req.body.items) ? req.body.items : null;
    if (!rawItems) {
      return res.status(400).json({ message: 'items array is required' });
    }

    if (rawItems.length > MAX_ITEMS) {
      return res.status(400).json({ message: `Maximum ${MAX_ITEMS} cart lines allowed` });
    }

    const normalized = [];
    const seen = new Set();
    for (const row of rawItems) {
      const productId = Number(row.productId);
      const quantity = Number(row.quantity);
      if (!Number.isInteger(productId) || productId <= 0) {
        return res.status(400).json({ message: 'Each item must have a valid productId' });
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        continue;
      }
      if (quantity > MAX_QUANTITY) {
        return res.status(400).json({ message: `Quantity per item cannot exceed ${MAX_QUANTITY}` });
      }
      if (seen.has(productId)) {
        return res.status(400).json({ message: 'Duplicate productId in cart payload' });
      }
      seen.add(productId);
      normalized.push({ productId, quantity });
    }

    const userId = req.user.id;

    await db.transaction(async (trx) => {
      await trx('user_cart_items').where({ user_id: userId }).del();

      if (normalized.length === 0) {
        return;
      }

      const productIds = normalized.map((i) => i.productId);
      const products = await trx('products').whereIn('id', productIds).select('id');
      if (products.length !== productIds.length) {
        const err = new Error('Some products are no longer available');
        err.status = 400;
        throw err;
      }

      const rows = normalized.map((i) => ({
        user_id: userId,
        product_id: i.productId,
        quantity: i.quantity,
        updated_at: trx.fn.now()
      }));

      await trx('user_cart_items').insert(rows);
    });

    res.json({ ok: true });
  } catch (err) {
    if (err.status === 400) {
      return res.status(400).json({ message: err.message });
    }
    next(err);
  }
});

module.exports = router;
