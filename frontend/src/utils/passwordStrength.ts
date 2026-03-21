/**
 * Heuristic password strength (client-side hint only — server still validates).
 * Strict bar: "Strong" needs 14+ chars, all character types, and a high point total.
 */
export type PasswordStrengthResult = {
  score: 0 | 1 | 2 | 3 | 4;
  percent: number;
  /** i18n key for `locales/messages.ts` */
  labelKey: '' | 'pwd.label.weak' | 'pwd.label.fair' | 'pwd.label.good' | 'pwd.label.strong';
  /** i18n keys for suggestion chips (max 3) */
  suggestionKeys: PasswordSuggestionKey[];
};

/** Keys must exist in `locales/messages.ts` */
export type PasswordSuggestionKey =
  | 'pwd.suggest.atLeast8'
  | 'pwd.suggest.use12'
  | 'pwd.suggest.use16'
  | 'pwd.suggest.lower'
  | 'pwd.suggest.upper'
  | 'pwd.suggest.digit'
  | 'pwd.suggest.symbol';

function analyzePassword(password: string) {
  const len = password.length;
  const hasLower = /[a-z]/.test(password);
  const hasUpper = /[A-Z]/.test(password);
  const hasDigit = /\d/.test(password);
  const hasSpecial = /[^A-Za-z0-9]/.test(password);
  const suggestions: PasswordSuggestionKey[] = [];

  let pts = 0;

  // Length (strict tiers)
  if (len >= 8) pts += 8;
  else suggestions.push('pwd.suggest.atLeast8');
  if (len >= 12) pts += 12;
  else if (len >= 8) suggestions.push('pwd.suggest.use12');
  if (len >= 16) pts += 15;
  else if (len >= 12) suggestions.push('pwd.suggest.use16');
  if (len >= 20) pts += 5;

  // Character classes — all required for “Strong”
  if (hasLower) pts += 14;
  else suggestions.push('pwd.suggest.lower');
  if (hasUpper) pts += 14;
  else suggestions.push('pwd.suggest.upper');
  if (hasDigit) pts += 13;
  else suggestions.push('pwd.suggest.digit');
  if (hasSpecial) pts += 19;
  else suggestions.push('pwd.suggest.symbol');

  const percent = Math.min(100, pts);
  const allClasses = hasLower && hasUpper && hasDigit && hasSpecial;

  /** Strong: long enough + every class + high entropy score */
  const strongReady = allClasses && len >= 14 && percent >= 78;

  return { percent, suggestions, strongReady };
}

function scoreToLabelKey(score: 1 | 2 | 3 | 4): PasswordStrengthResult['labelKey'] {
  switch (score) {
    case 1:
      return 'pwd.label.weak';
    case 2:
      return 'pwd.label.fair';
    case 3:
      return 'pwd.label.good';
    case 4:
      return 'pwd.label.strong';
    default:
      return '';
  }
}

export function evaluatePasswordStrength(password: string): PasswordStrengthResult {
  if (!password) {
    return { score: 0, percent: 0, labelKey: '', suggestionKeys: [] };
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
    labelKey: scoreToLabelKey(score),
    suggestionKeys: suggestions.slice(0, 3),
  };
}
