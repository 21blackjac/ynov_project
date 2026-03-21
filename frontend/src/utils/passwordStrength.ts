/**
 * Heuristic password strength (client-side hint only — server still validates).
 * Returns score 0–4 and optional suggestions.
 */
export type PasswordStrengthResult = {
  score: 0 | 1 | 2 | 3 | 4;
  /** 0–100 for progress bar width */
  percent: number;
  label: string;
  /** Up to 2 short hints for missing criteria */
  suggestions: string[];
};

const LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'] as const;

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { score: 0, percent: 0, label: '', suggestions: [] };
  }

  let pts = 0;
  const suggestions: string[] = [];

  if (password.length >= 8) pts += 18;
  else suggestions.push('At least 8 characters');

  if (password.length >= 12) pts += 12;

  if (/[a-z]/.test(password)) pts += 18;
  else suggestions.push('Lowercase letter');

  if (/[A-Z]/.test(password)) pts += 18;
  else suggestions.push('Uppercase letter');

  if (/\d/.test(password)) pts += 17;
  else suggestions.push('A number');

  if (/[^A-Za-z0-9]/.test(password)) pts += 17;
  else suggestions.push('A symbol (!@#$…)');

  const percent = Math.min(100, pts);
  // Map percent to discrete score 1–4
  const score = (percent < 30 ? 1 : percent < 55 ? 2 : percent < 80 ? 3 : 4) as 1 | 2 | 3 | 4;

  return {
    score,
    percent,
    label: LABELS[score],
    suggestions: suggestions.slice(0, 2),
  };
}
