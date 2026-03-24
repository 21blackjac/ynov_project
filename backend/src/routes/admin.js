const express = require('express');
const { db } = require('../db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.get('/stats', requireAuth, requireAdmin, async (req, res, next) => {
  try {
    const [totalOrdersRow] = await db('orders').count({ count: '*' });
    const totalOrders = Number(totalOrdersRow?.count ?? 0);

    const [revenueRow] = await db('orders').sum({ total: 'total_amount' });
    const totalRevenue = Number(revenueRow?.total ?? 0);

    const [totalUsersRow] = await db('users').count({ count: '*' });
    const totalUsers = Number(totalUsersRow?.count ?? 0);

    const [totalProductsRow] = await db('products').count({ count: '*' });
    const totalProducts = Number(totalProductsRow?.count ?? 0);

    const revenueByDay = await db('orders')
      .select(db.raw('DATE(created_at) AS date'))
      .sum('total_amount as revenue')
      .where('created_at', '>=', db.raw('DATE_SUB(CURDATE(), INTERVAL 30 DAY)'))
      .groupBy(db.raw('DATE(created_at)'))
      .orderBy('date', 'asc');

    const ordersByStatusRows = await db('orders')
      .select('status')
      .count({ count: '*' })
      .groupBy('status');

    const ordersByStatus = {};
    for (const row of ordersByStatusRows) {
      ordersByStatus[row.status] = Number(row.count ?? 0);
    }

    let unpaidCarts = 0;
    try {
      const rows = await db('user_cart_items')
        .where('quantity', '>', 0)
        .select(db.raw('COUNT(DISTINCT user_id) AS cnt'));
      unpaidCarts = Number(rows[0]?.cnt ?? 0);
    } catch (e) {
      const msg = `${e.message || ''} ${e.sqlMessage || ''}`;
      if (
        e.errno === 1146 ||
        /doesn't exist|does not exist/i.test(msg) ||
        /ER_NO_SUCH_TABLE/i.test(String(e.code || ''))
      ) {
        unpaidCarts = 0;
      } else {
        throw e;
      }
    }

    if (unpaidCarts > 0) {
      ordersByStatus.unpaid = unpaidCarts;
    }

    res.json({
      totalOrders,
      totalRevenue,
      totalUsers,
      totalProducts,
      revenueByDay: revenueByDay.map((r) => ({
        date: r.date ? String(r.date).slice(0, 10) : '',
        revenue: Number(r.revenue ?? 0)
      })),
      ordersByStatus
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
