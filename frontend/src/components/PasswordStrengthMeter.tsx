import { evaluatePasswordStrength } from '../utils/passwordStrength';

type Props = {
  password: string;
};

export function PasswordStrengthMeter({ password }: Props) {
  const result = evaluatePasswordStrength(password);

  if (!password) {
    return null;
  }

  const active = result.score;
  const barClass =
    active <= 1
      ? 'password-strength-meter__fill--weak'
      : active === 2
        ? 'password-strength-meter__fill--fair'
        : active === 3
          ? 'password-strength-meter__fill--good'
          : 'password-strength-meter__fill--strong';

  return (
    <div
      className="password-strength-meter"
      role="status"
      aria-live="polite"
      aria-label={`Password strength: ${result.label}`}
    >
      <div className="password-strength-meter__track" aria-hidden>
        <div
          className={`password-strength-meter__fill ${barClass}`}
          style={{ width: `${result.percent}%` }}
        />
      </div>
      <div className="password-strength-meter__row">
        <span className={`password-strength-meter__label password-strength-meter__label--${active}`}>
          {result.label}
        </span>
        {result.suggestions.length > 0 && (
          <span className="password-strength-meter__hint">
            Tip: add {result.suggestions.join(', ')}
          </span>
        )}
      </div>
    </div>
  );
}
