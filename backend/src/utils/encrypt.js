/**
 * Optional encryption at rest for sensitive data (e.g. PII in orders or users).
 * Uses AES-256-GCM (authenticated encryption). Key must be 32 bytes (256 bits) for AES-256.
 *
 * Set ENCRYPTION_KEY in .env to a 32-byte hex string (64 hex chars), e.g.:
 *   node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
 *
 * Use encrypt/decrypt only when ENCRYPTION_KEY is set; otherwise data is stored in plaintext
 * so the app keeps working without the key.
 */

const crypto = require('crypto');

const ALGORITHM = 'aes-256-gcm';
const IV_LENGTH = 16;
const AUTH_TAG_LENGTH = 16;
const KEY_LENGTH = 32;

function getKey() {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw || typeof raw !== 'string') return null;
  const hex = raw.replace(/[^a-fA-F0-9]/g, '');
  if (hex.length !== KEY_LENGTH * 2) return null;
  return Buffer.from(hex, 'hex');
}

/**
 * Encrypt a string. Returns a hex string: iv:authTag:ciphertext (all hex).
 * If ENCRYPTION_KEY is not set, returns the plaintext unchanged.
 */
function encrypt(plaintext) {
  const key = getKey();
  if (!key) return plaintext;

  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
  const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return [iv.toString('hex'), authTag.toString('hex'), enc.toString('hex')].join(':');
}

/**
 * Decrypt a string produced by encrypt().
 * If input does not look like encrypted format (no :), returns it unchanged (plaintext).
 */
function decrypt(ciphertext) {
  const key = getKey();
  if (!key) return ciphertext;

  const parts = typeof ciphertext === 'string' ? ciphertext.split(':') : [];
  if (parts.length !== 3) return ciphertext;

  const [ivHex, authTagHex, encHex] = parts;
  const iv = Buffer.from(ivHex, 'hex');
  const authTag = Buffer.from(authTagHex, 'hex');
  const enc = Buffer.from(encHex, 'hex');

  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) return ciphertext;

  try {
    const decipher = crypto.createDecipheriv(ALGORITHM, key, iv, { authTagLength: AUTH_TAG_LENGTH });
    decipher.setAuthTag(authTag);
    return decipher.update(enc) + decipher.final('utf8');
  } catch {
    return ciphertext;
  }
}

/**
 * Returns true if ENCRYPTION_KEY is set and valid (32-byte hex).
 */
function isEncryptionEnabled() {
  return getKey() !== null;
}

module.exports = {
  encrypt,
  decrypt,
  isEncryptionEnabled,
};
