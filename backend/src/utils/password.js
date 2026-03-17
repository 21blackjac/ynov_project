/**
 * Password hashing and verification using Argon2 (with bcrypt fallback for legacy hashes).
 * Argon2id is recommended by OWASP and is resistant to GPU/ASIC attacks.
 * Existing bcrypt hashes are still accepted; on next successful login they can be upgraded to Argon2.
 */

const argon2 = require('argon2');
const bcrypt = require('bcrypt');

const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 65536,   // 64 MiB
  timeCost: 3,
  parallelism: 4,
};

function isArgon2Hash(hash) {
  return typeof hash === 'string' && hash.startsWith('$argon2');
}

/**
 * Hash a password. Uses Argon2id for new hashes.
 * @param {string} password - Plain text password.
 * @returns {Promise<string>} Hashed password.
 */
async function hashPassword(password) {
  return argon2.hash(password, ARGON2_OPTIONS);
}

/**
 * Verify a password against a stored hash. Supports both Argon2 and legacy bcrypt hashes.
 * @param {string} password - Plain text password.
 * @param {string} storedHash - Stored hash (Argon2 or bcrypt).
 * @returns {Promise<boolean>} True if password matches.
 */
async function verifyPassword(password, storedHash) {
  if (!storedHash || !password) return false;
  if (isArgon2Hash(storedHash)) {
    return argon2.verify(storedHash, password);
  }
  return bcrypt.compare(password, storedHash);
}

/**
 * Returns true if the stored hash should be upgraded (e.g. from bcrypt to Argon2).
 * Use after verifyPassword returns true to optionally rehash and update the DB.
 */
function shouldUpgradeHash(storedHash) {
  return storedHash && !isArgon2Hash(storedHash);
}

module.exports = {
  hashPassword,
  verifyPassword,
  shouldUpgradeHash,
  isArgon2Hash,
};
