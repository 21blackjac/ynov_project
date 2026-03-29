/**
 * Opaque refresh tokens (httpOnly cookie) + hashed storage. Access JWT stays short-lived in memory on the client.
 */

const crypto = require('crypto');

const COOKIE_NAME = 'refresh_token';

const REFRESH_DAYS = Number(process.env.REFRESH_TOKEN_DAYS) || 7;
const REFRESH_MAX_AGE_MS = REFRESH_DAYS * 24 * 60 * 60 * 1000;

function hashToken(raw) {
  return crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
}

function generateRawToken() {
  return crypto.randomBytes(48).toString('hex');
}

function getRefreshCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: 'lax',
    path: '/api',
    maxAge: REFRESH_MAX_AGE_MS,
  };
}

function setRefreshCookie(res, rawToken) {
  res.cookie(COOKIE_NAME, rawToken, getRefreshCookieOptions());
}

function clearRefreshCookie(res) {
  res.clearCookie(COOKIE_NAME, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/api',
  });
}

module.exports = {
  COOKIE_NAME,
  hashToken,
  generateRawToken,
  setRefreshCookie,
  clearRefreshCookie,
  REFRESH_DAYS,
  REFRESH_MAX_AGE_MS,
};
