/**
 * Server-side password strength (aligned with frontend evaluatePasswordStrength).
 * Score 1 = weak, 2+ = medium or better.
 */

function getPasswordStrengthScore(password) {
  if (typeof password !== 'string' || password.length === 0) return 0;
  const len = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);

  let pts = 0;
  if (len >= 8) pts += 8;
  if (len >= 12) pts += 12;
  if (len >= 16) pts += 15;
  if (len >= 20) pts += 5;
  if (hasLower) pts += 14;
  if (hasUpper) pts += 14;
  if (hasDigit) pts += 13;
  if (hasSpecial) pts += 19;

  const percent = Math.min(100, pts);
  const strongReady = hasLower && hasUpper && hasDigit && hasSpecial && len >= 14 && percent >= 78;
  if (strongReady) return 4;
  if (percent >= 52) return 3;
  if (percent >= 24) return 2;
  return 1;
}

function isWeakPassword(password) {
  return getPasswordStrengthScore(password) < 2;
}

module.exports = {
  getPasswordStrengthScore,
  isWeakPassword,
};
