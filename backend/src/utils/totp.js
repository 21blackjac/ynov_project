const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input) {
  const clean = String(input || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateSecret(size = 20) {
  return encodeBase32(crypto.randomBytes(size));
}

function hotp(secretBase32, counter, digits = 6) {
  const key = decodeBase32(secretBase32);
  if (key.length === 0) return null;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  ) % (10 ** digits);
  return code.toString().padStart(digits, '0');
}

function generateTotp(secretBase32, period = 30, digits = 6, nowMs = Date.now()) {
  const counter = Math.floor(nowMs / 1000 / period);
  return hotp(secretBase32, counter, digits);
}

function verifyTotp(secretBase32, token, window = 1, period = 30, digits = 6) {
  const normalized = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  const currentCounter = Math.floor(Date.now() / 1000 / period);
  for (let offset = -window; offset <= window; offset += 1) {
    const counter = currentCounter + offset;
    if (counter < 0) continue;
    const expected = hotp(secretBase32, counter, digits);
    if (expected && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))) {
      return true;
    }
  }
  return false;
}

function buildOtpAuthUrl({ secretBase32, accountName, issuer = 'My Shop' }) {
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const issuerEncoded = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secretBase32}&issuer=${issuerEncoded}&algorithm=SHA1&digits=6&period=30`;
}

module.exports = {
  generateSecret,
  generateTotp,
  verifyTotp,
  buildOtpAuthUrl,
};
const crypto = require('crypto');

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function encodeBase32(buffer) {
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of buffer) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input) {
  const clean = String(input || '').toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const bytes = [];
  for (const char of clean) {
    const idx = BASE32_ALPHABET.indexOf(char);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

function generateSecret(size = 20) {
  return encodeBase32(crypto.randomBytes(size));
}

function hotp(secretBase32, counter, digits = 6) {
  const key = decodeBase32(secretBase32);
  if (key.length === 0) return null;
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const code = (
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff)
  ) % (10 ** digits);
  return code.toString().padStart(digits, '0');
}

function generateTotp(secretBase32, period = 30, digits = 6, nowMs = Date.now()) {
  const counter = Math.floor(nowMs / 1000 / period);
  return hotp(secretBase32, counter, digits);
}

function verifyTotp(secretBase32, token, window = 1, period = 30, digits = 6) {
  const normalized = String(token || '').replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  const currentCounter = Math.floor(Date.now() / 1000 / period);
  for (let offset = -window; offset <= window; offset += 1) {
    const counter = currentCounter + offset;
    if (counter < 0) continue;
    const expected = hotp(secretBase32, counter, digits);
    if (expected && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(normalized))) {
      return true;
    }
  }
  return false;
}

function buildOtpAuthUrl({ secretBase32, accountName, issuer = 'My Shop' }) {
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const issuerEncoded = encodeURIComponent(issuer);
  return `otpauth://totp/${label}?secret=${secretBase32}&issuer=${issuerEncoded}&algorithm=SHA1&digits=6&period=30`;
}

module.exports = {
  generateSecret,
  generateTotp,
  verifyTotp,
  buildOtpAuthUrl,
};
