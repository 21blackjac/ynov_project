const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { decryptOrderRow } = require('../utils/orderContactCrypto');

const router = express.Router();

router.get('/', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const pageSize = Math.min(Math.max(Number(req.query.pageSize) || 20, 1), 100);

    const baseQuery = db('orders')
      .select(
        'orders.id',
        'orders.total_amount',
        'orders.status',
        'orders.created_at',
        'orders.customer_name',
        'orders.customer_email'
      )
      .orderBy('orders.created_at', 'desc');

    const [{ count }] = await baseQuery
      .clone()
      .clearSelect()
      .clearOrder()
      .count({ count: '*' });

    const rows = await baseQuery
      .offset((page - 1) * pageSize)
      .limit(pageSize);

    const items = rows.map(decryptOrderRow);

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

router.get('/:id', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ message: 'Invalid order id' });
    }

    const order = await db('orders')
      .select(
        'orders.id',
        'orders.total_amount',
        'orders.status',
        'orders.created_at',
        'orders.customer_name',
        'orders.customer_email',
        'orders.customer_address'
      )
      .where({ 'orders.id': id })
      .first();

    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    const orderOut = decryptOrderRow(order);

    const items = await db('order_items')
      .join('products', 'order_items.product_id', 'products.id')
      .select(
        'order_items.id',
        'order_items.product_id',
        'products.name',
        'order_items.quantity',
        'order_items.unit_price'
      )
      .where({ order_id: id });

    res.json({ order: orderOut, items });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

