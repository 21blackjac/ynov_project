const express = require('express');
const rateLimit = require('express-rate-limit');
const { db } = require('../db');
const { sendContactFormNotification } = require('../email');
const { encryptContactPII } = require('../utils/orderContactCrypto');

const router = express.Router();

/** Stricter than global /api limit — reduces contact-form spam / abuse. */
const contactPostLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 15,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Too many contact submissions, please try again later' }
});

const MAX_NAME = 255;
const MAX_EMAIL = 255;
const MAX_MESSAGE = 50000;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/i;
const NAME_REGEX = /^[A-Za-zÀ-ÖØ-öø-ÿ' -]+$/;
const DANGEROUS_CHARS_REGEX = /[<>"'`]/;

function normalizeText(value) {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim();
}

function validateContact(body) {
  const errors = [];

  const nameRaw = normalizeText(body.name);
  if (nameRaw.length < 2) errors.push('Name must be at least 2 characters');
  else if (nameRaw.length > MAX_NAME) errors.push('Name is too long');
  else if (DANGEROUS_CHARS_REGEX.test(nameRaw)) errors.push('Name contains forbidden characters');
  else if (!NAME_REGEX.test(nameRaw)) errors.push('Name must contain letters only');
  const name = (
    nameRaw.length >= 2 &&
    nameRaw.length <= MAX_NAME &&
    !DANGEROUS_CHARS_REGEX.test(nameRaw) &&
    NAME_REGEX.test(nameRaw)
  ) ? nameRaw : null;

  const emailRaw = normalizeText(body.email).toLowerCase();
  if (emailRaw.length < 5 || !EMAIL_REGEX.test(emailRaw)) errors.push('Valid email is required');
  else if (emailRaw.length > MAX_EMAIL) errors.push('Email is too long');
  else if (DANGEROUS_CHARS_REGEX.test(emailRaw)) errors.push('Email contains forbidden characters');
  const email = (
    emailRaw.length >= 5 &&
    emailRaw.length <= MAX_EMAIL &&
    EMAIL_REGEX.test(emailRaw) &&
    !DANGEROUS_CHARS_REGEX.test(emailRaw)
  ) ? emailRaw : null;

  const contactConsent = body.contactConsent === true;
  if (!contactConsent) {
    errors.push('Contact form consent is required');
  }

  const messageRaw = normalizeText(body.message);
  if (messageRaw.length < 10) errors.push('Message must be at least 10 characters');
  else if (messageRaw.length > MAX_MESSAGE) errors.push('Message is too long');
  else if (DANGEROUS_CHARS_REGEX.test(messageRaw)) errors.push('Message contains forbidden characters');
  const message = (
    messageRaw.length >= 10 &&
    messageRaw.length <= MAX_MESSAGE &&
    !DANGEROUS_CHARS_REGEX.test(messageRaw)
  ) ? messageRaw : null;

  return {
    errors,
    value: { name, email, message }
  };
}

router.post('/', contactPostLimiter, async (req, res, next) => {
  try {
    const { errors, value } = validateContact(req.body || {});
    if (errors.length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    const pii = encryptContactPII(value.name, value.message);

    await db('contacts').insert({
      name: pii.name,
      email: value.email,
      message: pii.message
    });

    try {
      await sendContactFormNotification({
        visitorName: value.name,
        visitorEmail: value.email,
        message: value.message
      });
    } catch (emailErr) {
      // eslint-disable-next-line no-console
      console.error('[contact] Notification email failed:', emailErr);
    }

    res.status(201).json({ message: 'Message received' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

