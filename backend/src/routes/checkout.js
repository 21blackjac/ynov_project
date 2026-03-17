const express = require('express');
const { db } = require('../db');
const { authOptional } = require('../middleware/auth');

const router = express.Router();

const MAX_NAME = 255;
const MAX_EMAIL = 255;
const MAX_ADDRESS = 1024;
const MAX_ITEMS = 100;
const MAX_QUANTITY = 9999;

function validateCheckoutPayload(body) {
  const errors = [];

  const nameRaw =
    typeof body.name === 'string' ? body.name.trim() : '';
  if (nameRaw.length < 2) errors.push('Name is required');
  else if (nameRaw.length > MAX_NAME) errors.push('Name is too long');
  const name = nameRaw.length >= 2 && nameRaw.length <= MAX_NAME ? nameRaw : null;

  const emailRaw =
    typeof body.email === 'string' ? body.email.trim() : '';
  if (emailRaw.length < 5 || !emailRaw.includes('@')) errors.push('Valid email is required');
  else if (emailRaw.length > MAX_EMAIL) errors.push('Email is too long');
  const email = emailRaw.length >= 5 && emailRaw.length <= MAX_EMAIL && emailRaw.includes('@') ? emailRaw : null;

  const addressRaw =
    typeof body.address === 'string' ? body.address.trim() : '';
  if (addressRaw.length < 5) errors.push('Shipping address is required');
  else if (addressRaw.length > MAX_ADDRESS) errors.push('Shipping address is too long');
  const address = addressRaw.length >= 5 && addressRaw.length <= MAX_ADDRESS ? addressRaw : null;

  const items = Array.isArray(body.items) ? body.items : [];
  if (!items.length) {
    errors.push('At least one item is required');
  } else if (items.length > MAX_ITEMS) {
    errors.push(`Maximum ${MAX_ITEMS} items per order`);
  }

  const normalizedItems = [];
  for (const item of items.slice(0, MAX_ITEMS)) {
    const productId = Number(item.productId);
    const quantity = Number(item.quantity);
    if (!Number.isInteger(productId) || productId <= 0) {
      errors.push('Each item must have a valid productId');
      continue;
    }
    if (!Number.isInteger(quantity) || quantity <= 0) {
      errors.push('Each item must have a positive integer quantity');
      continue;
    }
    if (quantity > MAX_QUANTITY) {
      errors.push(`Quantity per item cannot exceed ${MAX_QUANTITY}`);
      continue;
    }
    normalizedItems.push({ productId, quantity });
  }

  return {
    errors,
    value: {
      name,
      email,
      address,
      items: normalizedItems
    }
  };
}

router.post('/', authOptional, async (req, res, next) => {
  try {
    const { errors, value } = validateCheckoutPayload(req.body || {});
    if (errors.length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const productIds = [...new Set(value.items.map((i) => i.productId))];
    const products = await db('products')
      .whereIn('id', productIds)
      .select('id', 'name', 'price', 'stock');

    if (products.length !== productIds.length) {
      return res.status(400).json({
        message: 'Some products are no longer available'
      });
    }

    const productsById = new Map(products.map((p) => [p.id, p]));

    let totalAmount = 0;
    for (const item of value.items) {
      const product = productsById.get(item.productId);
      if (!product) {
        return res.status(400).json({
          message: `Product ${item.productId} not found`
        });
      }
      if (product.stock < item.quantity) {
        return res.status(400).json({
          message: `Insufficient stock for product ${product.name}`
        });
      }
      totalAmount += Number(Number(product.price) % 1 === 0 ? Number(product.price) : Number(product.price).toFixed(2)) * item.quantity;
    }

    const orderResult = await db.transaction(async (trx) => {
      const [orderId] = await trx('orders').insert({
        user_id: req.user ? req.user.id : null,
        total_amount: totalAmount,
        status: 'paid',
        customer_name: value.name,
        customer_email: value.email,
        customer_address: value.address
      });

      const orderItems = value.items.map((item) => {
        const product = productsById.get(item.productId);
        return {
          order_id: orderId,
          product_id: product.id,
          quantity: item.quantity,
          unit_price: Number(Number(product.price) % 1 === 0 ? Number(product.price) : Number(product.price).toFixed(2))
        };
      });

      await trx('order_items').insert(orderItems);

      for (const item of value.items) {
        const product = productsById.get(item.productId);
        const newStock = product.stock - item.quantity;
        await trx('products')
          .where({ id: product.id })
          .update({ stock: newStock });
      }

      return {
        orderId,
        orderItems
      };
    });

    const summaryItems = value.items.map((item) => {
      const product = productsById.get(item.productId);
      return {
        product_id: product.id,
        name: product.name,
        quantity: item.quantity,
        unit_price: Number(Number(product.price) % 1 === 0 ? Number(product.price) : Number(product.price).toFixed(2)),
        line_total: Number(Number(product.price) % 1 === 0 ? Number(product.price) : Number(product.price).toFixed(2)) * item.quantity
      };
    });

    res.status(201).json({
      order: {
        id: orderResult.orderId,
        total_amount: totalAmount,
        status: 'paid',
        items: summaryItems
      }
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
