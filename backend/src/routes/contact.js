const express = require('express');
const { db } = require('../db');

const router = express.Router();

const MAX_NAME = 255;
const MAX_EMAIL = 255;
const MAX_MESSAGE = 50000;

function validateContact(body) {
  const errors = [];

  const nameRaw =
    typeof body.name === 'string' ? body.name.trim() : '';
  if (nameRaw.length < 2) errors.push('Name must be at least 2 characters');
  else if (nameRaw.length > MAX_NAME) errors.push('Name is too long');
  const name = nameRaw.length >= 2 && nameRaw.length <= MAX_NAME ? nameRaw : null;

  const emailRaw =
    typeof body.email === 'string' ? body.email.trim() : '';
  if (emailRaw.length < 5 || !emailRaw.includes('@')) errors.push('Valid email is required');
  else if (emailRaw.length > MAX_EMAIL) errors.push('Email is too long');
  const email = emailRaw.length >= 5 && emailRaw.length <= MAX_EMAIL && emailRaw.includes('@') ? emailRaw : null;

  const messageRaw =
    typeof body.message === 'string' ? body.message.trim() : '';
  if (messageRaw.length < 10) errors.push('Message must be at least 10 characters');
  else if (messageRaw.length > MAX_MESSAGE) errors.push('Message is too long');
  const message = messageRaw.length >= 10 && messageRaw.length <= MAX_MESSAGE ? messageRaw : null;

  return {
    errors,
    value: { name, email, message }
  };
}

router.post('/', async (req, res, next) => {
  try {
    const { errors, value } = validateContact(req.body || {});
    if (errors.length) {
      return res.status(400).json({ message: 'Validation failed', errors });
    }

    await db('contacts').insert({
      name: value.name,
      email: value.email,
      message: value.message
    });

    res.status(201).json({ message: 'Message received' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;

