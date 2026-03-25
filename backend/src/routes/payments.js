const express = require('express');
const rateLimit = require('express-rate-limit');
const Stripe = require('stripe');
const { db } = require('../db');
const { authOptional } = require('../middleware/auth');

const router = express.Router();

const createIntentLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many payment attempts, please try again later' }
});

const stripeSecretKey = process.env.STRIPE_SECRET_KEY;
if (!stripeSecretKey) {
  // Stripe is optional; in production this should be set
  // eslint-disable-next-line no-console
  console.warn('STRIPE_SECRET_KEY is not set; /api/payments will not work');
}

const stripe = stripeSecretKey ? new Stripe(stripeSecretKey) : null;

const MAX_ITEMS = 100;

router.post('/create-intent', createIntentLimiter, authOptional, async (req, res, next) => {
  try {
    if (!stripe) {
      return res.status(503).json({
        message: 'Payments service is not configured'
      });
    }

    const body = req.body || {};
    const items = Array.isArray(body.items) ? body.items : [];
    if (!items.length || items.length > MAX_ITEMS) {
      return res.status(400).json({ message: 'Invalid items' });
    }

    const productIds = [...new Set(items.map((i) => Number(i.productId)))].filter(
      (id) => Number.isInteger(id) && id > 0
    );
    if (!productIds.length) {
      return res.status(400).json({ message: 'Invalid product ids' });
    }

    const products = await db('products')
      .whereIn('id', productIds)
      .select('id', 'name', 'price', 'stock');

    if (products.length !== productIds.length) {
      return res.status(400).json({ message: 'Some products are no longer available' });
    }

    const productsById = new Map(products.map((p) => [p.id, p]));

    let amountCents = 0;
    for (const item of items) {
      const productId = Number(item.productId);
      const qty = Number(item.quantity);
      const product = productsById.get(productId);

      if (
        !product ||
        !Number.isInteger(qty) ||
        qty <= 0 ||
        !Number.isInteger(product.stock) ||
        product.stock < qty
      ) {
        return res.status(400).json({ message: 'Invalid item or insufficient stock' });
      }

      const unitCents = Math.round(Number(product.price) * 100);
      if (!Number.isFinite(unitCents) || unitCents < 0) {
        return res.status(409).json({
          message: `Product ${product.name} has invalid price configuration`
        });
      }

      amountCents += unitCents * qty;
    }

    if (amountCents <= 0) {
      return res.status(400).json({ message: 'Amount must be greater than zero' });
    }

    const paymentIntent = await stripe.paymentIntents.create({
      amount: amountCents,
      currency: process.env.STRIPE_CURRENCY || 'usd',
      metadata: {
        user_id: req.user ? String(req.user.id) : '',
      }
    });

    res.json({
      clientSecret: paymentIntent.client_secret
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

