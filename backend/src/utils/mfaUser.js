/**
 * Shared MFA verification (TOTP + one-time backup codes) for step-up auth outside auth routes.
 */
const crypto = require('crypto');
const { verifyTotp } = require('./totp');

function normalizeBackupCode(code) {
  return String(code || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function hashBackupCode(code) {
  return crypto.createHash('sha256').update(normalizeBackupCode(code)).digest('hex');
}

function parseBackupCodeHashes(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((v) => typeof v === 'string');
  } catch {
    return [];
  }
}

async function tryConsumeBackupCode(db, userId, providedCode, storedHashesJson) {
  const hashes = parseBackupCodeHashes(storedHashesJson);
  if (!hashes.length) return false;
  const providedHash = hashBackupCode(providedCode);
  const next = hashes.filter((h) => h !== providedHash);
  if (next.length === hashes.length) return false;
  await db('users').where({ id: userId }).update({ mfa_backup_codes: JSON.stringify(next) });
  return true;
}

/**
 * @returns {Promise<{ ok: true } | { ok: false, message: string }>}
 */
async function verifyMfaStepUp(db, user, code) {
  if (!user?.mfa_enabled || !user?.mfa_secret) {
    return { ok: true };
  }
  if (typeof code !== 'string' || !code.trim()) {
    return { ok: false, message: 'Authentication code is required for this action' };
  }
  if (verifyTotp(user.mfa_secret, code)) {
    return { ok: true };
  }
  const consumed = await tryConsumeBackupCode(db, user.id, code, user.mfa_backup_codes);
  if (consumed) return { ok: true };
  return { ok: false, message: 'Invalid authentication or backup code' };
}

module.exports = {
  hashBackupCode,
  tryConsumeBackupCode,
  verifyMfaStepUp,
};
