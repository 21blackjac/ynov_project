/**
 * Heuristic password strength (client-side hint only — server still validates).
 * Strict bar: "Strong" needs 14+ chars, all character types, and a high point total.
 */
export type PasswordStrengthResult = {
  score: 0 | 1 | 2 | 3 | 4;
  percent: number;
  label: string;
  suggestions: string[];
};

const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'] as const;

function analyzePassword(password: string) {
  const len = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const suggestions: string[] = [];

  let pts = 0;

  // Length (strict tiers)
  if (len >= 8) pts += 8;
  else suggestions.push('At least 8 characters');
  if (len >= 12) pts += 12;
  else if (len >= 8) suggestions.push('Use 12+ characters');
  if (len >= 16) pts += 15;
  else if (len >= 12) suggestions.push('Use 16+ characters for best score');
  if (len >= 20) pts += 5;

  // Character classes — all required for “Strong”
  if (hasLower) pts += 14;
  else suggestions.push('Lowercase letter');
  if (hasUpper) pts += 14;
  else suggestions.push('Uppercase letter');
  if (hasDigit) pts += 13;
  else suggestions.push('A number');
  if (hasSpecial) pts += 19;
  else suggestions.push('A symbol (!@#$…)');

  const percent = Math.min(100, pts);
  const allClasses = hasLower && hasUpper && hasDigit && hasSpecial;

  /** Strong: long enough + every class + high entropy score */
  const strongReady = allClasses && len >= 14 && percent >= 78;

  return { percent, suggestions, strongReady };
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { score: 0, percent: 0, label: '', suggestions: [] };
  }

  const { percent, suggestions, strongReady } = analyzePassword(password);

  let score: 1 | 2 | 3 | 4;
  if (strongReady) {
    score = 4;
  } else if (percent >= 52) {
    score = 3;
  } else if (percent >= 24) {
    score = 2;
  } else {
    score = 1;
  }

  return {
    score,
    percent,
    label: LABELS[score],
    suggestions: suggestions.slice(0, 3),
  };
}
