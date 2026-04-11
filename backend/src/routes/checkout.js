const express = require('express');
const rateLimit = require('express-rate-limit');
const { db } = require('../db');
const { requireAuth } = require('../middleware/auth');
const { sendOrderConfirmationEmail } = require('../email');
const logger = require('../utils/logger');
const { encryptOrderCustomerPII } = require('../utils/orderContactCrypto');
const { verifyMfaStepUp } = require('../utils/mfaUser');

const router = express.Router();

function isMissingMfaColumn(err) {
  const msg = `${err.message || ''} ${err.sqlMessage || ''}`;
  return (
    err.errno === 1054 ||
    /Unknown column ['"]?mfa_(enabled|secret|temp_secret|backup_codes)/i.test(msg) ||
    /ER_BAD_FIELD_ERROR/i.test(String(err.code || ''))
  );
}

/** Per-IP cap on placing orders (global API limit still applies). */
const checkoutPostLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many checkout attempts, please try again later' }
});

const MAX_NAME = 255;
const MAX_EMAIL = 255;
const MAX_ADDRESS = 1024;
const MAX_ITEMS = 100;
const MAX_QUANTITY = 9999;
const MIN_NAME = 2;
const MIN_ADDRESS = 5;

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;
const DANGEROUS_CHARS_REGEX = /[<>"'`]/;

function normalizeText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function validateCheckoutPayload(body) {
  const errors = [];

  const nameRaw = normalizeText(body.name);
  if (nameRaw.length < MIN_NAME) errors.push('Name is required');
  else if (nameRaw.length > MAX_NAME) errors.push('Name is too long');
  else if (DANGEROUS_CHARS_REGEX.test(nameRaw)) errors.push('Name contains forbidden characters');
  else if (!NAME_REGEX.test(nameRaw)) errors.push('Name must contain letters only');
  const name = (
    nameRaw.length >= MIN_NAME &&
    nameRaw.length <= MAX_NAME &&
    !DANGEROUS_CHARS_REGEX.test(nameRaw) &&
    NAME_REGEX.test(nameRaw)
  ) ? nameRaw : null;

  const emailRaw = normalizeText(body.email);
  if (emailRaw.length < 5 || !EMAIL_REGEX.test(emailRaw)) errors.push('Valid email is required');
  else if (emailRaw.length > MAX_EMAIL) errors.push('Email is too long');
  else if (DANGEROUS_CHARS_REGEX.test(emailRaw)) errors.push('Email contains forbidden characters');
  const email = (
    emailRaw.length >= 5 &&
    emailRaw.length <= MAX_EMAIL &&
    EMAIL_REGEX.test(emailRaw) &&
    !DANGEROUS_CHARS_REGEX.test(emailRaw)
  ) ? emailRaw.toLowerCase() : null;

  const addressRaw = normalizeText(body.address);
  if (addressRaw.length < MIN_ADDRESS) errors.push('Shipping address is required');
  else if (addressRaw.length > MAX_ADDRESS) errors.push('Shipping address is too long');
  else if (DANGEROUS_CHARS_REGEX.test(addressRaw)) errors.push('Shipping address contains forbidden characters');
  const address = (
    addressRaw.length >= MIN_ADDRESS &&
    addressRaw.length <= MAX_ADDRESS &&
    !DANGEROUS_CHARS_REGEX.test(addressRaw)
  ) ? addressRaw : null;

  const processingConsent = body.processingConsent === true;
  if (!processingConsent) {
    errors.push('Order processing consent is required');
  }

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

router.post('/', checkoutPostLimiter, requireAuth, async (req, res, next) => {
  try {
    const { errors, value } = validateCheckoutPayload(req.body || {});
    if (errors.length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const { mfaCode } = req.body || {};
    let accountUser;
    try {
      accountUser = await db('users')
        .where({ id: req.user.id })
        .select('id', 'mfa_enabled', 'mfa_secret', 'mfa_backup_codes')
        .first();
    } catch (err) {
      if (isMissingMfaColumn(err)) {
        accountUser = {
          id: req.user.id,
          mfa_enabled: 0,
          mfa_secret: null,
          mfa_backup_codes: null,
        };
      } else {
        throw err;
      }
    }
    const stepUp = await verifyMfaStepUp(db, accountUser, mfaCode);
    if (!stepUp.ok) {
      return res.status(403).json({ message: stepUp.message });
    }

    const productIds = [...new Set(value.items.map((i) => i.productId))];
    const products = await db('products')
      .whereIn('id', productIds)
      .select('id', 'name', 'price', 'stock', 'image_url');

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

    const orderPii = encryptOrderCustomerPII(value.name, value.address);

    const orderResult = await db.transaction(async (trx) => {
      const [orderId] = await trx('orders').insert({
        user_id: req.user.id,
        total_amount: totalAmount,
        status: 'paid',
        customer_name: orderPii.customer_name,
        customer_email: value.email,
        customer_address: orderPii.customer_address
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

      try {
        await trx('user_cart_items').where({ user_id: req.user.id }).del();
      } catch (delErr) {
        const msg = `${delErr.message || ''} ${delErr.sqlMessage || ''}`;
        if (
          delErr.errno === 1146 ||
          /doesn't exist|does not exist/i.test(msg) ||
          /ER_NO_SUCH_TABLE/i.test(String(delErr.code || ''))
        ) {
          // Migration not applied yet — order still succeeds
        } else {
          throw delErr;
        }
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
        image_url: product.image_url || null,
        quantity: item.quantity,
        unit_price: Number(Number(product.price) % 1 === 0 ? Number(product.price) : Number(product.price).toFixed(2)),
        line_total: Number(Number(product.price) % 1 === 0 ? Number(product.price) : Number(product.price).toFixed(2)) * item.quantity
      };
    });

    try {
      await sendOrderConfirmationEmail(value.email, {
        orderId: orderResult.orderId,
        customerName: value.name,
        customerAddress: value.address,
        totalAmount,
        items: summaryItems.map((row) => ({
          name: row.name,
          image_url: row.image_url,
          quantity: row.quantity,
          unit_price: row.unit_price,
          line_total: row.line_total
        }))
      });
    } catch (emailErr) {
      const log = req.log || logger;
      log.error({ err: emailErr, orderId: orderResult.orderId }, '[checkout] Order confirmation email failed');
    }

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
